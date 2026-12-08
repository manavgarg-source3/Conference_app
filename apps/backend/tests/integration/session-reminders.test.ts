import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { DeviceTokenService } from '../../src/modules/notifications/device-token.service.js';
import { NotificationDeliveryService } from '../../src/modules/notifications/notification-delivery.service.js';
import { NotificationOutboxService } from '../../src/modules/notifications/notification-outbox.service.js';
import { AdminProgrammeService } from '../../src/modules/programme/admin-programme.service.js';
import { BookmarkService } from '../../src/modules/programme/bookmark.service.js';
import { ProgrammeScheduler } from '../../src/modules/programme/programme-scheduler.js';
import {
  SessionReminderService,
  buildSessionReminderEventId,
} from '../../src/modules/programme/session-reminder.service.js';
import type { AuthorizationContext } from '../../src/modules/authorization/authorization.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Session reminder tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID().slice(0, 8);

const deviceTokenService = new DeviceTokenService(db);
const deliveryService = new NotificationDeliveryService(db, deviceTokenService);
const outboxService = new NotificationOutboxService(db, deliveryService);
const reminderService = new SessionReminderService(db, outboxService);
const adminProgrammeService = new AdminProgrammeService(db);
const bookmarkService = new BookmarkService(db);
const programmeScheduler = new ProgrammeScheduler(db, outboxService);

let organizationId = '';
let seriesId = '';
let editionId = '';
let roomId = '';
let adminUserId = '';
let adminMembershipId = '';
let participantAUserId = '';
let participantAMembershipId = '';
let participantBUserId = '';
let participantBMembershipId = '';
let participantOptOutUserId = '';
let participantOptOutMembershipId = '';

const createdUserIds: string[] = [];

async function createParticipant(label: string, remindersEnabled = true) {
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

  await db.participantProfile.create({
    data: {
      membershipId: membership.id,
      additionalProfileData: {
        notificationPreferences: {
          announcements: true,
          scheduleUpdates: true,
          reminders: remindersEnabled,
          transportUpdates: true,
        },
      },
    },
  });

  await db.deviceToken.create({
    data: {
      userId: user.id,
      token: `fcm-token-${label}-${suffix}`,
      platform: 'ANDROID',
      deviceId: `device-${label}-${suffix}`,
      isActive: true,
    },
  });

  return { user, membership };
}

function adminContext(): AuthorizationContext {
  return {
    userId: adminUserId,
    organizationId,
    conferenceEditionId: editionId,
    membershipId: adminMembershipId,
    roleCodes: ['ADMINISTRATOR'],
    permissionCodes: ['programme.manage', 'programme.session.publish', 'programme.session.update'],
    assignedTrackIds: [],
    hasTrackRestrictions: false,
  } as unknown as AuthorizationContext;
}

function participantAContext(): AuthorizationContext {
  return {
    userId: participantAUserId,
    organizationId,
    conferenceEditionId: editionId,
    membershipId: participantAMembershipId,
    roleCodes: ['PARTICIPANT'],
    permissionCodes: ['programme.read'],
    assignedTrackIds: [],
    hasTrackRestrictions: false,
  } as unknown as AuthorizationContext;
}

