import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { EmailDelivery, InvitationEmail } from '../../src/infrastructure/email/email-delivery.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { AdminParticipantService } from '../../src/modules/participants/admin-participant.service.js';
import { InvitationService } from '../../src/modules/invitations/invitation.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Participant directory tests require conference_platform_test; development data is never a fallback.');
}

class NoopEmailDelivery implements EmailDelivery {
  async sendInvitation(_message: InvitationEmail): Promise<void> {}
}

const db = createPrismaClient(databaseUrl);
const suffix = randomUUID();
const participantService = new AdminParticipantService(db, new InvitationService(db, new NoopEmailDelivery()));
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const membershipIds: Record<string, string> = {};
const participantIds: Record<string, string> = {};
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

function app() {
  return createApp({ isReady: async () => true }, { client: db, adminParticipantService: participantService });
}

async function createActor(roleCode: 'ADMINISTRATOR' | 'VOLUNTEER' | 'PARTICIPANT') {
  const actorEmail = `directory-${roleCode.toLowerCase()}-${suffix}@example.invalid`;
  const user = await db.user.create({
    data: { email: actorEmail, normalizedEmail: actorEmail, name: `Directory ${roleCode}`, status: 'ACTIVE', emailVerifiedAt: new Date() },
  });
  const membership = await db.conferenceMembership.create({
    data: { userId: user.id, conferenceEditionId: editionId, registrationId: `ACTOR-${roleCode}-${suffix.slice(0, 8)}`, status: 'ACTIVE' },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: roleCode } },
  });
  await db.membershipRole.create({ data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: editionId } });
  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });
  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  return { userId: user.id, membershipId: membership.id, sessionId: session.sessionId, token };
}

async function createDirectoryParticipant(input: {
  key: string;
  name: string;
  email: string;
  registrationId: string;
  category: string;
  membershipStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  accountStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  createdAt: string;
  activated: boolean;
}) {
  const user = await db.user.create({
    data: {
      email: input.email,
      normalizedEmail: input.email.toLowerCase(),
      name: input.name,
      status: input.accountStatus,
      emailVerifiedAt: input.activated ? new Date('2026-01-01T00:00:00.000Z') : null,
      passwordHash: input.activated ? '$argon2id$directory-test-hash' : null,
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: editionId,
      registrationId: input.registrationId,
      status: input.membershipStatus,
      createdAt: new Date(input.createdAt),
    },
  });
  await db.participantProfile.create({
    data: {
      membershipId: membership.id,
      affiliation: `${input.key} University`,
      designation: `${input.key} Fellow`,
      department: 'Innovation',
      country: 'India',
      participantCategory: input.category,
    },
  });
  const participantRole = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'PARTICIPANT' } },
  });
  await db.membershipRole.create({ data: { membershipId: membership.id, conferenceRoleId: participantRole.id, conferenceEditionId: editionId } });
  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  membershipIds[input.key] = membership.id;
  participantIds[input.key] = user.id;
}

