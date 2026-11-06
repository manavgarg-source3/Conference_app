import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { generateRefreshToken } from '../../src/modules/auth/refresh-token.js';
import { SessionService } from '../../src/modules/auth/session.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Authentication integration tests require conference_platform_test; development data is never a fallback.');
}

const db = createPrismaClient(databaseUrl);
const service = new SessionService(db, 30 * 24 * 60 * 60);
const userId = randomUUID();
const uniqueEmail = `${randomUUID()}@auth-test.example.invalid`;

describe('PostgreSQL refresh-session lifecycle', () => {
  beforeAll(async () => {
    await db.$connect();
    await db.user.create({
      data: { id: userId, email: uniqueEmail, normalizedEmail: uniqueEmail, name: 'Session integration user', status: 'ACTIVE' },
    });
  });

  afterAll(async () => {
    await db.userSession.deleteMany({ where: { userId } });
    await db.user.deleteMany({ where: { id: userId } });
    await db.$disconnect();
  });

  it('creates independent device sessions and persists only refresh-token hashes', async () => {
    const mobile = await service.createSession(userId, { deviceId: 'mobile-device', platform: 'android' });
    const web = await service.createSession(userId, { deviceId: 'web-device', platform: 'web' });
    const storedMobile = await db.userSession.findFirstOrThrow({ where: { tokenFamilyId: mobile.tokenFamilyId } });
    const storedWeb = await db.userSession.findFirstOrThrow({ where: { tokenFamilyId: web.tokenFamilyId } });

    expect(storedMobile.tokenHash).not.toBe(mobile.refreshToken);
    expect(storedMobile.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(storedMobile.deviceId).toBe('mobile-device');
    expect(storedWeb.deviceId).toBe('web-device');
    expect(await service.isSessionFamilyActive(userId, mobile.tokenFamilyId)).toBe(true);
  });

  it('rotates tokens in one family and revokes the family after a previous token is reused', async () => {
    const initial = await service.createSession(userId);
    const next = await service.rotateRefreshToken(initial.refreshToken);
    const originalRow = await db.userSession.findFirstOrThrow({ where: { tokenFamilyId: initial.tokenFamilyId, generation: 0 } });
    const nextRow = await db.userSession.findFirstOrThrow({ where: { tokenFamilyId: initial.tokenFamilyId, generation: 1 } });

    expect(originalRow.revokedAt).not.toBeNull();
    expect(nextRow.revokedAt).toBeNull();
    expect(nextRow.tokenHash).not.toBe(next.refreshToken);
    expect(next.expiresAt).toEqual(initial.expiresAt);
    await expect(service.isSessionFamilyActive(userId, initial.tokenFamilyId)).resolves.toBe(true);

    await expect(service.rotateRefreshToken(initial.refreshToken)).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
    await expect(service.isSessionFamilyActive(userId, initial.tokenFamilyId)).resolves.toBe(false);
    const familyRows = await db.userSession.findMany({ where: { tokenFamilyId: initial.tokenFamilyId } });
    expect(familyRows.every((row) => row.revokedAt !== null)).toBe(true);
  });

  it('revokes one device family or all user sessions without crossing user boundaries', async () => {
    const first = await service.createSession(userId, { deviceId: 'first' });
    const second = await service.createSession(userId, { deviceId: 'second' });
    await expect(service.revokeSession(userId, first.tokenFamilyId)).resolves.toBe(1);
    await expect(service.isSessionFamilyActive(userId, first.tokenFamilyId)).resolves.toBe(false);
    await expect(service.isSessionFamilyActive(userId, second.tokenFamilyId)).resolves.toBe(true);
    const revokedCount = await service.revokeAllSessions(userId);
    expect(revokedCount).toBeGreaterThanOrEqual(1);
    await expect(service.isSessionFamilyActive(userId, second.tokenFamilyId)).resolves.toBe(false);
  });

  it('serializes concurrent refreshes and revokes the family when the old token is replayed', async () => {
    const initial = await service.createSession(userId);
    const results = await Promise.allSettled([
      service.rotateRefreshToken(initial.refreshToken),
      service.rotateRefreshToken(initial.refreshToken),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const rows = await db.userSession.findMany({ where: { tokenFamilyId: initial.tokenFamilyId } });
    expect(rows.length).toBe(2);
    expect(rows.every((row) => row.revokedAt !== null)).toBe(true);
  });

  it('rolls back revocation if persisting the rotated token fails', async () => {
    const initial = await service.createSession(userId);
    const conflictingGeneration = generateRefreshToken();
    await db.userSession.create({
      data: {
        userId,
        tokenHash: conflictingGeneration.tokenHash,
        tokenFamilyId: initial.tokenFamilyId,
        generation: 1,
        expiresAt: initial.expiresAt,
        lastUsedAt: new Date(),
        revokedAt: new Date(),
      },
    });

    await expect(service.rotateRefreshToken(initial.refreshToken)).rejects.toMatchObject({ code: 'P2002' });
    const original = await db.userSession.findFirstOrThrow({ where: { tokenFamilyId: initial.tokenFamilyId, generation: 0 } });
    expect(original.revokedAt).toBeNull();
    await expect(service.isSessionFamilyActive(userId, initial.tokenFamilyId)).resolves.toBe(true);
  });

  it('refuses new sessions for inactive users', async () => {
    await db.user.update({ where: { id: userId }, data: { status: 'SUSPENDED' } });
    await expect(service.createSession(userId)).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
    await db.user.update({ where: { id: userId }, data: { status: 'ACTIVE' } });
  });

  it('rejects an expired refresh token and marks its row revoked', async () => {
    const initial = await service.createSession(userId);
    const afterExpiry = new SessionService(db, 30 * 24 * 60 * 60, () => new Date(Date.now() + 31 * 86400_000));
    await expect(afterExpiry.rotateRefreshToken(initial.refreshToken)).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
    const expiredRow = await db.userSession.findFirstOrThrow({ where: { tokenFamilyId: initial.tokenFamilyId } });
    expect(expiredRow.revokedAt).not.toBeNull();
  });

  it('revokes the whole session family when refreshing for a suspended user', async () => {
    const initial = await service.createSession(userId);
    await db.user.update({ where: { id: userId }, data: { status: 'SUSPENDED' } });
    await expect(service.rotateRefreshToken(initial.refreshToken)).rejects.toMatchObject({ code: 'AUTHENTICATION_FAILED' });
    const rows = await db.userSession.findMany({ where: { tokenFamilyId: initial.tokenFamilyId } });
    expect(rows.every((row) => row.revokedAt !== null)).toBe(true);
    await db.user.update({ where: { id: userId }, data: { status: 'ACTIVE' } });
  });
});
