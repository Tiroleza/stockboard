import { ProductsModule } from './modules/products/products.module';
import { DemoModule } from './modules/demo/demo.module';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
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
import { UsersModule } from './modules/users/users.module';
import { LogsModule } from './modules/logs/logs.module';
import { AllExceptionsFilter } from './common/filters';
import { AssistantModule } from './modules/assistant/assistant.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Local database settings override the saved cloud environment.
      envFilePath: ['.env.local', '.env'],
      validate: validateEnv,
    }),
    // Default rate limit: 100 requests per minute. Auth endpoints override
    // this with stricter limits via @Throttle() at the route level (ADR-007 Rule 12).
    ThrottlerModule.forRoot([{
      ttl: 60000,  // 1-minute window in milliseconds
      limit: 100,  // 100 requests per minute default
    }]),
    ProductsModule,
    DemoModule,
    RedisModule,
    QueueModule,
    PrismaModule,
    HealthModule,
    AuthModule,
    MarketplaceModule,
    OrdersModule,
    PaymentsModule,
    FinancialModule,
    AssistantModule,
    UsersModule,
    LogsModule,
  ],
  providers: [
    // Register the global exception filter through the DI container so that
    // PrismaService can be injected into it (ADR-007 Rule 6: failed-login audit).
    // This replaces the manual `app.useGlobalFilters(new AllExceptionsFilter())`
    // call in main.ts, which cannot participate in NestJS dependency injection.
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
