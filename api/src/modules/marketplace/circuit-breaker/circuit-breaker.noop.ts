import { Injectable } from '@nestjs/common';
import { CircuitBreaker, CircuitState } from './circuit-breaker.interface';

export const CIRCUIT_BREAKER = 'CIRCUIT_BREAKER';

/**
 * No-op implementation used in tests where circuit breaking behaviour is
 * irrelevant to the test subject.  Always reports CLOSED and ignores all
 * failure/success signals.
 *
 * DO NOT use in production — use CircuitBreakerService instead.
 * See ADR-012 for circuit breaker requirements.
 */
@Injectable()
export class CircuitBreakerNoop implements CircuitBreaker {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  isOpen(_marketplace: string): boolean {
    return false;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  recordFailure(_marketplace: string): void {
    // no-op
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  recordSuccess(_marketplace: string): void {
    // no-op
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  getState(_marketplace: string): CircuitState {
    return CircuitState.CLOSED;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  reset(_marketplace: string): void {
    // no-op
  }
}
