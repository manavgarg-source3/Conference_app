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
  AudienceResolverService,
  NotificationTemplateService,
  NotificationCampaignService,
} from '../../src/modules/notifications/index.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Notification campaign tests require conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const deviceTokenService = new DeviceTokenService(db);
const notificationDeliveryService = new NotificationDeliveryService(db, deviceTokenService);
const notificationOutboxService = new NotificationOutboxService(db, notificationDeliveryService);
const notificationService = new NotificationService(db, deviceTokenService, notificationOutboxService);
const audienceResolverService = new AudienceResolverService(db);
const notificationTemplateService = new NotificationTemplateService(db);
const notificationCampaignService = new NotificationCampaignService(
  db,
  audienceResolverService,
  notificationTemplateService,
  notificationOutboxService,
  notificationDeliveryService
);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';

let adminToken = '';
let adminUserId = '';
let adminMembershipId = '';

let participantToken = '';
let participantUserId = '';
let participantMembershipId = '';

function app() {
  return createApp(
    { isReady: async () => true },
    {
      client: db,
      deviceTokenService,
      notificationService,
      audienceResolverService,
      notificationTemplateService,
      notificationCampaignService,
    }
  );
}

async function createMember(targetEditionId: string, roleCode: 'PARTICIPANT' | 'ADMINISTRATOR') {
  const email = `camp-${roleCode.toLowerCase()}-${randomUUID().slice(0, 8)}@conf.org`.toLowerCase();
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

  const sessionService = new SessionService(db);
  const session = await sessionService.createSession(user.id);
  const token = await accessTokenService.sign({
    userId: user.id,
    sessionId: session.sessionId,
  });

  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);

  return { token, userId: user.id, membershipId: membership.id };
}

