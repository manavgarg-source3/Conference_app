import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { AccessTokenService } from '../../src/modules/auth/access-token.service.js';
import { AuthApiService } from '../../src/modules/auth/auth-api.service.js';
import { LoginService } from '../../src/modules/auth/login.service.js';
import { env } from '../../src/config/env.js';
import { hashPassword } from '../../src/modules/auth/password.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { createAuthenticationMiddleware, requireActiveConferenceMembership } from '../../src/middleware/authentication.middleware.js';
import { errorMiddleware } from '../../src/middleware/error.middleware.js';
import { requestIdMiddleware } from '../../src/middleware/request-id.middleware.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Login API tests require conference_platform_test; development data is never a fallback.');
}

const db = createPrismaClient(databaseUrl);
const sessions = new SessionService(db);
const loginService = new LoginService(db, sessions);
const authApi = new AuthApiService(db, sessions);
function createTestApp() {
  return createApp({ isReady: async () => true }, { client: db, loginService, authApiService: authApi });
}
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const ownedRoleIds: string[] = [];
const password = 'Conference participant password 2026!';
let editionId = '';

async function createUser(options: {
  status?: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  membershipStatus?: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  withMembership?: boolean;
  password?: string | null;
} = {}) {
  const suffix = randomUUID();
  const email = `auth-api-${suffix}@example.invalid`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email,
      name: `Auth API ${suffix.slice(0, 8)}`,
      status: options.status ?? 'ACTIVE',
      emailVerifiedAt: (options.status ?? 'ACTIVE') === 'ACTIVE' ? new Date() : null,
      passwordHash: options.password === null ? null : await hashPassword(options.password ?? password),
    },
  });
  ownedUserIds.push(user.id);

  let membership: { id: string; registrationId: string } | undefined;
  if (options.withMembership !== false) {
    const createdMembership = await db.conferenceMembership.create({
      data: {
        userId: user.id,
        conferenceEditionId: editionId,
        registrationId: `REG-${suffix}`,
        status: options.membershipStatus ?? 'ACTIVE',
      },
    });
    membership = { id: createdMembership.id, registrationId: createdMembership.registrationId };
    ownedMembershipIds.push(createdMembership.id);
  }
  return { user, membership };
}

