/**
 * Pure, dependency-free resilience, caching, rate-limiting, idempotency,
 * and latency-percentile utilities shared by Tempo's server and client.
 */

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/** Bounded LRU-ish TTL cache (in-memory adapter; drop-in interface for Redis). */
export class TtlCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;
  hits = 0;
  misses = 0;

  constructor(maxEntries = 500) {
    this.maxEntries = Math.max(1, maxEntries);
  }

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      this.misses++;
      return undefined;
    }
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      this.misses++;
      return undefined;
    }
    // Refresh insertion order for LRU eviction
    this.store.delete(key);
    this.store.set(key, entry);
    this.hits++;
    return entry.value;
  }

  set(key: string, value: T, ttlMs = 30_000, now = Date.now()): void {
    if (this.store.has(key)) this.store.delete(key);
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
    this.store.set(key, { value, expiresAt: now + Math.max(100, ttlMs) });
  }

  invalidatePrefix(prefix: string): number {
    let removed = 0;
    for (const k of this.store.keys()) {
      if (k.startsWith(prefix)) {
        this.store.delete(k);
        removed++;
      }
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
  }

  size(): number {
    return this.store.size;
  }
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  resetAtMs: number;
  retryAfterSec: number;
}

/** Sliding-window in-memory rate limiter (bounded map to prevent memory leaks). */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();
  private readonly windowMs: number;
  private readonly maxRequests: number;
  private readonly maxKeys: number;

  constructor(maxRequests = 120, windowMs = 60_000, maxKeys = 5_000) {
    this.maxRequests = Math.max(1, maxRequests);
    this.windowMs = Math.max(1_000, windowMs);
    this.maxKeys = Math.max(50, maxKeys);
  }

  check(key: string, now = Date.now()): RateLimitDecision {
    const cutoff = now - this.windowMs;
    const prev = this.buckets.get(key) || [];
    const active = prev.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? now;
      const resetAtMs = oldest + this.windowMs;
      this.buckets.set(key, active);
      return {
        allowed: false,
        remaining: 0,
        resetAtMs,
        retryAfterSec: Math.max(1, Math.ceil((resetAtMs - now) / 1000)),
      };
    }

    active.push(now);
    if (this.buckets.has(key)) this.buckets.delete(key);
    while (this.buckets.size >= this.maxKeys) {
      const firstKey = this.buckets.keys().next().value;
      if (firstKey === undefined) break;
      this.buckets.delete(firstKey);
    }
    this.buckets.set(key, active);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      resetAtMs: now + this.windowMs,
      retryAfterSec: 0,
    };
  }
}

export type CircuitState = 'closed' | 'open' | 'half-open';

/** Lightweight circuit breaker for protecting external calls when Tempo scales out. */
export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures = 0;
  private openedAt = 0;
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;

  constructor(failureThreshold = 5, cooldownMs = 15_000) {
    this.failureThreshold = Math.max(1, failureThreshold);
    this.cooldownMs = Math.max(500, cooldownMs);
  }

  getState(now = Date.now()): CircuitState {
    if (this.state === 'open' && now - this.openedAt >= this.cooldownMs) {
      this.state = 'half-open';
    }
    return this.state;
  }

  async exec<T>(fn: () => Promise<T>, now = Date.now()): Promise<T> {
    const cur = this.getState(now);
    if (cur === 'open') {
      throw new Error('Circuit breaker is open — service temporarily paused');
    }
    try {
      const res = await fn();
      this.failures = 0;
      this.state = 'closed';
      return res;
    } catch (err) {
      this.failures++;
      if (cur === 'half-open' || this.failures >= this.failureThreshold) {
        this.state = 'open';
        this.openedAt = now;
      }
      throw err;
    }
  }
}

/** Rolling latency sampler for real p50/p95/p99 reporting. */
export class LatencyTracker {
  private readonly samples: number[] = [];
  private readonly maxSamples: number;

  constructor(maxSamples = 500) {
    this.maxSamples = Math.max(20, maxSamples);
  }

  record(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) return;
    this.samples.push(ms);
    if (this.samples.length > this.maxSamples) {
      this.samples.splice(0, this.samples.length - this.maxSamples);
    }
  }

  summary(): { count: number; p50Ms: number; p95Ms: number; p99Ms: number } {
    const n = this.samples.length;
    if (n === 0) return { count: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0 };
    const sorted = [...this.samples].sort((a, b) => a - b);
    const pick = (p: number) =>
      Math.round(sorted[Math.min(n - 1, Math.max(0, Math.ceil((p / 100) * n) - 1))] * 100) / 100;
    return { count: n, p50Ms: pick(50), p95Ms: pick(95), p99Ms: pick(99) };
  }
}

/** Pure timeout wrapper using AbortSignal-compatible promises. */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 8_000,
  label = 'Operation'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Validates an Idempotency-Key header (safe ASCII, 8..128 chars). */
export function isValidIdempotencyKey(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-zA-Z0-9_\-:.]{8,128}$/.test(raw);
}
