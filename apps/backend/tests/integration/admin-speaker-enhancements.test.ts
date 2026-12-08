import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { EmailDelivery, InvitationEmail } from '../../src/infrastructure/email/email-delivery.js';
import { hashPassword } from '../../src/modules/auth/password.service.js';
import { AdminSpeakerService } from '../../src/modules/speakers/admin-speaker.service.js';
import { InvitationService } from '../../src/modules/invitations/invitation.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Admin speaker enhancement tests require conference_platform_test.');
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
const speakerService = new AdminSpeakerService(db, invitationService);
const app = createApp({ isReady: async () => true }, { client: db, adminSpeakerService: speakerService });

describe('admin speaker management enhancements', () => {
  let organizationId: string;
  let editionId: string;
  let editionCode = '';
  let adminToken: string;
  let readerOnlyToken: string;
  let testSuffix = '';

  const createdEditionIds: string[] = [];
  const createdSeriesIds: string[] = [];
  const createdOrgIds: string[] = [];
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    await db.$connect();
    const suffix = randomUUID().slice(0, 8);
    testSuffix = suffix;
    const org = await db.organization.create({
      data: { name: `Speaker Enh Org ${suffix}`, slug: `spk-enh-org-${suffix}` },
    });
    createdOrgIds.push(org.id);
    organizationId = org.id;

    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `Speaker Summit ${suffix}`, slug: `spk-tech-${suffix}` },
    });
    createdSeriesIds.push(series.id);

    editionCode = `SPK27${suffix.slice(0, 3).toUpperCase()}`;
    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: series.id,
        editionCode,
        name: `Speaker Conf 2027 ${suffix}`,
        year: 2027,
        timezone: 'UTC',
        startDate: new Date('2027-04-12T09:00:00Z'),
        endDate: new Date('2027-04-14T18:00:00Z'),
        status: 'ACTIVE',
      },
    });
    createdEditionIds.push(edition.id);
    editionId = edition.id;

    await seedPlatformData(db);
    const perms = await db.permission.findMany();

    const adminRole = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'ADMINISTRATOR', name: 'Administrator', isSystemRole: true },
    });
    await db.rolePermission.createMany({
      data: perms.map((p) => ({ conferenceRoleId: adminRole.id, permissionId: p.id, conferenceEditionId: editionId })),
    });
    await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'PARTICIPANT', name: 'Participant', isSystemRole: true },
    });
    await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'SPEAKER', name: 'Speaker', isSystemRole: true },
    });

    const passwordHash = await hashPassword('AdminPass123!');
    const adminEmail = `spk-admin-${suffix}@enh.test`;
    const adminUser = await db.user.create({
      data: {
        email: adminEmail,
        normalizedEmail: adminEmail,
        name: 'Speaker Admin',
        passwordHash,
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(adminUser.id);
    const adminMem = await db.conferenceMembership.create({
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
      data: { membershipId: adminMem.id, conferenceRoleId: adminRole.id, conferenceEditionId: editionId },
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: adminEmail, password: 'AdminPass123!' });
    adminToken = loginRes.body.data.accessToken;

    const readRole = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'SPK_READER', name: 'Speaker Reader', isSystemRole: false },
    });
    const readPerm = perms.find((p) => p.code === 'speaker.read')!;
    await db.rolePermission.create({
      data: { conferenceRoleId: readRole.id, permissionId: readPerm.id, conferenceEditionId: editionId },
    });
    const readerEmail = `spk-reader-${suffix}@enh.test`;
    const readerUser = await db.user.create({
      data: {
        email: readerEmail,
        normalizedEmail: readerEmail,
        name: 'Speaker Reader',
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
      data: { membershipId: readerMem.id, conferenceRoleId: readRole.id, conferenceEditionId: editionId },
    });
    const readerLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: readerEmail, password: 'AdminPass123!' });
    readerOnlyToken = readerLogin.body.data.accessToken;
  });

  beforeEach(() => {
    email.messages.length = 0;
    email.fail = false;
  });

  afterAll(async () => {
    if (createdEditionIds.length > 0) {
      await db.sessionSpeaker.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.session.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.auditLog.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.invitation.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.membershipRole.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
      await db.speakerProfile.deleteMany({ where: { conferenceEditionId: { in: createdEditionIds } } });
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

  it('invites external speaker with password without sending email and allows immediate login', async () => {
    const res = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Elena Rostova',
        email: `elena-${testSuffix}@enh.test`,
        phone: '+41 44 555 0100',
        city: 'Zurich',
        country: 'Switzerland',
        designation: 'Chief AI Scientist',
        affiliation: 'ETH Zurich',
        speakerType: 'KEYNOTE',
        experience: '15 years in distributed systems',
        linkedinUrl: 'https://linkedin.com/in/elena-rostova',
        password: 'ElenaPassword123',
      });

    expect(res.status).toBe(201);
    createdUserIds.push(res.body.data.userId);
    expect(res.body.data.creationMethod).toBe('PASSWORD_CREATED');
    expect(res.body.data.invitationDeliveryStatus).toBe('NOT_REQUIRED');
    expect(res.body.data.accountStatus).toBe('ACTIVE');
    expect(res.body.data.status).toBe('CONFIRMED');
    expect(res.body.data.registrationId).toMatch(new RegExp(`^${editionCode}-SPK-\\d{5}$`));
    expect(email.messages.length).toBe(0);

    const invCount = await db.invitation.count({
      where: { conferenceMembershipId: res.body.data.membershipId },
    });
    expect(invCount).toBe(0);

    const spkLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: `elena-${testSuffix}@enh.test`, password: 'ElenaPassword123' });
    expect(spkLogin.status).toBe(200);
    expect(spkLogin.body.data.accessToken).toBeTruthy();
  });

  it('invites external speaker without password, generates concurrent-safe Speaker IDs, and sends invitation', async () => {
    const [r1, r2, r3] = await Promise.all([
      request(app)
        .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Speaker Alpha', email: `alpha-${testSuffix}@enh.test`, speakerType: 'PANELIST' }),
      request(app)
        .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Speaker Beta', email: `beta-${testSuffix}@enh.test`, speakerType: 'WORKSHOP_LEAD' }),
      request(app)
        .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Speaker Gamma', email: `gamma-${testSuffix}@enh.test`, speakerType: 'KEYNOTE' }),
    ]);

    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(201);
    createdUserIds.push(r1.body.data.userId, r2.body.data.userId, r3.body.data.userId);
    expect(r1.body.data.creationMethod).toBe('INVITATION_SENT');
    expect(r1.body.data.invitationDeliveryStatus).toBe('SENT');
    expect(email.messages.length).toBe(3);

    const ids = new Set([r1.body.data.registrationId, r2.body.data.registrationId, r3.body.data.registrationId]);
    expect(ids.size).toBe(3);
  });

  it('supports smart case-insensitive, exact-ranked, and typo-tolerant speaker search', async () => {
    const r = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Prof. Vikramaditya Sen',
        email: `vikram-${testSuffix}@enh.test`,
        registrationId: 'SPK-00455',
        affiliation: 'ISI Kolkata',
        designation: 'Distinguished Fellow',
      });
    expect(r.status).toBe(201);
    createdUserIds.push(r.body.data.userId);

    // Lowercase exact speaker ID
    const idSearch = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/speakers?search=spk-00455`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(idSearch.status).toBe(200);
    expect(idSearch.body.data.speakers[0].registrationId).toBe('SPK-00455');

    // Typo-tolerant name search ("Vikramadtya")
    const typoSearch = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/speakers?search=Vikramadtya`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(typoSearch.status).toBe(200);
    expect(typoSearch.body.data.speakers.some((s: { name: string }) => s.name === 'Prof. Vikramaditya Sen')).toBe(true);
  });

  it('edits speaker fields while rejecting password, revokes account preserving session assignments, and returns overview analytics', async () => {
    const createRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Ananya Bose',
        email: `ananya-${testSuffix}@enh.test`,
        affiliation: 'TIFR',
        speakerType: 'KEYNOTE',
        password: 'AnanyaPassword123',
      });
    createdUserIds.push(createRes.body.data.userId);
    const speakerId = createRes.body.data.speakerId;

    // Assign speaker to a session
    const session = await db.session.create({
      data: {
        conferenceEditionId: editionId,
        title: 'Future of Quantum Computing',
        sessionType: 'KEYNOTE',
        status: 'PUBLISHED',
        timezone: 'UTC',
        startTime: new Date('2027-04-12T10:00:00Z'),
        endTime: new Date('2027-04-12T11:00:00Z'),
      },
    });
    await db.sessionSpeaker.create({
      data: {
        session: { connect: { id_conferenceEditionId: { id: session.id, conferenceEditionId: editionId } } },
        speakerProfile: { connect: { id_conferenceEditionId: { id: speakerId, conferenceEditionId: editionId } } },
        role: 'KEYNOTE_SPEAKER',
      },
    });

    // Speaker logs in
    const spkLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: `ananya-${testSuffix}@enh.test`, password: 'AnanyaPassword123' });
    expect(spkLogin.status).toBe(200);
    const spkToken = spkLogin.body.data.accessToken;

    // Edit speaker profile
    const editRes = await request(app)
      .patch(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Prof. Ananya Bose',
        city: 'Mumbai',
        bio: 'Quantum researcher at TIFR.',
        experience: '12 years',
        linkedinUrl: 'https://linkedin.com/in/ananya-bose',
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.data.speaker.name).toBe('Prof. Ananya Bose');
    expect(editRes.body.data.speaker.city).toBe('Mumbai');

    // Reject password in normal edit
    const editPw = await request(app)
      .patch(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'NewPassword123' });
    expect(editPw.status).toBe(400);

    // Unauthorized revocation rejected
    const unauthRevoke = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/revoke-account`)
      .set('Authorization', `Bearer ${readerOnlyToken}`)
      .send({ reason: 'Not allowed' });
    expect(unauthRevoke.status).toBe(403);

    // Authorized revocation invalidates session token BUT preserves SpeakerProfile & SessionSpeaker!
    const revokeRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/revoke-account`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Account security hold' });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.data.speaker.accountStatus).toBe('SUSPENDED');
    expect(revokeRes.body.data.speaker.assignedSessions).toHaveLength(1);
    expect(revokeRes.body.data.speaker.assignedSessions[0].title).toBe('Future of Quantum Computing');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${spkToken}`);
    expect(meRes.status).toBe(401);

    // Reactivate account
    const reactRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/reactivate`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Security review completed' });
    expect(reactRes.status).toBe(200);
    expect(reactRes.body.data.speaker.accountStatus).toBe('ACTIVE');

    // Overview Analytics
    const overviewRes = await request(app)
      .get(`/api/v1/admin/conferences/${editionId}/speakers/overview`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.kpis.totalSpeakers).toBeGreaterThanOrEqual(6);
    expect(overviewRes.body.data.kpis.speakersWithSessions).toBeGreaterThanOrEqual(1);
    expect(overviewRes.body.data.sessions.totalSessionAssignments).toBeGreaterThanOrEqual(1);
    expect(overviewRes.body.data.recentActivity.length).toBeGreaterThan(0);
  });
});
