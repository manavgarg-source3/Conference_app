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
import {
  DeviceTokenService,
  NotificationDeliveryService,
  NotificationOutboxService,
  NotificationService,
} from '../../src/modules/notifications/index.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Notification tests require conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const deviceTokenService = new DeviceTokenService(db);
const notificationDeliveryService = new NotificationDeliveryService(db, deviceTokenService);
const notificationOutboxService = new NotificationOutboxService(db, notificationDeliveryService);
const notificationService = new NotificationService(db, deviceTokenService, notificationOutboxService);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';

let user1Token = '';
let user1Id = '';
let user1MembershipId = '';

let user2Token = '';
let user2Id = '';
let user2MembershipId = '';

function app() {
  return createApp(
    { isReady: async () => true },
    { client: db, deviceTokenService, notificationService }
  );
}

async function createMember(targetEditionId: string, roleCode: 'PARTICIPANT' | 'ADMINISTRATOR') {
  const email = `notif-${roleCode.toLowerCase()}-${randomUUID().slice(0, 8)}@conf.org`.toLowerCase();
  const passwordHash = await hashPassword('SecurePass123!');
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email,
      name: `${roleCode === 'ADMINISTRATOR' ? 'Admin' : 'Attendee'} ${randomUUID().slice(0, 4)}`,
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
    where: { conferenceEditionId_code: { conferenceEditionId: targetEditionId, code: roleCode } },
  });

  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: targetEditionId },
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

