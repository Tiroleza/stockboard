import { Injectable, Logger, OnModuleInit, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { MarketplaceType } from '@prisma/client';
import { redisConnectionOptions } from '../redis/redis-connection';
import { Env } from '../../config/env.validation';

export const SYNC_QUEUE_NAME = 'sync-queue';

export interface SyncJobData {
  tenantId: string;
  marketplace: MarketplaceType;
  enqueuedAt: string;
  connectionId?: string;
  externalAccountId?: string;
}

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private syncQueue: Queue<SyncJobData> | null = null;

  constructor(private readonly configService: ConfigService<Env, true>) {}

  onModuleInit(): void {
    const redisUrl = this.configService.get('REDIS_URL', { infer: true });
    if (!redisUrl) {
      this.logger.warn({
        message: `Queue "${SYNC_QUEUE_NAME}" disabled: REDIS_URL is not set`,
        module: 'QueueService',
      });
      return;
    }

    this.syncQueue = new Queue<SyncJobData>(SYNC_QUEUE_NAME, {
      connection: redisConnectionOptions(redisUrl),
      skipWaitingForReady: true,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: { count: 100 },
        removeOnFail: false, // keep failed jobs for dead-letter inspection (ADR-011)
      },
    });

    this.logger.log({
      message: `Queue "${SYNC_QUEUE_NAME}" initialized`,
      module: 'QueueService',
    });
  }

  isConfigured(): boolean { return this.syncQueue !== null; }

  async enqueueSync(tenantId: string, marketplace: MarketplaceType, connectionId?: string, externalAccountId?: string): Promise<string> {
    if (!this.syncQueue) throw new ServiceUnavailableException('Fila indisponível. Configure REDIS_URL.');
    const job = await this.syncQueue.add('sync', {
      tenantId, marketplace, connectionId, externalAccountId, enqueuedAt: new Date().toISOString(),
    }, { deduplication: { id: connectionId ?? `${tenantId}-${marketplace}` } });
    return String(job.id);
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.syncQueue) return;
    await this.syncQueue.close();
    this.logger.log({ message: `Queue "${SYNC_QUEUE_NAME}" closed`, module: 'QueueService' });
  }
}
