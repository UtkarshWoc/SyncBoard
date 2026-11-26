import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('Health and Root endpoints with dependency warm-up', () => {
  const app = createApp({
    redisReady: async () => null,
  });

  it('GET / connects dependencies and returns service info with checks', async () => {
    const res = await request(app).get('/').expect(200);
    expect(res.body).toMatchObject({
      name: 'SyncBoard API',
      status: 'ok',
      version: '2.0.0',
      message: 'SyncBoard collaboration server is running',
      checks: {
        mongo: 'up',
        redis: 'not-configured',
      },
    });
    expect(typeof res.body.uptime).toBe('number');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api also connects dependencies and returns service info', async () => {
    const res = await request(app).get('/api').expect(200);
    expect(res.body).toMatchObject({
      name: 'SyncBoard API',
      status: 'ok',
      version: '2.0.0',
      checks: {
        mongo: 'up',
      },
    });
  });

  it('GET /health connects dependencies and returns liveness + checks', async () => {
    const res = await request(app).get('/health').expect(200);
    expect(res.body).toMatchObject({
      status: 'ok',
      checks: {
        mongo: 'up',
        redis: 'not-configured',
      },
    });
    expect(typeof res.body.uptime).toBe('number');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api/health returns liveness status with checks', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.checks.mongo).toBe('up');
    expect(typeof res.body.uptime).toBe('number');
  });

  it('GET /health/ready returns readiness check', async () => {
    const res = await request(app).get('/health/ready').expect(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.checks).toHaveProperty('mongo', 'up');
    expect(res.body.checks).toHaveProperty('redis', 'not-configured');
  });

  it('GET /api/health/ready returns readiness check', async () => {
    const res = await request(app).get('/api/health/ready').expect(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.checks).toHaveProperty('mongo', 'up');
  });

  it('returns 503 degraded when a required dependency fails', async () => {
    const failingApp = createApp({
      redisReady: async () => false,
    });
    const res = await request(failingApp).get('/health').expect(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.checks.redis).toBe('down');

    const rootRes = await request(failingApp).get('/').expect(503);
    expect(rootRes.body.status).toBe('degraded');
  });

  it('GET /favicon.ico returns 204 No Content', async () => {
    await request(app).get('/favicon.ico').expect(204);
  });
});
