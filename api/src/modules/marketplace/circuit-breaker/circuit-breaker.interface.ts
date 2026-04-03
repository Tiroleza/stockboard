export interface CircuitBreaker {
  isOpen(marketplace: string): boolean;
  recordFailure(marketplace: string): void;
  recordSuccess(marketplace: string): void;
}
