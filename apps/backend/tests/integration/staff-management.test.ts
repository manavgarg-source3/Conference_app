import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { EmailDelivery, InvitationEmail } from '../../src/infrastructure/email/email-delivery.js';
import { hashPassword } from '../../src/modules/auth/password.service.js';
import { STAFF_MINIMAL_DEFAULT_PERMISSIONS, syncPermissionRegistry } from '../../src/modules/authorization/permission-registry.js';
import { StaffService } from '../../src/modules/staff/staff.service.js';
import { InvitationService } from '../../src/modules/invitations/invitation.service.js';
import { AdminParticipantService } from '../../src/modules/participants/admin-participant.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Staff management tests require conference_platform_test.');
}

class CaptureEmailDelivery implements EmailDelivery {
  readonly messages: InvitationEmail[] = [];
  async sendInvitation(message: InvitationEmail): Promise<void> {
    this.messages.push(message);
  }
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const emailCapture = new CaptureEmailDelivery();
const invitationService = new InvitationService(db, emailCapture);
const staffService = new StaffService(db, invitationService);
const participantService = new AdminParticipantService(db, invitationService);
const app = createApp(
  { isReady: async () => true },
  {
    client: db,
    staffService,
    adminParticipantService: participantService,
  },
);

describe('Phase 1: Staff Management & Permission System Foundation', () => {
  const createdEditionIds: string[] = [];
  const createdSeriesIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  let editionId = '';
  let otherEditionId = '';
  let adminToken = '';
  let adminMembershipId = '';
  let limitedAdminToken = '';
  let adminPassword = 'RootAdminPassword123!';

  beforeAll(async () => {
    await db.$connect();
    const permMap = await syncPermissionRegistry(db);

    const suffix = randomUUID().slice(0, 8);
    const org = await db.organization.create({
      data: { name: `Staff Org ${suffix}`, slug: `staff-org-${suffix}` },
    });
    createdOrgIds.push(org.id);

    const series = await db.conferenceSeries.create({
      data: { organizationId: org.id, name: `Staff Series ${suffix}`, slug: `staff-series-${suffix}` },
    });
    createdSeriesIds.push(series.id);

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: `Staff Conf A ${suffix}`,
        editionCode: `STFA${suffix.slice(0, 4).toUpperCase()}`,
        year: 2027,
        startDate: new Date('2027-02-01T00:00:00.000Z'),
        endDate: new Date('2027-02-03T00:00:00.000Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;
    createdEditionIds.push(edition.id);

    const otherEdition = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: `Staff Conf B ${suffix}`,
        editionCode: `STFB${suffix.slice(0, 4).toUpperCase()}`,
        year: 2027,
        startDate: new Date('2027-03-01T00:00:00.000Z'),
        endDate: new Date('2027-03-03T00:00:00.000Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    otherEditionId = otherEdition.id;
    createdEditionIds.push(otherEdition.id);

    const allPerms = await db.permission.findMany({ select: { id: true, code: true } });

    const adminRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        code: 'ADMINISTRATOR',
        name: 'Conference Administrator',
        isSystemRole: true,
        isActive: true,
      },
    });
    await db.rolePermission.createMany({
      data: allPerms.map((p) => ({
        conferenceRoleId: adminRole.id,
        permissionId: p.id,
        conferenceEditionId: editionId,
      })),
    });

    const staffRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        code: 'STAFF',
        name: 'Conference Staff',
        isSystemRole: true,
        isActive: true,
      },
    });
    for (const code of STAFF_MINIMAL_DEFAULT_PERMISSIONS) {
      const pid = permMap.get(code);
      if (pid) {
        await db.rolePermission.create({
          data: { conferenceRoleId: staffRole.id, permissionId: pid, conferenceEditionId: editionId },
        });
      }
    }

