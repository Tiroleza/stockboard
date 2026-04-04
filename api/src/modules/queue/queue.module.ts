import { Module, forwardRef } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { MercadoLivreModule } from '../marketplace/adapters/mercadolivre/mercadolivre.module';
import { SyncSchedulerService } from '../marketplace/sync/sync-scheduler.service';
import { QueueService } from './queue.service';
import { SyncProcessor } from './sync.processor';

/**
 * Wires the BullMQ sync queue, the sync processor worker, and the 30-minute
 * scheduler that triggers periodic syncs for all active marketplace connections.
 *
 * forwardRef is required to break the circular dependency between QueueModule
 * (depends on MercadoLivreAdapter) and MercadoLivreModule (depends on
 * QueueService via MercadoLivreWebhookService).
 */
@Module({
  imports: [
    PrismaModule,
    RedisModule,
    forwardRef(() => MercadoLivreModule),
  ],
  providers: [QueueService, SyncProcessor, SyncSchedulerService],
  exports: [QueueService],
})
export class QueueModule {}
