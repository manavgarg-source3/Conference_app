import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';

describe('versioned API', () => {
  const app = createApp();

  it('returns process health with the standard success envelope', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Service healthy',
      data: { service: 'backend', status: 'healthy' },
    });
    expect(Number.isNaN(Date.parse(response.body.data.timestamp))).toBe(false);
    expect(response.body.requestId).toBe(response.headers['x-request-id']);
  });

  it('returns the standard error envelope for an unknown route', async () => {
    const response = await request(app).get('/api/v1/missing').expect(404);
    expect(response.body).toMatchObject({ success: false, error: { code: 'ROUTE_NOT_FOUND' } });
    expect(response.body.requestId).toBe(response.headers['x-request-id']);
  });

  it('returns a safe client error for malformed JSON', async () => {
    const response = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{bad json')
      .expect(400);
    expect(response.body).toMatchObject({ success: false, error: { code: 'INVALID_JSON_BODY' } });
    expect(response.body.message).not.toContain('bad json');
  });

  it('allows only configured browser origins', async () => {
    await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:3000')
      .expect('Access-Control-Allow-Origin', 'http://localhost:3000')
      .expect(200);

    const denied = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example')
      .expect(403);
    expect(denied.body.error.code).toBe('CORS_ORIGIN_DENIED');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('propagates a safe caller request ID and replaces malformed IDs', async () => {
    const callerId = '550e8400-e29b-41d4-a716-446655440000';
    const accepted = await request(app).get('/api/v1/health').set('X-Request-ID', callerId).expect(200);
    expect(accepted.headers['x-request-id']).toBe(callerId);

    const replaced = await request(app).get('/api/v1/health').set('X-Request-ID', 'not-a-uuid').expect(200);
    expect(replaced.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
  });
});
