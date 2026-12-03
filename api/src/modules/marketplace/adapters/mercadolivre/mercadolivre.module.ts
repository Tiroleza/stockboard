import { Module, forwardRef } from '@nestjs/common';

import { PrismaModule } from '../../../prisma/prisma.module';
import { RedisModule } from '../../../redis/redis.module';
import { QueueModule } from '../../../queue/queue.module';
import { CryptoModule } from '../../../../common/crypto/crypto.module';
import { CircuitBreakerService } from '../../circuit-breaker/circuit-breaker.service';
import { CIRCUIT_BREAKER } from '../../circuit-breaker/circuit-breaker.noop';
import { MercadoLivreConnectionController } from './mercadolivre.connection.controller';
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
 *
 * ADR-012: provides CircuitBreakerService (real implementation) bound to the
 * CIRCUIT_BREAKER injection token so that MercadoLivreAdapter's circuit
 * breaker is fully operational in production.
 */
@Module({
  imports: [PrismaModule, RedisModule, CryptoModule, forwardRef(() => QueueModule)],
  controllers: [MercadoLivreConnectionController],
  providers: [
    MercadoLivreAuthService,
    MercadoLivreOrdersService,
    MercadoLivreFinancialsService,
    MercadoLivreWebhookService,
    MercadoLivreAdapter,
    {
      provide: CIRCUIT_BREAKER,
      useClass: CircuitBreakerService,
    },
  ],
  exports: [MercadoLivreAdapter],
})
export class MercadoLivreModule {}
