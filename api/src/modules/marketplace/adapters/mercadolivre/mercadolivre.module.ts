import { Module, forwardRef } from '@nestjs/common';

import { PrismaModule } from '../../../prisma/prisma.module';
import { RedisModule } from '../../../redis/redis.module';
import { QueueModule } from '../../../queue/queue.module';
import { CryptoModule } from '../../../../common/crypto/crypto.module';
import {
  CircuitBreakerStub,
  CIRCUIT_BREAKER,
} from '../../circuit-breaker/circuit-breaker.stub';
import { MercadoLivreAuthService } from './mercadolivre.auth.service';
import { MercadoLivreOrdersService } from './mercadolivre.orders.service';
import { MercadoLivreFinancialsService } from './mercadolivre.financials.service';
import { MercadoLivreWebhookService } from './mercadolivre.webhook.service';
import { MercadoLivreAdapter } from './mercadolivre.adapter';

/**
 * Self-contained NestJS module for the Mercado Livre marketplace integration.
 *
 * ADR-002: all ML-specific logic (auth, orders, financials, webhooks) is
 * isolated inside this module. Nothing ML-specific may escape to Domain or
 * Presentation layers — only the adapter facade is exported.
 *
 * ADR-005: the adapter facade is the single entry point for all external
 * consumers (SyncProcessor, MarketplaceModule).
 */
@Module({
  imports: [PrismaModule, RedisModule, CryptoModule, forwardRef(() => QueueModule)],
  providers: [
    MercadoLivreAuthService,
    MercadoLivreOrdersService,
    MercadoLivreFinancialsService,
    MercadoLivreWebhookService,
    MercadoLivreAdapter,
    {
      provide: CIRCUIT_BREAKER,
      useClass: CircuitBreakerStub,
    },
  ],
  exports: [MercadoLivreAdapter],
})
export class MercadoLivreModule {}
