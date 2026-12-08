import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Programme delay tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID().slice(0, 8);

let organizationId = '';
let seriesId = '';
let editionId = '';
let adminToken = '';
let participantToken = '';
let participantUserId = '';
const createdUserIds: string[] = [];

function app() {
  return createApp({ isReady: async () => true }, { client: db });
}

async function createActor(label: string, permissionCodes: string[]) {
  const email = `${label}-${suffix}@example.com`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `${label} User`,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  createdUserIds.push(user.id);

  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: editionId,
      registrationId: `REG-${label}-${suffix}`,
      status: 'ACTIVE',
    },
  });

  if (permissionCodes.length > 0) {
    const role = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        code: `ROLE_${label.toUpperCase()}_${suffix.toUpperCase()}`,
        name: `${label} Role`,
        description: 'Test role',
      },
    });
    const perms = await db.permission.findMany({
      where: { code: { in: permissionCodes } },
      select: { id: true },
    });
    for (const p of perms) {
      await db.rolePermission.create({
        data: { conferenceRoleId: role.id, permissionId: p.id, conferenceEditionId: editionId },
      });
    }
    await db.membershipRole.create({
      data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: editionId },
    });
  }

  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });
  return { user, membership, token };
}

describe('Programme Bulk Set Delay', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: { name: `Delay Org ${suffix}`, slug: `delay-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Delay Series ${suffix}`, slug: `delay-series-${suffix}` },
    });
    seriesId = series.id;

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `Delay Edition ${suffix}`,
        editionCode: `DLY-${suffix}`,
        year: 2026,
        startDate: new Date('2026-12-01T00:00:00Z'),
        endDate: new Date('2026-12-03T23:59:59Z'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;

    const admin = await createActor('admin', ['programme.manage', 'programme.session.update']);
    adminToken = admin.token;

    const participant = await createActor('participant', ['programme.read']);
    participantToken = participant.token;
    participantUserId = participant.user.id;
  });

  afterAll(async () => {
    await db.notificationOutbox.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.session.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.membershipRole.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.rolePermission.deleteMany({ where: { conferenceRole: { conferenceEditionId: editionId } } });
    await db.conferenceRole.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.auditLog.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.conferenceEdition.deleteMany({ where: { id: editionId } });
    await db.conferenceSeries.deleteMany({ where: { id: seriesId } });
    await db.organization.deleteMany({ where: { id: organizationId } });
    await db.userSession.deleteMany({ where: { userId: { in: createdUserIds } } });
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await db.$disconnect();
  });

  it('shifts upcoming active sessions by +20 mins, preserves past/cancelled sessions, cancels stale reminders, and enforces permissions', async () => {
    const now = Date.now();
    const pastStart = new Date(now - 60 * 60_000);
    const pastEnd = new Date(now - 15 * 60_000);
    const upcoming1Start = new Date(now + 10 * 60_000);
    const upcoming1End = new Date(now + 55 * 60_000);
    const upcoming2Start = new Date(now + 60 * 60_000);
    const upcoming2End = new Date(now + 105 * 60_000);

    const pastSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Past Session',
        sessionType: 'KEYNOTE',
        sessionDate: pastStart,
        startTime: pastStart,
        endTime: pastEnd,
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    const upcoming1 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Upcoming Session 1',
        sessionType: 'PRESENTATION',
        sessionDate: upcoming1Start,
        startTime: upcoming1Start,
        endTime: upcoming1End,
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    const upcoming2 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Upcoming Session 2',
        sessionType: 'PANEL',
        sessionDate: upcoming2Start,
        startTime: upcoming2Start,
        endTime: upcoming2End,
        timezone: 'Asia/Kolkata',
        status: 'DRAFT',
      },
    });
    const cancelledSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Cancelled Session',
        sessionType: 'OTHER',
        sessionDate: upcoming1Start,
        startTime: upcoming1Start,
        endTime: upcoming1End,
        timezone: 'Asia/Kolkata',
        status: 'CANCELLED',
      },
    });

    // Pending reminder for upcoming1 should be cancelled when delayed
    const pendingReminder = await db.notificationOutbox.create({
      data: {
        eventId: `SESSION_REMINDER:${upcoming1.id}:${participantUserId}:${upcoming1Start.toISOString()}`,
        conferenceEditionId: editionId,
        recipientUserId: participantUserId,
        type: 'SESSION_REMINDER',
        title: 'Reminder',
        body: 'Starts in 5m',
        status: 'PENDING',
        data: { sessionId: upcoming1.id },
      },
    });

    const url = `/api/v1/conferences/${editionId}/programme/sessions/apply-delay`;

    // Participant cannot apply delay
    const forbiddenRes = await request(app())
      .post(url)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ delayMinutes: 20 });
    expect(forbiddenRes.status).toBe(403);

    // Invalid delay rejected
    const badRes = await request(app())
      .post(url)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ delayMinutes: 0 });
    expect(badRes.status).toBe(400);

    // Admin applies +20 minute delay to upcoming sessions
    const res = await request(app())
      .post(url)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ delayMinutes: 20, scope: 'UPCOMING_FROM_NOW', reason: 'Keynote overran by 20m' });

    expect(res.status).toBe(200);
    expect(res.body.data.affectedCount).toBe(2);
    expect(res.body.data.delayMinutes).toBe(20);

    const reloaded1 = await db.session.findUniqueOrThrow({ where: { id: upcoming1.id } });
    expect(reloaded1.startTime?.getTime()).toBe(upcoming1Start.getTime() + 20 * 60_000);
    expect(reloaded1.endTime?.getTime()).toBe(upcoming1End.getTime() + 20 * 60_000);

    const reloaded2 = await db.session.findUniqueOrThrow({ where: { id: upcoming2.id } });
    expect(reloaded2.startTime?.getTime()).toBe(upcoming2Start.getTime() + 20 * 60_000);

    // Past & cancelled sessions untouched
    const reloadedPast = await db.session.findUniqueOrThrow({ where: { id: pastSession.id } });
    expect(reloadedPast.startTime?.getTime()).toBe(pastStart.getTime());

    const reloadedCancelled = await db.session.findUniqueOrThrow({ where: { id: cancelledSession.id } });
    expect(reloadedCancelled.startTime?.getTime()).toBe(upcoming1Start.getTime());

    // Pending reminder cancelled
    const reloadedOutbox = await db.notificationOutbox.findUniqueOrThrow({ where: { id: pendingReminder.id } });
    expect(reloadedOutbox.status).toBe('CANCELLED');

    // Audit log created
    const audit = await db.auditLog.findFirst({
      where: { conferenceEditionId: editionId, action: 'programme.session.bulk_delay' },
    });
    expect(audit).not.toBeNull();
  });
});
