import { randomUUID } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import {
  assertRoleGrantAllowed,
  assignMembershipRole,
  hasPermissions,
  resolveAuthorizationContext,
  revokeMembershipRole,
  setRolePermission,
} from '../../src/modules/authorization/authorization.service.js';
import type { AuthenticatedPrincipal } from '../../src/modules/auth/authenticated-principal.js';
import type { AuthorizationContext } from '../../src/modules/authorization/authorization.service.js';
import { createPermissionMiddleware } from '../../src/middleware/authentication.middleware.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Authorization integration tests require conference_platform_test; development data is never a fallback.');
}

const db = createPrismaClient(databaseUrl);
const suffix = randomUUID();
const userId = randomUUID();
const membershipId = randomUUID();
const adminUserId = randomUUID();
const adminMembershipId = randomUUID();
let editionId = '';
let organizationId = '';
let otherOrganizationId = '';
let otherSeriesId = '';
let otherEditionId = '';
let otherRoleId = '';
let roleParticipantId = '';
let roleVolunteerId = '';
let roleAdminId = '';
let sessionId = '';
let adminSessionId = '';
let principal: AuthenticatedPrincipal;

describe('conference-scoped RBAC authorization', () => {
  beforeAll(async () => {
    await db.$connect();
    const seeded = await seedPlatformData(db);
    editionId = seeded.editionId;
    organizationId = seeded.organizationId;
    const organization = await db.organization.create({ data: { name: `Foreign organization ${suffix}`, slug: `rbac-${suffix}` } });
    otherOrganizationId = organization.id;
    const series = await db.conferenceSeries.create({
      data: { organizationId: otherOrganizationId, name: 'Foreign series', slug: `rbac-${suffix}` },
    });
    otherSeriesId = series.id;
    const edition = await db.conferenceEdition.create({
      data: {
        organizationId: otherOrganizationId,
        conferenceSeriesId: otherSeriesId,
        name: 'Foreign edition',
        editionCode: `RBAC-${suffix.slice(0, 8)}`,
        year: 2027,
        startDate: new Date('2027-01-12T00:00:00.000Z'),
        endDate: new Date('2027-01-14T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    });
    otherEditionId = edition.id;
    const foreignRole = await db.conferenceRole.create({
      data: { conferenceEditionId: otherEditionId, name: 'Foreign role', code: 'FOREIGN_ROLE' },
    });
    otherRoleId = foreignRole.id;
    const [participant, volunteer, admin] = await Promise.all([
      db.conferenceRole.findUniqueOrThrow({ where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'PARTICIPANT' } } }),
      db.conferenceRole.findUniqueOrThrow({ where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'VOLUNTEER' } } }),
      db.conferenceRole.findUniqueOrThrow({ where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } } }),
    ]);
    roleParticipantId = participant.id;
    roleVolunteerId = volunteer.id;
    roleAdminId = admin.id;

    await db.user.create({
      data: {
        id: userId,
        email: `rbac-${suffix}@example.invalid`,
        normalizedEmail: `rbac-${suffix}@example.invalid`,
        name: 'RBAC Integration User',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    await db.conferenceMembership.create({
      data: {
        id: membershipId,
        userId,
        conferenceEditionId: editionId,
        registrationId: `RBAC-${suffix}`,
        status: 'ACTIVE',
      },
    });
    await db.membershipRole.createMany({ data: [
      { membershipId, conferenceRoleId: roleParticipantId, conferenceEditionId: editionId },
      { membershipId, conferenceRoleId: roleVolunteerId, conferenceEditionId: editionId },
    ] });
    await db.user.create({
      data: {
        id: adminUserId,
        email: `rbac-admin-${suffix}@example.invalid`,
        normalizedEmail: `rbac-admin-${suffix}@example.invalid`,
        name: 'RBAC Administrator',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    await db.conferenceMembership.create({
      data: {
        id: adminMembershipId,
        userId: adminUserId,
        conferenceEditionId: editionId,
        registrationId: `RBAC-ADMIN-${suffix}`,
        status: 'ACTIVE',
      },
    });
    await db.membershipRole.create({ data: { membershipId: adminMembershipId, conferenceRoleId: roleAdminId, conferenceEditionId: editionId } });
    const session = await new SessionService(db).createSession(userId);
    const adminSession = await new SessionService(db).createSession(adminUserId);
    sessionId = session.sessionId;
    adminSessionId = adminSession.sessionId;
    principal = { userId, sessionId, tokenId: randomUUID(), issuedAt: Math.floor(Date.now() / 1000), expiresAt: Math.floor(Date.now() / 1000) + 300 };
  });

  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { actorUserId: userId } });
    await db.auditLog.deleteMany({ where: { actorUserId: adminUserId } });
    await db.userSession.deleteMany({ where: { userId } });
    await db.userSession.deleteMany({ where: { userId: adminUserId } });
    await db.membershipRole.deleteMany({ where: { membershipId } });
    await db.membershipRole.deleteMany({ where: { membershipId: adminMembershipId } });
    await db.conferenceMembership.deleteMany({ where: { id: membershipId } });
    await db.conferenceMembership.deleteMany({ where: { id: adminMembershipId } });
    await db.user.deleteMany({ where: { id: userId } });
    await db.user.deleteMany({ where: { id: adminUserId } });
    await db.conferenceRole.deleteMany({ where: { id: otherRoleId } });
    await db.conferenceEdition.deleteMany({ where: { id: otherEditionId } });
    await db.conferenceSeries.deleteMany({ where: { id: otherSeriesId } });
    await db.organization.deleteMany({ where: { id: otherOrganizationId } });
    await db.$disconnect();
  });

  it('resolves trusted tenant context and unions permissions from multiple active roles', async () => {
    const context = await resolveAuthorizationContext(db, principal, editionId);
    expect(context).toMatchObject({ userId, sessionId, organizationId: expect.any(String), conferenceEditionId: editionId, membershipId });
    expect(context.permissionCodes).toContain('profile.update');
    expect(context.permissionCodes).toContain('attendance.scan');
    expect(context.permissionCodes).not.toContain('participant.create');
  });

  it('seeds bounded initial grants for administrator, volunteer and participant roles', async () => {
    const grantsFor = async (roleId: string) => (await db.rolePermission.findMany({
      where: { conferenceRoleId: roleId },
      select: { permission: { select: { code: true } } },
    })).map(({ permission }) => permission.code).sort();
    const [administrator, volunteer, participant] = await Promise.all([
      grantsFor(roleAdminId), grantsFor(roleVolunteerId), grantsFor(roleParticipantId),
    ]);
    expect(administrator).toContain('participant.create');
    expect(administrator).toContain('settings.manage');
    expect(administrator).not.toContain('directory.read');
    expect(volunteer).toEqual([
      'announcement.read',
      'attendance.event.checkin',
      'attendance.event.checkout',
      'attendance.event.read',
      'attendance.read',
      'attendance.report.read',
      'attendance.scan',
      'attendance.session.mark',
      'attendance.session.read',
      'conference.read',
      'transport.read',
      'volunteer.assignment.respond',
      'volunteer.schedule.read',
      'volunteer.task.read',
    ]);
    expect(participant).toEqual(['agenda.read', 'announcement.read', 'conference.read', 'profile.read', 'profile.update', 'schedule.personal.manage', 'transport.request.create']);
  });

  it('rejects a wrong edition, inactive membership, suspended user, and revoked session', async () => {
    await expect(resolveAuthorizationContext(db, principal, otherEditionId)).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
    const adminPrincipal = { userId: adminUserId, sessionId: adminSessionId };
    await expect(resolveAuthorizationContext(db, adminPrincipal, otherEditionId)).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
    await db.conferenceMembership.update({ where: { id: membershipId }, data: { status: 'SUSPENDED' } });
    await expect(resolveAuthorizationContext(db, principal, editionId)).rejects.toMatchObject({ statusCode: 403 });
    await db.conferenceMembership.update({ where: { id: membershipId }, data: { status: 'ACTIVE' } });
    await db.user.update({ where: { id: userId }, data: { status: 'SUSPENDED' } });
    await expect(resolveAuthorizationContext(db, principal, editionId)).rejects.toMatchObject({ statusCode: 403 });
    await db.user.update({ where: { id: userId }, data: { status: 'ACTIVE' } });
    await db.userSession.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    await expect(resolveAuthorizationContext(db, principal, editionId)).rejects.toMatchObject({ statusCode: 403 });
    await db.userSession.update({ where: { id: sessionId }, data: { revokedAt: null } });
  });

  it('denies access when the owning organization is inactive', async () => {
    await db.organization.update({ where: { id: organizationId }, data: { status: 'INACTIVE' } });
    try {
      await expect(resolveAuthorizationContext(db, principal, editionId)).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
    } finally {
      await db.organization.update({ where: { id: organizationId }, data: { status: 'ACTIVE' } });
    }
  });

  it('supports explicit AND/OR checks and denies an empty permission set', () => {
    const context: AuthorizationContext = {
      userId, sessionId, organizationId: randomUUID(), conferenceEditionId: editionId,
      membershipId, roleCodes: [], permissionCodes: ['conference.read', 'attendance.read'],
    };
    expect(hasPermissions(context, ['conference.read', 'attendance.read'], 'ALL')).toBe(true);
    expect(hasPermissions(context, ['conference.read', 'role.manage'], 'ALL')).toBe(false);
    expect(hasPermissions(context, ['conference.read', 'role.manage'], 'ANY')).toBe(true);
    expect(hasPermissions(context, [], 'ANY')).toBe(false);
  });

  it('returns generic 403 and records a tenant-scoped permission-denied audit event', async () => {
    const context = await resolveAuthorizationContext(db, principal, editionId);
    const app = express();
    app.use((req, _res, next) => {
      req.requestId = randomUUID();
      req.auth = principal;
      req.authorization = context;
      next();
    });
    app.get('/guard', createPermissionMiddleware(db, ['participant.create']), (_req, res) => res.sendStatus(204));
    app.use((error: { statusCode?: number; code?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      res.status(error.statusCode ?? 500).json({ code: error.code ?? 'ERROR' });
    });
    const response = await request(app).get('/guard').expect(403);
    expect(response.body).toEqual({ code: 'FORBIDDEN' });
    const event = await db.auditLog.findFirstOrThrow({
      where: { actorUserId: userId, action: 'auth.permission_denied', conferenceEditionId: editionId },
      orderBy: { createdAt: 'desc' },
    });
    expect(event.organizationId).toBe(context.organizationId);
    expect(event.metadata).toMatchObject({ requiredPermissions: ['participant.create'], mode: 'ALL' });

    const unauthenticated = express();
    unauthenticated.use((req, _res, next) => { req.requestId = randomUUID(); next(); });
    unauthenticated.get('/guard', createPermissionMiddleware(db, ['conference.read']), (_req, res) => res.sendStatus(204));
    unauthenticated.use((error: { statusCode?: number; code?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      res.status(error.statusCode ?? 500).json({ code: error.code ?? 'ERROR' });
    });
    await request(unauthenticated).get('/guard').expect(401).expect({ code: 'AUTHENTICATION_FAILED' });
  });

  it('reflects role and permission revocation on the next authorization resolution', async () => {
    const role = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, name: 'Temporary RBAC role', code: `TEMP_${suffix.replaceAll('-', '').slice(0, 8).toUpperCase()}` },
    });
    const permission = await db.permission.findUniqueOrThrow({ where: { code: 'agenda.manage' } });
    await db.rolePermission.create({ data: { conferenceRoleId: role.id, permissionId: permission.id, conferenceEditionId: editionId } });
    const actor = { userId: adminUserId, sessionId: adminSessionId, conferenceEditionId: editionId };
    try {
      await assignMembershipRole(db, actor, membershipId, role.id);
      expect((await resolveAuthorizationContext(db, principal, editionId)).permissionCodes).toContain('agenda.manage');
      await setRolePermission(db, actor, role.id, 'agenda.manage', false);
      expect((await resolveAuthorizationContext(db, principal, editionId)).permissionCodes).not.toContain('agenda.manage');
      await setRolePermission(db, actor, role.id, 'agenda.manage', true);
      expect((await resolveAuthorizationContext(db, principal, editionId)).permissionCodes).toContain('agenda.manage');
      await revokeMembershipRole(db, actor, membershipId, role.id);
      expect(await db.membershipRole.count({ where: { membershipId, conferenceRoleId: role.id } })).toBe(0);
      expect(await db.auditLog.count({ where: { actorUserId: adminUserId, action: { in: ['permission.granted', 'permission.revoked'] }, entityId: `${role.id}:${permission.id}` } })).toBe(2);
    } finally {
      await db.rolePermission.deleteMany({ where: { conferenceRoleId: role.id } });
      await db.membershipRole.deleteMany({ where: { conferenceRoleId: role.id } });
      await db.conferenceRole.delete({ where: { id: role.id } });
    }
  });

  it('allows only same-edition role grants whose permissions the actor already holds', async () => {
    const participantContext = await resolveAuthorizationContext(db, principal, editionId);
    const adminContext = await resolveAuthorizationContext(db, {
      userId: adminUserId,
      sessionId: adminSessionId,
    }, editionId);
    await expect(assertRoleGrantAllowed(db, participantContext, roleAdminId)).rejects.toMatchObject({ statusCode: 403 });
    await expect(assertRoleGrantAllowed(db, adminContext, roleAdminId)).resolves.toBeUndefined();
    await expect(assertRoleGrantAllowed(db, adminContext, randomUUID())).rejects.toMatchObject({ statusCode: 403 });
    await expect(assertRoleGrantAllowed(db, adminContext, otherRoleId)).rejects.toMatchObject({ statusCode: 403 });
    const adminActor = { userId: adminUserId, sessionId: adminSessionId, conferenceEditionId: editionId };
    await expect(setRolePermission(db, adminActor, roleVolunteerId, 'conference.read', false)).rejects.toMatchObject({ statusCode: 403 });
    await expect(assignMembershipRole(db, adminActor, membershipId, otherRoleId)).rejects.toMatchObject({ statusCode: 403 });
    await db.membershipRole.delete({ where: { membershipId_conferenceRoleId: { membershipId, conferenceRoleId: roleVolunteerId } } });
    await assignMembershipRole(db, adminActor, membershipId, roleVolunteerId);
    expect(await db.membershipRole.count({ where: { membershipId, conferenceRoleId: roleVolunteerId } })).toBe(1);
    await revokeMembershipRole(db, adminActor, membershipId, roleVolunteerId);
    expect(await db.membershipRole.count({ where: { membershipId, conferenceRoleId: roleVolunteerId } })).toBe(0);
    expect(await db.auditLog.count({
      where: {
        actorUserId: adminUserId,
        entityId: `${membershipId}:${roleVolunteerId}`,
        action: { in: ['role.assigned', 'role.revoked'] },
      },
    })).toBe(2);
    expect(roleParticipantId).not.toBe(roleVolunteerId);
  });
});
