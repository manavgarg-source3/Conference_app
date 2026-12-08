import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { EmailDelivery, InvitationEmail } from '../../src/infrastructure/email/email-delivery.js';
import { hashPassword } from '../../src/modules/auth/password.service.js';
import { AdminParticipantService } from '../../src/modules/participants/admin-participant.service.js';
import { InvitationService } from '../../src/modules/invitations/invitation.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Admin participant enhancement tests require conference_platform_test.');
}

class MemoryEmailDelivery implements EmailDelivery {
  readonly messages: InvitationEmail[] = [];
  fail = false;

  async sendInvitation(message: InvitationEmail): Promise<void> {
    if (this.fail) throw new Error('simulated email delivery failure');
    this.messages.push(message);
  }
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const email = new MemoryEmailDelivery();
const invitationService = new InvitationService(db, email);
const participantService = new AdminParticipantService(db, invitationService);
const app = createApp({ isReady: async () => true }, { client: db, adminParticipantService: participantService });

describe('admin participant management enhancements', () => {
  let organizationId: string;
  let editionId: string;
  let otherEditionId: string;
  let adminToken: string;
  let readerOnlyToken: string;

  const createdEditionIds: string[] = [];
  const createdSeriesIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  let editionCode = '';
  let testSuffix = '';

  beforeAll(async () => {
    await db.$connect();
    const setup = await setupEditionAndAdmins();
    editionCode = setup.editionCode;
    testSuffix = setup.suffix;
  });

  beforeEach(async () => {
    email.messages.length = 0;
    email.fail = false;
  });

  afterAll(async () => {
    if (createdEditionIds.length > 0) {
      await db.auditLog.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.invitation.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.membershipRole.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.participantProfile.deleteMany({ where: { membership: { conferenceEditionId: { in: createdEditionIds } } } });
      await db.participantCategory.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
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

  async function setupEditionAndAdmins() {
    const suffix = randomUUID().slice(0, 8);
    const org = await db.organization.create({
      data: { name: `Enhancement Org ${suffix}`, slug: `enh-org-${suffix}` },
    });
    createdOrgIds.push(org.id);
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Tech Summit ${suffix}`, slug: `tech-${suffix}` },
    });
    createdSeriesIds.push(series.id);

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: series.id,
        editionCode: `IIIC27${suffix.slice(0, 3).toUpperCase()}`,
        name: `IIIC 2027 ${suffix}`,
        year: 2027,
        timezone: 'UTC',
        startDate: new Date('2027-01-12T09:00:00Z'),
        endDate: new Date('2027-01-14T18:00:00Z'),
        status: 'ACTIVE',
      },
    });
    createdEditionIds.push(edition.id);
    editionId = edition.id;

    const otherEdition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: series.id,
        editionCode: `OTH27${suffix.slice(0, 3).toUpperCase()}`,
        name: `Other Conf ${suffix}`,
        year: 2027,
        timezone: 'UTC',
        startDate: new Date('2027-03-01T09:00:00Z'),
        endDate: new Date('2027-03-03T18:00:00Z'),
        status: 'ACTIVE',
      },
    });
    createdEditionIds.push(otherEdition.id);
    otherEditionId = otherEdition.id;

    await seedPlatformData(db);
    const perms = await db.permission.findMany();

    for (const targetEditionId of [editionId, otherEditionId]) {
      const adminRole = await db.conferenceRole.create({
        data: {
          conferenceEditionId: targetEditionId,
          code: 'ADMINISTRATOR',
          name: 'Administrator',
          isSystemRole: true,
        },
      });
      await db.rolePermission.createMany({
        data: perms.map((p) => ({ conferenceRoleId: adminRole.id, permissionId: p.id, conferenceEditionId: targetEditionId })),
      });
      await db.conferenceRole.create({
        data: {
          conferenceEditionId: targetEditionId,
          code: 'PARTICIPANT',
          name: 'Participant',
          isSystemRole: true,
        },
      });
    }

    const adminRole = await db.conferenceRole.findFirstOrThrow({
      where: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' },
    });

    const passwordHash = await hashPassword('AdminPass123!');
    const adminEmail = `admin-${suffix}@enh.test`;
    const adminUser = await db.user.create({
      data: {
        email: adminEmail,
        normalizedEmail: adminEmail,
        name: 'Admin User',
        passwordHash,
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
        membershipType: 'ADMINISTRATOR',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    });
    await db.membershipRole.create({
      data: {
        membershipId: adminMembership.id,
        conferenceRoleId: adminRole.id,
        conferenceEditionId: editionId,
      },
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: adminEmail, password: 'AdminPass123!' });
    adminToken = loginRes.body.data.accessToken;

    const readRole = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'READER', name: 'Reader', isSystemRole: false },
    });
    const readPerm = perms.find((p) => p.code === 'participant.read')!;
    await db.rolePermission.create({
      data: { conferenceRoleId: readRole.id, permissionId: readPerm.id, conferenceEditionId: editionId },
    });
    const readerEmail = `reader-${suffix}@enh.test`;
    const readerUser = await db.user.create({
      data: {
        email: readerEmail,
        normalizedEmail: readerEmail,
        name: 'Reader User',
        passwordHash,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(readerUser.id);
    const readerMem = await db.conferenceMembership.create({
      data: {
        userId: readerUser.id,
        conferenceEditionId: editionId,
        registrationId: `READ-${suffix}`,
        membershipType: 'VOLUNTEER',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    });
    await db.membershipRole.create({
      data: {
        membershipId: readerMem.id,
        conferenceRoleId: readRole.id,
        conferenceEditionId: editionId,
      },
    });
    const readerLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: readerEmail, password: 'AdminPass123!' });
    readerOnlyToken = readerLogin.body.data.accessToken;
    return { editionCode: edition.editionCode, suffix };
  }

  it('creates participant with password without sending invitation and allows immediate login', async () => {
    const suffix = `${testSuffix}-t1`;
    const res = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Kavita Rao',
        email: `kavita-${suffix}@enh.test`,
        phone: '+91 9876543210',
        gender: 'Female',
        city: 'Bengaluru',
        affiliation: 'IISc Bengaluru',
        designation: 'Professor',
        participantCategory: 'Faculty',
        password: 'KavitaPassword123',
      });

    expect(res.status).toBe(201);
    createdUserIds.push(res.body.data.participantId);
    expect(res.body.data.creationMethod).toBe('PASSWORD_CREATED');
    expect(res.body.data.invitationDeliveryStatus).toBe('NOT_REQUIRED');
    expect(res.body.data.membershipStatus).toBe('ACTIVE');
    expect(res.body.data.accountStatus).toBe('ACTIVE');
    expect(res.body.data.registrationId).toBe(`${editionCode.slice(0, 10)}-00001`);
    expect(email.messages.length).toBe(0);

    const invCount = await db.invitation.count({
      where: { conferenceMembershipId: res.body.data.membershipId },
    });
    expect(invCount).toBe(0);

    const pLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: `kavita-${suffix}@enh.test`, password: 'KavitaPassword123' });
    expect(pLogin.status).toBe(200);
    expect(pLogin.body.data.accessToken).toBeTruthy();
  });

  it('creates participant without password, auto-generates sequential registration IDs, and sends invitation', async () => {
    const suffix = `${testSuffix}-t2`;
    const res = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Rohan Sharma',
        email: `rohan-${suffix}@enh.test`,
        participantCategory: 'Student',
      });

    expect(res.status).toBe(201);
    createdUserIds.push(res.body.data.participantId);
    expect(res.body.data.creationMethod).toBe('INVITATION_SENT');
    expect(res.body.data.invitationDeliveryStatus).toBe('SENT');
    expect(res.body.data.membershipStatus).toBe('PENDING');
    expect(res.body.data.registrationId).toMatch(new RegExp(`^${editionCode.slice(0, 10)}-\\d{5}$`));
    expect(email.messages.length).toBe(1);

    const [r1, r2, r3] = await Promise.all([
      request(app)
        .post(`/api/v1/admin/conferences/${editionId}/participants`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Concurrent One', email: `c1-${suffix}@enh.test`, participantCategory: 'Delegate' }),
      request(app)
        .post(`/api/v1/admin/conferences/${editionId}/participants`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Concurrent Two', email: `c2-${suffix}@enh.test`, participantCategory: 'Delegate' }),
      request(app)
        .post(`/api/v1/admin/conferences/${editionId}/participants`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Concurrent Three', email: `c3-${suffix}@enh.test`, participantCategory: 'Delegate' }),
    ]);

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(201);
    createdUserIds.push(r1.body.data.participantId, r2.body.data.participantId, r3.body.data.participantId);
    const ids = new Set([r1.body.data.registrationId, r2.body.data.registrationId, r3.body.data.registrationId]);
    expect(ids.size).toBe(3);
  });

  it('manages participant categories, blocks inactive or cross-tenant categories, and prevents deleting assigned categories', async () => {
    const suffix = `${testSuffix}-t3`;

    const catRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participant-categories`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'VIP Delegate', description: 'Keynote & VIP guests', color: '#7c3aed', displayOrder: 1 });
    expect(catRes.status).toBe(201);
    const categoryId = catRes.body.data.category.id;

    const otherCat = await db.participantCategory.create({
      data: { conferenceEditionId: otherEditionId, name: 'Other Conf Cat', code: 'OTHER_CONF' },
    });
    const otherCatId = otherCat.id;

    const crossAssign = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Bad Cat', email: `badcat-${suffix}@enh.test`, categoryId: otherCatId });
    expect(crossAssign.status).toBe(400);
    expect(crossAssign.body.error.code).toBe('CATEGORY_NOT_FOUND');

    const assignRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'VIP Guest', email: `vip-${suffix}@enh.test`, categoryId });
    expect(assignRes.status).toBe(201);
    createdUserIds.push(assignRes.body.data.participantId);
    expect(assignRes.body.data.categoryId).toBe(categoryId);
    expect(assignRes.body.data.participantCategory).toBe('VIP Delegate');

    const delFail = await request(app)
      .delete(`/api/v1/admin/conferences/${editionId}/participant-categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delFail.status).toBe(409);
    expect(delFail.body.error.code).toBe('CATEGORY_IN_USE');

    const deact = await request(app)
      .patch(`/api/v1/admin/conferences/${editionId}/participant-categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deact.status).toBe(200);
    expect(deact.body.data.category.isActive).toBe(false);

    const inactiveAssign = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Inactive Cat User', email: `inact-${suffix}@enh.test`, categoryId });
    expect(inactiveAssign.status).toBe(400);
    expect(inactiveAssign.body.error.code).toBe('CATEGORY_INACTIVE');
  });

