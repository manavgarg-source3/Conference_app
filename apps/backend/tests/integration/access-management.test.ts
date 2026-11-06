import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { calculateMembershipPermissions } from '../../src/modules/authorization/authorization.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Access management integration tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID();
let editionId = '';
let otherEditionId = '';
let adminToken = '';
let adminMembershipId = '';
let adminUserId = '';
let secondAdminToken = '';
let secondAdminMembershipId = '';
let participantToken = '';
let participantMembershipId = '';
let participantUserId = '';
let otherEditionToken = '';

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const ownedRoleIds: string[] = [];

const app = () => createApp({ isReady: async () => true }, { client: db });

async function createActor(roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'VOLUNTEER' | 'ORGANIZER', scopeEditionId = editionId) {
  const identity = randomUUID();
  const email = `${roleCode.toLowerCase()}-${identity}@access.invalid`;
  const user = await db.user.create({
    data: { email, normalizedEmail: email, name: `${roleCode} User`, status: 'ACTIVE', emailVerifiedAt: new Date() },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: scopeEditionId,
      registrationId: `ACC-${roleCode}-${identity.slice(0, 8)}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: scopeEditionId, code: roleCode } },
  });
  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: scopeEditionId },
  });
  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  const session = await new SessionService(db).createSession(user.id);
  return {
    userId: user.id,
    membershipId: membership.id,
    token: await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId }),
  };
}

describe('Dynamic Role & Permission Management (Step 8.15)', () => {
  beforeAll(async () => {
    await db.$connect();
    const seeded = await seedPlatformData(db);
    editionId = seeded.editionId;

    // Create a foreign organization and edition for tenant isolation tests
    const foreignOrg = await db.organization.create({
      data: { name: `Foreign Org ${suffix}`, slug: `foreign-org-${suffix}` },
    });
    const foreignSeries = await db.conferenceSeries.create({
      data: { organizationId: foreignOrg.id, name: 'Foreign Series', slug: `foreign-series-${suffix}` },
    });
    const foreignEdition = await db.conferenceEdition.create({
      data: {
        organizationId: foreignOrg.id,
        conferenceSeriesId: foreignSeries.id,
        name: 'Foreign Edition',
        editionCode: `FE-${suffix.slice(0, 6)}`,
        year: 2027,
        startDate: new Date('2027-04-01T00:00:00.000Z'),
        endDate: new Date('2027-04-03T00:00:00.000Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    otherEditionId = foreignEdition.id;

    // Seed roles in foreign edition as well
    const adminRoleForeign = await db.conferenceRole.create({
      data: {
        conferenceEditionId: otherEditionId,
        code: 'ADMINISTRATOR',
        name: 'Conference Administrator',
        isSystemRole: true,
      },
    });
    const permRoleManage = await db.permission.findUniqueOrThrow({ where: { code: 'role.manage' } });
    await db.rolePermission.create({
      data: { conferenceRoleId: adminRoleForeign.id, permissionId: permRoleManage.id, conferenceEditionId: otherEditionId },
    });

    const admin = await createActor('ADMINISTRATOR');
    adminToken = admin.token;
    adminMembershipId = admin.membershipId;
    adminUserId = admin.userId;

    const secondAdmin = await createActor('ADMINISTRATOR');
    secondAdminToken = secondAdmin.token;
    secondAdminMembershipId = secondAdmin.membershipId;

    const participant = await createActor('PARTICIPANT');
    participantToken = participant.token;
    participantMembershipId = participant.membershipId;
    participantUserId = participant.userId;

    const otherActor = await createActor('ADMINISTRATOR', otherEditionId);
    otherEditionToken = otherActor.token;
  });

  afterAll(async () => {
    try {
      await db.membershipPermissionOverride.deleteMany({
        where: { membershipId: { in: ownedMembershipIds } },
      });
      await db.membershipRole.deleteMany({
        where: { membershipId: { in: ownedMembershipIds } },
      });
      await db.auditLog.deleteMany({
        where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
      });
      await db.conferenceMembership.deleteMany({
        where: { id: { in: ownedMembershipIds } },
      });
      for (const uid of ownedUserIds) {
        await db.userSession.deleteMany({ where: { userId: uid } });
        await db.user.deleteMany({ where: { id: uid } });
      }
      if (ownedRoleIds.length) {
        await db.rolePermission.deleteMany({ where: { conferenceRoleId: { in: ownedRoleIds } } });
        await db.conferenceRole.deleteMany({ where: { id: { in: ownedRoleIds } } });
      }
      await db.rolePermission.deleteMany({ where: { conferenceEditionId: otherEditionId } });
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: otherEditionId } });
      await db.conferenceEdition.deleteMany({ where: { id: otherEditionId } });
      await db.conferenceSeries.deleteMany({ where: { slug: `foreign-series-${suffix}` } });
      await db.organization.deleteMany({ where: { slug: `foreign-org-${suffix}` } });
    } finally {
      await db.$disconnect();
    }
  });

  it('lists users in the edition with roles, permission counts, and filters', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/access/users`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items).toBeDefined();
    expect(Array.isArray(res.body.data.items)).toBe(true);

    const participantItem = res.body.data.items.find((i: any) => i.id === participantMembershipId);
    expect(participantItem).toBeDefined();
    expect(participantItem.roles.some((r: any) => r.code === 'PARTICIPANT')).toBe(true);
    expect(participantItem.effectivePermissionCount).toBeGreaterThan(0);

    // Test search filter
    const searchRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/access/users?q=${participantItem.email}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.items.length).toBe(1);
    expect(searchRes.body.data.items[0].id).toBe(participantMembershipId);
  });

  it('retrieves detailed user access profile with role inheritance and audit history', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const data = res.body.data;
    expect(data.membership.id).toBe(participantMembershipId);
    expect(data.roles.some((r: any) => r.code === 'PARTICIPANT')).toBe(true);
    expect(data.inheritedPermissions).toContain('agenda.read');
    expect(data.effectivePermissions).toContain('agenda.read');
    expect(data.grantedPermissions).toEqual([]);
    expect(data.deniedPermissions).toEqual([]);
  });

  it('lists conference roles with member counts and permissions', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/access/roles`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    const adminRole = res.body.data.find((r: any) => r.code === 'ADMINISTRATOR');
    expect(adminRole).toBeDefined();
    expect(adminRole.permissions.some((p: any) => p.code === 'role.manage')).toBe(true);
  });

  it('lists system permissions catalog grouped by module', async () => {
    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/access/permissions`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.all)).toBe(true);
    expect(Array.isArray(res.body.data.categories)).toBe(true);
    expect(res.body.data.all.some((p: any) => p.code === 'role.manage')).toBe(true);
  });

  it('previews effective permissions diff with proposed changes without persisting', async () => {
    const volunteerRole = await db.conferenceRole.findUniqueOrThrow({
      where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'VOLUNTEER' } },
    });

    const res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}/permission-preview`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roleIds: [volunteerRole.id],
        overrides: [{ permissionCode: 'speaker.read', effect: 'GRANT' }],
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const preview = res.body.data;
    expect(preview.newlyGranted).toContain('speaker.read');
    expect(preview.proposedEffective).toContain('attendance.scan'); // from VOLUNTEER
  });

  it('updates assigned roles with privilege escalation and audit logging', async () => {
    const volunteerRole = await db.conferenceRole.findUniqueOrThrow({
      where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'VOLUNTEER' } },
    });
    const participantRole = await db.conferenceRole.findUniqueOrThrow({
      where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'PARTICIPANT' } },
    });

    // Assign VOLUNTEER in addition to PARTICIPANT
    const updateRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roleIds: [participantRole.id, volunteerRole.id],
        reason: 'Promoted to volunteer staff',
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.data.roleCodes).toContain('VOLUNTEER');
    expect(updateRes.body.data.effectivePermissionCodes).toContain('attendance.scan');

    // Verify audit log entry
    const auditLogs = await db.auditLog.findMany({
      where: { conferenceEditionId: editionId, action: 'role.assigned' },
      orderBy: { createdAt: 'desc' },
      take: 1,
    });
    expect(auditLogs.length).toBe(1);
    expect((auditLogs[0]!.metadata as any).roleCode).toBe('VOLUNTEER');
  });

  it('grants and denies individual permissions, overriding role defaults immediately', async () => {
    // Grant 'speaker.read' (not in PARTICIPANT or VOLUNTEER)
    // Deny 'attendance.scan' (inherited from VOLUNTEER)
    const overrideRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}/permission-overrides`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [
          { permissionCode: 'speaker.read', effect: 'GRANT', reason: 'Temporary speaker liaison' },
          { permissionCode: 'attendance.scan', effect: 'DENY', reason: 'Scanner access restricted' },
        ],
      });

    expect(overrideRes.status).toBe(200);
    expect(overrideRes.body.success).toBe(true);
    const perms = overrideRes.body.data;
    expect(perms.grantedPermissionCodes).toContain('speaker.read');
    expect(perms.deniedPermissionCodes).toContain('attendance.scan');
    expect(perms.effectivePermissionCodes).toContain('speaker.read');
    expect(perms.effectivePermissionCodes).not.toContain('attendance.scan');

    // Verify that /api/v1/auth/me immediately reflects updated permissions
    const meRes = await request(app())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${participantToken}`);

    expect(meRes.status).toBe(200);
    const membership = meRes.body.data.memberships.find((m: any) => m.id === participantMembershipId);
    expect(membership.permissionCodes).toContain('speaker.read');
    expect(membership.permissionCodes).not.toContain('attendance.scan');

    // Reset override back to role default
    const resetRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}/permission-overrides`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [{ permissionCode: 'attendance.scan', effect: 'RESET' }],
      });

    expect(resetRes.status).toBe(200);
    expect(resetRes.body.data.effectivePermissionCodes).toContain('attendance.scan');
  });

  it('enforces privilege escalation protection: cannot grant permission actor lacks', async () => {
    // Non-admin participant cannot call access management
    const unauthRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${secondAdminMembershipId}/permission-overrides`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        overrides: [{ permissionCode: 'speaker.read', effect: 'GRANT' }],
      });

    expect(unauthRes.status).toBe(403);
  });

  it('enforces self-modification prevention: administrator cannot alter own roles or overrides', async () => {
    const selfRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${adminMembershipId}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleIds: [] });

    expect(selfRes.status).toBe(400);
    expect(selfRes.body.error.code).toBe('SELF_MODIFICATION_PROHIBITED');

    const selfOverrideRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${adminMembershipId}/permission-overrides`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        overrides: [{ permissionCode: 'role.manage', effect: 'DENY' }],
      });

    expect(selfOverrideRes.status).toBe(400);
    expect(selfOverrideRes.body.error.code).toBe('SELF_MODIFICATION_PROHIBITED');
  });

  it('enforces last administrator protection', async () => {
    // Remove administrator role from secondAdmin so only admin remains
    const participantRole = await db.conferenceRole.findUniqueOrThrow({
      where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'PARTICIPANT' } },
    });

    // Remove admin role from secondAdmin
    const demoteRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${secondAdminMembershipId}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roleIds: [participantRole.id] });
    expect(demoteRes.status).toBe(200);

    // Now, secondAdmin uses their token to try demoting admin (who is now the last admin)
    // First give secondAdmin role.manage via override to test protection
    await db.membershipPermissionOverride.create({
      data: {
        membershipId: secondAdminMembershipId,
        permissionId: (await db.permission.findUniqueOrThrow({ where: { code: 'role.manage' } })).id,
        conferenceEditionId: editionId,
        effect: 'GRANT',
      },
    });

    const lastAdminRes = await request(app())
      .put(`/api/v1/admin/conferences/${editionId}/access/users/${adminMembershipId}/roles`)
      .set('Authorization', `Bearer ${secondAdminToken}`)
      .send({ roleIds: [participantRole.id] });

    expect(lastAdminRes.status).toBe(409);
    expect(lastAdminRes.body.error.code).toBe('LAST_ADMINISTRATOR_PROTECTION');
  });

  it('enforces conference tenant isolation', async () => {
    // Cannot manage user in edition A using token for edition B
    const crossRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}`)
      .set('Authorization', `Bearer ${otherEditionToken}`);

    expect(crossRes.status).toBe(403);
  });

  describe('Step 8.15.1 — RBAC Schema & Model Hardening (isActive Support)', () => {
    it('verifies new roles default to active and system roles remain active', async () => {
      // 1. System roles are active
      const systemRoles = await db.conferenceRole.findMany({
        where: { conferenceEditionId: editionId, isSystemRole: true },
      });
      expect(systemRoles.length).toBeGreaterThan(0);
      for (const role of systemRoles) {
        expect(role.isActive).toBe(true);
      }

      // 2. Newly created custom role defaults to active: true
      const customRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `CUSTOM_DEFAULT_${suffix.slice(0, 6).toUpperCase().replace(/-/g, '_')}`,
          name: 'Custom Default Active Role',
        },
      });
      ownedRoleIds.push(customRole.id);
      expect(customRole.isActive).toBe(true);
    });

    it('enforces that inactive roles cannot be assigned to new memberships', async () => {
      // Create an inactive custom role
      const inactiveRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `INACTIVE_ASSIGN_${suffix.slice(0, 6).toUpperCase().replace(/-/g, '_')}`,
          name: 'Inactive Role For Assignment Check',
          isActive: false,
        },
      });
      ownedRoleIds.push(inactiveRole.id);

      // Attempt assigning this inactive role to participant -> 400 INACTIVE_ROLE_ASSIGNMENT_PROHIBITED
      const assignRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ roleIds: [inactiveRole.id] });

      expect(assignRes.status).toBe(400);
      expect(assignRes.body.error.code).toBe('INACTIVE_ROLE_ASSIGNMENT_PROHIBITED');
    });

    it('preserves existing assignments when a role is deactivated, but excludes permissions from effective authorization', async () => {
      // 1. Create an active custom role with a unique permission
      const customRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `DEACT_PERM_${suffix.slice(0, 6).toUpperCase().replace(/-/g, '_')}`,
          name: 'Deactivatable Role',
          isActive: true,
        },
      });
      ownedRoleIds.push(customRole.id);

      const reportPerm = await db.permission.findUniqueOrThrow({ where: { code: 'report.read' } });
      await db.rolePermission.create({
        data: {
          conferenceRoleId: customRole.id,
          permissionId: reportPerm.id,
          conferenceEditionId: editionId,
        },
      });

      // 2. Assign the active custom role to participant
      const participantRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'PARTICIPANT' } },
      });
      const assignRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ roleIds: [participantRole.id, customRole.id] });
      expect(assignRes.status).toBe(200);

      // 3. Verify effective permissions include 'report.read'
      const detailBefore = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(detailBefore.status).toBe(200);
      expect(detailBefore.body.data.effectivePermissions).toContain('report.read');

      // 4. Deactivate the role in database
      await db.conferenceRole.update({
        where: { id: customRole.id },
        data: { isActive: false },
      });

      // 5. Existing assignment in MembershipRole remains stored
      const storedAssignment = await db.membershipRole.findUnique({
        where: {
          membershipId_conferenceRoleId: {
            membershipId: participantMembershipId,
            conferenceRoleId: customRole.id,
          },
        },
      });
      expect(storedAssignment).toBeDefined();

      // 6. Inactive role contributes NO effective permissions
      const detailAfterDeact = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(detailAfterDeact.status).toBe(200);
      expect(detailAfterDeact.body.data.effectivePermissions).not.toContain('report.read');
      // Active role (PARTICIPANT) continues granting its permissions
      expect(detailAfterDeact.body.data.effectivePermissions).toContain('agenda.read');

      // Also verify via direct authorization context calculation
      const authCtx = await calculateMembershipPermissions(db, participantMembershipId, editionId);
      expect(authCtx.effectivePermissionCodes).not.toContain('report.read');
      expect(authCtx.effectivePermissionCodes).toContain('agenda.read');

      // 7. Reactivating the role restores permissions immediately
      await db.conferenceRole.update({
        where: { id: customRole.id },
        data: { isActive: true },
      });

      const detailAfterReactivate = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(detailAfterReactivate.status).toBe(200);
      expect(detailAfterReactivate.body.data.effectivePermissions).toContain('report.read');
    });

    it('rejects cross-conference role assignments even if roles are active', async () => {
      // Role from otherEditionId cannot be assigned to user in editionId
      const otherRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: otherEditionId, code: 'ADMINISTRATOR' } },
      });

      const crossRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ roleIds: [otherRole.id] });

      expect(crossRes.status).toBe(400);
      expect(crossRes.body.error.code).toBe('INVALID_ROLE_SELECTION');
    });

    it('verifies database seeding is idempotent and preserves custom roles', async () => {
      // Create a custom role before seed
      const customBefore = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `PRESEED_CUSTOM_${suffix.slice(0, 6).toUpperCase().replace(/-/g, '_')}`,
          name: 'Custom Preseed Role',
          isActive: true,
        },
      });
      ownedRoleIds.push(customBefore.id);

      // Run seedPlatformData twice
      await seedPlatformData(db);
      await seedPlatformData(db);

      // Verify custom role still exists and is untouched
      const customAfter = await db.conferenceRole.findUnique({
        where: { id: customBefore.id },
      });
      expect(customAfter).toBeDefined();
      expect(customAfter!.name).toBe('Custom Preseed Role');
      expect(customAfter!.isActive).toBe(true);

      // System roles remain active and present
      const adminRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
      });
      expect(adminRole.isActive).toBe(true);
      expect(adminRole.isSystemRole).toBe(true);
    });
  });

  describe('Step 8.15.2 — Backend Dynamic Role Management APIs', () => {
    it('lists roles with counts, filters, search, and pagination', async () => {
      // 1. Unpaginated list returns array of roles with counts
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/roles`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(0);
      const firstRole = res.body.data[0];
      expect(firstRole).toHaveProperty('id');
      expect(firstRole).toHaveProperty('code');
      expect(firstRole).toHaveProperty('name');
      expect(firstRole).toHaveProperty('isSystemRole');
      expect(firstRole).toHaveProperty('isActive');
      expect(firstRole).toHaveProperty('memberCount');
      expect(firstRole).toHaveProperty('permissionCount');

      // 2. Paginated list with search query
      const pRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/roles?q=ADMIN&page=1&limit=5`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(pRes.status).toBe(200);
      expect(pRes.body.data).toHaveProperty('items');
      expect(pRes.body.data).toHaveProperty('pagination');
      expect(pRes.body.data.pagination.page).toBe(1);
      expect(pRes.body.data.pagination.limit).toBe(5);
      expect(Array.isArray(pRes.body.data.items)).toBe(true);
      expect(pRes.body.data.items.some((r: any) => r.code === 'ADMINISTRATOR')).toBe(true);

      // 3. Permission denied for non-manager
      const deniedRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/roles`)
        .set('Authorization', `Bearer ${participantToken}`);

      expect(deniedRes.status).toBe(403);
      expect(deniedRes.body.error.code).toBe('FORBIDDEN');
    });

    it('creates custom role, enforces uppercase code format, uniqueness, and client restrictions', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');
      const validCode = `CUSTOM_MGR_${codeSuffix}`;

      // 1. Successful custom role creation
      const createRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/access/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: validCode,
          name: 'Custom Manager',
          description: 'Manages custom logistics',
        });

      expect(createRes.status).toBe(201);
      expect(createRes.body.success).toBe(true);
      const createdRole = createRes.body.data;
      expect(createdRole.code).toBe(validCode);
      expect(createdRole.name).toBe('Custom Manager');
      expect(createdRole.description).toBe('Manages custom logistics');
      expect(createdRole.isSystemRole).toBe(false);
      expect(createdRole.isActive).toBe(true);
      expect(createdRole.memberCount).toBe(0);
      expect(createdRole.permissionCount).toBe(0);
      ownedRoleIds.push(createdRole.id);

      // Verify audit log for creation
      const audit = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          action: 'role.created',
          entityId: createdRole.id,
        },
      });
      expect(audit).toBeDefined();
      expect((audit!.metadata as any).code).toBe(validCode);

      // 2. Duplicate code rejection within edition -> 409 ROLE_CODE_ALREADY_EXISTS
      const dupRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/access/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: validCode,
          name: 'Duplicate Manager',
        });

      expect(dupRes.status).toBe(409);
      expect(dupRes.body.error.code).toBe('ROLE_CODE_ALREADY_EXISTS');

      // 3. Invalid code format rejection -> 400 INVALID_ROLE_CODE
      const invalidRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/access/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: 'invalid-lowercase-code',
          name: 'Invalid Role',
        });

      expect(invalidRes.status).toBe(400);
      expect(invalidRes.body.error.code).toBe('INVALID_ROLE_CODE');

      // 4. Client-supplied isSystemRole rejection -> 400 VALIDATION_ERROR
      const systemRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/access/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          code: `SYSTEM_IMPOSTOR_${codeSuffix}`,
          name: 'System Impostor',
          isSystemRole: true,
        });

      expect(systemRes.status).toBe(400);
      expect(systemRes.body.error.code).toBe('VALIDATION_ERROR');

      // 5. Unauthorized creation rejection
      const unauthRes = await request(app())
        .post(`/api/v1/admin/conferences/${editionId}/access/roles`)
        .set('Authorization', `Bearer ${participantToken}`)
        .send({
          code: `UNAUTH_ROLE_${codeSuffix}`,
          name: 'Unauthorized Role',
        });

      expect(unauthRes.status).toBe(403);
      expect(unauthRes.body.error.code).toBe('FORBIDDEN');
    });

    it('updates custom role and protects system roles from modification', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');
      const role = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `UPDATE_TARGET_${codeSuffix}`,
          name: 'Original Role Name',
          description: 'Original Description',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(role.id);

      // 1. Successful update of custom role
      const updateRes = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/access/roles/${role.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Role Name',
          description: 'Updated Description',
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.name).toBe('Updated Role Name');
      expect(updateRes.body.data.description).toBe('Updated Description');

      // Verify audit trail for update
      const updateAudit = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          action: 'role.updated',
          entityId: role.id,
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(updateAudit).toBeDefined();
      expect((updateAudit!.metadata as any).before.name).toBe('Original Role Name');
      expect((updateAudit!.metadata as any).after.name).toBe('Updated Role Name');

      // 2. Reject modifying system roles
      const adminRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
      });

      const sysUpdateRes = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/access/roles/${adminRole.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Tampered Admin Name',
        });

      expect(sysUpdateRes.status).toBe(400);
      expect(sysUpdateRes.body.error.code).toBe('SYSTEM_ROLE_PROTECTED');

      // 3. Cross-conference update rejection
      const crossRes = await request(app())
        .patch(`/api/v1/admin/conferences/${otherEditionId}/access/roles/${role.id}`)
        .set('Authorization', `Bearer ${otherEditionToken}`)
        .send({
          name: 'Cross Edition Attack',
        });

      expect(crossRes.status).toBe(404);
      expect(crossRes.body.error.code).toBe('ROLE_NOT_FOUND');
    });

    it('deactivates and reactivates custom role with audit and protects system roles', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');
      const role = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `STATUS_TARGET_${codeSuffix}`,
          name: 'Status Test Role',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(role.id);

      // 1. Deactivate custom role
      const deactRes = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/access/roles/${role.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          isActive: false,
          reason: 'Deprecating duty',
        });

      expect(deactRes.status).toBe(200);
      expect(deactRes.body.data.isActive).toBe(false);

      // Verify deactivation audit log
      const deactAudit = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          action: 'role.deactivated',
          entityId: role.id,
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(deactAudit).toBeDefined();
      expect((deactAudit!.metadata as any).newStatus).toBe(false);
      expect((deactAudit!.metadata as any).reason).toBe('Deprecating duty');

      // 2. Reactivate custom role
      const reactRes = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/access/roles/${role.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          isActive: true,
          reason: 'Reinstating duty',
        });

      expect(reactRes.status).toBe(200);
      expect(reactRes.body.data.isActive).toBe(true);

      // 3. Protect system role from deactivation
      const adminRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
      });

      const sysDeactRes = await request(app())
        .patch(`/api/v1/admin/conferences/${editionId}/access/roles/${adminRole.id}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          isActive: false,
        });

      expect(sysDeactRes.status).toBe(400);
      expect(sysDeactRes.body.error.code).toBe('SYSTEM_ROLE_PROTECTED');
    });

    it('deletes unused custom role and rejects deletion of assigned or system roles', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');

      // 1. Create unused custom role and delete it
      const unusedRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `UNUSED_ROLE_${codeSuffix}`,
          name: 'Unused Custom Role',
          isSystemRole: false,
          isActive: true,
        },
      });

      const delRes = await request(app())
        .delete(`/api/v1/admin/conferences/${editionId}/access/roles/${unusedRole.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delRes.status).toBe(200);
      expect(delRes.body.data.deleted).toBe(true);

      // Verify deletion from db
      const inDb = await db.conferenceRole.findUnique({ where: { id: unusedRole.id } });
      expect(inDb).toBeNull();

      // Verify deletion audit
      const delAudit = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          action: 'role.deleted',
          entityId: unusedRole.id,
        },
      });
      expect(delAudit).toBeDefined();

      // 2. Reject deletion of assigned role -> 409 ROLE_IN_USE
      const assignedRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `ASSIGNED_ROLE_${codeSuffix}`,
          name: 'Assigned Role',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(assignedRole.id);

      await db.membershipRole.create({
        data: {
          membershipId: participantMembershipId,
          conferenceRoleId: assignedRole.id,
          conferenceEditionId: editionId,
        },
      });

      const delAssignedRes = await request(app())
        .delete(`/api/v1/admin/conferences/${editionId}/access/roles/${assignedRole.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delAssignedRes.status).toBe(409);
      expect(delAssignedRes.body.error.code).toBe('ROLE_IN_USE');

      // Clean up assignment
      await db.membershipRole.deleteMany({
        where: { membershipId: participantMembershipId, conferenceRoleId: assignedRole.id },
      });

      // 3. Reject deletion of system role -> 400 SYSTEM_ROLE_PROTECTED
      const adminRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
      });

      const delSystemRes = await request(app())
        .delete(`/api/v1/admin/conferences/${editionId}/access/roles/${adminRole.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delSystemRes.status).toBe(400);
      expect(delSystemRes.body.error.code).toBe('SYSTEM_ROLE_PROTECTED');

      // 4. Cross-conference deletion rejection -> 404 ROLE_NOT_FOUND
      const crossDelRes = await request(app())
        .delete(`/api/v1/admin/conferences/${otherEditionId}/access/roles/${assignedRole.id}`)
        .set('Authorization', `Bearer ${otherEditionToken}`);

      expect(crossDelRes.status).toBe(404);
      expect(crossDelRes.body.error.code).toBe('ROLE_NOT_FOUND');
    });
  });

  describe('Step 8.15.3 — Dynamic Role Permission Configuration APIs', () => {
    it('returns enriched permission catalogue with module, action, and supports module/search filtering', async () => {
      // 1. Full catalogue
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/permissions`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.all)).toBe(true);
      expect(res.body.data.all.length).toBeGreaterThan(80);
      const first = res.body.data.all[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('code');
      expect(first).toHaveProperty('description');
      expect(first).toHaveProperty('module');
      expect(first).toHaveProperty('action');

      // 2. Module filtering
      const modRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/permissions?module=volunteer`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(modRes.status).toBe(200);
      expect(modRes.body.data.all.every((p: any) => p.module === 'volunteer')).toBe(true);
      expect(modRes.body.data.categories.length).toBe(1);
      expect(modRes.body.data.categories[0].module).toBe('volunteer');

      // 3. Search filtering
      const searchRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/permissions?q=checkin`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.all.some((p: any) => p.code === 'attendance.event.checkin')).toBe(true);

      // 4. Unknown module handling returns empty lists
      const unknownRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/permissions?module=nonexistent_module`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(unknownRes.status).toBe(200);
      expect(unknownRes.body.data.all).toEqual([]);
      expect(unknownRes.body.data.categories).toEqual([]);
    });

    it('inspects role permissions for custom, empty, inactive, and cross-conference roles', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');

      // 1. Create a custom role with no initial permissions
      const customRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `INSPECT_ROLE_${codeSuffix}`,
          name: 'Inspect Test Role',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(customRole.id);

      const inspectEmptyRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(inspectEmptyRes.status).toBe(200);
      expect(inspectEmptyRes.body.data.role.id).toBe(customRole.id);
      expect(inspectEmptyRes.body.data.permissionCodes).toEqual([]);
      expect(inspectEmptyRes.body.data.permissions).toEqual([]);
      expect(inspectEmptyRes.body.data.permissionCount).toBe(0);

      // 2. Deactivate role and verify it can still be inspected
      await db.conferenceRole.update({
        where: { id: customRole.id },
        data: { isActive: false },
      });

      const inspectInactiveRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(inspectInactiveRes.status).toBe(200);
      expect(inspectInactiveRes.body.data.role.isActive).toBe(false);

      // 3. Cross-conference role inspection rejection -> 404 ROLE_NOT_FOUND
      const crossInspectRes = await request(app())
        .get(`/api/v1/admin/conferences/${otherEditionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${otherEditionToken}`);

      expect(crossInspectRes.status).toBe(404);
      expect(crossInspectRes.body.error.code).toBe('ROLE_NOT_FOUND');
    });

    it('configures, replaces, clears permissions on custom role with atomic audit trail', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');
      const customRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `CONFIG_PERM_${codeSuffix}`,
          name: 'Config Perm Role',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(customRole.id);

      // 1. Assign initial permissions
      const initialPutRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: ['participant.read', 'attendance.read'],
          reason: 'Initial setup for registration lead',
        });

      expect(initialPutRes.status).toBe(200);
      expect(initialPutRes.body.data.permissionCodes).toContain('participant.read');
      expect(initialPutRes.body.data.permissionCodes).toContain('attendance.read');
      expect(initialPutRes.body.data.permissionCount).toBe(2);

      // Verify audit log
      const audit1 = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          action: 'role.permissions_updated',
          entityId: customRole.id,
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(audit1).toBeDefined();
      expect((audit1!.metadata as any).addedPermissionCodes).toEqual(['attendance.read', 'participant.read']);

      // 2. Replace permissions (removing participant.read, adding attendance.event.checkin)
      const replaceRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: ['attendance.read', 'attendance.event.checkin', 'attendance.read'], // includes duplicate
          reason: 'Switch to gatekeeper duties',
        });

      expect(replaceRes.status).toBe(200);
      expect(replaceRes.body.data.permissionCodes).toEqual(['attendance.event.checkin', 'attendance.read']);
      expect(replaceRes.body.data.permissionCount).toBe(2);

      // Verify database mappings
      const dbMappings = await db.rolePermission.findMany({
        where: { conferenceRoleId: customRole.id, conferenceEditionId: editionId },
        include: { permission: true },
      });
      const dbCodes = dbMappings.map((m) => m.permission.code).sort();
      expect(dbCodes).toEqual(['attendance.event.checkin', 'attendance.read']);

      // 3. Clear all permissions with empty array
      const clearRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: [],
          reason: 'Strip all duties temporarily',
        });

      expect(clearRes.status).toBe(200);
      expect(clearRes.body.data.permissionCodes).toEqual([]);
      expect(clearRes.body.data.permissionCount).toBe(0);

      const emptyMappings = await db.rolePermission.count({
        where: { conferenceRoleId: customRole.id, conferenceEditionId: editionId },
      });
      expect(emptyMappings).toBe(0);
    });

    it('enforces privilege escalation protection, unknown codes rejection, and system/inactive role protection', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');
      const customRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `SECURITY_ROLE_${codeSuffix}`,
          name: 'Security Test Role',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(customRole.id);

      // 1. Unknown permission code rejection -> 400 INVALID_PERMISSION_SELECTION
      const unknownRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: ['participant.read', 'completely.bogus.permission.code'],
        });

      expect(unknownRes.status).toBe(400);
      expect(unknownRes.body.error.code).toBe('INVALID_PERMISSION_SELECTION');

      // 2. Privilege escalation protection -> 403 PRIVILEGE_ESCALATION_DENIED
      // Create a second manager with only participant.read and role.manage
      const limitedManager = await createActor('VOLUNTEER'); // volunteer doesn't have role.manage
      // Grant limitedManager role.manage via override
      await db.membershipPermissionOverride.create({
        data: {
          membershipId: limitedManager.membershipId,
          permissionId: (await db.permission.findUniqueOrThrow({ where: { code: 'role.manage' } })).id,
          conferenceEditionId: editionId,
          effect: 'GRANT',
        },
      });

      // limitedManager attempts to delegate 'settings.manage' (which they do not possess)
      const escalationRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${limitedManager.token}`)
        .send({
          permissionCodes: ['settings.manage'],
        });

      expect(escalationRes.status).toBe(403);
      expect(escalationRes.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');

      // 3. Inactive role modification rejection -> 400 ROLE_INACTIVE
      await db.conferenceRole.update({
        where: { id: customRole.id },
        data: { isActive: false },
      });

      const inactiveRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${customRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: ['participant.read'],
        });

      expect(inactiveRes.status).toBe(400);
      expect(inactiveRes.body.error.code).toBe('ROLE_INACTIVE');

      // 4. System role protection -> 400 SYSTEM_ROLE_PROTECTED
      const adminRole = await db.conferenceRole.findUniqueOrThrow({
        where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
      });

      const sysPermRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${adminRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: ['participant.read'],
        });

      expect(sysPermRes.status).toBe(400);
      expect(sysPermRes.body.error.code).toBe('SYSTEM_ROLE_PROTECTED');
    });

    it('immediately enforces role permission changes on the next authorized HTTP request without session re-authentication', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');
      const freshActor = await createActor('PARTICIPANT');
      const dynamicRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `DYNAMIC_PERM_${codeSuffix}`,
          name: 'Dynamic Perm Role',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(dynamicRole.id);

      // Assign dynamicRole to freshActor
      await db.membershipRole.create({
        data: {
          membershipId: freshActor.membershipId,
          conferenceRoleId: dynamicRole.id,
          conferenceEditionId: editionId,
        },
      });

      // 1. Initial check: freshActor cannot read reports
      const beforeDetail = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users/${freshActor.membershipId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(beforeDetail.status).toBe(200);
      expect(beforeDetail.body.data.effectivePermissions).not.toContain('report.read');

      // 2. Admin grants report.read to dynamicRole
      const grantRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${dynamicRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: ['report.read'],
          reason: 'Grant reporting access immediately',
        });

      expect(grantRes.status).toBe(200);

      // 3. Immediately on NEXT request: freshActor's effective permissions include report.read!
      const afterDetail = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users/${freshActor.membershipId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(afterDetail.status).toBe(200);
      expect(afterDetail.body.data.effectivePermissions).toContain('report.read');

      // 4. Admin removes report.read from dynamicRole
      const revokeRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/roles/${dynamicRole.id}/permissions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          permissionCodes: [],
          reason: 'Revoke reporting access immediately',
        });

      expect(revokeRes.status).toBe(200);

      // 5. Immediately on NEXT request: freshActor's effective permissions no longer include report.read!
      const finalDetail = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users/${freshActor.membershipId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(finalDetail.status).toBe(200);
      expect(finalDetail.body.data.effectivePermissions).not.toContain('report.read');
    });
  });

  describe('Step 8.15.4 — Member Role Assignment & Effective Access Management', () => {
    it('lists members with pagination, role/status filters, sorting, search, and tenant isolation', async () => {
      // 1. Authorized member listing with sorting and pagination
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users?page=1&limit=5&sortBy=name&sortOrder=asc`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.items)).toBe(true);
      expect(res.body.data.pagination.page).toBe(1);
      expect(res.body.data.pagination.limit).toBe(5);

      const first = res.body.data.items[0];
      expect(first).toHaveProperty('id');
      expect(first).toHaveProperty('name');
      expect(first).toHaveProperty('email');
      expect(first).toHaveProperty('status');
      expect(first).toHaveProperty('roles');
      expect(first).toHaveProperty('effectivePermissionCount');
      // Verify no sensitive fields exposed
      expect(first).not.toHaveProperty('password');
      expect(first).not.toHaveProperty('passwordHash');

      const firstRole = first.roles[0];
      if (firstRole) {
        expect(firstRole).toHaveProperty('isSystemRole');
        expect(firstRole).toHaveProperty('isActive');
      }

      // 2. Role filter
      const roleFilterRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users?role=ADMINISTRATOR`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(roleFilterRes.status).toBe(200);
      expect(
        roleFilterRes.body.data.items.every((item: any) =>
          item.roles.some((r: any) => r.code === 'ADMINISTRATOR')
        )
      ).toBe(true);

      // 3. Search filter by email
      const searchRes = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users?q=${first.email}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(searchRes.status).toBe(200);
      expect(searchRes.body.data.items.some((i: any) => i.id === first.id)).toBe(true);

      // 4. Cross-conference isolation
      const crossRes = await request(app())
        .get(`/api/v1/admin/conferences/${otherEditionId}/access/users`)
        .set('Authorization', `Bearer ${otherEditionToken}`);

      expect(crossRes.status).toBe(200);
      expect(crossRes.body.data.items.every((i: any) => i.id !== first.id)).toBe(true);
    });

    it('inspects member access detail with assigned roles, effective permissions, and module breakdown', async () => {
      // 1. Inspect existing participant
      const res = await request(app())
        .get(`/api/v1/admin/conferences/${editionId}/access/users/${participantMembershipId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.membership.id).toBe(participantMembershipId);
      expect(res.body.data.user.email).toBeDefined();
      expect(Array.isArray(res.body.data.roles)).toBe(true);
      expect(Array.isArray(res.body.data.inheritedPermissions)).toBe(true);
      expect(Array.isArray(res.body.data.effectivePermissions)).toBe(true);

      // 2. Cross-conference access rejection -> 404 MEMBERSHIP_NOT_FOUND
      const crossRes = await request(app())
        .get(`/api/v1/admin/conferences/${otherEditionId}/access/users/${participantMembershipId}`)
        .set('Authorization', `Bearer ${otherEditionToken}`);

      expect(crossRes.status).toBe(404);
      expect(crossRes.body.error.code).toBe('MEMBERSHIP_NOT_FOUND');
    });

    it('assigns, replaces, revokes roles with replacement semantics, duplicate normalization, and audit history', async () => {
      const codeSuffix = suffix.slice(0, 6).toUpperCase().replace(/-/g, '_');
      const testActor = await createActor('PARTICIPANT');

      // Create two custom roles
      const role1 = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `TEST_ROLE_A_${codeSuffix}`,
          name: 'Test Role A',
          isSystemRole: false,
          isActive: true,
        },
      });
      const role2 = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `TEST_ROLE_B_${codeSuffix}`,
          name: 'Test Role B',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(role1.id, role2.id);

      // 1. Assign both roles with duplicate roleId in input -> normalized without error
      const assignRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${testActor.membershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleIds: [role1.id, role2.id, role1.id],
          reason: 'Assigning dual duties',
        });

      expect(assignRes.status).toBe(200);
      expect(assignRes.body.data.assignedRoles.length).toBe(2);
      expect(assignRes.body.data.assignedRoles.some((r: any) => r.id === role1.id)).toBe(true);
      expect(assignRes.body.data.assignedRoles.some((r: any) => r.id === role2.id)).toBe(true);

      // Verify aggregate audit event
      const auditLog = await db.auditLog.findFirst({
        where: {
          conferenceEditionId: editionId,
          action: 'membership.roles_updated',
          entityId: testActor.membershipId,
        },
        orderBy: { createdAt: 'desc' },
      });
      expect(auditLog).toBeDefined();
      expect((auditLog!.metadata as any).newRoleIds).toContain(role1.id);
      expect((auditLog!.metadata as any).newRoleIds).toContain(role2.id);

      // 2. Replace assignment: keep role2 only, omit role1 -> role1 is revoked
      const replaceRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${testActor.membershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleIds: [role2.id],
          reason: 'Reducing duties to role B',
        });

      expect(replaceRes.status).toBe(200);
      expect(replaceRes.body.data.assignedRoles.length).toBe(1);
      expect(replaceRes.body.data.assignedRoles[0].id).toBe(role2.id);

      // Verify in DB that role1 assignment was deleted
      const inDbRoles = await db.membershipRole.findMany({
        where: { membershipId: testActor.membershipId },
      });
      expect(inDbRoles.length).toBe(1);
      expect(inDbRoles[0]!.conferenceRoleId).toBe(role2.id);

      // 3. Clear all roles with empty array
      const clearRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${testActor.membershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roleIds: [],
          reason: 'Clearing all roles',
        });

      expect(clearRes.status).toBe(200);
      expect(clearRes.body.data.assignedRoles).toEqual([]);

      const emptyInDb = await db.membershipRole.count({
        where: { membershipId: testActor.membershipId },
      });
      expect(emptyInDb).toBe(0);
    });

    it('enforces privilege escalation protection, self-modification prevention, and inactive/cross-conference role rejection', async () => {
      const codeSuffix = randomUUID().slice(0, 8).toUpperCase().replace(/-/g, '_');
      const testActor = await createActor('PARTICIPANT');

      // 1. Deactivated role rejection -> 400 INACTIVE_ROLE_ASSIGNMENT_PROHIBITED
      const inactiveRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `INACTIVE_ASSIGN_${codeSuffix}`,
          name: 'Inactive Role',
          isSystemRole: false,
          isActive: false,
        },
      });
      ownedRoleIds.push(inactiveRole.id);

      const deactAssignRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${testActor.membershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ roleIds: [inactiveRole.id] });

      expect(deactAssignRes.status).toBe(400);
      expect(deactAssignRes.body.error.code).toBe('INACTIVE_ROLE_ASSIGNMENT_PROHIBITED');

      // 2. Cross-conference role rejection -> 400 INVALID_ROLE_SELECTION
      const foreignRole = await db.conferenceRole.findFirstOrThrow({
        where: { conferenceEditionId: otherEditionId },
      });

      const foreignAssignRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${testActor.membershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ roleIds: [foreignRole.id] });

      expect(foreignAssignRes.status).toBe(400);
      expect(foreignAssignRes.body.error.code).toBe('INVALID_ROLE_SELECTION');

      // 3. Self-modification prevention -> 400 SELF_MODIFICATION_PROHIBITED
      const selfRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${adminMembershipId}/roles`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ roleIds: [] });

      expect(selfRes.status).toBe(400);
      expect(selfRes.body.error.code).toBe('SELF_MODIFICATION_PROHIBITED');

      // 4. Privilege escalation protection -> 403 PRIVILEGE_ESCALATION_DENIED
      const limitedManager = await createActor('VOLUNTEER');
      await db.membershipPermissionOverride.create({
        data: {
          membershipId: limitedManager.membershipId,
          permissionId: (await db.permission.findUniqueOrThrow({ where: { code: 'role.manage' } })).id,
          conferenceEditionId: editionId,
          effect: 'GRANT',
        },
      });

      // Role containing settings.manage (which limitedManager does NOT have)
      const highPrivRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: editionId,
          code: `HIGH_PRIV_${codeSuffix}`,
          name: 'High Privilege Role',
          isSystemRole: false,
          isActive: true,
        },
      });
      ownedRoleIds.push(highPrivRole.id);

      await db.rolePermission.create({
        data: {
          conferenceRoleId: highPrivRole.id,
          permissionId: (await db.permission.findUniqueOrThrow({ where: { code: 'settings.manage' } })).id,
          conferenceEditionId: editionId,
        },
      });

      const escRes = await request(app())
        .put(`/api/v1/admin/conferences/${editionId}/access/users/${testActor.membershipId}/roles`)
        .set('Authorization', `Bearer ${limitedManager.token}`)
        .send({ roleIds: [highPrivRole.id] });

      expect(escRes.status).toBe(403);
      expect(escRes.body.error.code).toBe('PRIVILEGE_ESCALATION_DENIED');
    });

    it('safely serializes last administrator protection and rejects demoting the last administrator with 409', async () => {
      // Create two administrators in an isolated edition
      const isoOrg = await db.organization.create({
        data: { name: `Iso Org ${suffix}`, slug: `iso-org-${suffix}` },
      });
      const isoSeries = await db.conferenceSeries.create({
        data: { organizationId: isoOrg.id, name: 'Iso Series', slug: `iso-series-${suffix}` },
      });
      const isoEdition = await db.conferenceEdition.create({
        data: {
          organizationId: isoOrg.id,
          conferenceSeriesId: isoSeries.id,
          name: 'Iso Edition',
          editionCode: `ISO-${suffix.slice(0, 5)}`,
          year: 2028,
          startDate: new Date('2028-05-01T00:00:00.000Z'),
          endDate: new Date('2028-05-03T00:00:00.000Z'),
          timezone: 'UTC',
          status: 'ACTIVE',
        },
      });

      const isoAdminRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: isoEdition.id,
          code: 'ADMINISTRATOR',
          name: 'Administrator',
          isSystemRole: true,
          isActive: true,
        },
      });
      const isoAttendeeRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: isoEdition.id,
          code: 'ATTENDEE',
          name: 'Attendee',
          isSystemRole: true,
          isActive: true,
        },
      });
      // Link role.manage permission to isoAdminRole
      const roleManagePerm = await db.permission.findUniqueOrThrow({ where: { code: 'role.manage' } });
      await db.rolePermission.create({
        data: {
          conferenceRoleId: isoAdminRole.id,
          permissionId: roleManagePerm.id,
          conferenceEditionId: isoEdition.id,
        },
      });

      const admin1 = await createActor('ADMINISTRATOR', isoEdition.id);
      const admin2 = await createActor('ADMINISTRATOR', isoEdition.id);

      // Admin 1 demotes Admin 2 -> Should succeed because Admin 1 remains
      const demote2Res = await request(app())
        .put(`/api/v1/admin/conferences/${isoEdition.id}/access/users/${admin2.membershipId}/roles`)
        .set('Authorization', `Bearer ${admin1.token}`)
        .send({ roleIds: [isoAttendeeRole.id] });

      expect(demote2Res.status).toBe(200);

      // Now give admin2 role.manage via override to attempt demoting admin1 (who is the sole remaining admin)
      await db.membershipPermissionOverride.create({
        data: {
          membershipId: admin2.membershipId,
          permissionId: roleManagePerm.id,
          conferenceEditionId: isoEdition.id,
          effect: 'GRANT',
        },
      });

      // Admin 2 attempts to demote Admin 1 -> Rejection with 409 LAST_ADMINISTRATOR_PROTECTION
      const demoteSoleAdminRes = await request(app())
        .put(`/api/v1/admin/conferences/${isoEdition.id}/access/users/${admin1.membershipId}/roles`)
        .set('Authorization', `Bearer ${admin2.token}`)
        .send({ roleIds: [isoAttendeeRole.id] });

      expect(demoteSoleAdminRes.status).toBe(409);
      expect(demoteSoleAdminRes.body.error.code).toBe('LAST_ADMINISTRATOR_PROTECTION');

      // Cleanup iso edition
      await db.rolePermission.deleteMany({ where: { conferenceEditionId: isoEdition.id } });
      await db.membershipPermissionOverride.deleteMany({ where: { conferenceEditionId: isoEdition.id } });
      await db.membershipRole.deleteMany({ where: { conferenceEditionId: isoEdition.id } });
      await db.auditLog.deleteMany({ where: { conferenceEditionId: isoEdition.id } });
      await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: isoEdition.id } });
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: isoEdition.id } });
      await db.conferenceEdition.deleteMany({ where: { id: isoEdition.id } });
      await db.conferenceSeries.deleteMany({ where: { id: isoSeries.id } });
      await db.organization.deleteMany({ where: { id: isoOrg.id } });
    });
  });
});
