import { Injectable, Inject, Logger } from '@nestjs/common';
import { MarketplaceConnection } from '@prisma/client';

import { MarketplaceAdapter } from '../../interfaces/marketplace-adapter.interface';
import {
  NormalizedFinancials,
  NormalizedOrder,
} from '../../interfaces/normalized-types';
import { CircuitBreaker } from '../../circuit-breaker/circuit-breaker.interface';
import { CIRCUIT_BREAKER } from '../../circuit-breaker/circuit-breaker.stub';
import { MercadoLivreAuthService } from './mercadolivre.auth.service';
import { MercadoLivreFinancialsService } from './mercadolivre.financials.service';
import { MercadoLivreOrdersService } from './mercadolivre.orders.service';
import { MercadoLivreWebhookService } from './mercadolivre.webhook.service';

const MARKETPLACE_NAME = 'MERCADO_LIVRE';

/**
 * Facade that implements the common MarketplaceAdapter contract for Mercado Livre.
 *
 * ADR-002: All marketplace-specific logic is encapsulated inside this NestJS
 * module — no raw ML types may cross module boundaries.
 * ADR-005: Delegates to sub-services; circuit breaker checked before every
 * external call; token refresh is preemptive (handled inside the auth service).
 * ADR-012: Circuit breaker state tracked per marketplace name; success/failure
 * recorded after every adapter call.
 */
@Injectable()
export class MercadoLivreAdapter implements MarketplaceAdapter {
  private readonly logger = new Logger(MercadoLivreAdapter.name);

  constructor(
    private readonly authService: MercadoLivreAuthService,
    private readonly ordersService: MercadoLivreOrdersService,
    private readonly financialsService: MercadoLivreFinancialsService,
    private readonly webhookService: MercadoLivreWebhookService,
    @Inject(CIRCUIT_BREAKER) private readonly circuitBreaker: CircuitBreaker,
  ) {}

  // ── MarketplaceAdapter implementation ──────────────────────────────────────

  /**
   * Fetch orders changed since `since` (incremental) or all orders (full
   * resync when omitted — only triggered manually or on first connection).
   *
   * ADR-005: throws when circuit breaker is OPEN so the BullMQ processor can
   * move the job to the dead-letter set rather than spinning silently.
   */
  async fetchOrders(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedOrder[]> {
    if (this.circuitBreaker.isOpen(MARKETPLACE_NAME)) {
      this.logger.warn({
        message: 'Circuit breaker OPEN — fetchOrders skipped',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
      });
      throw new Error(
        `Circuit breaker is OPEN for ${MARKETPLACE_NAME} — fetchOrders aborted`,
      );
    }

    try {
      const orders = await this.ordersService.fetchOrders(connection, since);
      this.circuitBreaker.recordSuccess(MARKETPLACE_NAME);

      this.logger.log({
        message: 'fetchOrders completed',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
        count: orders.length,
        since: since?.toISOString() ?? 'full-resync',
      });

      return orders;
    } catch (err) {
      this.circuitBreaker.recordFailure(MARKETPLACE_NAME);

      this.logger.error({
        message: 'fetchOrders failed',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
        error: (err as Error).message,
      });

      throw err;
    }
  }

  /**
   * Fetch financial data (payments and fees) changed since `since`.
   *
   * ADR-005: returns empty collections when ML API is unavailable — never
   * fabricates data.
   */
  async fetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials> {
    if (this.circuitBreaker.isOpen(MARKETPLACE_NAME)) {
      this.logger.warn({
        message: 'Circuit breaker OPEN — fetchFinancials skipped',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
      });
      throw new Error(
        `Circuit breaker is OPEN for ${MARKETPLACE_NAME} — fetchFinancials aborted`,
      );
    }

    try {
      const financials = await this.financialsService.fetchFinancials(
        connection,
        since,
      );
      this.circuitBreaker.recordSuccess(MARKETPLACE_NAME);

      this.logger.log({
        message: 'fetchFinancials completed',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
        paymentsCount: financials.payments.length,
        feesCount: financials.fees.length,
        since: since?.toISOString() ?? 'full-resync',
      });

      return financials;
    } catch (err) {
      this.circuitBreaker.recordFailure(MARKETPLACE_NAME);

      this.logger.error({
        message: 'fetchFinancials failed',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
        error: (err as Error).message,
      });

      throw err;
    }
  }

  /**
   * Refresh the OAuth access token preemptively before expiration.
   *
   * ADR-005 rule 6: must not be called reactively after a 401.
   * ADR-013: token stored AES-256-GCM encrypted by the auth service.
   */
  async refreshToken(connection: MarketplaceConnection): Promise<void> {
    try {
      await this.authService.refreshToken(connection);

      this.logger.log({
        message: 'Token refresh completed',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
      });
    } catch (err) {
      this.logger.error({
        message: 'Token refresh failed — alert required (ADR-005)',
        module: 'MercadoLivreAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
        error: (err as Error).message,
      });

      // Re-throw so the scheduler / processor can trigger an alert.
      throw err;
    }
  }

  /**
   * Validate the ML webhook HMAC-SHA256 signature and enqueue for async processing.
   *
   * ADR-005: throws on invalid signature — never silently accepts unsigned payloads.
   * Payload is NEVER processed inline; only validate + enqueue happens here.
   */
  async handleWebhook(payload: unknown, signature: string): Promise<void> {
    await this.webhookService.handleWebhook(payload, signature);
  }
}
