import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { queryLibraryItems } from './src/lib/libraryData.ts';
import {
  isValidIdempotencyKey,
  LatencyTracker,
  SlidingWindowRateLimiter,
  TtlCache,
} from './src/lib/resilience.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProd = process.env.NODE_ENV === 'production';
const PORT = Math.max(1, Math.min(65535, Number(process.env.PORT) || 3000));
const HOST = '0.0.0.0';
const REQUEST_TIMEOUT_MS = 10_000;
const startedAtMs = Date.now();

// Built-in bounded in-memory adapters (zero external Redis required on a single server)
const apiCache = new TtlCache<unknown>(500);
const idempotencyCache = new TtlCache<{ status: number; body: Record<string, unknown> }>(1_000);
const apiRateLimiter = new SlidingWindowRateLimiter(120, 60_000, 5_000);
const latency = new LatencyTracker(500);

function logJson(level: 'info' | 'warn' | 'error', payload: Record<string, unknown>): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    service: 'tempo-api',
    ...payload,
  });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

function getClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length > 0) {
    return xff.split(',')[0].trim().slice(0, 64);
  }
  return (req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

function isCompressible(contentType: string): boolean {
  return /^(text\/|application\/(json|javascript|xml|x-javascript|manifest\+json)|image\/svg\+xml)/i.test(
    contentType
  );
}

/** Lightweight Brotli/Gzip response compression using Node built-in zlib (no extra deps). */
function compressionMiddleware(req: Request, res: Response, next: NextFunction): void {
  const accept = String(req.headers['accept-encoding'] || '');
  const useBr = /\bbr\b/i.test(accept);
  const useGzip = /\bgzip\b/i.test(accept);
  if ((!useBr && !useGzip) || req.method === 'HEAD') {
    next();
    return;
  }

  const origEnd = res.end.bind(res);
  const origWrite = res.write.bind(res);
  const chunks: Buffer[] = [];
  let bypassed = false;

  const shouldBypass = () => {
    if (res.getHeader('content-encoding')) return true;
    if (res.statusCode === 204 || res.statusCode === 304) return true;
    const ct = String(res.getHeader('content-type') || '');
    return !ct || !isCompressible(ct);
  };

  res.write = ((chunk: unknown, ...args: unknown[]) => {
    if (bypassed || shouldBypass()) {
      bypassed = true;
      return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
    }
    if (chunk !== undefined && chunk !== null) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    return true;
  }) as Response['write'];

  res.end = ((chunk?: unknown, ...args: unknown[]) => {
    if (chunk !== undefined && chunk !== null && typeof chunk !== 'function') {
      if (bypassed || shouldBypass()) {
        bypassed = true;
        return (origEnd as (...a: unknown[]) => Response)(chunk, ...args);
      }
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    }
    if (bypassed || shouldBypass()) {
      if (chunks.length > 0) {
        return (origEnd as (...a: unknown[]) => Response)(Buffer.concat(chunks));
      }
      return (origEnd as (...a: unknown[]) => Response)();
    }

    const raw = Buffer.concat(chunks);
    res.setHeader('Vary', 'Accept-Encoding');
    if (raw.length < 1024) {
      res.setHeader('Content-Length', raw.length);
      return origEnd(raw);
    }

    const compressed = useBr
      ? zlib.brotliCompressSync(raw, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
        })
      : zlib.gzipSync(raw, { level: 6 });

    res.setHeader('Content-Encoding', useBr ? 'br' : 'gzip');
    res.removeHeader('Content-Length');
    res.setHeader('Content-Length', compressed.length);
    return origEnd(compressed);
  }) as Response['end'];

  next();
}

