import { randomBytes, randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { AccessTokenService } from '../../src/modules/auth/access-token.service.js';
import { hashPassword, verifyPassword } from '../../src/modules/auth/password.service.js';
import { generateRefreshToken, hashRefreshToken } from '../../src/modules/auth/refresh-token.js';

describe('Argon2id password hashing', () => {
  it('hashes passwords and verifies correct and incorrect inputs', async () => {
    const password = randomBytes(24).toString('base64url');
    const hash = await hashPassword(password);

    expect(hash.startsWith('$argon2id$')).toBe(true);
    expect(hash).not.toContain(password);
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword(`${password}-wrong`, hash)).resolves.toBe(false);
    await expect(verifyPassword(password, null)).resolves.toBe(false);
  });

  it('rejects empty and excessively large password inputs without logging them', async () => {
    await expect(hashPassword('')).rejects.toThrow(RangeError);
    await expect(hashPassword('x'.repeat(1025))).rejects.toThrow(RangeError);
    await expect(verifyPassword('x'.repeat(1025), null)).resolves.toBe(false);
  });
});

describe('opaque refresh-token material', () => {
  it('generates a high-entropy token and stores only its SHA-256 hash', () => {
    const first = generateRefreshToken();
    const second = generateRefreshToken();
    expect(first.rawToken).toHaveLength(43);
    expect(first.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(first.tokenHash).toBe(hashRefreshToken(first.rawToken));
    expect(first.tokenHash).not.toBe(first.rawToken);
    expect(second.rawToken).not.toBe(first.rawToken);
  });

  it('rejects malformed token encodings', () => {
    expect(() => hashRefreshToken('not-a-refresh-token')).toThrow();
  });
});

describe('signed access tokens', () => {
  const secret = randomBytes(64);
  const userId = randomUUID();
  const sessionId = randomUUID();
  let now = new Date('2026-11-02T12:00:00.000Z');
  const options = {
    secret,
    issuer: 'conference-platform-tests',
    audience: 'conference-platform-api-tests',
    ttlSeconds: 600,
    clockToleranceSeconds: 5,
    now: () => now,
  };

  it('signs a short-lived token with only identity and session claims', async () => {
    const service = new AccessTokenService(options);
    const token = await service.sign({ userId, sessionId });
    const claims = await service.verify(token);
    expect(claims).toMatchObject({ userId, sessionId, issuedAt: Math.floor(now.getTime() / 1000) });
    expect(claims.expiresAt - claims.issuedAt).toBe(600);
  });

  it('rejects expired tokens outside the configured clock tolerance', async () => {
    const service = new AccessTokenService(options);
    const token = await service.sign({ userId, sessionId });
    now = new Date(now.getTime() + 606_000);
    await expect(service.verify(token)).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
    now = new Date('2026-11-02T12:00:00.000Z');
  });

  it('rejects wrong issuer and audience', async () => {
    const wrongIssuer = new AccessTokenService({ ...options, issuer: 'another-issuer' });
    const wrongAudience = new AccessTokenService({ ...options, audience: 'another-audience' });
    const verifier = new AccessTokenService(options);
    await expect(verifier.verify(await wrongIssuer.sign({ userId, sessionId })))
      .rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
    await expect(verifier.verify(await wrongAudience.sign({ userId, sessionId })))
      .rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
  });

  it('rejects tokens signed with an algorithm outside the allowlist', async () => {
    const token = await new SignJWT({ sid: sessionId })
      .setProtectedHeader({ alg: 'HS384', typ: 'JWT' })
      .setIssuer(options.issuer)
      .setAudience(options.audience)
      .setSubject(userId)
      .setJti(randomUUID())
      .setIssuedAt(Math.floor(now.getTime() / 1000))
      .setExpirationTime(Math.floor(now.getTime() / 1000) + 600)
      .sign(secret);
    await expect(new AccessTokenService(options).verify(token))
      .rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
  });
});