describe('Firebase Cloud Messaging & Push Notification Infrastructure (Phase 1-15)', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: {
        name: `Notification Org ${randomUUID().slice(0, 6)}`,
        slug: `notif-org-${randomUUID().slice(0, 6)}`,
      },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: {
        organizationId: org.id,
        name: 'Tech Conclave Series',
        slug: `tech-conclave-${randomUUID().slice(0, 6)}`,
      },
    });
    seriesId = series.id;

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: 'Tech Conclave 2027',
        editionCode: `TC-${randomUUID().slice(0, 4).toUpperCase()}`,
        year: 2027,
        startDate: new Date('2027-04-01'),
        endDate: new Date('2027-04-04'),
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;

    for (const role of [
      { code: 'PARTICIPANT', name: 'Conference Participant' },
      { code: 'ADMINISTRATOR', name: 'Conference Administrator' },
    ]) {
      await db.conferenceRole.create({
        data: {
          conferenceEditionId: edition.id,
          code: role.code,
          name: role.name,
          isSystemRole: true,
        },
      });
    }

    const u1 = await createMember(editionId, 'PARTICIPANT');
    user1Id = u1.userId;
    user1MembershipId = u1.membershipId;
    user1Token = u1.token;

    const u2 = await createMember(editionId, 'PARTICIPANT');
    user2Id = u2.userId;
    user2MembershipId = u2.membershipId;
    user2Token = u2.token;
  });

  afterAll(async () => {
    await db.notificationDelivery.deleteMany({
      where: { notification: { recipientUserId: { in: ownedUserIds } } },
    });
    await db.notification.deleteMany({
      where: { recipientUserId: { in: ownedUserIds } },
    });
    await db.notificationOutbox.deleteMany({
      where: { recipientUserId: { in: ownedUserIds } },
    });
    await db.deviceToken.deleteMany({
      where: { userId: { in: ownedUserIds } },
    });
    await db.membershipRole.deleteMany({
      where: { membershipId: { in: ownedMembershipIds } },
    });
    await db.userSession.deleteMany({
      where: { userId: { in: ownedUserIds } },
    });
    await db.conferenceMembership.deleteMany({
      where: { id: { in: ownedMembershipIds } },
    });
    await db.user.deleteMany({
      where: { id: { in: ownedUserIds } },
    });
    if (editionId) {
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.conferenceEdition.delete({ where: { id: editionId } }).catch(() => {});
    }
    if (seriesId) {
      await db.conferenceSeries.delete({ where: { id: seriesId } }).catch(() => {});
    }
    if (organizationId) {
      await db.organization.delete({ where: { id: organizationId } }).catch(() => {});
    }
  });

  // =========================================================================
  // 1. Device Token Registration & Security
  // =========================================================================

  it('registers a device token for authenticated user and masks token in response', async () => {
    const fcmToken = `fcm-token-sample-${randomUUID()}`;
    const res = await request(app())
      .post('/api/v1/me/devices/register')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        token: fcmToken,
        platform: 'ANDROID',
        deviceId: 'device-android-001',
        deviceName: 'Pixel 8 Pro',
        appVersion: '1.0.0',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.device).toBeDefined();
    expect(res.body.device.platform).toBe('ANDROID');
    expect(res.body.device.deviceName).toBe('Pixel 8 Pro');
    // Full token must NOT be exposed
    expect(res.body.device.maskedToken).toMatch(/^fcm-.*$/);
    expect(res.body.device.maskedToken).not.toBe(fcmToken);

    // Verify persisted in DB
    const stored = await db.deviceToken.findUnique({
      where: { token: fcmToken },
    });
    expect(stored).not.toBeNull();
    expect(stored?.userId).toBe(user1Id);
    expect(stored?.isActive).toBe(true);
  });

  it('updates metadata on re-registration without creating duplicates', async () => {
    const fcmToken = `fcm-token-reuse-${randomUUID()}`;
    await deviceTokenService.registerDeviceToken(user1Id, {
      token: fcmToken,
      platform: 'ANDROID',
      deviceId: 'device-002',
      deviceName: 'Old Phone',
    });

    const res = await request(app())
      .post('/api/v1/me/devices/register')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        token: fcmToken,
        platform: 'ANDROID',
        deviceId: 'device-002',
        deviceName: 'Updated Phone Name',
        appVersion: '1.2.0',
      });

    expect(res.status).toBe(200);
    expect(res.body.device.deviceName).toBe('Updated Phone Name');
    expect(res.body.device.appVersion).toBe('1.2.0');

    const count = await db.deviceToken.count({ where: { token: fcmToken } });
    expect(count).toBe(1);
  });

  it('registers WEB platform token, deactivates stale token on rotation/account switch, and unregisters cleanly by deviceId', async () => {
    const webDeviceId = `web-pwa-${randomUUID()}`;
    const webToken1 = `fcm-web-token-v1-${randomUUID()}`;
    const webToken2 = `fcm-web-token-v2-${randomUUID()}`;

    const reg1 = await request(app())
      .post('/api/v1/me/devices/register')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({
        token: webToken1,
        platform: 'WEB',
        deviceId: webDeviceId,
        deviceName: 'Chrome Desktop PWA',
        appVersion: 'pwa-web',
      });

    expect(reg1.status).toBe(200);
    expect(reg1.body.device.platform).toBe('WEB');
    expect(reg1.body.device.deviceId).toBe(webDeviceId);

    // Token rotation or account switch on same browser deactivates previous WEB token for that deviceId
    const reg2 = await request(app())
      .post('/api/v1/me/devices/register')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        token: webToken2,
        platform: 'WEB',
        deviceId: webDeviceId,
        deviceName: 'Chrome Desktop PWA',
      });

    expect(reg2.status).toBe(200);
    const oldRow = await db.deviceToken.findUnique({ where: { token: webToken1 } });
    const newRow = await db.deviceToken.findUnique({ where: { token: webToken2 } });
    expect(oldRow?.isActive).toBe(false);
    expect(newRow?.isActive).toBe(true);
    expect(newRow?.userId).toBe(user2Id);

    // User 1 cannot delete User 2's WEB device
    const crossUserDelete = await request(app())
      .delete(`/api/v1/me/devices/${encodeURIComponent(webDeviceId)}`)
      .set('Authorization', `Bearer ${user1Token}`);
    expect(crossUserDelete.status).toBe(200);
    expect(crossUserDelete.body.count).toBe(0);

    // User 2 unregisters own browser cleanly by deviceId
    const ownDelete = await request(app())
      .delete(`/api/v1/me/devices/${encodeURIComponent(webDeviceId)}`)
      .set('Authorization', `Bearer ${user2Token}`);
    expect(ownDelete.status).toBe(200);
    expect(ownDelete.body.count).toBe(1);

    const afterDelete = await db.deviceToken.findUnique({ where: { token: webToken2 } });
    expect(afterDelete?.isActive).toBe(false);
  });

  it('reassigns token to new user on account switch preventing notification leakage', async () => {
    const sharedToken = `fcm-token-shared-device-${randomUUID()}`;

    // User 1 registers device
    await deviceTokenService.registerDeviceToken(user1Id, {
      token: sharedToken,
      platform: 'ANDROID',
      deviceId: 'shared-device',
      deviceName: 'Office Tablet',
    });

    let stored = await db.deviceToken.findUnique({ where: { token: sharedToken } });
    expect(stored?.userId).toBe(user1Id);

    // User 2 logs into the same device and registers the token
    const res = await request(app())
      .post('/api/v1/me/devices/register')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({
        token: sharedToken,
        platform: 'ANDROID',
        deviceId: 'shared-device',
        deviceName: 'Office Tablet',
      });

    expect(res.status).toBe(200);

    // The token is now reassigned to User 2
    stored = await db.deviceToken.findUnique({ where: { token: sharedToken } });
    expect(stored?.userId).toBe(user2Id);
    expect(stored?.isActive).toBe(true);
  });

  it('lists active devices for the user with masked tokens', async () => {
    const res = await request(app())
      .get('/api/v1/me/devices')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.devices)).toBe(true);
    for (const d of res.body.devices) {
      expect(d.maskedToken).toBeDefined();
      expect(d.token).toBeUndefined();
    }
  });

  it('deactivates a device upon unregister / logout', async () => {
    const logoutToken = `fcm-token-logout-${randomUUID()}`;
    const dev = await deviceTokenService.registerDeviceToken(user1Id, {
      token: logoutToken,
      deviceId: 'logout-device-id',
    });

    const res = await request(app())
      .delete('/api/v1/me/devices/logout-device-id')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const stored = await db.deviceToken.findUnique({ where: { id: dev.id } });
    expect(stored?.isActive).toBe(false);
  });

  // =========================================================================
  // 2. Notification Centre (In-App Inbox)
  // =========================================================================

  it('lists notifications, checks unread count, and marks notifications as read', async () => {
    // Seed 2 notifications for user1
    const n1 = await db.notification.create({
      data: {
        recipientUserId: user1Id,
        conferenceEditionId: editionId,
        type: 'ANNOUNCEMENT',
        title: 'Keynote Speaker Announcement',
        body: 'Dr. Jane has been confirmed for the opening keynote.',
        priority: 'NORMAL',
      },
    });

    const n2 = await db.notification.create({
      data: {
        recipientUserId: user1Id,
        conferenceEditionId: editionId,
        type: 'SCHEDULE_UPDATE',
        title: 'Room Change',
        body: 'Session A moved to Hall B.',
        priority: 'HIGH',
      },
    });

    // 1. Get unread count
    const countRes = await request(app())
      .get(`/api/v1/me/notifications/unread-count?conferenceEditionId=${editionId}`)
      .set('Authorization', `Bearer ${user1Token}`);

    expect(countRes.status).toBe(200);
    expect(countRes.body.unreadCount).toBeGreaterThanOrEqual(2);

    // 2. List notifications
    const listRes = await request(app())
      .get(`/api/v1/me/notifications?conferenceEditionId=${editionId}`)
      .set('Authorization', `Bearer ${user1Token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(2);
    expect(listRes.body.items[0].title).toBeDefined();

    // 3. Mark single notification as read
    const readRes = await request(app())
      .post(`/api/v1/me/notifications/${n1.id}/read`)
      .set('Authorization', `Bearer ${user1Token}`);

    expect(readRes.status).toBe(200);
    expect(readRes.body.notification.readAt).not.toBeNull();

    // 4. Mark all as read
    const readAllRes = await request(app())
      .post('/api/v1/me/notifications/read-all')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ conferenceEditionId: editionId });

    expect(readAllRes.status).toBe(200);

    const finalCount = await notificationService.getUnreadCount(user1Id, editionId);
    expect(finalCount.unreadCount).toBe(0);
  });

  // =========================================================================
  // 3. Outbox Processing, Preferences & Delivery
  // =========================================================================

  it('enforces idempotency on outbox events with identical eventId', async () => {
    const eventId = `test_idempotent_event_${randomUUID()}`;

    const id1 = await notificationOutboxService.enqueue(db, {
      eventId,
      conferenceEditionId: editionId,
      recipientUserId: user1Id,
      type: 'ANNOUNCEMENT',
      title: 'Idempotent Alert',
      body: 'This should only be enqueued once.',
    });

    const id2 = await notificationOutboxService.enqueue(db, {
      eventId,
      conferenceEditionId: editionId,
      recipientUserId: user1Id,
      type: 'ANNOUNCEMENT',
      title: 'Idempotent Alert',
      body: 'This should only be enqueued once.',
    });

    expect(id1).toBe(id2);

    const count = await db.notificationOutbox.count({ where: { eventId } });
    expect(count).toBe(1);
  });

  it('cancels outbox notification when recipient has opted out of that category', async () => {
    // Set user2 preference to opt-out of announcements
    await db.user.update({
      where: { id: user2Id },
      data: {
        preferences: {
          notificationPreferences: {
            announcements: false,
            scheduleUpdates: true,
          },
        },
      },
    });

    const eventId = `optout_test_${randomUUID()}`;
    await notificationOutboxService.enqueue(db, {
      eventId,
      conferenceEditionId: editionId,
      recipientUserId: user2Id,
      type: 'ANNOUNCEMENT',
      title: 'Routine Notice',
      body: 'Routine non-urgent notice.',
      priority: 'NORMAL',
    });

    const result = await notificationOutboxService.processPendingOutbox(10);
    expect(result.cancelled).toBeGreaterThanOrEqual(1);

    const outboxRecord = await db.notificationOutbox.findUnique({ where: { eventId } });
    expect(outboxRecord?.status).toBe('CANCELLED');
    expect(outboxRecord?.lastError).toContain('opted out');
  });

  it('delivers URGENT announcement even if user opted out of ordinary announcements', async () => {
    // User 2 has announcements: false
    const eventId = `urgent_bypass_${randomUUID()}`;
    await notificationOutboxService.enqueue(db, {
      eventId,
      conferenceEditionId: editionId,
      recipientUserId: user2Id,
      type: 'ANNOUNCEMENT',
      title: 'EMERGENCY WEATHER ALERT',
      body: 'Severe weather warning. Sessions in Quad suspended.',
      priority: 'URGENT',
    });

    const result = await notificationOutboxService.processPendingOutbox(10);
    expect(result.processed).toBeGreaterThanOrEqual(1);

    const outboxRecord = await db.notificationOutbox.findUnique({ where: { eventId } });
    expect(outboxRecord?.status).toBe('PROCESSED');
  });

  it('creates notification and delivers push to active devices during outbox processing', async () => {
    const devToken = `fcm-push-delivery-${randomUUID()}`;
    await deviceTokenService.registerDeviceToken(user1Id, {
      token: devToken,
      platform: 'ANDROID',
      deviceName: 'Delivery Test Device',
    });

    const eventId = `delivery_test_${randomUUID()}`;
    await notificationOutboxService.enqueue(db, {
      eventId,
      conferenceEditionId: editionId,
      recipientUserId: user1Id,
      type: 'TRANSPORT_ALERT',
      title: 'Shuttle Departure',
      body: 'Your shuttle departs in 10 minutes from Gate 3.',
      priority: 'HIGH',
    });

    const result = await notificationOutboxService.processPendingOutbox(10);
    expect(result.processed).toBeGreaterThanOrEqual(1);
    expect(result.delivered).toBeGreaterThanOrEqual(1);

    // Verify NotificationDelivery record created
    const deliveries = await db.notificationDelivery.findMany({
      where: { notification: { recipientUserId: user1Id, type: 'TRANSPORT_ALERT' } },
    });
    expect(deliveries.length).toBeGreaterThanOrEqual(1);
    expect(deliveries[0]?.status).toBe('ACCEPTED_BY_FCM');
  });
});
