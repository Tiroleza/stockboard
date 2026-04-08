import { Logger } from '@nestjs/common';
import { MarketplaceConnection } from '@prisma/client';

import { CircuitBreaker } from '../../circuit-breaker/circuit-breaker.interface';
import { MarketplaceAdapter } from '../../interfaces/marketplace-adapter.interface';
import {
  NormalizedFinancials,
  NormalizedOrder,
} from '../../interfaces/normalized-types';

/**
 * Abstract base class for marketplace adapters (ADR-002, ADR-005, ADR-012).
 *
 * Implements the common guard-and-record pattern that every adapter needs:
 *   1. Reject the call immediately if the circuit is OPEN.
 *   2. Delegate to the marketplace-specific implementation.
 *   3. Record success or failure on the circuit breaker.
 *   4. Log completion or error with structured fields.
 *
 * Subclasses only implement `doFetchOrders()` and `doFetchFinancials()` —
 * they never need to touch the circuit breaker directly.
 *
 * `refreshToken()` and `handleWebhook()` are fully marketplace-specific and
 * must be implemented by each subclass without a base wrapper (token refresh
 * does not interact with the data-path circuit and webhooks are synchronous
 * validation-only flows).
 */
export abstract class BaseAdapter implements MarketplaceAdapter {
  /** Marketplace identifier used in circuit breaker keys and log fields. */
  protected abstract readonly marketplace: string;

  /** Subclass-owned logger (keeps class name accurate in log output). */
  protected abstract readonly logger: Logger;

  constructor(protected readonly circuitBreaker: CircuitBreaker) {}

  // ── MarketplaceAdapter public surface ───────────────────────────────────────

  async fetchOrders(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedOrder[]> {
    this.guardCircuit(connection.tenantId);

    try {
      const result = await this.doFetchOrders(connection, since);
      this.circuitBreaker.recordSuccess(this.marketplace);

      this.logger.log({
        message: 'fetchOrders completed',
        marketplace: this.marketplace,
        tenantId: connection.tenantId,
        count: result.length,
        since: since?.toISOString() ?? 'full-resync',
      });

      return result;
    } catch (error) {
      this.circuitBreaker.recordFailure(this.marketplace);

      this.logger.error({
        message: 'fetchOrders failed',
        marketplace: this.marketplace,
        tenantId: connection.tenantId,
        error: (error as Error).message,
      });

      throw error;
    }
  }

  async fetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials> {
    this.guardCircuit(connection.tenantId);

    try {
      const result = await this.doFetchFinancials(connection, since);
      this.circuitBreaker.recordSuccess(this.marketplace);

      this.logger.log({
        message: 'fetchFinancials completed',
        marketplace: this.marketplace,
        tenantId: connection.tenantId,
        paymentsCount: result.payments.length,
        feesCount: result.fees.length,
        since: since?.toISOString() ?? 'full-resync',
      });

      return result;
    } catch (error) {
      this.circuitBreaker.recordFailure(this.marketplace);

      this.logger.error({
        message: 'fetchFinancials failed',
        marketplace: this.marketplace,
        tenantId: connection.tenantId,
        error: (error as Error).message,
      });

      throw error;
    }
  }

  /**
   * Delegated to each subclass — token refresh is marketplace-specific and
   * does not go through the data-path circuit breaker.
   */
  abstract refreshToken(connection: MarketplaceConnection): Promise<void>;

  /**
   * Delegated to each subclass — webhook handling is marketplace-specific
   * (different signature schemes, payload shapes, queue topics).
   */
  abstract handleWebhook(payload: unknown, signature: string): Promise<void>;

  // ── Abstract hooks for subclasses ───────────────────────────────────────────

  /**
   * Marketplace-specific order fetch logic.  Must return normalized orders
   * and never throw for an empty result — return [] instead.
   */
  protected abstract doFetchOrders(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedOrder[]>;

  /**
   * Marketplace-specific financials fetch logic.  Must return normalized
   * payments and fees; return empty arrays for unavailable data — never
   * fabricate values.
   */
  protected abstract doFetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials>;

  // ── Circuit state helpers ───────────────────────────────────────────────────

  /**
   * Returns true when the circuit is OPEN for this adapter's marketplace.
   * Callers (e.g. SyncProcessor) can check this before attempting any adapter
   * call to short-circuit an entire sync job with a single debug log instead
   * of generating per-method WARN noise (ADR-012).
   */
  isCircuitOpen(): boolean {
    return this.circuitBreaker.isOpen(this.marketplace);
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  /**
   * Throw immediately if the circuit is OPEN so that BullMQ processors can
   * route the job to the dead-letter queue instead of spinning (ADR-012).
   *
   * Log level is DEBUG (not WARN) because the SyncProcessor already emits a
   * single debug entry when it skips the whole job; per-method noise here
   * would only create duplicate log spam.
   */
  private guardCircuit(tenantId: string): void {
    if (this.circuitBreaker.isOpen(this.marketplace)) {
      this.logger.debug({
        message: 'Circuit breaker OPEN — call rejected',
        marketplace: this.marketplace,
        tenantId,
      });
      throw new Error(
        `Circuit breaker is OPEN for ${this.marketplace} — call rejected`,
      );
    }
  }
}
