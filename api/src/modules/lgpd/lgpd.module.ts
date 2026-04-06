import { Module } from '@nestjs/common';
import { LgpdCleanupService } from './lgpd-cleanup.service';

@Module({
  providers: [LgpdCleanupService],
})
export class LgpdModule {}
