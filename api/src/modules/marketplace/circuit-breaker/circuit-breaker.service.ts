import { Injectable, Logger } from '@nestjs/common';
import { CircuitBreaker, CircuitState } from './circuit-breaker.interface';

/**
 * Internal per-marketplace circuit state record.
 */
interface CircuitData {
  state: CircuitState;
  /** Consecutive failure count in the current CLOSED window. */
  failures: number;
  /** Unix ms timestamp of the most recent failure. */
  lastFailureTime: number;
  /** Successful probe calls allowed while in HALF_OPEN state. */
  halfOpenCalls: number;
}

/**
 * Real in-process circuit breaker implementation (ADR-012, Rule 1).
 *
 * State machine per marketplace:
 *
 *   CLOSED ──(failures >= threshold)──▶ OPEN
 *   OPEN   ──(resetTimeoutMs elapsed)──▶ HALF_OPEN
 *   HALF_OPEN ──(recordSuccess)────────▶ CLOSED
 *   HALF_OPEN ──(recordFailure)────────▶ OPEN
 *
 * Default thresholds (ADR-012):
 *   - failureThreshold  = 5   consecutive failures → OPEN
 *   - resetTimeoutMs    = 60 000 ms (60 s) → HALF_OPEN probe
 *   - halfOpenMaxCalls  = 3   successful probes to close circuit
 */
@Injectable()
export class CircuitBreakerService implements CircuitBreaker {
  private readonly logger = new Logger(CircuitBreakerService.name);

  private readonly failureThreshold = 5;
  private readonly resetTimeoutMs = 60_000;
  private readonly halfOpenMaxCalls = 3;

  private readonly circuits = new Map<string, CircuitData>();

  // ── Public interface ────────────────────────────────────────────────────────

  /**
   * Returns true when the circuit is OPEN and the reset timeout has not yet
   * elapsed.  Automatically transitions OPEN → HALF_OPEN once the timeout
   * passes and returns false so the next call acts as a probe.
   */
  isOpen(marketplace: string): boolean {
    const data = this.getOrInit(marketplace);

    if (data.state === CircuitState.CLOSED) {
      return false;
    }

    if (data.state === CircuitState.OPEN) {
      const elapsed = Date.now() - data.lastFailureTime;
      if (elapsed >= this.resetTimeoutMs) {
        // Timeout elapsed — allow a single probe through.
        this.transitionTo(marketplace, data, CircuitState.HALF_OPEN);
        return false;
      }
      return true;
    }

    // HALF_OPEN: allow calls up to halfOpenMaxCalls limit.
    if (data.state === CircuitState.HALF_OPEN) {
      return data.halfOpenCalls >= this.halfOpenMaxCalls;
    }

    return false;
  }

  /**
   * Record a failed call for the given marketplace.
   *
   * CLOSED    → increments counter; transitions to OPEN when threshold reached.
   * HALF_OPEN → immediately re-opens the circuit (probe failed).
   * OPEN      → no-op; lastFailureTime must NOT be refreshed, otherwise the
   *             reset timeout in isOpen() never elapses and the circuit stays
   *             permanently OPEN.
   */
  recordFailure(marketplace: string): void {
    const data = this.getOrInit(marketplace);

    if (data.state === CircuitState.HALF_OPEN) {
      data.lastFailureTime = Date.now();
      this.transitionTo(marketplace, data, CircuitState.OPEN);
      return;
    }

    if (data.state === CircuitState.OPEN) {
      // Already open — do NOT refresh lastFailureTime, otherwise the reset
      // timeout never elapses and the circuit gets stuck permanently OPEN.
      return;
    }

    // CLOSED: increment failure counter.
    data.lastFailureTime = Date.now();
    data.failures += 1;

    if (data.failures >= this.failureThreshold) {
      this.transitionTo(marketplace, data, CircuitState.OPEN);
    }
  }

  /**
   * Record a successful call for the given marketplace.
   *
   * HALF_OPEN → increments probe counter; transitions to CLOSED when
   *             halfOpenMaxCalls successful probes have been recorded.
   * CLOSED    → resets failure counter (keeps CLOSED).
   * OPEN      → no-op (should not happen in practice; isOpen() must be called first).
   */
  recordSuccess(marketplace: string): void {
    const data = this.getOrInit(marketplace);

    if (data.state === CircuitState.HALF_OPEN) {
      data.halfOpenCalls += 1;
      if (data.halfOpenCalls >= this.halfOpenMaxCalls) {
        this.transitionTo(marketplace, data, CircuitState.CLOSED);
      }
      return;
    }

    if (data.state === CircuitState.CLOSED) {
      // Reset the failure counter on any success.
      data.failures = 0;
    }
  }

  /**
   * Return the current state for the marketplace.
   * Marketplaces that have never been touched default to CLOSED.
   */
  getState(marketplace: string): CircuitState {
    return this.getOrInit(marketplace).state;
  }

  /**
   * Remove all tracked state for a marketplace, effectively resetting it to
   * CLOSED.  Useful for testing and manual recovery flows.
   */
  reset(marketplace: string): void {
    this.circuits.delete(marketplace);
    this.logger.log({
      message: 'Circuit breaker reset',
      marketplace,
      module: 'CircuitBreakerService',
    });
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  private getOrInit(marketplace: string): CircuitData {
    if (!this.circuits.has(marketplace)) {
      this.circuits.set(marketplace, {
        state: CircuitState.CLOSED,
        failures: 0,
        lastFailureTime: 0,
        halfOpenCalls: 0,
      });
    }
    // Non-null assertion is safe — we just guaranteed existence above.
    return this.circuits.get(marketplace)!;
  }

  private transitionTo(
    marketplace: string,
    data: CircuitData,
    newState: CircuitState,
  ): void {
    const previousState = data.state;

    data.state = newState;

    // Reset counters that belong to the previous state.
    if (newState === CircuitState.OPEN) {
      data.halfOpenCalls = 0;
    } else if (newState === CircuitState.HALF_OPEN) {
      data.halfOpenCalls = 0;
    } else if (newState === CircuitState.CLOSED) {
      data.failures = 0;
      data.halfOpenCalls = 0;
    }

    this.logger.warn({
      message: 'Circuit breaker state transition',
      marketplace,
      from: previousState,
      to: newState,
      module: 'CircuitBreakerService',
    });
  }
}