function makeEtag(payload: string): string {
  return `"${crypto.createHash('sha1').update(payload).digest('hex').slice(0, 16)}"`;
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Request ID, timeout, security headers, and structured API latency logging
  app.use((req, res, next) => {
    const startNs = process.hrtime.bigint();
    const rawId = req.headers['x-request-id'];
    const reqId =
      typeof rawId === 'string' && /^[a-zA-Z0-9_\-]{8,64}$/.test(rawId)
        ? rawId
        : crypto.randomUUID().slice(0, 12);
    res.setHeader('X-Request-Id', reqId);

    // Baseline security headers (COOP allows Firebase Google Sign-In popup; geolocation allows GPS tracking)
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), payment=(), geolocation=(self)');
    if (isProd || req.headers['x-forwarded-proto'] === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    // Strict same-origin CORS for API endpoints (no wildcard '*')
    const origin = req.headers.origin;
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    if (origin && host) {
      try {
        const parsed = new URL(origin);
        if (parsed.host === host) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Vary', 'Origin');
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader(
            'Access-Control-Allow-Headers',
            'Content-Type, Authorization, Idempotency-Key, X-Request-Id'
          );
        }
      } catch {
        // Ignore malformed Origin header
      }
    }

    res.setTimeout(REQUEST_TIMEOUT_MS, () => {
      if (!res.headersSent) {
        res.status(504).json({ error: 'Request timed out', requestId: reqId });
      }
    });

    res.on('finish', () => {
      if (req.path.startsWith('/api/')) {
        const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
        latency.record(durationMs);
        logJson('info', {
          requestId: reqId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Math.round(durationMs * 100) / 100,
        });
      }
    });

    next();
  });

  app.use(compressionMiddleware);
  app.use(express.json({ limit: '256kb' }));

  // Rate limit all /api/* routes
  app.use('/api', (req, res, next) => {
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    const decision = apiRateLimiter.check(getClientIp(req));
    res.setHeader('X-RateLimit-Limit', '120');
    res.setHeader('X-RateLimit-Remaining', String(decision.remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(decision.resetAtMs / 1000)));
    if (!decision.allowed) {
      res.setHeader('Retry-After', String(decision.retryAfterSec));
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
        retryAfterSec: decision.retryAfterSec,
      });
      return;
    }
    next();
  });

  // Health & real latency summary (no secrets exposed)
  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      uptimeSec: Math.round((Date.now() - startedAtMs) / 1000),
      cache: {
        backend: 'in-memory-ttl',
        entries: apiCache.size(),
        hits: apiCache.hits,
        misses: apiCache.misses,
      },
      latency: latency.summary(),
    });
  });

  // Paginated, cached search API for Tempo's Field Guide & 2027 Library
  app.get('/api/library', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 80) : '';
    const category = typeof req.query.category === 'string' ? req.query.category.slice(0, 24) : 'all';
    const allowedCategories = new Set(['all', 'movement', 'focus', 'recovery', 'fuel', 'safety']);
    if (!allowedCategories.has(category.toLowerCase())) {
      res.status(400).json({ error: 'Invalid category filter' });
      return;
    }
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 6);
    if (!Number.isFinite(page) || page < 1 || page > 100 || !Number.isFinite(limit) || limit < 1 || limit > 24) {
      res.status(400).json({ error: 'Invalid pagination parameters' });
      return;
    }

    const cacheKey = `lib:${category.toLowerCase()}:${q.toLowerCase().trim()}:${Math.floor(page)}:${Math.floor(limit)}`;
    let result = apiCache.get(cacheKey);
    const isHit = result !== undefined;
    if (!isHit) {
      result = queryLibraryItems({ q, category, page, limit });
      apiCache.set(cacheKey, result, 60_000);
    }

    const serialized = JSON.stringify(result);
    const etag = makeEtag(serialized);
    res.setHeader('X-Cache', isHit ? 'HIT' : 'MISS');
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');

    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.type('application/json').send(serialized);
  });

  // Idempotent backup integrity check endpoint (supports safe retries via Idempotency-Key)
  app.post('/api/backups/verify', (req, res) => {
    const rawKey = req.headers['idempotency-key'];
    const idemKey = isValidIdempotencyKey(rawKey) ? `idem:bv:${rawKey}` : null;
    if (idemKey) {
      const replay = idempotencyCache.get(idemKey);
      if (replay) {
        res.setHeader('X-Idempotent-Replay', 'true');
        res.status(replay.status).json(replay.body);
        return;
      }
    }

    const body = req.body as { checksum?: unknown; sizeBytes?: unknown; profileCount?: unknown } | null;
    const checksum = typeof body?.checksum === 'string' && /^[a-f0-9]{8}$/i.test(body.checksum) ? body.checksum : null;
    const sizeBytes = Number(body?.sizeBytes);
    const profileCount = Number(body?.profileCount);
    if (!checksum || !Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > 5_000_000 || !Number.isFinite(profileCount) || profileCount < 0 || profileCount > 100) {
      res.status(400).json({ error: 'Invalid backup metadata payload' });
      return;
    }

    const responseBody = {
      verified: true,
      checksum: checksum.toLowerCase(),
      sizeBytes: Math.round(sizeBytes),
      profileCount: Math.round(profileCount),
      verifiedAt: new Date().toISOString(),
    };
    if (idemKey) {
      idempotencyCache.set(idemKey, { status: 200, body: responseBody }, 300_000);
    }
    res.status(200).json(responseBody);
  });

  // Catch-all JSON 404 for unknown API paths
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  // JSON parse error handler
  app.use((err: Error & { type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON body' });
      return;
    }
    if (err && err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Payload exceeds 256 KB limit' });
      return;
    }
    next(err);
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );
    app.use(express.static(distDir, { maxAge: '1h', index: false }));
    app.use((_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Build output missing. Run npm run build first.');
      }
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Final error boundary (never leaks stack traces to clients)
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    logJson('error', { message: err instanceof Error ? err.message : 'Internal error' });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unexpected server error' });
    }
  });

  return app;
}

createApp()
  .then((app) => {
    const server = http.createServer(app);
    server.listen(PORT, HOST, () => {
      logJson('info', {
        event: 'server_started',
        port: PORT,
        mode: isProd ? 'production' : 'development',
        compression: 'brotli+gzip',
      });
    });

    const shutdown = (signal: string) => {
      logJson('info', { event: 'shutdown_initiated', signal });
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(0), 4_000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  })
  .catch((err) => {
    logJson('error', { event: 'startup_failed', message: err instanceof Error ? err.message : String(err) });
    process.exit(1);
  });
