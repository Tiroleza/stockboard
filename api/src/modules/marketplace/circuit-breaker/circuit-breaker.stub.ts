import { Injectable } from '@nestjs/common';
import { CircuitBreaker } from './circuit-breaker.interface';

export const CIRCUIT_BREAKER = 'CIRCUIT_BREAKER';

/**
 * No-op stub used during development.
 * Replace with a real implementation (e.g., opossum) before production.
 * See ADR-012 for circuit breaker requirements.
 */
@Injectable()
export class CircuitBreakerStub implements CircuitBreaker {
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
}