describe('admin participant directory APIs', () => {
  beforeAll(async () => {
    await db.$connect();
    editionId = (await seedPlatformData(db)).editionId;
    const otherOrg = await db.organization.create({ data: { name: `Directory foreign ${suffix}`, slug: `directory-${suffix}` } });
    otherOrganizationId = otherOrg.id;
    const otherSeries = await db.conferenceSeries.create({
      data: { organizationId: otherOrg.id, name: 'Directory foreign series', slug: `directory-${suffix}` },
    });
    otherSeriesId = otherSeries.id;
    const otherEdition = await db.conferenceEdition.create({
      data: {
        organizationId: otherOrg.id,
        conferenceSeriesId: otherSeries.id,
        name: 'Directory foreign edition',
        editionCode: `D-${suffix.replaceAll('-', '').slice(0, 8)}`,
        year: 2027,
        startDate: new Date('2027-01-12T00:00:00.000Z'),
        endDate: new Date('2027-01-14T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    });
    otherEditionId = otherEdition.id;

    const admin = await createActor('ADMINISTRATOR');
    adminUserId = admin.userId;
    adminMembershipId = admin.membershipId;
    adminSessionId = admin.sessionId;
    adminToken = admin.token;
    volunteerToken = (await createActor('VOLUNTEER')).token;
    participantToken = (await createActor('PARTICIPANT')).token;

    await createDirectoryParticipant({
      key: 'alice', name: 'Alice Alpha', email: 'alice.directory@example.invalid', registrationId: 'DIR-A-001', category: 'RESEARCHER',
      membershipStatus: 'ACTIVE', accountStatus: 'ACTIVE', activated: true, createdAt: '2026-01-10T12:00:00.000Z',
    });
    await createDirectoryParticipant({
      key: 'bob', name: 'Bob Beta', email: 'bob.directory@example.invalid', registrationId: 'DIR-B-002', category: 'STUDENT',
      membershipStatus: 'PENDING', accountStatus: 'PENDING', activated: false, createdAt: '2026-01-20T12:00:00.000Z',
    });
    await createDirectoryParticipant({
      key: 'carla', name: 'Carla Gamma', email: 'carla.directory@example.invalid', registrationId: 'DIR-C-003', category: 'RESEARCHER',
      membershipStatus: 'SUSPENDED', accountStatus: 'SUSPENDED', activated: true, createdAt: '2026-02-10T12:00:00.000Z',
    });
    await createDirectoryParticipant({
      key: 'david', name: 'David Delta', email: 'david.directory@example.invalid', registrationId: 'DIR-D-004', category: 'STUDENT',
      membershipStatus: 'ACTIVE', accountStatus: 'ACTIVE', activated: true, createdAt: '2026-03-01T12:00:00.000Z',
    });

    const foreignEmail = `foreign-directory-${suffix}@example.invalid`;
    const foreignUser = await db.user.create({
      data: { email: foreignEmail, normalizedEmail: foreignEmail, name: 'Foreign Participant', status: 'ACTIVE', emailVerifiedAt: new Date() },
    });
    const foreignMembership = await db.conferenceMembership.create({
      data: { userId: foreignUser.id, conferenceEditionId: otherEditionId, registrationId: `FOREIGN-${suffix.slice(0, 8)}`, status: 'ACTIVE' },
    });
    await db.participantProfile.create({ data: { membershipId: foreignMembership.id, participantCategory: 'FOREIGN' } });
    ownedUserIds.push(foreignUser.id);
    ownedMembershipIds.push(foreignMembership.id);
    membershipIds.foreign = foreignMembership.id;
    participantIds.foreign = foreignUser.id;
  });

  afterAll(async () => {
    const invitationRows = await db.invitation.findMany({ where: { userId: { in: ownedUserIds } }, select: { id: true } });
    await db.auditLog.deleteMany({
      where: { OR: [{ actorUserId: { in: ownedUserIds } }, { entityId: { in: [...ownedMembershipIds, ...invitationRows.map(({ id }) => id)] } }] },
    });
    await db.invitation.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.membershipRole.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
    await db.participantProfile.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
    await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
    await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
    await db.conferenceEdition.deleteMany({ where: { id: otherEditionId } });
    await db.conferenceSeries.deleteMany({ where: { id: otherSeriesId } });
    await db.organization.deleteMany({ where: { id: otherOrganizationId } });
    await db.$disconnect();
  });

  const directory = () => request(app()).get(`/api/v1/admin/conferences/${editionId}/participants`)
    .set('Authorization', `Bearer ${adminToken}`);

  it('lists only participants in the authorized edition with safe fields and pagination', async () => {
    const response = await directory().query({ page: 1, limit: 2 }).expect(200);
    expect(response.body.data.pagination).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
    expect(response.body.data.participants).toHaveLength(2);
    expect(response.body.data.participants[0]).toMatchObject({
      participantId: expect.any(String), membershipId: expect.any(String), registrationId: expect.any(String),
      name: expect.any(String), email: expect.any(String), membershipStatus: expect.any(String),
      accountStatus: expect.any(String), activationStatus: expect.any(String), createdAt: expect.any(String),
    });
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain('sessionId');
    expect(serialized).not.toContain('tokenHash');
    expect(serialized).not.toContain(otherEditionId);
    expect(response.body.data.participants.some((participant: { participantId: string }) => participant.participantId === participantIds.foreign)).toBe(false);
  });

  it('requires authentication, active session and participant.read permission', async () => {
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/participants`).expect(401);
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/participants`).set('Authorization', `Bearer ${volunteerToken}`).expect(403);
    await request(app()).get(`/api/v1/admin/conferences/${editionId}/participants`).set('Authorization', `Bearer ${participantToken}`).expect(403);
  });

  it('searches safely by participant name, normalized email, or registration ID', async () => {
    for (const search of ['alice alpha', 'ALICE.DIRECTORY@EXAMPLE.INVALID', 'dir-a-001']) {
      const response = await directory().query({ search }).expect(200);
      expect(response.body.data.pagination.total).toBe(1);
      expect(response.body.data.participants[0]).toMatchObject({ membershipId: membershipIds.alice, participantId: participantIds.alice });
    }
    const wildcard = await directory().query({ search: '%' }).expect(200);
    expect(wildcard.body.data.pagination.total).toBe(0);
  });

  it('applies category, membership, account and activation filters within the edition', async () => {
    const category = await directory().query({ category: 'RESEARCHER' }).expect(200);
    expect(category.body.data.pagination.total).toBe(2);
    const membership = await directory().query({ membershipStatus: 'SUSPENDED' }).expect(200);
    expect(membership.body.data.participants.map((item: { membershipId: string }) => item.membershipId)).toEqual([membershipIds.carla]);
    const account = await directory().query({ accountStatus: 'SUSPENDED' }).expect(200);
    expect(account.body.data.participants.map((item: { membershipId: string }) => item.membershipId)).toEqual([membershipIds.carla]);
    const activation = await directory().query({ activationStatus: 'PENDING' }).expect(200);
    expect(activation.body.data.participants.map((item: { membershipId: string }) => item.membershipId)).toEqual([membershipIds.bob]);
  });

  it('filters by inclusive registration date range', async () => {
    const response = await directory().query({ registeredFrom: '2026-02-01', registeredTo: '2026-02-28' }).expect(200);
    expect(response.body.data.participants.map((item: { membershipId: string }) => item.membershipId)).toEqual([membershipIds.carla]);
  });

  it('paginates and sorts with deterministic results', async () => {
    const first = await directory().query({ page: 1, limit: 2, sortBy: 'name', sortOrder: 'asc' }).expect(200);
    const second = await directory().query({ page: 2, limit: 2, sortBy: 'name', sortOrder: 'asc' }).expect(200);
    expect(first.body.data.participants.map((item: { name: string }) => item.name)).toEqual(['Alice Alpha', 'Bob Beta']);
    expect(second.body.data.participants.map((item: { name: string }) => item.name)).toEqual(['Carla Gamma', 'David Delta']);
    const registration = await directory().query({ sortBy: 'registrationId', sortOrder: 'desc' }).expect(200);
    expect(registration.body.data.participants[0].registrationId).toBe('DIR-D-004');
    const created = await directory().query({ sortBy: 'createdAt', sortOrder: 'asc' }).expect(200);
    expect(created.body.data.participants[0].membershipId).toBe(membershipIds.alice);
  });

  it('validates filters, date ranges, sort fields, page bounds, and maximum page size', async () => {
    for (const query of [
      { membershipStatus: 'ADMIN' },
      { accountStatus: 'DISABLED' },
      { activationStatus: 'UNKNOWN' },
      { registeredFrom: '2026-02-30' },
      { registeredFrom: '2026-03-01', registeredTo: '2026-02-01' },
      { sortBy: 'user.passwordHash' },
      { page: 10_001 },
      { limit: 101 },
      { search: 'x'.repeat(121) },
    ]) {
      await directory().query(query).expect(400);
    }
  });

  it('returns participant detail only within the requested edition and hides security fields', async () => {
    const response = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/participants/${membershipIds.alice}`)
      .set('Authorization', `Bearer ${adminToken}`).expect(200);
    expect(response.body.data.participant).toMatchObject({ membershipId: membershipIds.alice, participantId: participantIds.alice, name: 'Alice Alpha' });
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    expect(JSON.stringify(response.body)).not.toContain('tokenHash');
  });

  it('returns the same safe not-found response for foreign-edition and nonexistent memberships', async () => {
    const foreign = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/participants/${membershipIds.foreign}`)
      .set('Authorization', `Bearer ${adminToken}`).expect(404);
    const missing = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/participants/${randomUUID()}`)
      .set('Authorization', `Bearer ${adminToken}`).expect(404);
    expect(foreign.body.error.code).toBe('PARTICIPANT_NOT_FOUND');
    expect(foreign.body).toEqual(expect.objectContaining({ error: missing.body.error }));
    await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/participants/not-a-uuid`)
      .set('Authorization', `Bearer ${adminToken}`).expect(404);
  });
});
