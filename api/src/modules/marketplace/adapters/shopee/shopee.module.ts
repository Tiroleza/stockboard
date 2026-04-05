import { Module, forwardRef } from '@nestjs/common';

import { PrismaModule } from '../../../prisma/prisma.module';
import { RedisModule } from '../../../redis/redis.module';
import { QueueModule } from '../../../queue/queue.module';
import { CryptoModule } from '../../../../common/crypto/crypto.module';
import {
  CircuitBreakerStub,
  CIRCUIT_BREAKER,
} from '../../circuit-breaker/circuit-breaker.stub';
import { ShopeeAuthService } from './shopee.auth.service';
import { ShopeeOrdersService } from './shopee.orders.service';
import { ShopeeFinancialsService } from './shopee.financials.service';
import { ShopeeWebhookService } from './shopee.webhook.service';
import { ShopeeAdapter } from './shopee.adapter';

/**
 * Self-contained NestJS module for the Shopee marketplace integration.
 *
 * ADR-002: all Shopee-specific logic (auth, orders, financials, webhooks) is
 * isolated inside this module. Nothing Shopee-specific may escape to Domain or
 * Presentation layers — only the adapter facade is exported.
 *
 * ADR-005: the adapter facade is the single entry point for all external
 * consumers (SyncProcessor, MarketplaceModule).
 */
@Module({
  imports: [PrismaModule, RedisModule, CryptoModule, forwardRef(() => QueueModule)],
  providers: [
    ShopeeAuthService,
    ShopeeOrdersService,
    ShopeeFinancialsService,
    ShopeeWebhookService,
    ShopeeAdapter,
    {
      provide: CIRCUIT_BREAKER,
      useClass: CircuitBreakerStub,
    },
  ],
  exports: [ShopeeAdapter],
})
export class ShopeeModule {}
