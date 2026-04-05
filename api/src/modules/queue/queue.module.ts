import { Module, forwardRef } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { MercadoLivreModule } from '../marketplace/adapters/mercadolivre/mercadolivre.module';
import { ShopeeModule } from '../marketplace/adapters/shopee/shopee.module';
import { SyncSchedulerService } from '../marketplace/sync/sync-scheduler.service';
import { QueueService } from './queue.service';
import { SyncProcessor } from './sync.processor';

/**
 * Wires the BullMQ sync queue, the sync processor worker, and the 30-minute
 * scheduler that triggers periodic syncs for all active marketplace connections.
 *
 * forwardRef is required to break the circular dependency between QueueModule
 * (depends on adapters) and adapter modules (depend on QueueService via webhook services).
 */
@Module({
  imports: [
    PrismaModule,
    RedisModule,
    forwardRef(() => MercadoLivreModule),
    forwardRef(() => ShopeeModule),
  ],
  providers: [QueueService, SyncProcessor, SyncSchedulerService],
  exports: [QueueService],
})
export class QueueModule {}
