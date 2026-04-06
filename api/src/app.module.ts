import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './modules/prisma/prisma.module';
import { HealthModule } from './modules/health/health.module';
import { AuthModule } from './modules/auth/auth.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { RedisModule } from './modules/redis/redis.module';
import { QueueModule } from './modules/queue/queue.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { FinancialModule } from './modules/financial/financial.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    // Default rate limit: 100 requests per minute. Auth endpoints override
    // this with stricter limits via @Throttle() at the route level (ADR-007 Rule 12).
    ThrottlerModule.forRoot([{
      ttl: 60000,  // 1-minute window in milliseconds
      limit: 100,  // 100 requests per minute default
    }]),
    RedisModule,
    QueueModule,
    PrismaModule,
    HealthModule,
    AuthModule,
    MarketplaceModule,
    OrdersModule,
    PaymentsModule,
    FinancialModule,
  ],
})
export class AppModule {}
