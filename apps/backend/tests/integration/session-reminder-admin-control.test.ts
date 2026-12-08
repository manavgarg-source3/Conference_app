import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { DeviceTokenService } from '../../src/modules/notifications/device-token.service.js';
import { NotificationDeliveryService } from '../../src/modules/notifications/notification-delivery.service.js';
import { NotificationOutboxService } from '../../src/modules/notifications/notification-outbox.service.js';
import { ProgrammeScheduler } from '../../src/modules/programme/programme-scheduler.js';
import {
  SessionReminderService,
  buildSessionReminderEventId,
} from '../../src/modules/programme/session-reminder.service.js';
import { SessionReminderSettingsService } from '../../src/modules/programme/session-reminder-settings.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Session reminder admin control tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID().slice(0, 8);

const deviceTokenService = new DeviceTokenService(db);
const deliveryService = new NotificationDeliveryService(db, deviceTokenService);
const outboxService = new NotificationOutboxService(db, deliveryService);
const reminderService = new SessionReminderService(db, outboxService);
const settingsService = new SessionReminderSettingsService(db);
const programmeScheduler = new ProgrammeScheduler(db, outboxService);

let organizationId = '';
let seriesId = '';
let editionId = '';
let roomId = '';
let adminToken = '';
let adminUserId = '';
let readOnlyToken = '';
let participantToken = '';
let participantUserId = '';
let participantMembershipId = '';

const createdUserIds: string[] = [];

function app() {
  return createApp({ isReady: async () => true }, { client: db });
}

