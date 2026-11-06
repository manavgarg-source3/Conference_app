import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { EmailDelivery, InvitationEmail } from '../../src/infrastructure/email/email-delivery.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { AdminParticipantService } from '../../src/modules/participants/admin-participant.service.js';
import { InvitationService } from '../../src/modules/invitations/invitation.service.js';
import { resolveAuthorizationContext } from '../../src/modules/authorization/authorization.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Admin participant tests require conference_platform_test; development data is never a fallback.');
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
const suffix = randomUUID();
const email = new MemoryEmailDelivery();
const invitationService = new InvitationService(db, email);
const participantService = new AdminParticipantService(db, invitationService);
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const ownedImportBatchIds: string[] = [];
let editionId = '';
let otherEditionId = '';
let otherOrganizationId = '';
let otherSeriesId = '';
let adminUserId = '';
let adminMembershipId = '';
let adminSessionId = '';
let adminToken = '';
let volunteerToken = '';
let participantToken = '';
let volunteerUserId = '';
let volunteerMembershipId = '';
let volunteerSessionId = '';
let participantUserId = '';
let participantMembershipId = '';
let participantSessionId = '';

function app() {
  return createApp({ isReady: async () => true }, { client: db, adminParticipantService: participantService });
}

async function createAccount(emailAddress: string, name: string, roleCode: 'ADMINISTRATOR' | 'VOLUNTEER' | 'PARTICIPANT') {
  const user = await db.user.create({
    data: {
      email: emailAddress,
      normalizedEmail: emailAddress.toLowerCase(),
      name,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: editionId,
      registrationId: `ACTOR-${roleCode}-${randomUUID().replaceAll('-', '').slice(0, 12)}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: roleCode } },
  });
  await db.membershipRole.create({ data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: editionId } });
  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });
  return { userId: user.id, membershipId: membership.id, sessionId: session.sessionId, token };
}

const baseInput = (overrides: Record<string, unknown> = {}) => ({
  name: 'Conference Participant',
  email: `new-${randomUUID()}@example.invalid`,
  registrationId: `REG-${randomUUID().replaceAll('-', '').slice(0, 16)}`,
  participantCategory: 'RESEARCHER',
  affiliation: 'Example University',
  designation: 'Research Fellow',
  department: 'Innovation Studies',
  country: 'India',
  phone: '+91 9876543210',
  ...overrides,
});

async function cleanupCreated() {
  await db.participantImportRow.deleteMany({ where: { batchId: { in: ownedImportBatchIds } } });
  await db.participantImportBatch.deleteMany({ where: { id: { in: ownedImportBatchIds } } });
  ownedImportBatchIds.length = 0;
  const actorIds = new Set([adminUserId, volunteerUserId, participantUserId]);
  const testUserIds = ownedUserIds.filter((id) => !actorIds.has(id));
  const testMembershipIds = ownedMembershipIds.filter((id) => ![adminMembershipId, volunteerMembershipId, participantMembershipId].includes(id));
  if (!testUserIds.length) return;
  const invitations = await db.invitation.findMany({ where: { userId: { in: testUserIds } }, select: { id: true } });
  const invitationIds = invitations.map(({ id }) => id);
  await db.auditLog.deleteMany({
    where: {
      OR: [
        { actorUserId: { in: testUserIds } },
        { entityId: { in: [...testMembershipIds, ...invitationIds] } },
      ],
    },
  });
  await db.invitation.deleteMany({ where: { userId: { in: testUserIds } } });
  await db.membershipRole.deleteMany({ where: { membershipId: { in: testMembershipIds } } });
  await db.participantProfile.deleteMany({ where: { membershipId: { in: testMembershipIds } } });
  await db.conferenceMembership.deleteMany({ where: { id: { in: testMembershipIds } } });
  await db.userSession.deleteMany({ where: { userId: { in: testUserIds } } });
  await db.user.deleteMany({ where: { id: { in: testUserIds } } });
  for (const id of testUserIds) ownedUserIds.splice(ownedUserIds.indexOf(id), 1);
  for (const id of testMembershipIds) ownedMembershipIds.splice(ownedMembershipIds.indexOf(id), 1);
}

describe('admin participant creation API', () => {
  beforeAll(async () => {
    await db.$connect();
    const seeded = await seedPlatformData(db);
    editionId = seeded.editionId;
    const org = await db.organization.create({ data: { name: `Other organization ${suffix}`, slug: `participant-${suffix}` } });
    otherOrganizationId = org.id;
    const series = await db.conferenceSeries.create({
      data: { organizationId: org.id, name: 'Other conference series', slug: `participant-${suffix}` },
    });
    otherSeriesId = series.id;
    const edition = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: 'Other conference edition',
        editionCode: `P-${suffix.replaceAll('-', '').slice(0, 8)}`,
        year: 2027,
        startDate: new Date('2027-01-12T00:00:00.000Z'),
        endDate: new Date('2027-01-14T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    });
    otherEditionId = edition.id;

    const admin = await createAccount(`participant-admin-${suffix}@example.invalid`, 'Participant Test Admin', 'ADMINISTRATOR');
    adminUserId = admin.userId;
    adminMembershipId = admin.membershipId;
    adminSessionId = admin.sessionId;
    adminToken = admin.token;
    const volunteer = await createAccount(`participant-volunteer-${suffix}@example.invalid`, 'Participant Test Volunteer', 'VOLUNTEER');
    volunteerUserId = volunteer.userId;
    volunteerMembershipId = volunteer.membershipId;
    volunteerSessionId = volunteer.sessionId;
    volunteerToken = volunteer.token;
    const participant = await createAccount(`participant-user-${suffix}@example.invalid`, 'Participant Test Participant', 'PARTICIPANT');
    participantUserId = participant.userId;
    participantMembershipId = participant.membershipId;
    participantSessionId = participant.sessionId;
    participantToken = participant.token;
  });

  afterEach(async () => {
    email.messages.length = 0;
    email.fail = false;
    await cleanupCreated();
  });

  afterAll(async () => {
    await cleanupCreated();
    await db.auditLog.deleteMany({ where: { actorUserId: { in: [adminUserId, volunteerUserId, participantUserId] } } });
    await db.userSession.deleteMany({ where: { id: { in: [adminSessionId, volunteerSessionId, participantSessionId] } } });
    await db.membershipRole.deleteMany({ where: { membershipId: { in: [adminMembershipId, volunteerMembershipId, participantMembershipId] } } });
    await db.conferenceMembership.deleteMany({ where: { id: { in: [adminMembershipId, volunteerMembershipId, participantMembershipId] } } });
    await db.user.deleteMany({ where: { id: { in: [adminUserId, volunteerUserId, participantUserId] } } });
    await db.conferenceEdition.deleteMany({ where: { id: otherEditionId } });
    await db.conferenceSeries.deleteMany({ where: { id: otherSeriesId } });
    await db.organization.deleteMany({ where: { id: otherOrganizationId } });
    await db.$disconnect();
  });

  it('creates user, pending membership, profile, participant role and audit, then sends an invitation', async () => {
    const payload = baseInput({ email: `  NEW-${randomUUID()}@Example.Invalid  ` });
    const response = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(201);
    const result = response.body.data;
    expect(result).toMatchObject({
      participantId: expect.any(String),
      membershipId: expect.any(String),
      registrationId: payload.registrationId.toUpperCase(),
      name: payload.name,
      email: payload.email.trim().toLowerCase(),
      participantCategory: payload.participantCategory,
      membershipStatus: 'PENDING',
      invitationDeliveryStatus: 'SENT',
    });
    expect(response.body).not.toHaveProperty('data.passwordHash');
    expect(response.body).not.toHaveProperty('data.accessToken');
    expect(response.body).not.toHaveProperty('data.refreshToken');
    expect(JSON.stringify(response.body)).not.toContain('activationUrl');
    expect(email.messages).toHaveLength(1);

    const [user, membership, profile, roles, audit] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: result.participantId } }),
      db.conferenceMembership.findUniqueOrThrow({ where: { id: result.membershipId } }),
      db.participantProfile.findUniqueOrThrow({ where: { membershipId: result.membershipId } }),
      db.membershipRole.findMany({ where: { membershipId: result.membershipId }, include: { conferenceRole: true } }),
      db.auditLog.findFirstOrThrow({ where: { entityId: result.membershipId, action: 'participant.created' } }),
    ]);
    expect(user).toMatchObject({ status: 'PENDING', emailVerifiedAt: null, passwordHash: null });
    expect(membership).toMatchObject({ conferenceEditionId: editionId, status: 'PENDING', registrationId: result.registrationId });
    expect(profile).toMatchObject({ affiliation: payload.affiliation, designation: payload.designation, department: payload.department, country: payload.country, participantCategory: payload.participantCategory });
    expect(roles.map(({ conferenceRole }) => conferenceRole.code)).toEqual(['PARTICIPANT']);
    expect(audit).toMatchObject({ actorUserId: adminUserId, organizationId: (await db.conferenceEdition.findUniqueOrThrow({ where: { id: editionId } })).organizationId });
    expect(await db.invitation.count({ where: { conferenceMembershipId: result.membershipId, revokedAt: null } })).toBe(1);
    ownedUserIds.push(result.participantId);
    ownedMembershipIds.push(result.membershipId);
  });

  it('requires authentication, an active edition membership, and both creation and invitation permissions', async () => {
    const url = `/api/v1/admin/conferences/${editionId}/participants`;
    await request(app()).post(url).send(baseInput()).expect(401);
    await request(app()).post(url).set('Authorization', `Bearer ${volunteerToken}`).send(baseInput()).expect(403);
    await request(app()).post(url).set('Authorization', `Bearer ${participantToken}`).send(baseInput()).expect(403);
    await request(app()).post(`/api/v1/admin/conferences/${otherEditionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput()).expect(403);
  });

  it('rejects a revoked administrator session before participant creation', async () => {
    await db.userSession.update({ where: { id: adminSessionId }, data: { revokedAt: new Date() } });
    try {
      await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
        .set('Authorization', `Bearer ${adminToken}`).send(baseInput()).expect(401);
    } finally {
      await db.userSession.update({ where: { id: adminSessionId }, data: { revokedAt: null } });
    }
  });

  it('rejects unapproved fields and malformed participant details without creating records', async () => {
    const payload = baseInput({ password: 'not-accepted', userId: randomUUID(), permissionCodes: ['participant.create'] });
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(payload).expect(400);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput({ email: 'bad-email', registrationId: 'bad id' })).expect(400);
    expect(await db.user.count({ where: { normalizedEmail: String(payload.email).trim().toLowerCase() } })).toBe(0);
  });

  it('rejects an existing global account without linking it or exposing its conference memberships', async () => {
    const existingEmail = `existing-global-${randomUUID()}@example.invalid`;
    const existing = await db.user.create({
      data: { email: existingEmail, normalizedEmail: existingEmail, name: 'Existing Global Account', status: 'ACTIVE', emailVerifiedAt: new Date(), passwordHash: 'unchanged-hash' },
    });
    ownedUserIds.push(existing.id);
    const otherMembership = await db.conferenceMembership.create({
      data: { userId: existing.id, conferenceEditionId: otherEditionId, registrationId: `OTHER-${randomUUID().replaceAll('-', '').slice(0, 12)}`, status: 'ACTIVE' },
    });
    ownedMembershipIds.push(otherMembership.id);
    const response = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput({ email: existingEmail })).expect(409);
    expect(response.body.error.code).toBe('ACCOUNT_LINK_REQUIRED');
    expect(JSON.stringify(response.body)).not.toContain(otherEditionId);
    expect(await db.conferenceMembership.count({ where: { userId: existing.id, conferenceEditionId: editionId } })).toBe(0);
    expect(await db.user.findUniqueOrThrow({ where: { id: existing.id } })).toMatchObject({
      passwordHash: 'unchanged-hash',
      status: 'ACTIVE',
      emailVerifiedAt: existing.emailVerifiedAt,
    });
  });

  it('rejects a duplicate registration ID in this edition', async () => {
    const registrationId = `DUP-${randomUUID().replaceAll('-', '').slice(0, 16)}`;
    const first = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput({ registrationId })).expect(201);
    ownedUserIds.push(first.body.data.participantId);
    ownedMembershipIds.push(first.body.data.membershipId);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput({ registrationId })).expect(409).expect((response) => {
        expect(response.body.error.code).toBe('REGISTRATION_ID_CONFLICT');
      });
  });

  it('handles concurrent duplicate requests with one creation and no partial duplicate records', async () => {
    const registrationId = `CON-${randomUUID().replaceAll('-', '').slice(0, 16)}`;
    const firstPayload = baseInput({ email: `concurrent-one-${randomUUID()}@example.invalid`, registrationId });
    const secondPayload = baseInput({ email: `concurrent-two-${randomUUID()}@example.invalid`, registrationId });
    const url = `/api/v1/admin/conferences/${editionId}/participants`;
    const responses = await Promise.all([
      request(app()).post(url).set('Authorization', `Bearer ${adminToken}`).send(firstPayload),
      request(app()).post(url).set('Authorization', `Bearer ${adminToken}`).send(secondPayload),
    ]);
    const created = responses.find(({ status }) => status === 201);
    const conflict = responses.find(({ status }) => status === 409);
    expect(created).toBeDefined();
    expect(conflict).toBeDefined();
    if (!created) throw new Error('Expected exactly one participant creation');
    ownedUserIds.push(created.body.data.participantId);
    ownedMembershipIds.push(created.body.data.membershipId);
    expect(await db.user.count({ where: { normalizedEmail: { in: [firstPayload.email, secondPayload.email] } } })).toBe(1);
    expect(await db.conferenceMembership.count({ where: { conferenceEditionId: editionId, registrationId: registrationId.toUpperCase() } })).toBe(1);
  });

  it('rolls back user and membership writes when profile persistence fails', async () => {
    const payload = baseInput({ affiliation: 'A'.repeat(241) });
    const context = await resolveAuthorizationContext(db, { userId: adminUserId, sessionId: adminSessionId }, editionId);
    await expect(participantService.create(context, payload)).rejects.toThrow();
    expect(await db.user.count({ where: { normalizedEmail: payload.email.toLowerCase() } })).toBe(0);
    expect(await db.conferenceMembership.count({ where: { conferenceEditionId: editionId, registrationId: payload.registrationId.toUpperCase() } })).toBe(0);
  });

  it('keeps the participant and records invitation failure when email delivery fails', async () => {
    email.fail = true;
    const payload = baseInput();
    const response = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(payload).expect(201);
    expect(response.body.data).toMatchObject({ membershipStatus: 'PENDING', invitationDeliveryStatus: 'FAILED' });
    expect(JSON.stringify(response.body)).not.toContain('token');
    const [membership, invitation, failedAudit] = await Promise.all([
      db.conferenceMembership.findUniqueOrThrow({ where: { id: response.body.data.membershipId } }),
      db.invitation.findFirstOrThrow({ where: { conferenceMembershipId: response.body.data.membershipId } }),
      db.auditLog.findFirstOrThrow({ where: { entityId: response.body.data.membershipId, action: 'participant.invitation_failed' } }),
    ]);
    expect(membership.status).toBe('PENDING');
    expect(invitation.revokedAt).not.toBeNull();
    expect(await db.auditLog.count({ where: { entityId: invitation.id, action: 'invitation.delivery_failed' } })).toBe(1);
    expect(failedAudit.actorUserId).toBe(adminUserId);
    ownedUserIds.push(response.body.data.participantId);
    ownedMembershipIds.push(response.body.data.membershipId);
  });

  it('edits only conference profile fields and audits changed field names', async () => {
    const created = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput()).expect(201);
    ownedUserIds.push(created.body.data.participantId);
    ownedMembershipIds.push(created.body.data.membershipId);
    const before = await db.user.findUniqueOrThrow({ where: { id: created.body.data.participantId } });
    const response = await request(app()).patch(`/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ affiliation: 'Updated Institute', participantCategory: 'STUDENT' }).expect(200);
    expect(response.body.data.participant).toMatchObject({ affiliation: 'Updated Institute', participantCategory: 'STUDENT', email: before.email, name: before.name });
    expect((await db.user.findUniqueOrThrow({ where: { id: before.id } })).email).toBe(before.email);
    expect((await db.conferenceMembership.findUniqueOrThrow({ where: { id: created.body.data.membershipId } })).registrationId).toBe(created.body.data.registrationId);
    const audit = await db.auditLog.findFirstOrThrow({ where: { entityId: created.body.data.membershipId, action: 'participant.profile_updated' } });
    expect(audit).toMatchObject({ actorUserId: adminUserId, conferenceEditionId: editionId, metadata: { fields: ['affiliation', 'participantCategory'] } });
    await request(app()).patch(`/api/v1/admin/conferences/${otherEditionId}/participants/${created.body.data.membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ affiliation: 'Cross edition' }).expect(403);
    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}`)
      .set('Authorization', `Bearer ${volunteerToken}`).send({ affiliation: 'Unauthorized' }).expect(403);
    await request(app()).patch(`/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`).send({ email: 'changed@example.invalid' }).expect(400);
  });

  it('resends eligible invitations with token rotation and rejects activated accounts', async () => {
    email.fail = true;
    const created = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput()).expect(201);
    ownedUserIds.push(created.body.data.participantId);
    ownedMembershipIds.push(created.body.data.membershipId);
    const first = await db.invitation.findFirstOrThrow({ where: { conferenceMembershipId: created.body.data.membershipId } });
    expect(first.revokedAt).not.toBeNull();
    email.fail = false;
    const response = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}/resend-invitation`)
      .set('Authorization', `Bearer ${adminToken}`).send({}).expect(200);
    expect(response.body.data).toMatchObject({ status: 'SENT', expiresAt: expect.any(String) });
    expect(JSON.stringify(response.body)).not.toContain('token');
    const invitations = await db.invitation.findMany({ where: { conferenceMembershipId: created.body.data.membershipId }, orderBy: { createdAt: 'asc' } });
    expect(invitations).toHaveLength(2);
    expect(invitations[0]!.revokedAt).not.toBeNull();
    expect(invitations[1]!.revokedAt).toBeNull();
    expect(invitations[0]!.tokenHash).not.toBe(invitations[1]!.tokenHash);
    expect(email.messages).toHaveLength(1);
    expect(await db.auditLog.count({ where: { entityId: invitations[1]!.id, action: 'invitation.delivery_succeeded' } })).toBe(1);

    await db.user.update({ where: { id: created.body.data.participantId }, data: { status: 'ACTIVE', emailVerifiedAt: new Date(), passwordHash: 'activated-hash' } });
    await db.conferenceMembership.update({ where: { id: created.body.data.membershipId }, data: { status: 'ACTIVE' } });
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}/resend-invitation`)
      .set('Authorization', `Bearer ${adminToken}`).send({}).expect(400);
  });

  it('serializes concurrent invitation resends and returns rate-limit feedback', async () => {
    email.fail = true;
    const created = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput()).expect(201);
    ownedUserIds.push(created.body.data.participantId);
    ownedMembershipIds.push(created.body.data.membershipId);
    email.fail = false;
    const endpoint = `/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}/resend-invitation`;
    const responses = await Promise.all([
      request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).send({}),
      request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).send({}),
    ]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 429]);
    expect(await db.invitation.count({ where: { conferenceMembershipId: created.body.data.membershipId, revokedAt: null } })).toBe(1);
    expect(email.messages).toHaveLength(1);
  });

  it('revokes a conference membership without deleting its account and records the reason', async () => {
    const created = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants`)
      .set('Authorization', `Bearer ${adminToken}`).send(baseInput()).expect(201);
    ownedUserIds.push(created.body.data.participantId);
    ownedMembershipIds.push(created.body.data.membershipId);
    const response = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`).send({ reason: 'Duplicate conference registration' }).expect(200);
    expect(response.body.data.participant.membershipStatus).toBe('CANCELLED');
    expect(await db.user.findUnique({ where: { id: created.body.data.participantId } })).not.toBeNull();
    expect((await db.conferenceMembership.findUniqueOrThrow({ where: { id: created.body.data.membershipId } })).status).toBe('CANCELLED');
    expect(await db.invitation.count({ where: { conferenceMembershipId: created.body.data.membershipId, revokedAt: null } })).toBe(0);
    const audit = await db.auditLog.findFirstOrThrow({ where: { entityId: created.body.data.membershipId, action: 'participant.membership_revoked' } });
    expect(audit).toMatchObject({ actorUserId: adminUserId, conferenceEditionId: editionId, metadata: { reason: 'Duplicate conference registration', priorStatus: 'PENDING' } });
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants/${created.body.data.membershipId}/revoke`)
      .set('Authorization', `Bearer ${adminToken}`).send({ reason: 'Second attempt' }).expect(409);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants/${participantMembershipId}/revoke`)
      .set('Authorization', `Bearer ${volunteerToken}`).send({ reason: 'Not authorized' }).expect(403);
  });

  it('imports rows independently, reports safe row results and returns the idempotent prior result', async () => {
    const emailAddress = `batch-${randomUUID()}@example.invalid`;
    const rows = [
      { ...baseInput(), email: emailAddress, registrationId: `BATCH-${randomUUID().replaceAll('-', '').slice(0, 12)}` },
      { ...baseInput(), email: 'not-an-email' },
      { ...baseInput(), email: emailAddress, registrationId: `BATCH-${randomUUID().replaceAll('-', '').slice(0, 12)}` },
    ];
    const key = randomUUID();
    const endpoint = `/api/v1/admin/conferences/${editionId}/participants/import`;
    const response = await request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).set('Idempotency-Key', key).send({ rows }).expect(200);
    const result = response.body.data;
    expect(result).toMatchObject({
      idempotencyKey: key, status: 'COMPLETE', totalRows: 3, successfulRecords: 1, failedRows: 1,
      duplicateRows: 1, invalidRows: 1, invitationDeliveryFailures: 0,
    });
    expect(result.rows.map((row: { rowNumber: number; status: string }) => [row.rowNumber, row.status])).toEqual([[2, 'IMPORTED'], [3, 'INVALID'], [4, 'DUPLICATE']]);
    expect(JSON.stringify(result)).not.toContain(emailAddress);
    const importedMembershipId = result.rows[0].membershipId as string;
    ownedMembershipIds.push(importedMembershipId);
    const importedMembership = await db.conferenceMembership.findUniqueOrThrow({ where: { id: importedMembershipId }, select: { userId: true } });
    ownedUserIds.push(importedMembership.userId);
    const batch = await db.participantImportBatch.findUniqueOrThrow({ where: { conferenceEditionId_idempotencyKey: { conferenceEditionId: editionId, idempotencyKey: key } } });
    ownedImportBatchIds.push(batch.id);
    const retry = await request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).set('Idempotency-Key', key).send({ rows }).expect(200);
    expect(retry.body.data).toEqual(result);
    expect(await db.conferenceMembership.count({ where: { conferenceEditionId: editionId, registrationId: result.rows[0].registrationId } })).toBe(1);
    await request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).set('Idempotency-Key', key).send({ rows: [baseInput()] }).expect(409);
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/participants/imports/${key}`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    await request(app()).post(`/api/v1/admin/conferences/${otherEditionId}/participants/import`)
      .set('Authorization', `Bearer ${adminToken}`).set('Idempotency-Key', randomUUID()).send({ rows: [baseInput()] }).expect(403);
  });

  it('reports import invitation delivery failures without rolling back participants', async () => {
    email.fail = true;
    const rows = [{ ...baseInput(), email: `batch-fail-${randomUUID()}@example.invalid` }];
    const key = randomUUID();
    const response = await request(app()).post(`/api/v1/admin/conferences/${editionId}/participants/import`)
      .set('Authorization', `Bearer ${adminToken}`).set('Idempotency-Key', key).send({ rows }).expect(200);
    expect(response.body.data).toMatchObject({ successfulRecords: 1, invitationDeliveryFailures: 1, status: 'COMPLETE' });
    const row = response.body.data.rows[0];
    const membership = await db.conferenceMembership.findUniqueOrThrow({ where: { id: row.membershipId }, select: { userId: true } });
    ownedMembershipIds.push(row.membershipId);
    ownedUserIds.push(membership.userId);
    const batch = await db.participantImportBatch.findUniqueOrThrow({ where: { conferenceEditionId_idempotencyKey: { conferenceEditionId: editionId, idempotencyKey: key } } });
    ownedImportBatchIds.push(batch.id);
  });
});
