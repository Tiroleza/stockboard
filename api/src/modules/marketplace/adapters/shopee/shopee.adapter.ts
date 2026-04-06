import { Injectable, Inject, Logger } from '@nestjs/common';
import { MarketplaceConnection } from '@prisma/client';

import { CircuitBreaker } from '../../circuit-breaker/circuit-breaker.interface';
import { CIRCUIT_BREAKER } from '../../circuit-breaker/circuit-breaker.noop';
import {
  NormalizedFinancials,
  NormalizedOrder,
} from '../../interfaces/normalized-types';
import { BaseAdapter } from '../base/base-adapter';
import { ShopeeAuthService } from './shopee.auth.service';
import { ShopeeFinancialsService } from './shopee.financials.service';
import { ShopeeOrdersService } from './shopee.orders.service';
import { ShopeeWebhookService } from './shopee.webhook.service';

/**
 * Facade that implements the common MarketplaceAdapter contract for Shopee.
 *
 * ADR-002: All marketplace-specific logic is encapsulated inside this NestJS
 * module — no raw Shopee types may cross module boundaries.
 * ADR-005: Delegates to sub-services; circuit breaker checked before every
 * external call via BaseAdapter; token refresh is preemptive (handled inside
 * the auth service).
 * ADR-012: Circuit breaker state tracked per marketplace name via
 * CircuitBreakerService; success/failure recorded after every call by
 * BaseAdapter.
 */
@Injectable()
export class ShopeeAdapter extends BaseAdapter {
  protected readonly marketplace = 'SHOPEE';
  protected readonly logger = new Logger(ShopeeAdapter.name);

  constructor(
    private readonly authService: ShopeeAuthService,
    private readonly ordersService: ShopeeOrdersService,
    private readonly financialsService: ShopeeFinancialsService,
    private readonly webhookService: ShopeeWebhookService,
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
   * ADR-005: returns empty collections when Shopee escrow API is unavailable —
   * never fabricates data.
   */
  protected async doFetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials> {
    return this.financialsService.fetchFinancials(connection, since);
  }

  // ── MarketplaceAdapter methods not covered by BaseAdapter ───────────────────

  /**
   * Refresh the Shopee access token preemptively before expiration.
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
   * Validate the Shopee webhook HMAC-SHA256 signature and enqueue for async processing.
   *
   * ADR-005: throws on invalid signature — never silently accepts unsigned payloads.
   * Payload is NEVER processed inline; only validate + enqueue happens here.
   */
  async handleWebhook(payload: unknown, signature: string): Promise<void> {
    await this.webhookService.handleWebhook(payload, signature);
  }
}
