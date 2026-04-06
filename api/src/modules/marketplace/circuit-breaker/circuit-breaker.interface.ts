export enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN',
}

/**
 * Circuit breaker contract for marketplace adapters (ADR-012, Rule 1).
 *
 * Implementations must track state per marketplace name across three phases:
 * - CLOSED: normal operation — calls pass through.
 * - OPEN: API is unreachable — calls are rejected immediately without hitting
 *   the upstream service.
 * - HALF_OPEN: recovery probe — a limited number of calls are allowed through
 *   to test whether the service has recovered.
 */
export interface CircuitBreaker {
  /** Returns true when calls to the given marketplace should be short-circuited. */
  isOpen(marketplace: string): boolean;

  /** Record a failed call. If failures reach the threshold, transition to OPEN. */
  recordFailure(marketplace: string): void;

  /** Record a successful call. Resets failure count; transitions HALF_OPEN → CLOSED. */
  recordSuccess(marketplace: string): void;

  /** Return the current circuit state for a marketplace (default CLOSED). */
  getState(marketplace: string): CircuitState;

  /** Clear all tracked state for a marketplace, resetting it to CLOSED. */
  reset(marketplace: string): void;
}