async function createActor(
  label: string,
  permissionCodes: string[]
) {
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
        data: {
          conferenceRoleId: role.id,
          permissionId: p.id,
          conferenceEditionId: editionId,
        },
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

describe('Admin-Controlled Session Reminder Service ON/OFF', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: { name: `SR Admin Org ${suffix}`, slug: `sr-admin-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `SR Admin Series ${suffix}`, slug: `sr-admin-series-${suffix}` },
    });
    seriesId = series.id;

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `SR Admin Edition ${suffix}`,
        editionCode: `SRA-${suffix}`,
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
        name: `Admin Venue ${suffix}`,
        category: 'CONFERENCE_CENTER',
        isActive: true,
      },
    });
    const building = await db.building.create({
      data: {
        conferenceEditionId: editionId,
        venueId: venue.id,
        name: 'Main Block',
        buildingCode: `MB-${suffix}`,
        isActive: true,
      },
    });
    const floor = await db.floor.create({
      data: {
        conferenceEditionId: editionId,
        buildingId: building.id,
        name: 'Ground',
        floorNumber: 0,
        isActive: true,
      },
    });
    const room = await db.room.create({
      data: {
        conferenceEditionId: editionId,
        venueId: venue.id,
        floorId: floor.id,
        name: 'Hall 1',
        roomCode: `H1-${suffix}`,
        capacity: 100,
        roomType: 'CONFERENCE_HALL',
        isActive: true,
      },
    });
    roomId = room.id;

    const admin = await createActor('admin', ['notification.campaign.manage', 'notification.campaign.read']);
    adminToken = admin.token;
    adminUserId = admin.user.id;

    const reader = await createActor('reader', ['notification.campaign.read']);
    readOnlyToken = reader.token;

    const participant = await createActor('participant', []);
    participantToken = participant.token;
    participantUserId = participant.user.id;
    participantMembershipId = participant.membership.id;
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
    await db.membershipRole.deleteMany({ where: { conferenceEditionId: editionId } });
    await db.rolePermission.deleteMany({
      where: { conferenceRole: { conferenceEditionId: editionId } },
    });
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

  it('defaults to enabled=true and enforces admin permissions on GET/PUT', async () => {
    const baseUrl = `/api/v1/admin/conferences/${editionId}/notifications/settings/session-reminders`;

    // Default enabled
    const adminGet = await request(app())
      .get(baseUrl)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminGet.status).toBe(200);
    expect(adminGet.body.data.enabled).toBe(true);
    expect(adminGet.body.data.offsetMinutes).toBe(5);
    expect(adminGet.body.data.settingKey).toBe('programme.session_reminders.enabled');

    // Read-only user can GET, cannot PUT
    const readerGet = await request(app())
      .get(baseUrl)
      .set('Authorization', `Bearer ${readOnlyToken}`);
    expect(readerGet.status).toBe(200);

    const readerPut = await request(app())
      .put(baseUrl)
      .set('Authorization', `Bearer ${readOnlyToken}`)
      .send({ enabled: false });
    expect(readerPut.status).toBe(403);

    // Participant cannot GET or PUT
    const participantGet = await request(app())
      .get(baseUrl)
      .set('Authorization', `Bearer ${participantToken}`);
    expect(participantGet.status).toBe(403);

    const participantPut = await request(app())
      .put(baseUrl)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ enabled: false });
    expect(participantPut.status).toBe(403);
  });

  it('disabling suppresses pending SESSION_REMINDERs, leaves other notifications & scheduled publish intact, and creates audit logs', async () => {
    const baseUrl = `/api/v1/admin/conferences/${editionId}/notifications/settings/session-reminders`;

    const upcomingStart = new Date('2026-11-26T12:00:00.000Z');
    const pollNow = new Date('2026-11-26T11:56:00.000Z');

    const publishedSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Session To Suppress',
        sessionType: 'KEYNOTE',
        sessionDate: new Date('2026-11-26'),
        startTime: upcomingStart,
        endTime: new Date('2026-11-26T13:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    await db.sessionBookmark.create({
      data: {
        conferenceEditionId: editionId,
        sessionId: publishedSession.id,
        membershipId: participantMembershipId,
      },
    });

    // Queue a pending SESSION_REMINDER + unrelated ANNOUNCEMENT & TRANSPORT_ALERT + historical Notification
    await reminderService.processDueSessionReminders(pollNow, { flushOutbox: false });
    const reminderEventId = buildSessionReminderEventId(
      publishedSession.id,
      participantUserId,
      upcomingStart
    );
    await outboxService.enqueue(db, {
      eventId: `ann-${suffix}`,
      conferenceEditionId: editionId,
      recipientUserId: participantUserId,
      type: 'ANNOUNCEMENT',
      title: 'Keep Me',
      body: 'Announcement stays pending',
    });
    await outboxService.enqueue(db, {
      eventId: `tr-${suffix}`,
      conferenceEditionId: editionId,
      recipientUserId: participantUserId,
      type: 'TRANSPORT_ALERT',
      title: 'Keep Transport',
      body: 'Transport stays pending',
    });
    const historical = await db.notification.create({
      data: {
        conferenceEditionId: editionId,
        recipientUserId: participantUserId,
        type: 'SESSION_REMINDER',
        title: 'Past Reminder',
        body: 'Historical record',
      },
    });

    // Scheduled session due for publishing
    const scheduledSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Scheduled Publish While Disabled',
        sessionType: 'OTHER',
        sessionDate: new Date('2026-11-26'),
        startTime: new Date('2026-11-26T15:00:00.000Z'),
        endTime: new Date('2026-11-26T16:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'SCHEDULED',
        scheduledPublishAt: new Date(Date.now() - 60_000),
        publishJobStatus: 'PENDING',
      },
    });

    // Disable via Admin API
    const disableRes = await request(app())
      .put(baseUrl)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: false, reason: 'Maintenance pause' });

    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.previousValue).toBe(true);
    expect(disableRes.body.data.newValue).toBe(false);
    expect(disableRes.body.data.suppressedPendingCount).toBe(1);
    expect(disableRes.body.data.snapshot.enabled).toBe(false);
    expect(disableRes.body.data.snapshot.recentAuditLogs[0].reason).toBe('Maintenance pause');

    // Pending SESSION_REMINDER was cancelled; unrelated outbox & historical notification untouched
    expect((await db.notificationOutbox.findUnique({ where: { eventId: reminderEventId } }))?.status).toBe('CANCELLED');
    expect((await db.notificationOutbox.findUnique({ where: { eventId: `ann-${suffix}` } }))?.status).toBe('PENDING');
    expect((await db.notificationOutbox.findUnique({ where: { eventId: `tr-${suffix}` } }))?.status).toBe('PENDING');
    expect(await db.notification.findUnique({ where: { id: historical.id } })).not.toBeNull();

    // Second independent instance (simulating another worker / restart) observes disabled state
    const worker2ReminderService = new SessionReminderService(db, outboxService);
    const worker2Settings = new SessionReminderSettingsService(db);
    expect(await worker2Settings.isEnabledForEdition(editionId)).toBe(false);

    // Worker 2 must NOT enqueue a new session reminder while disabled
    const session2Start = new Date('2026-11-27T10:00:00.000Z');
    const session2 = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Blocked While Disabled',
        sessionType: 'PRESENTATION',
        sessionDate: new Date('2026-11-27'),
        startTime: session2Start,
        endTime: new Date('2026-11-27T11:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    await db.sessionBookmark.create({
      data: {
        conferenceEditionId: editionId,
        sessionId: session2.id,
        membershipId: participantMembershipId,
      },
    });
    const disabledStats = await worker2ReminderService.processDueSessionReminders(
      new Date('2026-11-27T09:56:00.000Z')
    );
    expect(disabledStats.enqueued).toBe(0);
    expect(disabledStats.skippedDisabled).toBeGreaterThanOrEqual(1);

    // Even if a SESSION_REMINDER outbox item is manually present in PENDING, delivery worker cancels it
    const raceEventId = buildSessionReminderEventId(session2.id, participantUserId, session2Start);
    await outboxService.enqueue(db, {
      eventId: raceEventId,
      conferenceEditionId: editionId,
      recipientUserId: participantUserId,
      type: 'SESSION_REMINDER',
      title: 'Race Item',
      body: 'Should be cancelled before delivery',
      data: {
        entityType: 'session',
        entityId: session2.id,
        sessionId: session2.id,
        conferenceEditionId: editionId,
        sessionStartUtc: session2Start.toISOString(),
      },
    });
    await outboxService.processPendingOutbox(50);
    expect((await db.notificationOutbox.findUnique({ where: { eventId: raceEventId } }))?.status).toBe('CANCELLED');

    // Scheduled programme publishing continues normally while reminders are disabled!
    const publishedCount = await programmeScheduler.poll();
    expect(publishedCount).toBeGreaterThanOrEqual(1);
    const reloadedScheduled = await db.session.findUnique({ where: { id: scheduledSession.id } });
    expect(reloadedScheduled?.status).toBe('PUBLISHED');
  });

  it('re-enabling resumes future reminders without sending old backlog and handles concurrent toggles safely', async () => {
    const baseUrl = `/api/v1/admin/conferences/${editionId}/notifications/settings/session-reminders`;

    // Concurrent disable & enable operations serialize safely via advisory lock
    await Promise.all([
      settingsService.updateEnabledSetting(editionId, adminUserId, false, 'Concurrent off'),
      settingsService.updateEnabledSetting(editionId, adminUserId, true, 'Concurrent on'),
    ]);

    const enableRes = await request(app())
      .put(baseUrl)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: true, reason: 'Resumed after maintenance' });
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.data.newValue).toBe(true);

    // Past session (already started) must NOT send backlog
    const pastStart = new Date('2026-11-28T08:00:00.000Z');
    const pastSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Old Backlog Session',
        sessionType: 'PRESENTATION',
        sessionDate: new Date('2026-11-28'),
        startTime: pastStart,
        endTime: new Date('2026-11-28T09:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    await db.sessionBookmark.create({
      data: {
        conferenceEditionId: editionId,
        sessionId: pastSession.id,
        membershipId: participantMembershipId,
      },
    });

    // Future eligible session in T-5m window MUST send reminder
    const futureStart = new Date('2026-11-28T10:00:00.000Z');
    const futureSession = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        roomId,
        title: 'Resumed Future Session',
        sessionType: 'KEYNOTE',
        sessionDate: new Date('2026-11-28'),
        startTime: futureStart,
        endTime: new Date('2026-11-28T11:00:00.000Z'),
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
      },
    });
    await db.sessionBookmark.create({
      data: {
        conferenceEditionId: editionId,
        sessionId: futureSession.id,
        membershipId: participantMembershipId,
      },
    });

    const stats = await reminderService.processDueSessionReminders(
      new Date('2026-11-28T09:56:00.000Z')
    );
    expect(stats.enqueued).toBe(1);

    const pastOutbox = await db.notificationOutbox.findUnique({
      where: { eventId: buildSessionReminderEventId(pastSession.id, participantUserId, pastStart) },
    });
    expect(pastOutbox).toBeNull();

    const futureOutbox = await db.notificationOutbox.findUnique({
      where: { eventId: buildSessionReminderEventId(futureSession.id, participantUserId, futureStart) },
    });
    expect(futureOutbox?.status).toBe('PROCESSED');
  });
});
