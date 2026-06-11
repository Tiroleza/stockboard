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
  private worker: Worker<SyncJobData> | null = null;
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
    if (!redisUrl) {
      this.logger.warn(`Worker disabled — REDIS_URL is not set`);
      return;
    }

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
      this.logger.log(
        `✓ Job #${job.id} completed — ${job.data.marketplace} / tenant ${job.data.tenantId}`,
      );
    });

    this.worker.on('failed', (job: Job<SyncJobData> | undefined, err: Error) => {
      this.logger.error(
        `✗ Job #${job?.id} FAILED — ${job?.data?.marketplace ?? 'unknown'} / tenant ${job?.data?.tenantId ?? 'unknown'} (attempt ${job?.attemptsMade ?? '?'}): ${err.message}`,
      );
    });

    this.logger.log(`Worker started — listening on queue "${SYNC_QUEUE_NAME}"`);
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
    const startTime = Date.now();

    this.logger.log(`→ Sync started: ${marketplace} / tenant ${tenantId} (job #${job.id}, enqueued ${enqueuedAt})`);

    // ── 1. Look up the active marketplace connection ──────────────────────────
    const connection = await this.prisma.marketplaceConnection.findFirst({
      where: {
        tenantId,
        marketplace,
        deletedAt: null,
      },
    });

    if (!connection) {
      this.logger.warn(`⚠ Sync ${marketplace} skipped — no active connection for tenant ${tenantId}`);
      return;
    }

    // ── 2. Select the adapter for the requested marketplace ───────────────────
    const adapter = this.adapterRegistry.get(marketplace);
    if (!adapter) {
      this.logger.warn(`⚠ Sync ${marketplace} skipped — no adapter registered`);
      return;
    }
    // ── 3. Short-circuit if the circuit breaker is OPEN ──────────────────────
    // Checking here — before any adapter call — collapses what would otherwise
    // be 4+ duplicate log lines (2× WARN from guardCircuit + 2× ERROR from the
    // catch blocks below) into a single DEBUG entry.  The job completes without
    // error so BullMQ does not count it as a failure or trigger a retry.
    if (adapter instanceof BaseAdapter && adapter.isCircuitOpen()) {
      this.logger.log(`⊘ Sync ${marketplace} skipped — circuit breaker OPEN`);
      return;
    }

    const since: Date | undefined = connection.lastSyncAt ?? undefined;
    const errors: string[] = [];
    let recordsSynced = 0;

    // ── 3. Fetch orders (incremental) ────────────────────────────────────────
    try {
      const orders = await adapter.fetchOrders(connection, since);
      recordsSynced += orders.length;

      this.logger.log(
        `  orders: ${orders.length} synced (since: ${since?.toISOString() ?? 'full-resync'})`,
      );
    } catch (err) {
      const message = (err as Error).message;
      errors.push(`fetchOrders: ${message}`);

      this.logger.error(
        `  orders FAILED [${marketplace}] attempt ${job.attemptsMade}: ${message}`,
      );
    }

    // ── 4. Fetch financials (incremental) ────────────────────────────────────
    try {
      const financials = await adapter.fetchFinancials(connection, since);
      recordsSynced += financials.payments.length + financials.fees.length;

      this.logger.log(
        `  financials: ${financials.payments.length} payments, ${financials.fees.length} fees synced`,
      );
    } catch (err) {
      const message = (err as Error).message;
      errors.push(`fetchFinancials: ${message}`);

      this.logger.error(
        `  financials FAILED [${marketplace}] attempt ${job.attemptsMade}: ${message}`,
      );
    }

    // ── 5. Persist lastSyncAt and update Redis sync state ────────────────────
    const syncedAt = new Date();

    try {
      await this.prisma.marketplaceConnection.updateMany({
        where: { tenantId, marketplace, deletedAt: null },
        data: { lastSyncAt: syncedAt },
      });
    } catch (err) {
      this.logger.error(
        `  Failed to update lastSyncAt [${marketplace} / tenant ${tenantId}]: ${(err as Error).message}`,
      );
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
      this.logger.error(
        `  Failed to write sync state to Redis [${marketplace} / tenant ${tenantId}]: ${(err as Error).message}`,
      );
    }

    // ── 6. Invalidate KPI cache so dashboard reflects fresh data ───────────
    try {
      await this.redis.invalidateKpiCache(tenantId);
    } catch (err) {
      this.logger.error(
        `  Failed to invalidate KPI cache [tenant ${tenantId}]: ${(err as Error).message}`,
      );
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

    const elapsed = Date.now() - startTime;
    this.logger.log(
      `✓ Sync ${marketplace} — ${recordsSynced} records (orders + financials) in ${elapsed}ms`,
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.worker) return;
    await this.worker.close();
    this.logger.log(`Worker stopped — queue "${SYNC_QUEUE_NAME}"`);
  }
}