describe('Smart 5-Minute Bookmarked Session Reminder System', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: { name: `Reminder Org ${suffix}`, slug: `reminder-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Reminder Series ${suffix}`, slug: `reminder-series-${suffix}` },
    });
    seriesId = series.id;

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `Reminder Edition ${suffix}`,
        editionCode: `REM-${suffix}`,
        year: 2026,
        startDate: new Date('2026-11-26T00:00:00Z'),
        endDate: new Date('2026-11-28T23:59:59Z'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;

    const venue = await db.venue.create({
      data: {
        conferenceEditionId: editionId,
        name: `IGNOU Convention Centre ${suffix}`,
        category: 'CONFERENCE_CENTER',
        isActive: true,
      },
    });
    const building = await db.building.create({
      data: {
        conferenceEditionId: editionId,
        venueId: venue.id,
        name: 'Main Block',
        buildingCode: `MAIN-${suffix}`,
        isActive: true,
      },
    });
    const floor = await db.floor.create({
      data: {
        conferenceEditionId: editionId,
        buildingId: building.id,
        name: 'Ground Floor',
        floorNumber: 0,
        isActive: true,
      },
    });
    const room = await db.room.create({
      data: {
        conferenceEditionId: editionId,
        venueId: venue.id,
        floorId: floor.id,
        name: 'Auditorium A',
        roomCode: `AUD-${suffix}`,
        capacity: 200,
        roomType: 'AUDITORIUM',
        isActive: true,
      },
    });
    roomId = room.id;

    const admin = await createParticipant('admin', true);
    adminUserId = admin.user.id;
    adminMembershipId = admin.membership.id;

    const pA = await createParticipant('part-a', true);
    participantAUserId = pA.user.id;
    participantAMembershipId = pA.membership.id;

    const pB = await createParticipant('part-b', true);
    participantBUserId = pB.user.id;
    participantBMembershipId = pB.membership.id;

    const pOptOut = await createParticipant('part-optout', false);
    participantOptOutUserId = pOptOut.user.id;
    participantOptOutMembershipId = pOptOut.membership.id;
  });

  afterAll(async () => {
    await db.notificationDelivery.deleteMany({
      where: { notification: { conferenceEditionId: editionId } },
    });
    await db.notification.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.notificationOutbox.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.sessionBookmark.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.session.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.room.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.floor.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.building.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.venue.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.participantProfile.deleteMany({
      where: { membership: { conferenceEditionId: editionId } },
    });
    await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.deviceToken.deleteMany({ where: { userId: { in: createdUserIds } } });
    await db.auditLog.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.conferenceEdition.deleteMany({ where: { id: editionId } });
    await db.conferenceSeries.deleteMany({ where: { id: seriesId } });
    await db.organization.deleteMany({ where: { id: organizationId } });
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await db.$disconnect();
  });

  it('delivers 5-minute reminder only for eligible PUBLISHED bookmarked sessions in Asia/Kolkata', async () => {
    // 12:00:00Z = 5:30 PM Asia/Kolkata
    const sessionStart = new Date('2026-11-26T12:00:00.000Z');
    const pollNowBeforeWindow = new Date('2026-11-26T11:50:00.000Z'); // T-10m
    const pollNowInWindow = new Date('2026-11-26T11:55:30.000Z'); // T-4m30s

    const session = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'AI for Precision Agriculture',
        sessionType: 'KEYNOTE',
        sessionDate: new Date('2026-11-26'),
        startTime: sessionStart,
        endTime: new Date('2026-11-26T13:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    });

    // Draft & Cancelled sessions in the exact same window must NEVER trigger reminders
    const draftSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Draft Session Ignored',
        sessionType: 'PRESENTATION',
        sessionDate: new Date('2026-11-26'),
        startTime: sessionStart,
        endTime: new Date('2026-11-26T13:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'DRAFT',
      },
    });

    const cancelledSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Cancelled Session Ignored',
        sessionType: 'PRESENTATION',
        sessionDate: new Date('2026-11-26'),
        startTime: sessionStart,
        endTime: new Date('2026-11-26T13:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'CANCELLED',
      },
    });

    // Participant A bookmarks published + draft + cancelled; Participant OptOut bookmarks published; Participant B does not bookmark
    await db.sessionBookmark.createMany({
      data: [
        { conferenceEditionId: editionId, sessionId: session.id, membershipId: participantAMembershipId },
        { conferenceEditionId: editionId, sessionId: draftSession.id, membershipId: participantAMembershipId },
        { conferenceEditionId: editionId, sessionId: cancelledSession.id, membershipId: participantAMembershipId },
        { conferenceEditionId: editionId, sessionId: session.id, membershipId: participantOptOutMembershipId },
      ],
    });

    // Before T-5m window -> nothing enqueued
    const earlyStats = await reminderService.processDueSessionReminders(pollNowBeforeWindow);
    expect(earlyStats.dueSessions).toBe(0);
    expect(earlyStats.enqueued).toBe(0);

    // Inside T-5m window -> enqueues only for Participant A
    const stats = await reminderService.processDueSessionReminders(pollNowInWindow);
    expect(stats.dueSessions).toBe(1);
    expect(stats.enqueued).toBe(1);
    expect(stats.skippedOptedOut).toBe(1);

    const eventId = buildSessionReminderEventId(session.id, participantAUserId, sessionStart);
    const outbox = await db.notificationOutbox.findUnique({ where: { eventId } });
    expect(outbox).not.toBeNull();
    expect(outbox?.status).toBe('PROCESSED');
    expect(outbox?.title).toBe('Your bookmarked session starts in 5 minutes');
    expect(outbox?.body).toContain('AI for Precision Agriculture starts at 5:30 PM');
    expect(outbox?.body).toContain('Auditorium A');
    expect((outbox?.data as Record<string, unknown>)?.sessionId).toBe(session.id);
    expect((outbox?.data as Record<string, unknown>)?.conferenceEditionId).toBe(editionId);
    expect((outbox?.data as Record<string, unknown>)?.conferenceName).toBe(`Reminder Edition ${suffix}`);
    expect((outbox?.data as Record<string, unknown>)?.location).toContain('Auditorium A');

    const notificationsA = await db.notification.findMany({
      where: { recipientUserId: participantAUserId, type: 'SESSION_REMINDER' },
      include: { deliveries: true },
    });
    expect(notificationsA).toHaveLength(1);
    expect(notificationsA[0]?.deliveries).toHaveLength(1);
    expect(notificationsA[0]?.deliveries[0]?.status).toBe('ACCEPTED_BY_FCM');

    // Participant B (not bookmarked) and OptOut got 0 notifications
    const notificationsOthers = await db.notification.findMany({
      where: {
        recipientUserId: { in: [participantBUserId, participantOptOutUserId] },
        type: 'SESSION_REMINDER',
      },
    });
    expect(notificationsOthers).toHaveLength(0);

    // Idempotency: re-polling must NOT create duplicates
    const repeatStats = await reminderService.processDueSessionReminders(pollNowInWindow);
    expect(repeatStats.enqueued).toBe(0);
    expect(repeatStats.alreadyScheduled).toBe(1);
  });

  it('does not send reminder after session has already started', async () => {
    const pastStart = new Date('2026-11-26T10:00:00.000Z');
    const lateNow = new Date('2026-11-26T10:01:00.000Z');

    const lateSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Already Started Session',
        sessionType: 'PRESENTATION',
        sessionDate: new Date('2026-11-26'),
        startTime: pastStart,
        endTime: new Date('2026-11-26T11:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });

    await db.sessionBookmark.create({
      data: { conferenceEditionId: editionId, sessionId: lateSession.id, membershipId: participantAMembershipId },
    });

    const stats = await reminderService.processDueSessionReminders(lateNow);
    expect(stats.enqueued).toBe(0);

    const outbox = await db.notificationOutbox.findUnique({
      where: { eventId: buildSessionReminderEventId(lateSession.id, participantAUserId, pastStart) },
    });
    expect(outbox).toBeNull();
  });

  it('invalidates stale queued reminders on reschedule, unbookmark, and unpublish', async () => {
    const initialStart = new Date('2026-11-27T09:00:00.000Z');
    const newStart = new Date('2026-11-27T11:00:00.000Z');

    const session = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Reschedulable Workshop',
        sessionType: 'WORKSHOP',
        sessionDate: new Date('2026-11-27'),
        startTime: initialStart,
        endTime: new Date('2026-11-27T10:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });

    await db.sessionBookmark.create({
      data: { conferenceEditionId: editionId, sessionId: session.id, membershipId: participantBMembershipId },
    });

    // Queue without flushing outbox yet so we can test pending invalidation
    const q1 = await reminderService.processDueSessionReminders(
      new Date('2026-11-27T08:56:00.000Z'),
      { flushOutbox: false }
    );
    expect(q1.enqueued).toBe(1);

    const oldEventId = buildSessionReminderEventId(session.id, participantBUserId, initialStart);
    expect((await db.notificationOutbox.findUnique({ where: { eventId: oldEventId } }))?.status).toBe('PENDING');

    // Reschedule via AdminProgrammeService -> old PENDING reminder must be CANCELLED immediately
    await adminProgrammeService.updateSession(adminContext(), session.id, {
      sessionDate: '2026-11-27',
      startTime: newStart.toISOString(),
      endTime: '2026-11-27T12:00:00.000Z',
    });

    expect((await db.notificationOutbox.findUnique({ where: { eventId: oldEventId } }))?.status).toBe('CANCELLED');

    // Poll at newStart - 4m -> new reminder is enqueued
    const q2 = await reminderService.processDueSessionReminders(
      new Date('2026-11-27T10:56:00.000Z'),
      { flushOutbox: false }
    );
    expect(q2.enqueued).toBe(1);

    const newEventId = buildSessionReminderEventId(session.id, participantBUserId, newStart);
    expect((await db.notificationOutbox.findUnique({ where: { eventId: newEventId } }))?.status).toBe('PENDING');

    // Unpublish -> new pending reminder must be CANCELLED immediately
    await adminProgrammeService.unpublishSession(adminContext(), session.id, { reason: 'Speaker change' });
    expect((await db.notificationOutbox.findUnique({ where: { eventId: newEventId } }))?.status).toBe('CANCELLED');

    // Also verify unbookmark cancels pending reminders
    const session2Start = new Date('2026-11-27T14:00:00.000Z');
    const session2 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Unbookmarkable Session',
        sessionType: 'PANEL',
        sessionDate: new Date('2026-11-27'),
        startTime: session2Start,
        endTime: new Date('2026-11-27T15:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    await db.sessionBookmark.create({
      data: { conferenceEditionId: editionId, sessionId: session2.id, membershipId: participantAMembershipId },
    });

    await reminderService.processDueSessionReminders(
      new Date('2026-11-27T13:56:00.000Z'),
      { flushOutbox: false }
    );
    const s2EventId = buildSessionReminderEventId(session2.id, participantAUserId, session2Start);
    expect((await db.notificationOutbox.findUnique({ where: { eventId: s2EventId } }))?.status).toBe('PENDING');

    await bookmarkService.removeBookmark(participantAContext(), session2.id);
    expect((await db.notificationOutbox.findUnique({ where: { eventId: s2EventId } }))?.status).toBe('CANCELLED');
  });

  it('safely skips sessions with invalid timezones and keeps scheduled publishing working', async () => {
    const badTzEdition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `Bad TZ Edition ${suffix}`,
        editionCode: `BADTZ-${suffix}`,
        year: 2026,
        startDate: new Date('2026-11-26T00:00:00Z'),
        endDate: new Date('2026-11-28T23:59:59Z'),
        timezone: 'Invalid/Timezone',
        status: 'ACTIVE',
      },
    });

    const badSession = await db.session.create({
      data: {
        conferenceEditionId: badTzEdition.id,
        title: 'Bad Timezone Session',
        sessionType: 'OTHER',
        sessionDate: new Date('2026-11-28'),
        startTime: new Date('2026-11-28T09:00:00.000Z'),
        endTime: new Date('2026-11-28T10:00:00.000Z'),
        timezone: 'Not/A_Zone',
        status: 'PUBLISHED',
      },
    });

    const stats = await reminderService.processDueSessionReminders(new Date('2026-11-28T08:56:00.000Z'));
    expect(stats.skippedInvalidTimezone).toBeGreaterThanOrEqual(1);

    await db.session.delete({ where: { id: badSession.id } });
    await db.conferenceEdition.delete({ where: { id: badTzEdition.id } });

    // Verify ProgrammeScheduler.poll() still executes scheduled publishing cleanly
    const publishedCount = await programmeScheduler.poll();
    expect(typeof publishedCount).toBe('number');
  });

  it('processes multiple eligible users, prevents duplicates across concurrent workers, isolates per-record failures, and supports start/stop lifecycle', async () => {
    const start = new Date('2026-11-28T12:00:00.000Z');
    const now = new Date('2026-11-28T11:56:00.000Z');

    const session = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Multi-User Concurrent Session',
        sessionType: 'KEYNOTE',
        sessionDate: new Date('2026-11-28'),
        startTime: start,
        endTime: new Date('2026-11-28T13:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });

    await db.sessionBookmark.createMany({
      data: [
        { conferenceEditionId: editionId, sessionId: session.id, membershipId: participantAMembershipId },
        { conferenceEditionId: editionId, sessionId: session.id, membershipId: participantBMembershipId },
      ],
    });

    // Two independent workers polling concurrently must produce exactly 1 outbox row per user
    const worker1 = new SessionReminderService(db, outboxService);
    const worker2 = new SessionReminderService(db, outboxService);
    await Promise.all([
      worker1.processDueSessionReminders(now, { flushOutbox: false }),
      worker2.processDueSessionReminders(now, { flushOutbox: false }),
    ]);

    const rows = await db.notificationOutbox.findMany({
      where: {
        conferenceEditionId: editionId,
        type: 'SESSION_REMINDER',
        data: { path: ['sessionId'], equals: session.id },
      },
    });
    expect(rows).toHaveLength(2);

    // Per-record failure isolation: fail first bookmark enqueue, second still succeeds
    const startIso2 = new Date('2026-11-28T14:00:00.000Z');
    const session2 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Failure Isolation Session',
        sessionType: 'PANEL',
        sessionDate: new Date('2026-11-28'),
        startTime: startIso2,
        endTime: new Date('2026-11-28T15:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    await db.sessionBookmark.createMany({
      data: [
        { conferenceEditionId: editionId, sessionId: session2.id, membershipId: participantAMembershipId },
        { conferenceEditionId: editionId, sessionId: session2.id, membershipId: participantBMembershipId },
      ],
    });

    let calls = 0;
    const flakyOutbox = {
      enqueue: async (...args: Parameters<typeof outboxService.enqueue>) => {
        calls++;
        if (calls === 1) throw new Error('Simulated transient enqueue failure');
        return outboxService.enqueue(...args);
      },
      processPendingOutbox: (limit?: number) => outboxService.processPendingOutbox(limit),
    } as unknown as NotificationOutboxService;

    const isolatedService = new SessionReminderService(db, flakyOutbox);
    const isolatedStats = await isolatedService.processDueSessionReminders(
      new Date('2026-11-28T13:56:00.000Z'),
      { flushOutbox: false }
    );
    expect(isolatedStats.failedRecords).toBe(1);
    expect(isolatedStats.enqueued).toBe(1);

    // Startup/shutdown lifecycle is idempotent and clean
    programmeScheduler.start();
    programmeScheduler.start();
    programmeScheduler.stop();
    programmeScheduler.stop();
  });
});
