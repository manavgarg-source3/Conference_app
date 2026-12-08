import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { hashPassword } from '../../src/modules/auth/password.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import {
  STAFF_MINIMAL_DEFAULT_PERMISSIONS,
  syncPermissionRegistry,
} from '../../src/modules/authorization/permission-registry.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Phase 2 permission enforcement tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const app = createApp({ isReady: async () => true }, { client: db });

describe('Phase 2: Complete Module-Wise Permission Enforcement Matrix', () => {
  const createdEditionIds: string[] = [];
  const createdSeriesIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  let editionA = '';
  let editionB = '';

  let staffAToken = '';
  let staffAMembershipId = '';
  let staffBToken = '';
  let staffCToken = '';
  let staffDToken = '';
  let settingsOnlyToken = '';
  let volunteerMgrToken = '';
  let certDeliveryReaderToken = '';
  let adminAToken = '';
  let editionBParticipantMembershipId = '';

  const staffPassword = 'Phase2StaffPassword123!';

  async function createStaffActor(opts: {
    editionId: string;
    label: string;
    permissionCodes: readonly string[];
  }) {
    const email = `p2-${opts.label.toLowerCase()}-${randomUUID().slice(0, 6)}@enforce.test`;
    const pwHash = await hashPassword(staffPassword);
    const user = await db.user.create({
      data: {
        email,
        normalizedEmail: email,
        name: `Phase2 ${opts.label}`,
        passwordHash: pwHash,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(user.id);

    const membership = await db.conferenceMembership.create({
      data: {
        userId: user.id,
        conferenceEditionId: opts.editionId,
        registrationId: `P2-${opts.label.toUpperCase()}-${randomUUID().slice(0, 5)}`,
        membershipType: 'STAFF',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    });

    await db.staffProfile.create({
      data: {
        membershipId: membership.id,
        conferenceEditionId: opts.editionId,
        firstName: opts.label,
        staffTier: 'COORDINATOR',
        isActive: true,
      },
    });

    if (opts.permissionCodes.length > 0) {
      const perms = await db.permission.findMany({
        where: { code: { in: [...opts.permissionCodes] } },
        select: { id: true, code: true },
      });
      await db.membershipPermissionOverride.createMany({
        data: perms.map((p) => ({
          membershipId: membership.id,
          permissionId: p.id,
          conferenceEditionId: opts.editionId,
          effect: 'GRANT',
        })),
      });
    }

    const session = await new SessionService(db).createSession(user.id);
    const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });

    return {
      userId: user.id,
      membershipId: membership.id,
      email,
      token,
    };
  }

  beforeAll(async () => {
    await db.$connect();
    await syncPermissionRegistry(db);

    const suffix = randomUUID().slice(0, 8);
    const org = await db.organization.create({
      data: { name: `Phase2 Org ${suffix}`, slug: `p2-org-${suffix}` },
    });
    createdOrgIds.push(org.id);

    const series = await db.conferenceSeries.create({
      data: { organizationId: org.id, name: `Phase2 Series ${suffix}`, slug: `p2-series-${suffix}` },
    });
    createdSeriesIds.push(series.id);

    const edA = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: `Edition A ${suffix}`,
        editionCode: `P2A${suffix.slice(0, 4).toUpperCase()}`,
        year: 2027,
        startDate: new Date('2027-05-01T00:00:00Z'),
        endDate: new Date('2027-05-03T00:00:00Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionA = edA.id;
    createdEditionIds.push(editionA);

    const edB = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: `Edition B ${suffix}`,
        editionCode: `P2B${suffix.slice(0, 4).toUpperCase()}`,
        year: 2027,
        startDate: new Date('2027-06-01T00:00:00Z'),
        endDate: new Date('2027-06-03T00:00:00Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionB = edB.id;
    createdEditionIds.push(editionB);

    const allPerms = await db.permission.findMany({ select: { id: true, code: true } });

    // Create Staff A — Read-Only (participants view + programme view only)
    const staffA = await createStaffActor({
      editionId: editionA,
      label: 'StaffA',
      permissionCodes: ['conference.read', 'participant.read', 'programme.read'],
    });
    staffAToken = staffA.token;
    staffAMembershipId = staffA.membershipId;

    // Create Staff B — Operations (attendance view/scan + transport view)
    const staffB = await createStaffActor({
      editionId: editionA,
      label: 'StaffB',
      permissionCodes: ['conference.read', 'attendance.event.read', 'attendance.scan', 'transport.read'],
    });
    staffBToken = staffB.token;

    // Create Staff C — Content & Read-only Helpdesk (programme read/update + speaker read + helpdesk read, NO helpdesk manage, NO roles/settings)
    const staffC = await createStaffActor({
      editionId: editionA,
      label: 'StaffC',
      permissionCodes: ['conference.read', 'programme.read', 'programme.session.update', 'speaker.read', 'helpdesk.ticket.read'],
    });
    staffCToken = staffC.token;

    // Create Staff D — Restricted baseline only
    const staffD = await createStaffActor({
      editionId: editionA,
      label: 'StaffD',
      permissionCodes: [...STAFF_MINIMAL_DEFAULT_PERMISSIONS],
    });
    staffDToken = staffD.token;

    const settingsOnly = await createStaffActor({
      editionId: editionA,
      label: 'SettingsOnly',
      permissionCodes: ['conference.read', 'settings.manage'],
    });
    settingsOnlyToken = settingsOnly.token;

    // Create Volunteer Manager (must NOT gain helpdesk access!)
    const volMgr = await createStaffActor({
      editionId: editionA,
      label: 'VolMgr',
      permissionCodes: ['conference.read', 'volunteer.manage'],
    });
    volunteerMgrToken = volMgr.token;

    // Create Certificate Delivery Read-Only (must NOT export delivery CSV!)
    const certReader = await createStaffActor({
      editionId: editionA,
      label: 'CertRead',
      permissionCodes: ['conference.read', 'certificate.delivery.read'],
    });
    certDeliveryReaderToken = certReader.token;

    // Full Admin in Edition A
    const adminA = await createStaffActor({
      editionId: editionA,
      label: 'AdminA',
      permissionCodes: allPerms.map((p) => p.code),
    });
    adminAToken = adminA.token;

    // Seed a participant inside Edition B to test cross-edition resource isolation
    const bUser = await db.user.create({
      data: {
        email: `b-part-${suffix}@enforce.test`,
        normalizedEmail: `b-part-${suffix}@enforce.test`,
        name: 'Edition B Participant',
        status: 'ACTIVE',
      },
    });
    createdUserIds.push(bUser.id);
    const bMembership = await db.conferenceMembership.create({
      data: {
        userId: bUser.id,
        conferenceEditionId: editionB,
        registrationId: `EDB-${suffix}`,
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
      },
    });
    editionBParticipantMembershipId = bMembership.id;
    await db.participantProfile.create({
      data: { membershipId: bMembership.id, participantCategory: 'Delegate' },
    });
  });

  afterAll(async () => {
    if (createdEditionIds.length > 0) {
      await db.auditLog.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.membershipPermissionOverride.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.membershipRole.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.participantProfile.deleteMany({ where: { membership: { conferenceEditionId: { in: createdEditionIds } } } });
      await db.staffProfile.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.rolePermission.deleteMany({ where: { conferenceRole: { conferenceEditionId: { in: createdEditionIds } } } });
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.conferenceEdition.deleteMany({ where: { id: { in: createdEditionIds } } });
    }
    if (createdSeriesIds.length > 0) {
      await db.conferenceSeries.deleteMany({ where: { id: { in: createdSeriesIds } } });
    }
    if (createdOrgIds.length > 0) {
      await db.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
    }
    if (createdUserIds.length > 0) {
      await db.userSession.deleteMany({ where: { userId: { in: createdUserIds } } });
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await db.$disconnect();
  });

  it('Staff A (Read-Only): permits participants & programme views, blocks create/update/export & unrelated modules', async () => {
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/participants`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/programme/sessions`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(200);

    // View vs Export separation
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/participants/export-csv`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(403);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/participants/export-pdf`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(403);

    // Create / Update / Staff / Reports blocked
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/participants`).set('Authorization', `Bearer ${staffAToken}`).send({ name: 'X', email: 'x@test.local' })).status).toBe(403);
    expect((await request(app).patch(`/api/v1/admin/conferences/${editionA}/participants/${randomUUID()}`).set('Authorization', `Bearer ${staffAToken}`).send({ affiliation: 'Unauthorized edit' })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/participants/${randomUUID()}/revoke`).set('Authorization', `Bearer ${staffAToken}`).send({ reason: 'Unauthorized revoke' })).status).toBe(403);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/attendance/reports`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(403);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/staff`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(403);
  });

  it('Staff B (Operations): permits attendance event read + transport read, blocks participants, attendance corrections, and driver manage', async () => {
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/attendance/events`).set('Authorization', `Bearer ${staffBToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/transport/locations`).set('Authorization', `Bearer ${staffBToken}`)).status).toBe(200);

    // Scanner access does not grant manual check-in, checkout, or session attendance.
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/attendance/check-in`).set('Authorization', `Bearer ${staffBToken}`).send({ registrationId: 'REG-TEST', method: 'MANUAL' })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/attendance/check-out`).set('Authorization', `Bearer ${staffBToken}`).send({ registrationId: 'REG-TEST', method: 'MANUAL' })).status).toBe(403);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/attendance/sessions`).set('Authorization', `Bearer ${staffBToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/attendance/sessions/${randomUUID()}/mark`).set('Authorization', `Bearer ${staffBToken}`).send({ registrationId: 'REG-TEST', status: 'PRESENT' })).status).toBe(403);

    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/participants`).set('Authorization', `Bearer ${staffBToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/attendance/geofences`).set('Authorization', `Bearer ${staffBToken}`).send({ name: 'Gate', latitude: 10, longitude: 10 })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/transport/drivers`).set('Authorization', `Bearer ${staffBToken}`).send({ name: 'D', phone: '9999999999' })).status).toBe(403);
  });

  it('Staff C & Volunteer Manager: enforces Helpdesk read vs manage separation and closes volunteer.manage bypass', async () => {
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/speakers`).set('Authorization', `Bearer ${staffCToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets`).set('Authorization', `Bearer ${staffCToken}`)).status).toBe(200);

    // Helpdesk read-only CANNOT mutate tickets
    expect((await request(app).patch(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets/${randomUUID()}`).set('Authorization', `Bearer ${staffCToken}`).send({ status: 'RESOLVED' })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets/${randomUUID()}/assign`).set('Authorization', `Bearer ${staffCToken}`).send({ assignedToMembershipId: null })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets/${randomUUID()}/messages`).set('Authorization', `Bearer ${staffCToken}`).send({ message: 'hi' })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets/${randomUUID()}/notes`).set('Authorization', `Bearer ${staffCToken}`).send({ message: 'note' })).status).toBe(403);

    // programme.session.update alone cannot publish or schedule publication.
    const sessionId = randomUUID();
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/programme/sessions/${sessionId}/status`).set('Authorization', `Bearer ${staffCToken}`).send({ status: 'PUBLISHED' })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/programme/sessions/${sessionId}/publish-now`).set('Authorization', `Bearer ${staffCToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/programme/sessions/${sessionId}/schedule-publish`).set('Authorization', `Bearer ${staffCToken}`).send({ scheduledPublishAt: new Date(Date.now() + 60_000).toISOString() })).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/programme/sessions/${sessionId}/cancel-schedule`).set('Authorization', `Bearer ${staffCToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/programme/sessions/${sessionId}/unpublish`).set('Authorization', `Bearer ${staffCToken}`).send({ reason: 'Not authorized' })).status).toBe(403);

    // Volunteer manager CANNOT access helpdesk
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets`).set('Authorization', `Bearer ${volunteerMgrToken}`)).status).toBe(403);

    // settings.manage is not a Helpdesk read or management capability.
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets`).set('Authorization', `Bearer ${settingsOnlyToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/helpdesk/tickets/${randomUUID()}/messages`).set('Authorization', `Bearer ${settingsOnlyToken}`).send({ message: 'unauthorized' })).status).toBe(403);

    // Certificate delivery read CANNOT export delivery CSV
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/certificates/deliveries`).set('Authorization', `Bearer ${certDeliveryReaderToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/certificates/deliveries/export-csv`).set('Authorization', `Bearer ${certDeliveryReaderToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/certificates/deliveries/${randomUUID()}/retry-email`).set('Authorization', `Bearer ${certDeliveryReaderToken}`)).status).toBe(403);
    expect((await request(app).post(`/api/v1/admin/conferences/${editionA}/certificates/deliveries/${randomUUID()}/retry-push`).set('Authorization', `Bearer ${certDeliveryReaderToken}`)).status).toBe(403);
  });

  it('Staff D (Restricted Baseline), Unauthenticated, DENY overrides, and Cross-Edition isolation fail closed', async () => {
    // Staff D denied across all restricted modules
    const blockedEndpoints = [
      `/api/v1/admin/conferences/${editionA}/participants`,
      `/api/v1/admin/conferences/${editionA}/staff`,
      `/api/v1/admin/conferences/${editionA}/speakers`,
      `/api/v1/admin/conferences/${editionA}/programme/tracks`,
      `/api/v1/admin/conferences/${editionA}/helpdesk/tickets`,
      `/api/v1/admin/conferences/${editionA}/announcements`,
      `/api/v1/admin/conferences/${editionA}/notifications/campaigns`,
      `/api/v1/admin/conferences/${editionA}/certificates/templates`,
      `/api/v1/admin/conferences/${editionA}/attendance/events`,
      `/api/v1/admin/conferences/${editionA}/locations/venues`,
      `/api/v1/admin/conferences/${editionA}/transport/locations`,
      `/api/v1/admin/conferences/${editionA}/volunteers/dashboard`,
      `/api/v1/admin/conferences/${editionA}/access/roles`,
    ];
    for (const url of blockedEndpoints) {
      const res = await request(app).get(url).set('Authorization', `Bearer ${staffDToken}`);
      expect(res.status).toBe(403);
    }

    // Unauthenticated rejected with 401
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/participants`)).status).toBe(401);

    // Cross-edition access rejected with 403 and foreign resource ID inside editionA rejected with 404
    expect((await request(app).get(`/api/v1/admin/conferences/${editionB}/participants`).set('Authorization', `Bearer ${adminAToken}`)).status).toBe(403);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/participants/${editionBParticipantMembershipId}`).set('Authorization', `Bearer ${adminAToken}`)).status).toBe(404);

    // Participant-facing venue and transport reads are membership-scoped to the requested edition.
    expect((await request(app).get(`/api/v1/conferences/${editionA}/locations/hierarchy`).set('Authorization', `Bearer ${staffDToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/conferences/${editionA}/transport/routes`).set('Authorization', `Bearer ${staffDToken}`)).status).toBe(200);
    expect((await request(app).get(`/api/v1/conferences/${editionB}/locations/hierarchy`).set('Authorization', `Bearer ${staffDToken}`)).status).toBe(403);
    expect((await request(app).get(`/api/v1/conferences/${editionB}/transport/routes`).set('Authorization', `Bearer ${staffDToken}`)).status).toBe(403);

    // Explicit DENY overrides prior GRANT immediately on next request
    const denyRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionA}/staff/${staffAMembershipId}/permissions`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({
        overrides: [{ permissionCode: 'participant.read', effect: 'DENY' }],
        reason: 'Temporary restriction test',
      });
    expect(denyRes.status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/participants`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(403);

    // Deactivating staff revokes access immediately
    const deactRes = await request(app)
      .patch(`/api/v1/admin/conferences/${editionA}/staff/${staffAMembershipId}/status`)
      .set('Authorization', `Bearer ${adminAToken}`)
      .send({ isActive: false, reason: 'Session termination verification' });
    expect(deactRes.status).toBe(200);
    expect((await request(app).get(`/api/v1/admin/conferences/${editionA}/programme/sessions`).set('Authorization', `Bearer ${staffAToken}`)).status).toBe(401);
  });
});
