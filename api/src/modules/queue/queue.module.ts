import { Module } from '@nestjs/common';
import { QueueService } from './queue.service';
import { SyncProcessor } from './sync.processor';

@Module({
  providers: [QueueService, SyncProcessor],
  exports: [QueueService],
})
export class QueueModule {}
