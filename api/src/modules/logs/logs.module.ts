import { Module } from '@nestjs/common';
import { LogsController } from './logs.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';

@Module({
  imports: [PrismaModule, RedisModule],
  controllers: [LogsController],
})
export class LogsModule {}
