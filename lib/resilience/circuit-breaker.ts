// lib/resilience/circuit-breaker.ts — Lightweight CLOSED / OPEN / HALF_OPEN circuit breaker

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number;
  cooldownMs?: number;
}

export interface CircuitSnapshot {
  name: string;
  state: CircuitState;
  failures: number;
  openedAt: number | null;
}

export class CircuitOpenError extends Error {
  readonly circuitName: string;
  constructor(name: string) {
    super(`Circuit breaker "${name}" is OPEN — failing fast to protect upstream service.`);
    this.name = 'CircuitOpenError';
    this.circuitName = name;
  }
}

export class CircuitBreaker {
  readonly name: string;
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private openedAt: number | null = null;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.failureThreshold = options.failureThreshold ?? 3;
    this.cooldownMs = options.cooldownMs ?? 30_000;
  }

  getSnapshot(): CircuitSnapshot {
    if (this.state === 'OPEN' && this.openedAt !== null && Date.now() - this.openedAt >= this.cooldownMs) {
      this.state = 'HALF_OPEN';
    }
    return {
      name: this.name,
      state: this.state,
      failures: this.failures,
      openedAt: this.openedAt,
    };
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const snap = this.getSnapshot();
    if (snap.state === 'OPEN') {
      throw new CircuitOpenError(this.name);
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  private onSuccess(): void {
    this.failures = 0;
    this.state = 'CLOSED';
    this.openedAt = null;
  }

  private onFailure(): void {
    this.failures += 1;
    if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAt = Date.now();
    }
  }

  reset(): void {
    this.failures = 0;
    this.state = 'CLOSED';
    this.openedAt = null;
  }
}

export const scraperCircuitBreaker = new CircuitBreaker({
  name: 'scraper-backend',
  failureThreshold: 3,
  cooldownMs: 30_000,
});
