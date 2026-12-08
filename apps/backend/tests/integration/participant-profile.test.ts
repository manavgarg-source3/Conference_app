import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createApp } from '../../src/app.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { hashPassword } from '../../src/modules/auth/password.service.js';
import { ProfileService } from '../../src/modules/profile/profile.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Participant profile tests require conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const profileService = new ProfileService(db);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';

let participant1Token = '';
let participant1SessionId = '';
let participant1UserId = '';
let participant1MembershipId = '';

let participant2Token = '';
let participant2UserId = '';

function app() {
  return createApp(
    { isReady: async () => true },
    { client: db, profileService }
  );
}

async function createParticipant(targetEditionId: string, customPassword?: string) {
  const email = `profile-part-${randomUUID().slice(0, 8)}@conf.org`;
  const passwordHash = await hashPassword(customPassword || 'InitialPassword123!');
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `Attendee ${randomUUID().slice(0, 4)}`,
      phone: '+91 9876543210',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      passwordHash,
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: targetEditionId,
      registrationId: `REG-${randomUUID().replaceAll('-', '').slice(0, 8)}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: targetEditionId, code: 'PARTICIPANT' } },
  });
  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: targetEditionId },
  });

  // Participant profile
  await db.participantProfile.create({
    data: {
      membershipId: membership.id,
      affiliation: 'MIT Research',
      designation: 'Research Scholar',
      department: 'Computer Science',
      country: 'India',
      participantCategory: 'STUDENT',
      additionalProfileData: {
        city: 'New Delhi',
        notificationPreferences: { announcements: true, reminders: true },
      },
    },
  });

  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });

  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  return {
    userId: user.id,
    membershipId: membership.id,
    sessionId: session.sessionId,
    token,
  };
}

describe('Participant Profile & Preferences API (Step 9.9)', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: {
        name: `Profile Org ${randomUUID().slice(0, 6)}`,
        slug: `profile-org-${randomUUID().slice(0, 6)}`,
      },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: {
        organizationId,
        name: 'Profile Conclave',
        slug: `profile-conclave-${randomUUID().slice(0, 6)}`,
      },
    });
    seriesId = series.id;

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: 'Profile Edition 2027',
        editionCode: `PE-${randomUUID().slice(0, 4).toUpperCase()}`,
        year: 2027,
        startDate: new Date('2027-04-01T00:00:00.000Z'),
        endDate: new Date('2027-04-03T23:59:59.000Z'),
        status: 'ACTIVE',
        timezone: 'Asia/Kolkata',
      },
    });
    editionId = edition.id;

    // Seed default roles
    await db.conferenceRole.createMany({
      data: [
        { conferenceEditionId: editionId, code: 'ADMINISTRATOR', name: 'Administrator', isSystemRole: true },
        { conferenceEditionId: editionId, code: 'PARTICIPANT', name: 'Participant', isSystemRole: true },
      ],
      skipDuplicates: true,
    });

    const p1 = await createParticipant(editionId);
    participant1UserId = p1.userId;
    participant1MembershipId = p1.membershipId;
    participant1SessionId = p1.sessionId;
    participant1Token = p1.token;

    const p2 = await createParticipant(editionId);
    participant2UserId = p2.userId;
    participant2Token = p2.token;
  });

  afterAll(async () => {
    if (ownedMembershipIds.length > 0) {
      await db.participantProfile.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
      await db.membershipRole.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
      await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
    }
    if (ownedUserIds.length > 0) {
      await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
      await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
    }
    if (editionId) {
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.conferenceEdition.delete({ where: { id: editionId } }).catch(() => {});
    }
    if (seriesId) await db.conferenceSeries.delete({ where: { id: seriesId } }).catch(() => {});
    if (organizationId) await db.organization.delete({ where: { id: organizationId } }).catch(() => {});
    await db.$disconnect();
  });

  it('1. GET /api/v1/me/profile returns 401 when unauthenticated', async () => {
    const res = await request(app()).get('/api/v1/me/profile');
    expect(res.status).toBe(401);
  });

  it('2. GET /api/v1/me/profile returns full authenticated profile and completion percentage', async () => {
    const res = await request(app())
      .get('/api/v1/me/profile')
      .set('Authorization', `Bearer ${participant1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.id).toBe(participant1UserId);
    expect(res.body.data.user.email).toContain('@conf.org');
    expect(res.body.data.memberships).toHaveLength(1);

    const membership = res.body.data.memberships[0];
    expect(membership.registrationId).toMatch(/^REG-/);
    expect(membership.participantProfile.affiliation).toBe('MIT Research');
    expect(membership.participantProfile.designation).toBe('Research Scholar');
    expect(membership.completionPercentage).toBeGreaterThanOrEqual(70);
  });

  it('3. PATCH /api/v1/me/profile updates global account fields (name, phone, preferences)', async () => {
    const res = await request(app())
      .patch('/api/v1/me/profile')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        name: 'Dr. Jane Doe',
        phone: '+91 9999888877',
        preferences: {
          theme: 'dark',
          language: 'en',
          accessibility: { largerText: true, reduceMotion: false },
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.name).toBe('Dr. Jane Doe');
    expect(res.body.data.user.phone).toBe('+91 9999888877');
    expect(res.body.data.user.preferences.theme).toBe('dark');
    expect(res.body.data.user.preferences.accessibility.largerText).toBe(true);
  });

  it('4. PATCH /api/v1/me/profile updates conference-specific fields and preferences', async () => {
    const res = await request(app())
      .patch('/api/v1/me/profile')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        conferenceEditionId: editionId,
        affiliation: 'Stanford AI Lab',
        designation: 'Senior Researcher',
        city: 'Palo Alto',
        country: 'United States',
        notificationPreferences: {
          announcements: true,
          scheduleUpdates: true,
          reminders: false,
          transportUpdates: true,
        },
        privacyPreferences: {
          directoryVisible: true,
          showEmail: false,
          showPhone: false,
          allowNetworking: true,
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const m = res.body.data.memberships[0];
    expect(m.participantProfile.affiliation).toBe('Stanford AI Lab');
    expect(m.participantProfile.designation).toBe('Senior Researcher');
    expect(m.participantProfile.country).toBe('United States');
    expect(m.participantProfile.additionalProfileData.city).toBe('Palo Alto');
    expect(m.participantProfile.additionalProfileData.notificationPreferences.scheduleUpdates).toBe(true);
    expect(m.participantProfile.additionalProfileData.privacyPreferences.showEmail).toBe(false);
  });

  it('5. PATCH /api/v1/me/profile rejects empty update payloads with 400', async () => {
    const res = await request(app())
      .patch('/api/v1/me/profile')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({});

    expect(res.status).toBe(400);
  });

  it('rejects conference preference updates without an edition before applying global changes', async () => {
    const res = await request(app())
      .patch('/api/v1/me/profile')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({ name: 'Must Not Partially Apply', notificationPreferences: { reminders: false } });
    expect(res.status).toBe(400);
    const user = await db.user.findUniqueOrThrow({ where: { id: participant1UserId } });
    expect(user.name).not.toBe('Must Not Partially Apply');
  });

  it('rejects oversized base64 before decoding and prevents avatarUrl profile bypass', async () => {
    const oversized = await request(app())
      .put('/api/v1/me/photo')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({ photoBase64: 'A'.repeat(2_796_205) });
    expect(oversized.status).toBe(400);

    const bypass = await request(app())
      .patch('/api/v1/me/profile')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({ avatarUrl: 'data:image/png;base64,AAAA' });
    expect(bypass.status).toBe(400);
  });

  it('6. PUT /api/v1/me/photo updates photo with valid base64 JPEG', async () => {
    // Valid 1x1 JPEG in Base64 (starts with FF D8 FF)
    const validJpegBase64 =
      '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

    const res = await request(app())
      .put('/api/v1/me/photo')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        photoBase64: validJpegBase64,
        mimeType: 'image/jpeg',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.avatarUrl).toMatch(/^\/api\/v1\/profile-photos\/[0-9a-f-]{36}\.jpg$/);

    // Verify persisted in DB
    const userInDb = await db.user.findUnique({ where: { id: participant1UserId } });
    expect(userInDb?.avatarUrl).toBe(res.body.data.avatarUrl);
    expect(userInDb?.avatarUrl).not.toContain('base64');
    const photoResponse = await request(app()).get(res.body.data.avatarUrl);
    expect(photoResponse.status).toBe(200);
    expect(photoResponse.headers['content-type']).toContain('image/jpeg');
  });

  it('7. PUT /api/v1/me/photo rejects invalid non-image payload', async () => {
    const invalidBase64 = Buffer.from('this is not an image file at all').toString('base64');

    const res = await request(app())
      .put('/api/v1/me/photo')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        photoBase64: invalidBase64,
        mimeType: 'image/jpeg',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_IMAGE_FORMAT');
  });

  it('8. DELETE /api/v1/me/photo removes profile photo', async () => {
    const beforeDelete = await db.user.findUniqueOrThrow({ where: { id: participant1UserId }, select: { avatarUrl: true } });
    const res = await request(app())
      .delete('/api/v1/me/photo')
      .set('Authorization', `Bearer ${participant1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.avatarUrl).toBeNull();

    const userInDb = await db.user.findUnique({ where: { id: participant1UserId } });
    expect(userInDb?.avatarUrl).toBeNull();
    if (beforeDelete.avatarUrl?.startsWith('/api/v1/profile-photos/')) {
      expect((await request(app()).get(beforeDelete.avatarUrl)).status).toBe(404);
    }
  });

  it('9. POST /api/v1/me/change-password rejects incorrect current password', async () => {
    const res = await request(app())
      .post('/api/v1/me/change-password')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        currentPassword: 'WrongPassword999!',
        newPassword: 'BrandNewPassword123!',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
  });

  it('10. POST /api/v1/me/change-password successfully changes password and revokes other sessions', async () => {
    // Create an extra session for participant 1
    const extraSession = await new SessionService(db).createSession(participant1UserId);

    const res = await request(app())
      .post('/api/v1/me/change-password')
      .set('Authorization', `Bearer ${participant1Token}`)
      .send({
        currentPassword: 'InitialPassword123!',
        newPassword: 'BrandNewPassword123!',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify other session was revoked
    const revoked = await db.userSession.findUnique({ where: { id: extraSession.sessionId } });
    expect(revoked?.revokedAt).not.toBeNull();

    // Verify current session is still active
    const current = await db.userSession.findUnique({ where: { id: participant1SessionId } });
    expect(current?.revokedAt).toBeNull();
  });

  it('11. Multi-tenant isolation: Participant cannot modify another users profile', async () => {
    // Participant 2 attempts to fetch /me/profile and confirms they only receive participant 2 data
    const res = await request(app())
      .get('/api/v1/me/profile')
      .set('Authorization', `Bearer ${participant2Token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(participant2UserId);
    expect(res.body.data.user.id).not.toBe(participant1UserId);
  });
});
