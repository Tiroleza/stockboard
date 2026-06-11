import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { MarketplaceType } from '@prisma/client';
import { Env } from '../../config/env.validation';

export const SYNC_QUEUE_NAME = 'sync-queue';

export interface SyncJobData {
  tenantId: string;
  marketplace: MarketplaceType;
  enqueuedAt: string;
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

    const isTls = redisUrl.startsWith('rediss://');

    this.syncQueue = new Queue<SyncJobData>(SYNC_QUEUE_NAME, {
      connection: {
        url: redisUrl,
        tls: isTls ? {} : undefined,
        maxRetriesPerRequest: null,
      },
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

  async enqueueSync(tenantId: string, marketplace: MarketplaceType): Promise<void> {
    if (!this.syncQueue) {
      this.logger.warn({
        message: 'Sync job skipped because queue is disabled',
        module: 'QueueService',
        tenantId,
        marketplace,
      });
      return;
    }

    const jobData: SyncJobData = {
      tenantId,
      marketplace,
      enqueuedAt: new Date().toISOString(),
    };

    const job = await this.syncQueue.add('sync', jobData);

    this.logger.log({
      message: 'Sync job enqueued',
      module: 'QueueService',
      jobId: job.id,
      tenantId,
      marketplace,
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (!this.syncQueue) return;
    await this.syncQueue.close();
    this.logger.log({ message: `Queue "${SYNC_QUEUE_NAME}" closed`, module: 'QueueService' });
  }
}