describe('login, session and authentication APIs', () => {
  beforeAll(async () => {
    await db.$connect();
    ({ editionId } = await seedPlatformData(db));
  });

  afterEach(async () => {
    await db.auditLog.deleteMany({ where: { actorUserId: { in: ownedUserIds } } });
    await db.rolePermission.deleteMany({ where: { conferenceRoleId: { in: ownedRoleIds } } });
    await db.membershipRole.deleteMany({ where: { conferenceRoleId: { in: ownedRoleIds } } });
    await db.conferenceRole.deleteMany({ where: { id: { in: ownedRoleIds } } });
    await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
    await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
    ownedUserIds.length = 0;
    ownedMembershipIds.length = 0;
    ownedRoleIds.length = 0;
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('logs in by email for native clients and returns a short-lived access token plus refresh token', async () => {
    const { user } = await createUser();
    const response = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    expect(response.body.data).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: 600,
      user: { id: user.id, email: user.email },
    });
    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(response.body.data.refreshToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const session = await db.userSession.findFirstOrThrow({ where: { userId: user.id, revokedAt: null } });
    expect(session.tokenHash).not.toBe(response.body.data.refreshToken);
    expect(session.tokenHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('uses an HttpOnly Secure SameSite refresh cookie for configured web origins', async () => {
    const { user } = await createUser();
    const response = await request(createTestApp())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({ identifier: user.email, password })
      .expect(200);
    const setCookie = response.headers['set-cookie']?.[0] ?? '';
    expect(setCookie).toContain('__Host-conference-refresh=');
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/Secure/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    expect(response.headers['access-control-allow-credentials']).toBe('true');
    expect(response.body.data).not.toHaveProperty('refreshToken');
  });

  it('logs in by registration ID only within the supplied conference edition', async () => {
    const { user, membership } = await createUser();
    const response = await request(createTestApp()).post('/api/v1/auth/login').send({
      identifier: membership!.registrationId,
      password,
      conferenceEditionId: editionId,
    }).expect(200);
    expect(response.body.data.user.id).toBe(user.id);

    await request(createTestApp()).post('/api/v1/auth/login').send({
      identifier: membership!.registrationId,
      password,
      conferenceEditionId: randomUUID(),
    }).expect(401);
    await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: membership!.registrationId, password }).expect(400);
  });

  it('lists safe active and scheduled editions for registration-ID login without exposing internal metadata', async () => {
    const response = await request(createTestApp()).get('/api/v1/auth/conference-editions').expect(200);
    expect(response.body.data.conferenceEditions).toContainEqual({
      id: editionId,
      name: 'IGNOU Innovation Information Conclave 2027',
      editionCode: 'IIIC-2027',
    });
    expect(JSON.stringify(response.body)).not.toContain('organizationId');
    expect(JSON.stringify(response.body)).not.toContain('startDate');
  });

  it('returns one generic failure for unknown IDs and wrong passwords and blocks repeated account attempts', async () => {
    const { user } = await createUser();
    const unknown = await request(createTestApp()).post('/api/v1/auth/login')
      .send({ identifier: `absent-${randomUUID()}@example.invalid`, password }).expect(401);
    const wrong = await request(createTestApp()).post('/api/v1/auth/login')
      .send({ identifier: user.email, password: 'wrong password that is also long enough' }).expect(401);
    expect(unknown.body.error.code).toBe('AUTHENTICATION_FAILED');
    expect(wrong.body.error.code).toBe('AUTHENTICATION_FAILED');
    for (let attempt = 1; attempt < 5; attempt += 1) {
      await loginService.login({ identifier: user.email, password: 'wrong password that is also long enough' })
        .catch(() => undefined);
    }
    const locked = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(locked.failedLoginAttempts).toBe(5);
    expect(locked.loginBlockedUntil).not.toBeNull();
    await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(401);
  });

  it('rejects pending, suspended and inactive-membership accounts without revealing their state', async () => {
    const pending = await createUser({ status: 'PENDING', password: null });
    const suspended = await createUser({ status: 'SUSPENDED' });
    const inactiveMembership = await createUser({ membershipStatus: 'SUSPENDED' });
    for (const fixture of [pending, suspended, inactiveMembership]) {
      const response = await request(createTestApp()).post('/api/v1/auth/login').send({
        identifier: fixture.user.email,
        password,
      }).expect(401);
      expect(response.body.error.code).toBe('AUTHENTICATION_FAILED');
    }
  });

  it('rotates a native refresh token, rejects reuse, and authenticates only the current session row', async () => {
    const { user } = await createUser();
    const login = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    const oldAccessToken = login.body.data.accessToken as string;
    const firstRefreshToken = login.body.data.refreshToken as string;
    const refreshed = await request(createTestApp()).post('/api/v1/auth/refresh').send({ refreshToken: firstRefreshToken }).expect(200);
    expect(refreshed.body.data.refreshToken).not.toBe(firstRefreshToken);
    expect(refreshed.body.data.accessToken).toEqual(expect.any(String));

    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${refreshed.body.data.accessToken}`).expect(200);
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${oldAccessToken}`).expect(401);
    await request(createTestApp()).post('/api/v1/auth/refresh').send({ refreshToken: firstRefreshToken }).expect(401);
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${refreshed.body.data.accessToken}`).expect(401);
  });

  it('rotates a web refresh cookie without returning the refresh token to JavaScript', async () => {
    const { user } = await createUser();
    const login = await request(createTestApp()).post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:3000')
      .send({ identifier: user.email, password }).expect(200);
    const cookie = (login.headers['set-cookie']?.[0] ?? '').split(';')[0] ?? '';
    expect(cookie).toContain('__Host-conference-refresh=');
    const refreshed = await request(createTestApp()).post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', cookie)
      .send({})
      .expect(200);
    expect(refreshed.body.data).toHaveProperty('accessToken');
    expect(refreshed.body.data).not.toHaveProperty('refreshToken');
    expect(refreshed.headers['set-cookie']?.[0]).toMatch(/__Host-conference-refresh=/);
  });

  it('protects /me and session management with active, unrevoked access-token sessions', async () => {
    const { user } = await createUser();
    const first = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    const second = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    const firstAccess = first.body.data.accessToken as string;
    const me = await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${firstAccess}`).expect(200);
    expect(me.body.data.user).toMatchObject({ id: user.id, status: 'ACTIVE' });
    expect(me.body.data.memberships).toHaveLength(1);
    expect(me.body.data.memberships[0]).toMatchObject({
      id: expect.any(String),
      conferenceEditionId: editionId,
      registrationId: expect.any(String),
      membershipType: 'PARTICIPANT',
      status: 'ACTIVE',
      conference: { id: editionId },
      roles: [],
      permissionCodes: [],
    });
    expect(JSON.stringify(me.body)).not.toContain('tokenHash');

    const listed = await request(createTestApp()).get('/api/v1/auth/sessions').set('Authorization', `Bearer ${firstAccess}`).expect(200);
    expect(listed.body.data.sessions).toHaveLength(2);
    expect(listed.body.data.sessions.some((session: { current: boolean }) => session.current)).toBe(true);
    expect(JSON.stringify(listed.body)).not.toContain('tokenHash');

    const other = await createUser();
    const otherLogin = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: other.user.email, password }).expect(200);
    const otherSessionId = otherLogin.body.data.session.id as string;
    await request(createTestApp()).delete(`/api/v1/auth/sessions/${otherSessionId}`).set('Authorization', `Bearer ${firstAccess}`).expect(204);
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${otherLogin.body.data.accessToken}`).expect(200);

    await request(createTestApp()).delete(`/api/v1/auth/sessions/${first.body.data.session.id}`).set('Authorization', `Bearer ${firstAccess}`).expect(204);
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${firstAccess}`).expect(401);
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${second.body.data.accessToken}`).expect(200);
  });

  it('returns customized effective permission grants per active membership from the authorization resolver', async () => {
    const { user, membership } = await createUser();
    const role = await db.conferenceRole.create({ data: {
      conferenceEditionId: editionId,
      name: 'Custom reader',
      code: `CUSTOM_${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`,
    } });
    ownedRoleIds.push(role.id);
    const permission = await db.permission.findUniqueOrThrow({ where: { code: 'participant.read' } });
    await db.rolePermission.create({ data: { conferenceRoleId: role.id, permissionId: permission.id, conferenceEditionId: editionId } });
    await db.membershipRole.create({ data: { membershipId: membership!.id, conferenceRoleId: role.id, conferenceEditionId: editionId } });
    const login = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    const me = await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${login.body.data.accessToken}`).expect(200);
    expect(me.body.data.memberships[0].roles).toContainEqual({ code: role.code, name: role.name });
    expect(me.body.data.memberships[0].permissionCodes).toEqual(['participant.read']);
  });

  it('requires an active membership for conference-scoped APIs', async () => {
    const { user } = await createUser();
    const login = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    const scopedApp = express();
    let requestedEditionId = editionId;
    scopedApp.use(requestIdMiddleware);
    scopedApp.get(
      '/conference/:conferenceEditionId/resource',
      createAuthenticationMiddleware(db),
      requireActiveConferenceMembership(db, () => requestedEditionId),
      (req, res) => res.json({ membershipId: req.activeMembership?.id }),
    );
    scopedApp.use(errorMiddleware);
    const token = login.body.data.accessToken as string;
    await request(scopedApp).get(`/conference/${editionId}/resource`).set('Authorization', `Bearer ${token}`).expect(200);
    requestedEditionId = randomUUID();
    const wrongEdition = await request(scopedApp).get(`/conference/${requestedEditionId}/resource`)
      .set('Authorization', `Bearer ${token}`).expect(403);
    expect(wrongEdition.body.error.code).toBe('FORBIDDEN');
  });

  it('logs out one session and all sessions idempotently', async () => {
    const { user } = await createUser();
    const first = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    const second = await request(createTestApp()).post('/api/v1/auth/login').send({ identifier: user.email, password }).expect(200);
    await request(createTestApp()).post('/api/v1/auth/logout').set('Authorization', `Bearer ${first.body.data.accessToken}`).expect(204);
    await request(createTestApp()).post('/api/v1/auth/logout').set('Authorization', `Bearer ${first.body.data.accessToken}`).expect(204);
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${second.body.data.accessToken}`).expect(200);
    await request(createTestApp()).post('/api/v1/auth/logout-all').set('Authorization', `Bearer ${second.body.data.accessToken}`).expect(204);
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${second.body.data.accessToken}`).expect(401);
  });

  it('rejects expired access JWTs and rate-limits login attempts', async () => {
    const { user } = await createUser();
    const now = new Date('2026-01-01T00:00:00.000Z');
    const oldTokenService = new AccessTokenService({
      secret: Buffer.from(env.ACCESS_TOKEN_SECRET, 'base64url'),
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      ttlSeconds: 600,
      clockToleranceSeconds: 0,
      now: () => now,
    });
    const liveSession = await sessions.createSession(user.id);
    const expiredToken = await oldTokenService.sign({ userId: user.id, sessionId: liveSession.sessionId });
    await request(createTestApp()).get('/api/v1/auth/me').set('Authorization', `Bearer ${expiredToken}`).expect(401);

    const limiterApp = createApp({ isReady: async () => true }, { client: db, loginService, authApiService: authApi });
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(limiterApp).post('/api/v1/auth/login').send({ identifier: `limit-${randomUUID()}@example.invalid`, password }).expect(401);
    }
    await request(limiterApp).post('/api/v1/auth/login').send({ identifier: `limit-${randomUUID()}@example.invalid`, password }).expect(429);
  });
});