    // Delegated role with ONLY staff.read + staff.permissions.manage (no settings.manage / participant.read)
    const staffManagerRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        code: 'STAFF_DELEGATE',
        name: 'Staff Delegate Manager',
        isSystemRole: false,
        isActive: true,
      },
    });
    for (const code of ['conference.read', 'staff.read', 'staff.permissions.manage']) {
      const pid = permMap.get(code)!;
      await db.rolePermission.create({
        data: { conferenceRoleId: staffManagerRole.id, permissionId: pid, conferenceEditionId: editionId },
      });
    }

    const pwHash = await hashPassword(adminPassword);

    // Primary Administrator (sole ADMINISTRATOR in editionId!)
    const adminUser = await db.user.create({
      data: {
        email: `sole-admin-${suffix}@staff.test`,
        normalizedEmail: `sole-admin-${suffix}@staff.test`,
        name: 'Sole Admin',
        passwordHash: pwHash,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(adminUser.id);
    const adminMembership = await db.conferenceMembership.create({
      data: {
        userId: adminUser.id,
        conferenceEditionId: editionId,
        registrationId: `ADM-${suffix}`,
        membershipType: 'STAFF',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    });
    adminMembershipId = adminMembership.id;
    await db.staffProfile.create({
      data: {
        membershipId: adminMembership.id,
        conferenceEditionId: editionId,
        firstName: 'Sole',
        lastName: 'Admin',
        staffTier: 'CHAIRPERSON',
        displayOrder: 0,
        isActive: true,
      },
    });
    await db.membershipRole.create({
      data: { membershipId: adminMembership.id, conferenceRoleId: adminRole.id, conferenceEditionId: editionId },
    });

    // Limited Delegate Manager
    const limitedUser = await db.user.create({
      data: {
        email: `limited-mgr-${suffix}@staff.test`,
        normalizedEmail: `limited-mgr-${suffix}@staff.test`,
        name: 'Limited Manager',
        passwordHash: pwHash,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(limitedUser.id);
    const limitedMembership = await db.conferenceMembership.create({
      data: {
        userId: limitedUser.id,
        conferenceEditionId: editionId,
        registrationId: `LMG-${suffix}`,
        membershipType: 'STAFF',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    });
    await db.staffProfile.create({
      data: {
        membershipId: limitedMembership.id,
        conferenceEditionId: editionId,
        firstName: 'Limited',
        lastName: 'Manager',
        staffTier: 'MANAGER',
        displayOrder: 1,
        isActive: true,
      },
    });
    await db.membershipRole.create({
      data: { membershipId: limitedMembership.id, conferenceRoleId: staffManagerRole.id, conferenceEditionId: editionId },
    });

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: adminUser.email, password: adminPassword });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;

    const limitedLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: limitedUser.email, password: adminPassword });
    expect(limitedLogin.status).toBe(200);
    limitedAdminToken = limitedLogin.body.data.accessToken;
  });

  afterAll(async () => {
    if (createdEditionIds.length > 0) {
      await db.auditLog.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.invitation.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.membershipPermissionOverride.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.membershipRole.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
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

  it('creates staff via secure invitation flow, receives minimal default permissions, activates, and returns mobile-compatible permission contract', async () => {
    const email = `neha-${randomUUID().slice(0, 6)}@staff.test`;

    // Invalid URL & duplicate/validation check
    const badRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/staff`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Neha',
        email,
        linkedinUrl: 'javascript:alert(1)',
        accountSetupMode: 'INVITATION',
      });
    expect(badRes.status).toBe(400);

    // Valid invitation-based staff creation (showOnMobileApp=true must NOT grant permissions)
    const createRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/staff`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Neha',
        lastName: 'Sharma',
        email,
        phone: '+91-9988776655',
        designation: 'Programme Coordinator',
        department: 'Academic Tracks',
        staffTier: 'COORDINATOR',
        linkedinUrl: 'https://www.linkedin.com/in/neha-sharma',
        showOnMobileApp: true,
        accountSetupMode: 'INVITATION',
      });

    expect(createRes.status).toBe(201);
    const createdStaff = createRes.body.data.staff;
    createdUserIds.push(createdStaff.userId);
    expect(createdStaff.passwordHash).toBeUndefined();
    expect(createdStaff.roles.map((r: { code: string }) => r.code)).toEqual(['STAFF']);
    expect(createdStaff.showOnMobileApp).toBe(true);
    expect(createdStaff.registrationId).toMatch(/^STF-/);

    // Duplicate email rejected
    const dupRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/staff`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Duplicate',
        email,
        accountSetupMode: 'INVITATION',
      });
    expect(dupRes.status).toBe(409);

    // Extract token from captured invitation email and activate account
    const latestEmail = emailCapture.messages.at(-1);
    expect(latestEmail?.to).toBe(email);
    const tokenMatch = /token=([A-Za-z0-9_-]{43})/.exec(latestEmail?.text ?? '');
    expect(tokenMatch?.[1]).toBeDefined();

    const staffPassword = 'NehaSecurePassword123!';
    const activateRes = await request(app)
      .post('/api/v1/auth/activate')
      .send({
        invitationToken: tokenMatch![1],
        password: staffPassword,
        passwordConfirmation: staffPassword,
      });
    expect(activateRes.status).toBe(200);

    // Staff logs in & receives ONLY minimal conference.read (never copies admin permissions)
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: email, password: staffPassword });
    expect(loginRes.status).toBe(200);
    const staffToken = loginRes.body.data.accessToken;

    const permsRes = await request(app)
      .get(`/api/v1/auth/permissions?conferenceEditionId=${editionId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(permsRes.status).toBe(200);
    expect(permsRes.body.data.permissionCodes).toEqual(['conference.read']);
    expect(permsRes.body.data.staffProfile.showOnMobileApp).toBe(true);

    // Default deny: direct API call without participant.read / staff.read must return 403
    const deniedStaffList = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/staff`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(deniedStaffList.status).toBe(403);

    // Grant participant.read explicitly -> survives logout & login -> then revoke -> immediately blocks access
    const permResBefore = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/staff/${createdStaff.membershipId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(permResBefore.status).toBe(200);
    const initialVer = permResBefore.body.data.permissionsVersion;

    const grantRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/${createdStaff.membershipId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [{ permissionCode: 'participant.read', effect: 'GRANT' }],
        expectedPermissionsVersion: initialVer,
        reason: 'Needs participant lookup desk access',
      });
    expect(grantRes.status).toBe(200);
    expect(grantRes.body.data.effectivePermissions).toContain('participant.read');
    const updatedVer = grantRes.body.data.permissionsVersion;
    expect(updatedVer).toBeGreaterThan(initialVer);

    // A fresh read for the portal must reconstruct the saved override from persisted records.
    const reloadedPortalRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/staff/${createdStaff.membershipId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reloadedPortalRes.status).toBe(200);
    expect(reloadedPortalRes.body.data.effectivePermissions).toEqual([
      'conference.read',
      'participant.read',
    ]);
    expect(reloadedPortalRes.body.data.permissionsVersion).toBe(updatedVer);

    // Logout & re-login -> permission persists
    await request(app).post('/api/v1/auth/logout').set('Authorization', `Bearer ${staffToken}`);
    const reloginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: email, password: staffPassword });
    expect(reloginRes.status).toBe(200);
    const staffToken2 = reloginRes.body.data.accessToken;

    const partRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${staffToken2}`);
    expect(partRes.status).toBe(200);

    const permissionsAfterLogin = await request(app)
      .get(`/api/v1/auth/permissions?conferenceEditionId=${editionId}`)
      .set('Authorization', `Bearer ${staffToken2}`);
    expect(permissionsAfterLogin.status).toBe(200);
    expect(permissionsAfterLogin.body.data.permissionCodes).toEqual([
      'conference.read',
      'participant.read',
    ]);
    expect(permissionsAfterLogin.body.data.permissionsMetadata.map((item: { key: string }) => item.key))
      .toEqual(permissionsAfterLogin.body.data.permissionCodes);
    expect(permissionsAfterLogin.body.data.staffProfile.showOnMobileApp).toBe(true);

    // Stale expectedPermissionsVersion rejected with 409 CONCURRENT_MODIFICATION
    const staleUpdate = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/${createdStaff.membershipId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [{ permissionCode: 'speaker.read', effect: 'GRANT' }],
        expectedPermissionsVersion: initialVer,
      });
    expect(staleUpdate.status).toBe(409);
    expect(staleUpdate.body.error.code).toBe('CONCURRENT_MODIFICATION');

    // Revoke participant.read -> immediate 403 on next request without session change
    const revokeRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/${createdStaff.membershipId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [{ permissionCode: 'participant.read', effect: 'RESET' }],
        expectedPermissionsVersion: updatedVer,
      });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.effectivePermissions).not.toContain('participant.read');

    const permissionsAfterRevoke = await request(app)
      .get(`/api/v1/auth/permissions?conferenceEditionId=${editionId}`)
      .set('Authorization', `Bearer ${staffToken2}`);
    expect(permissionsAfterRevoke.status).toBe(200);
    expect(permissionsAfterRevoke.body.data.permissionCodes).toEqual(['conference.read']);
    expect(permissionsAfterRevoke.body.data.staffProfile.showOnMobileApp).toBe(true);

    const blockedAfterRevoke = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${staffToken2}`);
    expect(blockedAfterRevoke.status).toBe(403);
  });

  it('enforces privilege escalation guards, self-modification guards, last admin protection, and cross-edition isolation', async () => {
    // Limited delegate tries to grant settings.manage (which they don't hold) -> 403 PRIVILEGE_ESCALATION_DENIED
    const escalationRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/${adminMembershipId}/permissions`)
      .set('Authorization', `Bearer ${limitedAdminToken}`)
      .send({
        overrides: [{ permissionCode: 'settings.manage', effect: 'GRANT' }],
      });
    expect(escalationRes.status).toBe(403);
    expect(escalationRes.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');

    // Admin cannot modify own permissions -> 400 SELF_MODIFICATION_PROHIBITED
    const selfRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/${adminMembershipId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [{ permissionCode: 'participant.read', effect: 'RESET' }],
      });
    expect(selfRes.status).toBe(400);
    expect(selfRes.body.error.code).toBe('SELF_MODIFICATION_PROHIBITED');

    // Limited delegate tries to demote last administrator -> 409 LAST_ADMINISTRATOR_PROTECTION
    const lastAdminRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/${adminMembershipId}/permissions`)
      .set('Authorization', `Bearer ${limitedAdminToken}`)
      .send({
        roleCodes: ['STAFF'],
        overrides: [],
      });
    expect(lastAdminRes.status).toBe(409);
    expect(lastAdminRes.body.error.code).toBe('LAST_ADMINISTRATOR_PROTECTION');

    // Non-assignable / deprecated permission rejected -> 400 PERMISSION_NOT_ASSIGNABLE
    const listRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/staff`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    const limitedTarget = listRes.body.data.items.find((s: { staffTier: string }) => s.staffTier === 'MANAGER');
    expect(limitedTarget).toBeDefined();

    const nonAssignRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/${limitedTarget.membershipId}/permissions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [{ permissionCode: 'conference.manage', effect: 'GRANT' }],
      });
    expect(nonAssignRes.status).toBe(400);
    expect(nonAssignRes.body.error.code).toBe('PERMISSION_NOT_ASSIGNABLE');

    // Cross-edition isolation -> 403 FORBIDDEN
    const crossEditionRes = await request(app)
      .get(`/api/v1/admin/conferences/${otherEditionId}/staff`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(crossEditionRes.status).toBe(403);
  });

  it('supports editing without resetting password/permissions, persistent reorder, safe deactivation, and audit logs', async () => {
    const email = `arjun-${randomUUID().slice(0, 6)}@staff.test`;
    const initialPw = 'ArjunInitialPass123!';
    const createRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/staff`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Arjun',
        lastName: 'Rao',
        email,
        accountSetupMode: 'PASSWORD',
        password: initialPw,
        staffTier: 'OPERATIONS',
        department: 'Venue',
        showOnMobileApp: false,
      });
    expect(createRes.status).toBe(201);
    const target = createRes.body.data.staff;
    createdUserIds.push(target.userId);

    // Edit details -> password remains unchanged & permissions remain intact
    const editRes = await request(app)
      .patch(`/api/v1/admin/conferences/${editionId}/staff/${target.membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        designation: 'Floor Lead',
        showOnMobileApp: true,
        expectedVersion: target.version,
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.staff.designation).toBe('Floor Lead');
    expect(editRes.body.data.staff.showOnMobileApp).toBe(true);

    // Login still works with original password!
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: email, password: initialPw });
    expect(loginRes.status).toBe(200);

    // Reorder displayOrder
    const reorderRes = await request(app)
      .put(`/api/v1/admin/conferences/${editionId}/staff/reorder`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ items: [{ membershipId: target.membershipId, displayOrder: 99 }] });
    expect(reorderRes.status).toBe(200);

    // Soft deactivation revokes sessions and preserves audit history
    const deactRes = await request(app)
      .patch(`/api/v1/admin/conferences/${editionId}/staff/${target.membershipId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, reason: 'Contract completed' });
    expect(deactRes.status).toBe(200);
    expect(deactRes.body.data.staff.isActive).toBe(false);

    const meAfterDeact = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    expect(meAfterDeact.status).toBe(401);

    // Verify audit logs recorded
    const detailRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/staff/${target.membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    const actions = detailRes.body.data.auditLogs.map((a: { action: string }) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['staff.created', 'staff.updated', 'staff.deactivated']));

    // Delete with historical records (login + audit logs) -> 409 STAFF_HAS_HISTORICAL_RECORDS
    const blockedDelete = await request(app)
      .delete(`/api/v1/admin/conferences/${editionId}/staff/${target.membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('STAFF_HAS_HISTORICAL_RECORDS');

    // Clean unused staff member with zero operational/actor history -> safe delete returns 200
    const cleanEmail = `temp-${randomUUID().slice(0, 6)}@staff.test`;
    const cleanCreate = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/staff`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        firstName: 'Temp',
        email: cleanEmail,
        accountSetupMode: 'PASSWORD',
        password: 'TempPassword123!',
      });
    expect(cleanCreate.status).toBe(201);
    const cleanDelete = await request(app)
      .delete(`/api/v1/admin/conferences/${editionId}/staff/${cleanCreate.body.data.staff.membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(cleanDelete.status).toBe(200);
    expect(cleanDelete.body.data.deleted).toBe(true);
  });
});
