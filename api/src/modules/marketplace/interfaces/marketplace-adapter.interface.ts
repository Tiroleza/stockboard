import { MarketplaceConnection } from '@prisma/client';
import { NormalizedFinancials, NormalizedOrder } from './normalized-types';

/**
 * Contract that every marketplace adapter must implement (ADR-002, ADR-005).
 *
 * Rules enforced by this interface:
 * - Raw marketplace API responses must never escape the adapter module.
 * - All data returned is already normalized into the internal model.
 * - Token refresh must be preemptive (called before expiry), not reactive.
 * - Webhooks must be validated (signature check) and enqueued asynchronously;
 *   the handleWebhook method itself does not process the payload — it only
 *   validates and enqueues, returning as fast as possible.
 */
export interface MarketplaceAdapter {
  /**
   * Fetch orders changed since `since` (incremental) or all orders (full resync when omitted).
   * Returns an empty array when no orders match — never throws for empty result sets.
   */
  fetchOrders(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedOrder[]>;

  /**
   * Fetch financial data (payments and fees) changed since `since`.
   * For marketplaces that do not provide certain financial data natively,
   * return empty arrays for the unavailable collections — never fabricate data.
   */
  fetchFinancials(
    connection: MarketplaceConnection,
    since?: Date,
  ): Promise<NormalizedFinancials>;

  /**
   * Refresh the OAuth access token for the given connection.
   * Must update the connection record in the database with the new token and expiry.
   * Called preemptively before token expiration, not after a 401 failure.
   */
  refreshToken(connection: MarketplaceConnection): Promise<void>;

  /**
   * Validate the webhook signature and enqueue the payload for async processing.
   * Must reject (throw) if the signature is invalid — never silently accept unsigned payloads.
   * Must not perform any synchronous business logic — only validate + enqueue.
   */
  handleWebhook(payload: unknown, signature: string): Promise<void>;
}
