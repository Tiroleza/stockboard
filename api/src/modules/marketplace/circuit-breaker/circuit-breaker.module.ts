import { Module } from '@nestjs/common';
import { CircuitBreakerService } from './circuit-breaker.service';

/**
 * Provides a shared CircuitBreakerService instance for consumers outside the
 * adapter sub-modules (e.g., LogsModule).
 *
 * NOTE: This shared instance is separate from the per-adapter instances
 * provisioned via the CIRCUIT_BREAKER token inside MercadoLivreModule and
 * ShopeeModule.  Those instances track the real adapter circuit state.
 * This instance is used by LogsService to expose circuit-breaker state
 * for observability.  A future refactor can consolidate the instances so
 * that adapters update this shared service, but that change is out of scope
 * here (ADR-012).
 */
@Module({
  providers: [CircuitBreakerService],
  exports: [CircuitBreakerService],
})
export class CircuitBreakerModule {}
