import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('Health and Root endpoints', () => {
  const app = createApp({
    redisReady: async () => null,
  });

  it('GET / returns friendly service info', async () => {
    const res = await request(app).get('/').expect(200);
    expect(res.body).toMatchObject({
      name: 'SyncBoard API',
      status: 'ok',
      version: '2.0.0',
      message: 'SyncBoard collaboration server is running',
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api also returns service info', async () => {
    const res = await request(app).get('/api').expect(200);
    expect(res.body).toMatchObject({
      name: 'SyncBoard API',
      status: 'ok',
      version: '2.0.0',
    });
  });

  it('GET /health returns liveness status', async () => {
    const res = await request(app).get('/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.uptime).toBe('number');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api/health returns liveness status', async () => {
    const res = await request(app).get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.uptime).toBe('number');
  });

  it('GET /health/ready returns readiness check', async () => {
    const res = await request(app).get('/health/ready').expect(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.checks).toHaveProperty('mongo');
    expect(res.body.checks).toHaveProperty('redis');
  });

  it('GET /api/health/ready returns readiness check', async () => {
    const res = await request(app).get('/api/health/ready').expect(200);
    expect(res.body.status).toBe('ready');
    expect(res.body.checks).toHaveProperty('mongo');
  });
});