  it('supports smart case-insensitive, partial, exact-ranked, and typo-tolerant search', async () => {
    const suffix = `${testSuffix}-t4`;
    const rA = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Aarav Chatterjee',
        email: `aarav-${suffix}@enh.test`,
        registrationId: 'IIIC27-00125',
        affiliation: 'IIT Delhi',
        participantCategory: 'Student',
      });
    const rM = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Meera Krishnan',
        email: `meera-${suffix}@enh.test`,
        registrationId: 'IIIC27-00999',
        affiliation: 'NIT Trichy',
        participantCategory: 'Faculty',
      });
    createdUserIds.push(rA.body.data.participantId, rM.body.data.participantId);

    const regRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants?search=iiic27-00125`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(regRes.status).toBe(200);
    expect(regRes.body.data.participants[0].registrationId).toBe('IIIC27-00125');

    const numRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants?search=00125`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(numRes.status).toBe(200);
    expect(numRes.body.data.participants.some((p: { registrationId: string }) => p.registrationId === 'IIIC27-00125')).toBe(true);

    const typoRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants?search=Chaterjee`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(typoRes.status).toBe(200);
    expect(typoRes.body.data.participants.some((p: { name: string }) => p.name === 'Aarav Chatterjee')).toBe(true);
  });

  it('edits all allowed participant fields while rejecting password changes, and revokes/reactivates accounts', async () => {
    const suffix = `${testSuffix}-t5`;
    const createRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Priya Nair',
        email: `priya-${suffix}@enh.test`,
        participantCategory: 'Speaker',
        password: 'PriyaPassword123',
      });
    createdUserIds.push(createRes.body.data.participantId);
    const membershipId = createRes.body.data.membershipId;

    const priyaLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: `priya-${suffix}@enh.test`, password: 'PriyaPassword123' });
    expect(priyaLogin.status).toBe(200);
    const priyaToken = priyaLogin.body.data.accessToken;

    const editRes = await request(app)
      .patch(`/api/v1/admin/conferences/${editionId}/participants/${membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Priya Nair',
        city: 'Kochi',
        gender: 'Female',
        affiliation: 'CUSAT',
        designation: 'Keynote Speaker',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.participant.name).toBe('Dr. Priya Nair');
    expect(editRes.body.data.participant.city).toBe('Kochi');
    expect(editRes.body.data.participant.gender).toBe('Female');

    const editPwRes = await request(app)
      .patch(`/api/v1/admin/conferences/${editionId}/participants/${membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'NewPassword123' });
    expect(editPwRes.status).toBe(400);

    const unauthRevoke = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants/${membershipId}/revoke-account`)
      .set('Authorization', `Bearer ${readerOnlyToken}`)
      .send({ reason: 'Unauthorized attempt' });
    expect(unauthRevoke.status).toBe(403);

    const revokeRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants/${membershipId}/revoke-account`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Policy violation investigation' });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.participant.membershipStatus).toBe('SUSPENDED');
    expect(revokeRes.body.data.participant.accountStatus).toBe('SUSPENDED');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${priyaToken}`);
    expect(meRes.status).toBe(401);

    const reactivateRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants/${membershipId}/reactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Cleared after review' });
    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.data.participant.membershipStatus).toBe('ACTIVE');
    expect(reactivateRes.body.data.participant.accountStatus).toBe('ACTIVE');

    const priyaLoginAgain = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: `priya-${suffix}@enh.test`, password: 'PriyaPassword123' });
    expect(priyaLoginAgain.status).toBe(200);
  });
});
