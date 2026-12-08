import { randomUUID } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
  throw new Error('Admin participant export tests require conference_platform_test.');
}

class MemoryEmailDelivery implements EmailDelivery {
  readonly messages: InvitationEmail[] = [];
  async sendInvitation(message: InvitationEmail): Promise<void> {
    this.messages.push(message);
  }
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const email = new MemoryEmailDelivery();
const invitationService = new InvitationService(db, email);
const participantService = new AdminParticipantService(db, invitationService);
const app = createApp({ isReady: async () => true }, { client: db, adminParticipantService: participantService });

describe('admin participant CSV & PDF export', () => {
  const createdEditionIds: string[] = [];
  const createdSeriesIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  let editionId = '';
  let otherEditionId = '';
  let adminToken = '';
  let noReadToken = '';
  let editionCode = '';

  beforeAll(async () => {
    await db.$connect();
    await seedPlatformData(db);

    const suffix = randomUUID().slice(0, 8);
    editionCode = `EXP${suffix.slice(0, 4).toUpperCase()}`;

    const org = await db.organization.create({
      data: { name: `Export Test Org ${suffix}`, slug: `export-org-${suffix}` },
    });
    createdOrgIds.push(org.id);

    const series = await db.conferenceSeries.create({
      data: { organizationId: org.id, name: `Export Series ${suffix}`, slug: `export-series-${suffix}` },
    });
    createdSeriesIds.push(series.id);

    const edition = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: `Export Conf ${suffix}`,
        editionCode,
        year: 2026,
        startDate: new Date('2026-10-01T00:00:00.000Z'),
        endDate: new Date('2026-10-03T00:00:00.000Z'),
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
        name: `Other Conf ${suffix}`,
        editionCode: `OTH${suffix.slice(0, 4).toUpperCase()}`,
        year: 2026,
        startDate: new Date('2026-11-01T00:00:00.000Z'),
        endDate: new Date('2026-11-03T00:00:00.000Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    otherEditionId = otherEdition.id;
    createdEditionIds.push(otherEdition.id);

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
    const partRole = await db.conferenceRole.findFirstOrThrow({
      where: { conferenceEditionId: editionId, code: 'PARTICIPANT' },
    });

    const adminPassword = 'AdminPassword123!';
    const adminPasswordHash = await hashPassword(adminPassword);
    const adminUser = await db.user.create({
      data: {
        name: 'Export Admin',
        email: `export-admin-${suffix}@exp.test`,
        normalizedEmail: `export-admin-${suffix}@exp.test`,
        passwordHash: adminPasswordHash,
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

    const participantUser = await db.user.create({
      data: {
        name: 'Regular Participant',
        email: `export-part-${suffix}@exp.test`,
        normalizedEmail: `export-part-${suffix}@exp.test`,
        passwordHash: adminPasswordHash,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(participantUser.id);
    const partMembership = await db.conferenceMembership.create({
      data: {
        userId: participantUser.id,
        conferenceEditionId: editionId,
        registrationId: `REG-${suffix}`,
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        joinedAt: new Date(),
      },
    });
    await db.membershipRole.create({
      data: {
        membershipId: partMembership.id,
        conferenceRoleId: partRole.id,
        conferenceEditionId: editionId,
      },
    });

    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: adminUser.email, password: adminPassword });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;

    const partLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: participantUser.email, password: adminPassword });
    expect(partLogin.status).toBe(200);
    noReadToken = partLogin.body.data.accessToken;

    // Seed two participants (one with formula-injection-like affiliation + Unicode name)
    const res1 = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. José García',
        email: `jose-${suffix}@exp.test`,
        phone: '+91-9876543210',
        affiliation: '=SUM(1+1) Institute',
        designation: 'Professor',
        department: 'Computer Science',
        city: 'Madrid',
        country: 'Spain',
        gender: 'Male',
        participantCategory: 'Delegate',
        membershipStatus: 'ACTIVE',
        password: 'ParticipantPass123!',
      });
    expect(res1.status).toBe(201);
    const id1 = res1.body.data?.participantId ?? res1.body.data?.participant?.participantId;
    if (id1) createdUserIds.push(id1);

    const res2 = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Asha Verma',
        email: `asha-${suffix}@exp.test`,
        affiliation: 'IIT Delhi',
        participantCategory: 'Student',
        membershipStatus: 'PENDING',
        password: 'ParticipantPass123!',
      });
    expect(res2.status).toBe(201);
    const id2 = res2.body.data?.participantId ?? res2.body.data?.participant?.participantId;
    if (id2) createdUserIds.push(id2);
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

  it('exports participants as CSV with formula-injection protection and respects filters', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants/export-csv`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain(`participants-${editionCode.toLowerCase()}-`);
    expect(res.headers['cache-control']).toContain('no-store');
    expect(res.text).toContain('Registration ID,Name,Email,Phone,Category,Affiliation');
    expect(res.text).toContain('Dr. José García');
    expect(res.text).toContain('Asha Verma');
    expect(res.text).toContain("'=SUM(1+1) Institute");

    // Filter by membershipStatus=PENDING
    const filteredRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants/export-csv?membershipStatus=PENDING`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.text).toContain('Asha Verma');
    expect(filteredRes.text).not.toContain('Dr. José García');
  });

  it('exports participants as a valid PDF document with Unicode names', async () => {
    const res = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants/export-pdf`)
      .set('Authorization', `Bearer ${adminToken}`)
      .buffer(true)
      .parse((response, callback) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => callback(null, Buffer.concat(chunks)));
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toContain('.pdf');
    expect(res.headers['cache-control']).toContain('no-store');

    const pdfBuffer = res.body as Buffer;
    expect(pdfBuffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const loaded = await PDFDocument.load(pdfBuffer);
    expect(loaded.getPageCount()).toBeGreaterThanOrEqual(1);
  });

  it('enforces authentication, participant.read permission, and conference scoping', async () => {
    const unauth = await request(app).get(`/api/v1/admin/conferences/${editionId}/participants/export-csv`);
    expect(unauth.status).toBe(401);

    const forbiddenRole = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/participants/export-pdf`)
      .set('Authorization', `Bearer ${noReadToken}`);
    expect(forbiddenRole.status).toBe(403);

    const crossEdition = await request(app)
      .get(`/api/v1/admin/conferences/${otherEditionId}/participants/export-csv`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(crossEdition.status).toBe(403);
  });
});
