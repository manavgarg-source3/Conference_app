import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Database architecture tests require conference_platform_test; development data is never a fallback.');
}

const db = createPrismaClient(databaseUrl);
const suffix = randomUUID();
const ownedOrganizationIds: string[] = [];
const ownedEditionIds: string[] = [];
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const ownedRoleIds: string[] = [];
const ownedPermissionIds: string[] = [];

let organizationId = '';
let otherOrganizationId = '';
let seriesId = '';
let otherSeriesId = '';
let editionId = '';
let otherEditionId = '';
let userId = '';
let otherUserId = '';
let membershipId = '';
let otherMembershipId = '';
let otherEditionMembershipId = '';
let roleId = '';
let otherEditionRoleId = '';
let permissionId = '';

describe('PostgreSQL tenant and relationship constraints', () => {
  beforeAll(async () => {
    await db.$connect();
    await seedPlatformData(db);

    const organization = await db.organization.create({
      data: { name: `Test organization ${suffix}`, slug: `test-${suffix}` },
    });
    organizationId = organization.id;
    ownedOrganizationIds.push(organization.id);

    const otherOrganization = await db.organization.create({
      data: { name: `Other organization ${suffix}`, slug: `other-${suffix}` },
    });
    otherOrganizationId = otherOrganization.id;
    ownedOrganizationIds.push(otherOrganization.id);

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Series ${suffix}`, slug: `series-${suffix}` },
    });
    seriesId = series.id;
    const otherSeries = await db.conferenceSeries.create({
      data: { organizationId: otherOrganizationId, name: `Other series ${suffix}`, slug: `series-${suffix}` },
    });
    otherSeriesId = otherSeries.id;

    const dateRange = { startDate: new Date('2027-01-12T00:00:00.000Z'), endDate: new Date('2027-01-14T00:00:00.000Z') };
    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: `Edition ${suffix}`,
        editionCode: `E-${suffix.slice(0, 8)}`,
        year: 2027,
        timezone: 'Asia/Kolkata',
        status: 'SCHEDULED',
        ...dateRange,
      },
    });
    editionId = edition.id;
    ownedEditionIds.push(edition.id);

    const otherEdition = await db.conferenceEdition.create({
      data: {
        organizationId: otherOrganizationId,
        conferenceSeriesId: otherSeriesId,
        name: `Other edition ${suffix}`,
        editionCode: `E-${suffix.slice(0, 8)}`,
        year: 2027,
        timezone: 'Asia/Kolkata',
        status: 'SCHEDULED',
        ...dateRange,
      },
    });
    otherEditionId = otherEdition.id;
    ownedEditionIds.push(otherEdition.id);

    const user = await db.user.create({
      data: {
        email: ` TEST-${suffix}@Example.com `,
        normalizedEmail: `test-${suffix}@example.com`,
        name: 'Test User',
        status: 'PENDING',
      },
    });
    userId = user.id;
    ownedUserIds.push(user.id);

    const otherUser = await db.user.create({
      data: {
        email: `other-${suffix}@example.com`,
        normalizedEmail: `other-${suffix}@example.com`,
        name: 'Other Test User',
        status: 'PENDING',
      },
    });
    otherUserId = otherUser.id;
    ownedUserIds.push(otherUser.id);

    const membership = await db.conferenceMembership.create({
      data: {
        userId,
        conferenceEditionId: editionId,
        registrationId: `REG-${suffix}-1`,
        status: 'PENDING',
      },
    });
    membershipId = membership.id;
    ownedMembershipIds.push(membership.id);

    const otherMembership = await db.conferenceMembership.create({
      data: {
        userId: otherUserId,
        conferenceEditionId: editionId,
        registrationId: `REG-${suffix}-2`,
        status: 'ACTIVE',
      },
    });
    otherMembershipId = otherMembership.id;
    ownedMembershipIds.push(otherMembership.id);

    const otherEditionMembership = await db.conferenceMembership.create({
      data: {
        userId,
        conferenceEditionId: otherEditionId,
        registrationId: `REG-${suffix}-1`,
        status: 'ACTIVE',
      },
    });
    otherEditionMembershipId = otherEditionMembership.id;
    ownedMembershipIds.push(otherEditionMembership.id);

    const role = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, name: 'Test Administrator', code: `TEST_ADMIN_${suffix.slice(0, 8).toUpperCase()}` },
    });
    roleId = role.id;
    ownedRoleIds.push(role.id);

    const otherEditionRole = await db.conferenceRole.create({
      data: { conferenceEditionId: otherEditionId, name: 'Other Administrator', code: `TEST_ADMIN_${suffix.slice(0, 8).toUpperCase()}` },
    });
    otherEditionRoleId = otherEditionRole.id;
    ownedRoleIds.push(otherEditionRole.id);

    const permission = await db.permission.create({
      data: { code: `test.p${suffix.replaceAll('-', '')}`, description: 'Temporary integration test permission.' },
    });
    permissionId = permission.id;
    ownedPermissionIds.push(permission.id);
  });

  afterAll(async () => {
    if (ownedOrganizationIds.length) {
      await db.auditLog.deleteMany({ where: { organizationId: { in: ownedOrganizationIds } } });
    }
    if (ownedMembershipIds.length) {
      await db.invitation.deleteMany({ where: { conferenceMembershipId: { in: ownedMembershipIds } } });
      await db.participantProfile.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
      await db.membershipRole.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
      await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
    }
    if (ownedRoleIds.length) {
      await db.rolePermission.deleteMany({ where: { conferenceRoleId: { in: ownedRoleIds } } });
      await db.conferenceRole.deleteMany({ where: { id: { in: ownedRoleIds } } });
    }
    if (ownedEditionIds.length) await db.conferenceEdition.deleteMany({ where: { id: { in: ownedEditionIds } } });
    if (ownedUserIds.length) await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
    if (ownedOrganizationIds.length) {
      await db.conferenceSeries.deleteMany({ where: { organizationId: { in: ownedOrganizationIds } } });
      await db.organization.deleteMany({ where: { id: { in: ownedOrganizationIds } } });
    }
    if (ownedPermissionIds.length) await db.permission.deleteMany({ where: { id: { in: ownedPermissionIds } } });
    await db.$disconnect();
  });

  it('seeds core reference data idempotently', async () => {
    const first = await seedPlatformData(db);
    const countsBefore = await Promise.all([
      db.organization.count({ where: { slug: 'ignou' } }),
      db.conferenceSeries.count({ where: { organizationId: first.organizationId, slug: 'innovation-information-conclave' } }),
      db.conferenceEdition.count({ where: { conferenceSeriesId: first.seriesId, editionCode: 'IIIC-2027' } }),
      db.permission.count(),
      db.conferenceRole.count({ where: { conferenceEditionId: first.editionId } }),
      db.rolePermission.count({ where: { conferenceEditionId: first.editionId } }),
    ]);
    const second = await seedPlatformData(db);
    const countsAfter = await Promise.all([
      db.organization.count({ where: { slug: 'ignou' } }),
      db.conferenceSeries.count({ where: { organizationId: second.organizationId, slug: 'innovation-information-conclave' } }),
      db.conferenceEdition.count({ where: { conferenceSeriesId: second.seriesId, editionCode: 'IIIC-2027' } }),
      db.permission.count(),
      db.conferenceRole.count({ where: { conferenceEditionId: second.editionId } }),
      db.rolePermission.count({ where: { conferenceEditionId: second.editionId } }),
    ]);

    expect(second).toEqual(first);
    expect(countsAfter).toEqual(countsBefore);
    expect(await db.conferenceEdition.findUniqueOrThrow({ where: { id: first.editionId } })).toMatchObject({
      year: 2027,
      timezone: 'Asia/Kolkata',
      status: 'SCHEDULED',
    });
    expect(await db.conferenceMembership.count({ where: { conferenceEditionId: first.editionId } })).toBe(0);
  });

  it('enforces organization and series relationships and scoped slugs', async () => {
    await expect(db.organization.create({
      data: { name: 'Duplicate organization', slug: `test-${suffix}` },
    })).rejects.toMatchObject({ code: 'P2002' });

    await expect(db.conferenceSeries.create({
      data: { organizationId, name: 'Duplicate series', slug: `series-${suffix}` },
    })).rejects.toMatchObject({ code: 'P2002' });

    const sameSlugInOtherOrganization = await db.conferenceSeries.findUnique({
      where: { organizationId_slug: { organizationId: otherOrganizationId, slug: `series-${suffix}` } },
    });
    expect(sameSlugInOtherOrganization?.id).toBe(otherSeriesId);

    await expect(db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: otherSeriesId,
        name: 'Mismatched tenant edition',
        editionCode: `BAD-${suffix.slice(0, 8)}`,
        year: 2027,
        startDate: new Date('2027-01-12T00:00:00.000Z'),
        endDate: new Date('2027-01-14T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    })).rejects.toMatchObject({ code: 'P2003' });
  });

  it('enforces date ranges, normalized global email identity and scoped edition codes', async () => {
    await expect(db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: 'Invalid date range',
        editionCode: `BAD-DATE-${suffix.slice(0, 8)}`,
        year: 2027,
        startDate: new Date('2027-01-15T00:00:00.000Z'),
        endDate: new Date('2027-01-14T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    })).rejects.toMatchObject({ code: 'P2039' });

    await expect(db.user.create({
      data: { email: `test-${suffix}@example.com`, normalizedEmail: `different-${suffix}@example.com`, name: 'Invalid normalization' },
    })).rejects.toMatchObject({ code: 'P2039' });

    await expect(db.user.create({
      data: { email: ` TEST-${suffix}@EXAMPLE.COM `, normalizedEmail: `test-${suffix}@example.com`, name: 'Duplicate identity' },
    })).rejects.toMatchObject({ code: 'P2002' });

    await expect(db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: seriesId,
        name: 'Duplicate edition code',
        editionCode: `E-${suffix.slice(0, 8)}`,
        year: 2027,
        startDate: new Date('2027-01-12T00:00:00.000Z'),
        endDate: new Date('2027-01-14T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    })).rejects.toMatchObject({ code: 'P2002' });
  });

  it('enforces membership, registration and profile uniqueness per edition', async () => {
    await expect(db.conferenceMembership.create({
      data: { userId, conferenceEditionId: editionId, registrationId: `REG-DUP-${suffix}` },
    })).rejects.toMatchObject({ code: 'P2002' });

    await expect(db.conferenceMembership.create({
      data: { userId: otherUserId, conferenceEditionId: editionId, registrationId: `REG-${suffix}-1` },
    })).rejects.toMatchObject({ code: 'P2002' });

    const profile = await db.participantProfile.create({ data: { membershipId, participantCategory: 'FUTURE_CATEGORY' } });
    await expect(db.participantProfile.create({ data: { membershipId } })).rejects.toMatchObject({ code: 'P2002' });
    expect(profile.membershipId).toBe(membershipId);

    const crossEditionRegistration = await db.conferenceMembership.findUnique({
      where: { registrationId_conferenceEditionId: { registrationId: `REG-${suffix}-1`, conferenceEditionId: otherEditionId } },
    });
    expect(crossEditionRegistration?.id).toBe(otherEditionMembershipId);

    await db.conferenceMembership.update({ where: { id: membershipId }, data: { status: 'SUSPENDED' } });
    const [membership, globalUser] = await Promise.all([
      db.conferenceMembership.findUniqueOrThrow({ where: { id: membershipId } }),
      db.user.findUniqueOrThrow({ where: { id: userId } }),
    ]);
    expect(membership.status).toBe('SUSPENDED');
    expect(globalUser.status).toBe('PENDING');
  });

  it('enforces conference-scoped role assignments and role permissions', async () => {
    await expect(db.conferenceRole.create({
      data: { conferenceEditionId: editionId, name: 'Duplicate role', code: `TEST_ADMIN_${suffix.slice(0, 8).toUpperCase()}` },
    })).rejects.toMatchObject({ code: 'P2002' });

    await expect(db.permission.create({
      data: { code: `test.p${suffix.replaceAll('-', '')}`, description: 'Duplicate permission code.' },
    })).rejects.toMatchObject({ code: 'P2002' });

    await db.membershipRole.create({ data: { membershipId, conferenceRoleId: roleId, conferenceEditionId: editionId } });
    await expect(db.membershipRole.create({
      data: { membershipId, conferenceRoleId: roleId, conferenceEditionId: editionId },
    })).rejects.toMatchObject({ code: 'P2002' });
    await expect(db.membershipRole.create({
      data: { membershipId, conferenceRoleId: otherEditionRoleId, conferenceEditionId: editionId },
    })).rejects.toMatchObject({ code: 'P2003' });

    await db.rolePermission.create({ data: { conferenceRoleId: roleId, permissionId, conferenceEditionId: editionId } });
    await expect(db.rolePermission.create({
      data: { conferenceRoleId: roleId, permissionId, conferenceEditionId: editionId },
    })).rejects.toMatchObject({ code: 'P2002' });
    await expect(db.rolePermission.create({
      data: { conferenceRoleId: otherEditionRoleId, permissionId, conferenceEditionId: editionId },
    })).rejects.toMatchObject({ code: 'P2003' });
  });

  it('enforces invitation identity, creator scope and one-time lifecycle constraints', async () => {
    const validInvite = {
      conferenceEditionId: editionId,
      conferenceMembershipId: membershipId,
      createdByMembershipId: otherMembershipId,
      tokenHash: 'a'.repeat(64),
      expiresAt: new Date(Date.now() + 60_000),
    };
    await expect(db.invitation.create({ data: { ...validInvite, userId: otherUserId } })).rejects.toMatchObject({ code: 'P2003' });
    await expect(db.invitation.create({
      data: { ...validInvite, userId, acceptedAt: new Date(), revokedAt: new Date() },
    })).rejects.toMatchObject({ code: 'P2039' });
    await expect(db.invitation.create({
      data: { ...validInvite, userId, createdByMembershipId: otherEditionMembershipId },
    })).rejects.toMatchObject({ code: 'P2003' });
  });

  it('keeps audit records attached to their actual tenant', async () => {
    await expect(db.auditLog.create({
      data: {
        organizationId: otherOrganizationId,
        conferenceEditionId: editionId,
        actorUserId: userId,
        action: 'participant.created',
        entityType: 'ConferenceMembership',
      },
    })).rejects.toMatchObject({ code: 'P2003' });
  });
});
