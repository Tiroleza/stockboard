import { Injectable, Inject, Logger } from '@nestjs/common';
import { MarketplaceConnection } from '@prisma/client';

import { CircuitBreaker } from '../../circuit-breaker/circuit-breaker.interface';
import { CIRCUIT_BREAKER } from '../../circuit-breaker/circuit-breaker.noop';
import {
  NormalizedFinancials,
  NormalizedOrder,
} from '../../interfaces/normalized-types';
import { BaseAdapter } from '../base/base-adapter';
import { MercadoLivreAuthService } from './mercadolivre.auth.service';
import { MercadoLivreFinancialsService } from './mercadolivre.financials.service';
import { MercadoLivreOrdersService } from './mercadolivre.orders.service';
import { MercadoLivreWebhookService } from './mercadolivre.webhook.service';

/**
 * Facade that implements the common MarketplaceAdapter contract for Mercado Livre.
 *
 * ADR-002: All marketplace-specific logic is encapsulated inside this NestJS
 * module — no raw ML types may cross module boundaries.
 * ADR-005: Delegates to sub-services; circuit breaker checked before every
 * external call via BaseAdapter; token refresh is preemptive (handled inside
 * the auth service).
 * ADR-012: Circuit breaker state tracked per marketplace name via
 * CircuitBreakerService; success/failure recorded after every call by
 * BaseAdapter.
 */
@Injectable()
export class MercadoLivreAdapter extends BaseAdapter {
  protected readonly marketplace = 'MERCADO_LIVRE';
  protected readonly logger = new Logger(MercadoLivreAdapter.name);

  constructor(
    private readonly authService: MercadoLivreAuthService,
    private readonly ordersService: MercadoLivreOrdersService,
    private readonly financialsService: MercadoLivreFinancialsService,
    private readonly webhookService: MercadoLivreWebhookService,
    @Inject(CIRCUIT_BREAKER) circuitBreaker: CircuitBreaker,
  ) {
    super(circuitBreaker);
  }

  // ── BaseAdapter hooks ───────────────────────────────────────────────────────

  /**
   * Fetch orders changed since `since` (incremental) or all orders (full
   * resync when omitted — only triggered manually or on first connection).
   *
   * Circuit breaker guard and success/failure recording are handled by
   * BaseAdapter.fetchOrders().
   */
  protected async doFetchOrders(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedOrder[]> {
    return this.ordersService.fetchOrders(connection, since);
  }

  /**
   * Fetch financial data (payments and fees) changed since `since`.
   *
   * ADR-005: returns empty collections when ML API is unavailable — never
   * fabricates data.
   */
  protected async doFetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials> {
    return this.financialsService.fetchFinancials(connection, since);
  }

  // ── MarketplaceAdapter methods not covered by BaseAdapter ───────────────────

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
        marketplace: this.marketplace,
        tenantId: connection.tenantId,
      });
    } catch (err) {
      this.logger.error({
        message: 'Token refresh failed — alert required (ADR-005)',
        marketplace: this.marketplace,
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