describe('Enterprise Notification Center & Campaign Integration Tests', () => {
  beforeAll(async () => {
    await seedPlatformData(db);

    const org = await db.organization.create({
      data: {
        name: `Notif Camp Org ${randomUUID().slice(0, 6)}`,
        slug: `notif-org-${randomUUID().slice(0, 6)}`,
      },
    });
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: {
        organizationId,
        name: 'Tech Con Series',
        slug: `tech-con-${randomUUID().slice(0, 6)}`,
      },
    });
    seriesId = series.id;

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: 'Tech Con 2026',
        editionCode: `TC26-${randomUUID().slice(0, 4)}`,
        year: 2026,
        startDate: new Date('2026-12-01'),
        endDate: new Date('2026-12-05'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;

    // Seed roles and permissions for this edition
    const permissions = await db.permission.findMany();
    const adminRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        name: 'Administrator',
        code: 'ADMINISTRATOR',
        isSystemRole: true,
      },
    });

    const participantRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        name: 'Participant',
        code: 'PARTICIPANT',
        isSystemRole: true,
      },
    });

    // Assign all permissions to Administrator role
    await db.rolePermission.createMany({
      data: permissions.map((p) => ({
        conferenceEditionId: editionId,
        conferenceRoleId: adminRole.id,
        permissionId: p.id,
      })),
      skipDuplicates: true,
    });

    // Assign participant permissions (notification.read, etc.)
    const participantPerms = permissions.filter(
      (p) => p.code === 'notification.read' || p.code === 'announcement.read'
    );
    await db.rolePermission.createMany({
      data: participantPerms.map((p) => ({
        conferenceEditionId: editionId,
        conferenceRoleId: participantRole.id,
        permissionId: p.id,
      })),
      skipDuplicates: true,
    });

    // Create Admin and Participant users
    const admin = await createMember(editionId, 'ADMINISTRATOR');
    adminToken = admin.token;
    adminUserId = admin.userId;
    adminMembershipId = admin.membershipId;

    const participant = await createMember(editionId, 'PARTICIPANT');
    participantToken = participant.token;
    participantUserId = participant.userId;
    participantMembershipId = participant.membershipId;

    // Register active device token for participant
    await deviceTokenService.registerDeviceToken(participantUserId, {
      token: `fcm-token-${randomUUID()}`,
      platform: 'ANDROID',
      deviceId: 'device-test-1',
    });
  });

  afterAll(async () => {
    try {
      if (editionId) {
        await db.notificationDelivery.deleteMany({
          where: { notification: { conferenceEditionId: editionId } },
        });
        await db.notificationOutbox.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.notification.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.notificationCampaign.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.notificationTemplate.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.membershipRole.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.rolePermission.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.conferenceRole.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.conferenceMembership.deleteMany({
          where: { conferenceEditionId: editionId },
        });
        await db.conferenceEdition.deleteMany({
          where: { id: editionId },
        });
      }
      if (seriesId) {
        await db.conferenceSeries.deleteMany({ where: { id: seriesId } });
      }
      if (organizationId) {
        await db.organization.deleteMany({ where: { id: organizationId } });
      }
      if (ownedUserIds.length > 0) {
        await db.deviceToken.deleteMany({ where: { userId: { in: ownedUserIds } } });
        await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
        await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
      }
    } catch {
      // Cleanup best effort
    } finally {
      await db.$disconnect();
    }
  });

  // ---------------------------------------------------------------------------
  // 1. RBAC & PERMISSION CHECKS
  // ---------------------------------------------------------------------------
  describe('RBAC Protection', () => {
    it('rejects unauthenticated requests to notification campaigns', async () => {
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/notifications/overview`)
        .expect(401);

      expect(res.body.success).toBe(false);
    });

    it('rejects participant lacking notification.campaign.read permission', async () => {
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/notifications/overview`)
        .set('Authorization', `Bearer ${participantToken}`)
        .expect(403);

      expect(res.body.success).toBe(false);
    });

    it('allows administrator with notification.campaign.read to get overview', async () => {
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/notifications/overview`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('totalCampaigns');
      expect(res.body.data).toHaveProperty('totalActiveDevices');
      expect(res.body.data.totalActiveDevices).toBeGreaterThanOrEqual(1);
    });
  });

  // ---------------------------------------------------------------------------
  // 2. AUDIENCE PREVIEW
  // ---------------------------------------------------------------------------
  describe('Audience Resolver & Preview', () => {
    it('authoritatively previews audience for ALL members', async () => {
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/audience/preview`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          targetCriteria: {
            targetType: 'ALL',
            excludeOptedOut: true,
          },
          sampleLimit: 10,
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.estimatedEligible).toBeGreaterThanOrEqual(2);
      expect(res.body.data.estimatedActiveDevices).toBeGreaterThanOrEqual(1);
      expect(res.body.data.sampleRecipients.length).toBeGreaterThan(0);
      // Ensure email masking protects privacy
      expect(res.body.data.sampleRecipients[0].email).toContain('*');
    });

    it('filters audience by role code', async () => {
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/audience/preview`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          targetCriteria: {
            targetType: 'ROLES',
            roles: ['ADMINISTRATOR'],
          },
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.estimatedEligible).toBe(1);
    });
  });

  // ---------------------------------------------------------------------------
  // 3. TEMPLATE MANAGEMENT
  // ---------------------------------------------------------------------------
  describe('Notification Template Management', () => {
    let createdTemplateId = '';

    it('creates a new notification template with variables', async () => {
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notification-templates`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Keynote Welcome',
          description: 'Welcome notice for keynote attendees',
          category: 'PROGRAMME_SCHEDULE',
          title: 'Welcome {{participantName}} to {{conferenceName}}',
          body: 'Hello {{participantName}}, the keynote is about to start.',
          variables: ['participantName', 'conferenceName'],
          channels: ['PUSH', 'IN_APP'],
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Keynote Welcome');
      createdTemplateId = res.body.data.id;
    });

    it('lists templates available for the edition', async () => {
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/notification-templates`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('updates an existing template', async () => {
      const res = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/notification-templates/${createdTemplateId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          description: 'Updated description for keynote',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.description).toBe('Updated description for keynote');
    });

    it('deletes a template', async () => {
      const res = await request(app())
        .delete(`/api/v1/admin/conferences/${editionId}/notification-templates/${createdTemplateId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.deletedId).toBe(createdTemplateId);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. CAMPAIGN LIFECYCLE & DISPATCH
  // ---------------------------------------------------------------------------
  describe('Campaign Lifecycle & Execution', () => {
    let campaignId = '';

    it('creates a draft campaign with audience resolution', async () => {
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/campaigns`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Welcome Broadcast',
          title: 'Hello {{participantName}}',
          body: 'Welcome to {{conferenceName}}. Have a great day!',
          category: 'GENERAL',
          priority: 'NORMAL',
          channels: ['PUSH', 'IN_APP'],
          targetCriteria: {
            targetType: 'ALL',
          },
          sendNow: false,
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('DRAFT');
      expect(res.body.data.estimatedRecipients).toBeGreaterThanOrEqual(2);
      campaignId = res.body.data.id;
    });

    it('updates a draft campaign', async () => {
      const res = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/notifications/campaigns/${campaignId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Important Notice: {{participantName}}',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.title).toBe('Important Notice: {{participantName}}');
    });

    it('duplicates a campaign into a new draft', async () => {
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/campaigns/${campaignId}/duplicate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toContain('(Copy)');
      expect(res.body.data.status).toBe('DRAFT');
    });

    it('schedules a campaign for future delivery', async () => {
      const futureDate = new Date(Date.now() + 3600 * 1000).toISOString();
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/campaigns/${campaignId}/schedule`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          scheduledAt: futureDate,
          timezone: 'UTC',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('SCHEDULED');
    });

    it('cancels a scheduled campaign', async () => {
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/campaigns/${campaignId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('CANCELLED');
    });

    it('immediately broadcasts a campaign and interpolates variables', async () => {
      // Create a fresh draft to send
      const createRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/campaigns`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Immediate Alert',
          title: 'Special Greeting {{participantName}}',
          body: 'Check-in confirmed for {{conferenceName}}.',
          category: 'GENERAL',
          priority: 'NORMAL',
          channels: ['PUSH', 'IN_APP'],
          targetCriteria: {
            targetType: 'ALL',
          },
          sendNow: false,
        })
        .expect(201);

      const alertCampaignId = createRes.body.data.id;

      // Execute broadcast
      const sendRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/campaigns/${alertCampaignId}/send`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(sendRes.body.success).toBe(true);
      expect(sendRes.body.data.status).toBe('SENT');
      expect(sendRes.body.data.actualRecipients).toBeGreaterThanOrEqual(2);

      // Verify outbox items were created with campaignId
      const outboxItems = await db.notificationOutbox.findMany({
        where: { campaignId: alertCampaignId },
      });
      expect(outboxItems.length).toBeGreaterThanOrEqual(2);

      // Verify template variables were interpolated in outbox records
      const participantItem = outboxItems.find((o) => o.recipientUserId === participantUserId);
      expect(participantItem).toBeDefined();
      expect(participantItem!.title).toContain('Attendee');
      expect(participantItem!.body).toContain('Tech Con 2026');

      // Verify campaign analytics endpoint
      const analyticsRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/notifications/campaigns/${alertCampaignId}/analytics`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(analyticsRes.body.success).toBe(true);
      expect(analyticsRes.body.data.campaignId).toBe(alertCampaignId);
      expect(analyticsRes.body.data.queuedDeliveries).toBeGreaterThanOrEqual(2);
    });

    it('executes test send to admin devices', async () => {
      const res = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/notifications/test-send`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          title: 'Test Notification Alert',
          body: 'Testing preview rendering on devices.',
          category: 'GENERAL',
          priority: 'NORMAL',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.deliveredInApp).toBe(true);

      // Verify in-app notification exists for admin with [TEST] prefix
      const adminNotif = await db.notification.findFirst({
        where: {
          recipientUserId: adminUserId,
          title: '[TEST] Test Notification Alert',
        },
      });
      expect(adminNotif).not.toBeNull();
    });
  });
});
