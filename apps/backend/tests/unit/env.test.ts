import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { envSchema } from '../../src/config/env.js';

describe('environment validation', () => {
  const baseEnvironment = {
    DATABASE_URL: 'postgresql://postgres:local-only@localhost:5432/conference_platform?schema=public',
    ACCESS_TOKEN_SECRET: randomBytes(32).toString('base64url'),
    ATTENDANCE_TOKEN_SECRET: randomBytes(32).toString('base64url'),
  };

  it('rejects ports outside the TCP port range', () => {
    expect(envSchema.safeParse({ ...baseEnvironment, PORT: '70000' }).success).toBe(false);
  });

  it('rejects wildcard and non-origin CORS entries', () => {
    expect(envSchema.safeParse({ ...baseEnvironment, CORS_ORIGINS: '*' }).success).toBe(false);
    expect(envSchema.safeParse({ ...baseEnvironment, CORS_ORIGINS: 'https://example.com/path' }).success).toBe(false);
  });

  it('rejects missing production CORS configuration', () => {
    const priorValue = process.env.CORS_ORIGINS;
    delete process.env.CORS_ORIGINS;
    try {
      expect(envSchema.safeParse({ ...baseEnvironment, NODE_ENV: 'production' }).success).toBe(false);
    } finally {
      if (priorValue === undefined) delete process.env.CORS_ORIGINS;
      else process.env.CORS_ORIGINS = priorValue;
    }
  });

  it('requires a PostgreSQL connection URL', () => {
    expect(envSchema.safeParse({ ...baseEnvironment, DATABASE_URL: 'file:./dev.db' }).success).toBe(false);
    expect(envSchema.safeParse(baseEnvironment).success).toBe(true);
  });

  it('requires a 256-bit access-token key and bounded token durations', () => {
    expect(envSchema.safeParse({ ...baseEnvironment, ACCESS_TOKEN_SECRET: 'weak-key' }).success).toBe(false);
    expect(envSchema.safeParse({ ...baseEnvironment, ACCESS_TOKEN_TTL: '30m' }).success).toBe(false);
    expect(envSchema.safeParse({ ...baseEnvironment, REFRESH_TOKEN_TTL: '120d' }).success).toBe(false);
  });

  it('enforces the OWASP Argon2id minimum work parameters', () => {
    expect(envSchema.safeParse({ ...baseEnvironment, ARGON2_MEMORY_KIB: 19455 }).success).toBe(false);
    expect(envSchema.safeParse({ ...baseEnvironment, ARGON2_TIME_COST: 1 }).success).toBe(false);
    expect(envSchema.safeParse({ ...baseEnvironment, ARGON2_PARALLELISM: 0 }).success).toBe(false);
  });

  it('requires bounded invitation expiry and an HTTPS activation URL in production', () => {
    expect(envSchema.safeParse({ ...baseEnvironment, INVITATION_TTL: '30m' }).success).toBe(false);
    expect(envSchema.safeParse({
      ...baseEnvironment,
      NODE_ENV: 'production',
      CORS_ORIGINS: 'https://admin.example.com',
      ACTIVATION_BASE_URL: 'http://admin.example.com/activate',
    }).success).toBe(false);
    expect(envSchema.safeParse({
      ...baseEnvironment,
      NODE_ENV: 'production',
      CORS_ORIGINS: 'https://admin.example.com',
      ACTIVATION_BASE_URL: 'https://admin.example.com/activate',
    }).success).toBe(true);
  });
});
