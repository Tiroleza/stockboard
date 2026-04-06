import { Logger } from '@nestjs/common';

/**
 * Abstract base class for marketplace OAuth auth services (ADR-005, ADR-013).
 *
 * Provides shared constants and utility methods that are identical across all
 * marketplace auth implementations:
 *
 * - `isNearExpiry()` — determines whether a token should be preemptively
 *   refreshed (ADR-005 rule 6: refresh must happen before expiry, not after
 *   a 401 failure).
 *
 * - `computeCacheTtl()` — derives a safe Redis TTL from a token's expiresAt
 *   timestamp, subtracting a safety margin so a cached token is never
 *   returned after it has expired (ADR-004: every Redis key must have a TTL).
 *
 * Subclasses are responsible for the marketplace-specific OAuth flow
 * (`connect`, `disconnect`, `getValidToken`, `refreshToken`) and for
 * persisting tokens AES-256-GCM encrypted (ADR-013).
 *
 * The logger and marketplace name are subclass concerns so that log output
 * correctly identifies the originating service class.
 */
export abstract class BaseAuthService {
  protected abstract readonly logger: Logger;
  protected abstract readonly marketplace: string;

  /**
   * Number of seconds before token expiry at which a preemptive refresh is
   * triggered.  Five minutes gives enough runway to complete the refresh HTTP
   * round-trip before the token expires (ADR-005, rule 6).
   */
  protected readonly PREEMPTIVE_REFRESH_THRESHOLD_SECONDS = 300;

  /**
   * Cache safety margin (seconds) subtracted from the token lifetime when
   * computing the Redis TTL.  Ensures the cached plaintext token is evicted
   * before it could be used after expiry (ADR-004).
   */
  protected readonly CACHE_SAFETY_MARGIN_SECONDS = 300;

  // ── Shared utility methods ──────────────────────────────────────────────────

  /**
   * Returns true when the token will expire within the preemptive refresh
   * window.  A null/undefined expiresAt is treated as already expired —
   * always refresh in that case.
   */
  protected isNearExpiry(expiresAt: Date | null | undefined): boolean {
    if (!expiresAt) return true;
    const secondsUntilExpiry = (expiresAt.getTime() - Date.now()) / 1000;
    return secondsUntilExpiry < this.PREEMPTIVE_REFRESH_THRESHOLD_SECONDS;
  }

  /**
   * Compute a safe Redis TTL (seconds) from a token's expiry timestamp.
   *
   * Subtracts `CACHE_SAFETY_MARGIN_SECONDS` so the cached token is always
   * evicted before it expires.  Returns 0 when the token is already expired
   * or within the safety margin — callers must skip caching in that case.
   */
  protected computeCacheTtl(expiresAt: Date | null | undefined): number {
    if (!expiresAt) return 0;
    const secondsUntilExpiry = Math.floor(
      (expiresAt.getTime() - Date.now()) / 1000,
    );
    return Math.max(0, secondsUntilExpiry - this.CACHE_SAFETY_MARGIN_SECONDS);
  }

  /**
   * Compute a safe Redis TTL (seconds) from a token lifetime in seconds
   * (as returned directly by marketplace token endpoints).
   *
   * Convenience overload for callers that have `expires_in` before they
   * construct the `expiresAt` Date.
   */
  protected computeCacheTtlFromExpiresIn(expiresInSeconds: number): number {
    return Math.max(0, expiresInSeconds - this.CACHE_SAFETY_MARGIN_SECONDS);
  }
}
