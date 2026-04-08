import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { CircuitBreakerModule } from '../marketplace/circuit-breaker/circuit-breaker.module';
import { LogsController } from './logs.controller';
import { LogsService } from './logs.service';

/**
 * Aggregates operational observability data for the admin Logs page.
 *
 * Imports CircuitBreakerModule (shared instance) for circuit state, PrismaModule
 * for audit logs and connection records, and RedisModule for sync state snapshots.
 *
 * ADR-011: observability surfaces through a dedicated module, not scattered
 * across infrastructure modules.
 */
@Module({
  imports: [PrismaModule, RedisModule, CircuitBreakerModule],
  controllers: [LogsController],
  providers: [LogsService],
})
export class LogsModule {}
