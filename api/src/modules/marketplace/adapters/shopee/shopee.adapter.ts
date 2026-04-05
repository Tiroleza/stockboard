import { Injectable, Inject, Logger } from '@nestjs/common';
import { MarketplaceConnection } from '@prisma/client';

import { MarketplaceAdapter } from '../../interfaces/marketplace-adapter.interface';
import {
  NormalizedFinancials,
  NormalizedOrder,
} from '../../interfaces/normalized-types';
import { CircuitBreaker } from '../../circuit-breaker/circuit-breaker.interface';
import { CIRCUIT_BREAKER } from '../../circuit-breaker/circuit-breaker.stub';
import { ShopeeAuthService } from './shopee.auth.service';
import { ShopeeFinancialsService } from './shopee.financials.service';
import { ShopeeOrdersService } from './shopee.orders.service';
import { ShopeeWebhookService } from './shopee.webhook.service';

const MARKETPLACE_NAME = 'SHOPEE';

/**
 * Facade that implements the common MarketplaceAdapter contract for Shopee.
 *
 * ADR-002: All marketplace-specific logic is encapsulated inside this NestJS
 * module — no raw Shopee types may cross module boundaries.
 * ADR-005: Delegates to sub-services; circuit breaker checked before every
 * external call; token refresh is preemptive (handled inside the auth service).
 * ADR-012: Circuit breaker state tracked per marketplace name; success/failure
 * recorded after every adapter call.
 */
@Injectable()
export class ShopeeAdapter implements MarketplaceAdapter {
  private readonly logger = new Logger(ShopeeAdapter.name);

  constructor(
    private readonly authService: ShopeeAuthService,
    private readonly ordersService: ShopeeOrdersService,
    private readonly financialsService: ShopeeFinancialsService,
    private readonly webhookService: ShopeeWebhookService,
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
        module: 'ShopeeAdapter',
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
        module: 'ShopeeAdapter',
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
        module: 'ShopeeAdapter',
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
   * ADR-005: returns empty collections when Shopee escrow API is unavailable —
   * never fabricates data.
   */
  async fetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials> {
    if (this.circuitBreaker.isOpen(MARKETPLACE_NAME)) {
      this.logger.warn({
        message: 'Circuit breaker OPEN — fetchFinancials skipped',
        module: 'ShopeeAdapter',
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
        module: 'ShopeeAdapter',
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
        module: 'ShopeeAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
        error: (err as Error).message,
      });

      throw err;
    }
  }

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
        module: 'ShopeeAdapter',
        marketplace: MARKETPLACE_NAME,
        tenantId: connection.tenantId,
      });
    } catch (err) {
      this.logger.error({
        message: 'Token refresh failed — alert required (ADR-005)',
        module: 'ShopeeAdapter',
        marketplace: MARKETPLACE_NAME,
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
