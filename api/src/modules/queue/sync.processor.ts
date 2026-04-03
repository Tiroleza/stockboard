import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import { Env } from '../../config/env.validation';
import { SYNC_QUEUE_NAME, SyncJobData } from './queue.service';

@Injectable()
export class SyncProcessor implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SyncProcessor.name);
  private worker: Worker<SyncJobData>;

  constructor(private readonly configService: ConfigService<Env, true>) {}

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
   * Placeholder processor — marketplace adapter logic (Mercado Livre, etc.)
   * will be wired here in Semana 2 Bloco 2 when the adapters are implemented.
   *
   * Job is configured with attempts: 3 + exponential backoff (5s base).
   * After 3 failures the job remains in the failed set for dead-letter inspection (ADR-011).
   */
  private async process(job: Job<SyncJobData>): Promise<void> {
    const { tenantId, marketplace, enqueuedAt } = job.data;

    this.logger.log({
      message: 'Processing sync job (placeholder)',
      module: 'SyncProcessor',
      jobId: job.id,
      tenantId,
      marketplace,
      enqueuedAt,
    });

    // TODO(semana-2-bloco-2): delegate to MarketplaceAdapter.fetchOrders() +
    //   MarketplaceAdapter.fetchFinancials() once adapters are registered.
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker.close();
    this.logger.log({ message: `Worker for queue "${SYNC_QUEUE_NAME}" stopped`, module: 'SyncProcessor' });
  }
}
