import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CircuitBreaker,
  isValidIdempotencyKey,
  LatencyTracker,
  SlidingWindowRateLimiter,
  TtlCache,
  withTimeout,
} from './resilience.ts';
import { queryLibraryItems } from './libraryData.ts';

test('TtlCache caches values, expires by TTL, and invalidates by prefix', () => {
  const cache = new TtlCache<string>(3);
  cache.set('user:1', 'alice', 1000, 100);
  cache.set('user:2', 'bob', 1000, 100);
  cache.set('lib:1', 'squat', 1000, 100);

  assert.equal(cache.get('user:1', 500), 'alice');
  assert.equal(cache.get('user:1', 1200), undefined);

  cache.set('user:3', 'carol', 1000, 1200);
  cache.set('user:4', 'dave', 1000, 1200);
  assert.equal(cache.size(), 3);
  assert.equal(cache.invalidatePrefix('user:'), 2);
});

test('SlidingWindowRateLimiter enforces limit and recovers after window passes', () => {
  const limiter = new SlidingWindowRateLimiter(3, 10_000);
  assert.equal(limiter.check('ip1', 0).allowed, true);
  assert.equal(limiter.check('ip1', 1_000).allowed, true);
  assert.equal(limiter.check('ip1', 2_000).allowed, true);
  const blocked = limiter.check('ip1', 3_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  assert.equal(limiter.check('ip1', 11_000).allowed, true);
});

test('CircuitBreaker opens on consecutive failures and recovers via half-open', async () => {
  const cb = new CircuitBreaker(2, 5_000);
  await assert.rejects(() => cb.exec(async () => { throw new Error('boom'); }, 0));
  await assert.rejects(() => cb.exec(async () => { throw new Error('boom'); }, 100));
  assert.equal(cb.getState(200), 'open');
  await assert.rejects(() => cb.exec(async () => 'ok', 200), /open/);

  assert.equal(cb.getState(5_200), 'half-open');
  const recovered = await cb.exec(async () => 'healthy', 5_200);
  assert.equal(recovered, 'healthy');
  assert.equal(cb.getState(5_201), 'closed');
});

test('LatencyTracker, withTimeout, and isValidIdempotencyKey behave accurately', async () => {
  const tracker = new LatencyTracker(50);
  for (let i = 1; i <= 20; i++) tracker.record(i * 5);
  const s = tracker.summary();
  assert.equal(s.count, 20);
  assert.equal(s.p50Ms, 50);
  assert.equal(s.p95Ms, 95);

  await assert.rejects(
    () => withTimeout(new Promise((r) => setTimeout(r, 150)), 20, 'SlowTask'),
    /timed out/
  );
  assert.equal(isValidIdempotencyKey('req-12345678-abc'), true);
  assert.equal(isValidIdempotencyKey('bad key!'), false);
});

test('queryLibraryItems paginates and filters cleanly', () => {
  const p1 = queryLibraryItems({ category: 'focus', page: 1, limit: 2 });
  assert.equal(p1.items.length, 2);
  assert.equal(p1.hasMore, true);
  const search = queryLibraryItems({ q: 'pomodoro', page: 1, limit: 6 });
  assert.ok(search.items.some((i) => i.id === 'focus-pomodoro'));
});
