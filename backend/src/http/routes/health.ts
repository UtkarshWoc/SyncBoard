import { Router } from 'express';
import { env } from '../../config/env.js';
import { pingDB } from '../../config/db.js';
import { safeEqual } from '../../lib/crypto.js';
import { registry } from '../../lib/metrics.js';

export interface HealthDeps {
  /** Returns null when Redis isn't configured. */
  redisReady?: () => Promise<boolean | null>;
}

async function checkServices(deps: HealthDeps) {
  const [db, redis] = await Promise.all([pingDB(), deps.redisReady?.() ?? Promise.resolve(null)]);
  const ready = db && redis !== false;
  return {
    ready,
    checks: {
      mongo: db ? ('up' as const) : ('down' as const),
      redis: redis === null ? ('not-configured' as const) : redis ? ('up' as const) : ('down' as const),
    },
  };
}

export function healthRouter(deps: HealthDeps = {}) {
  const router = Router();

  /** Root endpoint: friendly service status with connected dependencies. */
  router.get('/', async (_req, res) => {
    const { ready, checks } = await checkServices(deps);
    res.status(ready ? 200 : 503).json({
      name: 'SyncBoard API',
      status: ready ? 'ok' : 'degraded',
      version: '2.0.0',
      message: 'SyncBoard collaboration server is running',
      checks,
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  /** Liveness & dependency warm-up probe. */
  router.get('/health', async (_req, res) => {
    const { ready, checks } = await checkServices(deps);
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'degraded',
      uptime: Math.round(process.uptime()),
      checks,
      timestamp: new Date().toISOString(),
    });
  });

  /** Readiness: dependencies are reachable. Load balancers should route on this. */
  router.get('/health/ready', async (_req, res) => {
    const { ready, checks } = await checkServices(deps);
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'unavailable',
      checks,
    });
  });

  /** Suppress browser 404s when visiting the API root directly. */
  router.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  return router;
}

/** Prometheus scrape endpoint. Requires METRICS_TOKEN; open only outside production. */
export function metricsRouter() {
  const router = Router();
  router.get('/metrics', async (req, res) => {
    if (env.METRICS_TOKEN) {
      const header = req.get('authorization') ?? '';
      if (!safeEqual(header, `Bearer ${env.METRICS_TOKEN}`)) {
        res.status(401).end();
        return;
      }
    } else if (env.isProd) {
      res.status(404).end();
      return;
    }
    res.set('Content-Type', registry.contentType).send(await registry.metrics());
  });
  return router;
}
