import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import { MarketplaceType } from '@prisma/client';

import { Env } from '../../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { MercadoLivreAdapter } from '../marketplace/adapters/mercadolivre/mercadolivre.adapter';
import { ShopeeAdapter } from '../marketplace/adapters/shopee/shopee.adapter';
import { MarketplaceAdapter } from '../marketplace/interfaces/marketplace-adapter.interface';
import { BaseAdapter } from '../marketplace/adapters/base/base-adapter';
import { SyncState } from '../marketplace/interfaces/normalized-types';
import { SYNC_QUEUE_NAME, SyncJobData } from './queue.service';

@Injectable()
export class SyncProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SyncProcessor.name);
  private worker: Worker<SyncJobData>;
  private readonly adapterRegistry: Map<string, MarketplaceAdapter>;

  constructor(
    private readonly configService: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly mercadoLivreAdapter: MercadoLivreAdapter,
    private readonly shopeeAdapter: ShopeeAdapter,
  ) {
    this.adapterRegistry = new Map<string, MarketplaceAdapter>([
      [MarketplaceType.MERCADO_LIVRE, this.mercadoLivreAdapter],
      [MarketplaceType.SHOPEE, this.shopeeAdapter],
    ]);
  }

  onModuleInit(): void {
    const redisUrl = this.configService.get('REDIS_URL', { infer: true });
    const isTls = redisUrl.startsWith('rediss://');

    this.worker = new Worker<SyncJobData>(
      SYNC_QUEUE_NAME,
      async (job: Job<SyncJobData>) => {
        await this.process(job);
      },
      {
        connection: {
          url: redisUrl,
          tls: isTls ? {} : undefined,
          maxRetriesPerRequest: null,
        },
        concurrency: 5,
      },
    );

    this.worker.on('completed', (job: Job<SyncJobData>) => {
      this.logger.log({
        message: 'Sync job completed',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId: job.data.tenantId,
        marketplace: job.data.marketplace,
      });
    });

    this.worker.on('failed', (job: Job<SyncJobData> | undefined, err: Error) => {
      this.logger.error({
        message: 'Sync job failed',
        module: 'SyncProcessor',
        jobId: job?.id,
        tenantId: job?.data?.tenantId,
        marketplace: job?.data?.marketplace,
        attemptsMade: job?.attemptsMade,
        error: err.message,
      });
    });

    this.logger.log({
      message: `Worker for queue "${SYNC_QUEUE_NAME}" started`,
      module: 'SyncProcessor',
    });
  }

  /**
   * Process a sync job by delegating to the appropriate marketplace adapter.
   *
   * ADR-005: uses incremental sync via `lastSyncAt`; falls back to full resync
   * only on the first sync (when `lastSyncAt` is null).
   * ADR-011: sync state (lastSyncAt, recordsSynced, errors) is written to Redis
   * after each cycle so the /health endpoint can report it.
   * ADR-012: failed jobs are not re-enqueued here — BullMQ handles retry with
   * exponential backoff (configured in QueueService). After 3 failures the job
   * moves to the dead-letter set without blocking subsequent sync cycles.
   */
  private async process(job: Job<SyncJobData>): Promise<void> {
    const { tenantId, marketplace, enqueuedAt } = job.data;

    this.logger.log({
      message: 'Processing sync job',
      module: 'SyncProcessor',
      jobId: job.id,
      tenantId,
      marketplace,
      enqueuedAt,
    });

    // ── 1. Look up the active marketplace connection ──────────────────────────
    const connection = await this.prisma.marketplaceConnection.findFirst({
      where: {
        tenantId,
        marketplace,
        deletedAt: null,
      },
    });

    if (!connection) {
      this.logger.warn({
        message: 'Sync job skipped — no active connection found',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId,
        marketplace,
      });
      return;
    }

    // ── 2. Select the adapter for the requested marketplace ───────────────────
    const adapter = this.adapterRegistry.get(marketplace);
    if (!adapter) {
      this.logger.warn({
        message: 'Sync job skipped — no adapter registered for marketplace',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId,
        marketplace,
      });
      return;
    }
    // ── 3. Short-circuit if the circuit breaker is OPEN ──────────────────────
    // Checking here — before any adapter call — collapses what would otherwise
    // be 4+ duplicate log lines (2× WARN from guardCircuit + 2× ERROR from the
    // catch blocks below) into a single DEBUG entry.  The job completes without
    // error so BullMQ does not count it as a failure or trigger a retry.
    if (adapter instanceof BaseAdapter && adapter.isCircuitOpen()) {
      this.logger.debug({
        message: 'Sync skipped — circuit breaker OPEN',
        module: 'SyncProcessor',
        jobId: job.id,
        marketplace,
        tenantId,
      });
      return;
    }

    const since: Date | undefined = connection.lastSyncAt ?? undefined;
    const errors: string[] = [];
    let recordsSynced = 0;

    // ── 3. Fetch orders (incremental) ────────────────────────────────────────
    try {
      const orders = await adapter.fetchOrders(connection, since);
      recordsSynced += orders.length;

      this.logger.log({
        message: 'Orders sync completed',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId,
        marketplace,
        ordersSynced: orders.length,
        since: since?.toISOString() ?? 'full-resync',
      });
    } catch (err) {
      const message = (err as Error).message;
      errors.push(`fetchOrders: ${message}`);

      this.logger.error({
        message: 'Orders sync failed',
        module: 'SyncProcessor',
        marketplace,
        endpoint: 'fetchOrders',
        jobId: job.id,
        tenantId,
        retryCount: job.attemptsMade,
        error: message,
      });
    }

    // ── 4. Fetch financials (incremental) ────────────────────────────────────
    try {
      const financials = await adapter.fetchFinancials(connection, since);
      recordsSynced += financials.payments.length + financials.fees.length;

      this.logger.log({
        message: 'Financials sync completed',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId,
        marketplace,
        paymentsSynced: financials.payments.length,
        feesSynced: financials.fees.length,
        since: since?.toISOString() ?? 'full-resync',
      });
    } catch (err) {
      const message = (err as Error).message;
      errors.push(`fetchFinancials: ${message}`);

      this.logger.error({
        message: 'Financials sync failed',
        module: 'SyncProcessor',
        marketplace,
        endpoint: 'fetchFinancials',
        jobId: job.id,
        tenantId,
        retryCount: job.attemptsMade,
        error: message,
      });
    }

    // ── 5. Persist lastSyncAt and update Redis sync state ────────────────────
    const syncedAt = new Date();

    try {
      await this.prisma.marketplaceConnection.updateMany({
        where: { tenantId, marketplace, deletedAt: null },
        data: { lastSyncAt: syncedAt },
      });
    } catch (err) {
      this.logger.error({
        message: 'Failed to update lastSyncAt on connection',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId,
        marketplace,
        error: (err as Error).message,
      });
    }

    const syncState: SyncState = {
      marketplaceId: marketplace,
      lastSyncAt: syncedAt,
      recordsSynced,
      errors,
    };

    try {
      await Promise.all([
        this.redis.setSyncState(tenantId, marketplace, JSON.stringify(syncState)),
        this.redis.setLastSyncAt(marketplace, syncedAt.toISOString()),
      ]);
    } catch (err) {
      this.logger.error({
        message: 'Failed to write sync state to Redis',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId,
        marketplace,
        error: (err as Error).message,
      });
    }

    // ── 6. Invalidate KPI cache so dashboard reflects fresh data ───────────
    try {
      await this.redis.invalidateKpiCache(tenantId);
    } catch (err) {
      this.logger.error({
        message: 'Failed to invalidate KPI cache after sync',
        module: 'SyncProcessor',
        jobId: job.id,
        tenantId,
        marketplace,
        error: (err as Error).message,
      });
    }

    // ── 7. If any adapter call failed, rethrow to trigger BullMQ retry ───────
    // ADR-012: failed jobs use BullMQ's built-in retry with exponential backoff
    // (3 attempts, 5s base). After all attempts are exhausted the job moves to
    // the dead-letter set without blocking subsequent cycles.
    if (errors.length > 0) {
      throw new Error(
        `Sync cycle completed with errors for ${marketplace}/${tenantId}: ${errors.join('; ')}`,
      );
    }

    this.logger.log({
      message: 'Sync job finished successfully',
      module: 'SyncProcessor',
      jobId: job.id,
      tenantId,
      marketplace,
      recordsSynced,
      syncedAt: syncedAt.toISOString(),
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker.close();
    this.logger.log({ message: `Worker for queue "${SYNC_QUEUE_NAME}" stopped`, module: 'SyncProcessor' });
  }
}
