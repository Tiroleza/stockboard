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
import { redisConnectionOptions } from '../redis/redis-connection';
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

    this.worker = new Worker<SyncJobData>(
      SYNC_QUEUE_NAME,
      async (job: Job<SyncJobData>) => {
        await this.process(job);
      },
      {
        connection: redisConnectionOptions(redisUrl),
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
    const { tenantId, marketplace, connectionId, externalAccountId } = job.data;
    await this.redis.withLock(`connection-operation:${tenantId}:${marketplace}`, async () => {
      const connection = await this.prisma.marketplaceConnection.findFirst({
        where: { tenantId, marketplace, deletedAt: null, ...(connectionId ? { id: connectionId } : {}) },
      });
      if (!connection || connection.isDemo || connection.requiresReconnect) return;
      // Jobs from an earlier authorization must not run against a new seller.
      if (externalAccountId && externalAccountId !== connection.externalAccountId) return;
      const adapter = this.adapterRegistry.get(marketplace);
      if (!adapter) throw new Error('Marketplace não suportado');
      const startedAt = new Date();
      await this.prisma.marketplaceConnection.update({ where: { id: connection.id }, data: {
        syncStatus: 'RUNNING', lastAttemptAt: startedAt, lastSyncError: null,
      } });
      try {
        if (adapter instanceof BaseAdapter && adapter.isCircuitOpen()) throw new Error('Marketplace temporariamente indisponível');
        const since = connection.lastSyncAt
          ? new Date(connection.lastSyncAt.getTime() - 5 * 60 * 1000)
          : new Date(startedAt.getTime() - 30 * 86400000);
        const orders = await adapter.fetchOrders(connection, since);
        // ML pilot imports orders only. Financial permissions have a separate acceptance gate.
        if (marketplace !== MarketplaceType.MERCADO_LIVRE) await adapter.fetchFinancials(connection, since);
        await this.prisma.marketplaceConnection.update({ where: { id: connection.id }, data: {
          lastSyncAt: startedAt, syncStatus: 'SUCCEEDED', lastSyncError: null, recordsSynced: orders.length,
        } });
        await this.redis.invalidateKpiCache(tenantId);
        await this.redis.setLastSyncAt(marketplace, startedAt.toISOString());
      } catch {
        // Preserve lastSyncAt on failure; no provider response/token is exposed to the browser.
        await this.prisma.marketplaceConnection.update({ where: { id: connection.id }, data: {
          syncStatus: 'FAILED', lastSyncError: 'Não foi possível concluir a importação. Tente novamente ou reconecte a conta.',
        } });
        throw new Error('Falha na sincronização de pedidos');
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.worker) return;
    await this.worker.close();
    this.logger.log(`Worker stopped — queue "${SYNC_QUEUE_NAME}"`);
  }
}
