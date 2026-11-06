import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { EmailDelivery, InvitationEmail } from '../../src/infrastructure/email/email-delivery.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { AdminSpeakerService, VALID_SPEAKER_TRANSITIONS } from '../../src/modules/speakers/admin-speaker.service.js';
import { InvitationService } from '../../src/modules/invitations/invitation.service.js';
import { ActivationService } from '../../src/modules/auth/activation.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Admin speaker tests require conference_platform_test; development data is never a fallback.');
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
const speakerService = new AdminSpeakerService(db, invitationService);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const ownedSpeakerIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';

let otherOrganizationId = '';
let otherSeriesId = '';
let otherEditionId = '';

let adminUserId = '';
let adminMembershipId = '';
let adminToken = '';

let participantUserId = '';
let participantMembershipId = '';
let participantToken = '';

function app() {
  return createApp({ isReady: async () => true }, { client: db, adminSpeakerService: speakerService });
}

async function createAccount(emailAddress: string, name: string, roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'SPEAKER_MANAGER' | 'SPEAKER_MANAGER_ONLY' | 'SPEAKER_CREATOR', targetEditionId = editionId) {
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
      conferenceEditionId: targetEditionId,
      registrationId: `ACTOR-${roleCode}-${randomUUID().replaceAll('-', '').slice(0, 10)}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: targetEditionId, code: roleCode } },
  });
  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: targetEditionId },
  });
  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });
  return { userId: user.id, membershipId: membership.id, sessionId: session.sessionId, token };
}

async function cleanupCreated() {
  if (ownedSpeakerIds.length) {
    await db.auditLog.deleteMany({ where: { entityId: { in: ownedSpeakerIds } } });
    await db.speakerProfile.deleteMany({ where: { id: { in: ownedSpeakerIds } } });
    ownedSpeakerIds.length = 0;
  }
  const actorIds = new Set([adminUserId, participantUserId]);
  const testUserIds = ownedUserIds.filter((id) => !actorIds.has(id));
  const testMembershipIds = ownedMembershipIds.filter((id) => ![adminMembershipId, participantMembershipId].includes(id));
  if (!testUserIds.length) return;

  const invitations = await db.invitation.findMany({
    where: {
      OR: [
        { userId: { in: testUserIds } },
        { conferenceMembershipId: { in: testMembershipIds } },
        { createdByMembershipId: { in: testMembershipIds } },
      ],
    },
    select: { id: true },
  });
  const invitationIds = invitations.map(({ id }) => id);
  await db.auditLog.deleteMany({
    where: {
      OR: [
        { actorUserId: { in: testUserIds } },
        { entityId: { in: [...testMembershipIds, ...invitationIds] } },
      ],
    },
  });
  await db.invitation.deleteMany({
    where: {
      OR: [
        { userId: { in: testUserIds } },
        { conferenceMembershipId: { in: testMembershipIds } },
        { createdByMembershipId: { in: testMembershipIds } },
      ],
    },
  });
  await db.speakerProfile.deleteMany({ where: { membershipId: { in: testMembershipIds } } });
  await db.membershipRole.deleteMany({ where: { membershipId: { in: testMembershipIds } } });
  await db.participantProfile.deleteMany({ where: { membershipId: { in: testMembershipIds } } });
  await db.conferenceMembership.deleteMany({ where: { id: { in: testMembershipIds } } });
  await db.userSession.deleteMany({ where: { userId: { in: testUserIds } } });
  await db.user.deleteMany({ where: { id: { in: testUserIds } } });

  for (const id of testUserIds) ownedUserIds.splice(ownedUserIds.indexOf(id), 1);
  for (const id of testMembershipIds) ownedMembershipIds.splice(ownedMembershipIds.indexOf(id), 1);
}

describe('Admin Speaker Management API', () => {
  beforeAll(async () => {
    await db.$connect();
    // Seed platform reference permissions
    await seedPlatformData(db);

    // Create isolated organization and edition so we do not pollute seeded.editionId
    const org = await db.organization.create({ data: { name: `Speaker Org ${suffix}`, slug: `speaker-org-${suffix}` } });
    organizationId = org.id;
    const series = await db.conferenceSeries.create({
      data: { organizationId: org.id, name: `Speaker Series ${suffix}`, slug: `speaker-series-${suffix}` },
    });
    seriesId = series.id;
    const edition = await db.conferenceEdition.create({
      data: {
        organizationId: org.id,
        conferenceSeriesId: series.id,
        name: 'Speaker Conference 2027',
        editionCode: `SPK-${suffix.slice(0, 6)}`,
        year: 2027,
        startDate: new Date('2027-03-01T00:00:00.000Z'),
        endDate: new Date('2027-03-03T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    });
    editionId = edition.id;

    // Create system roles in this edition
    const adminRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        name: 'Conference Administrator',
        code: 'ADMINISTRATOR',
        isSystemRole: true,
      },
    });
    const participantRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: editionId,
        name: 'Participant',
        code: 'PARTICIPANT',
        isSystemRole: true,
      },
    });

    // Assign all permissions to ADMINISTRATOR; ordinary participants receive conference.read only here.
    const allPermissions = await db.permission.findMany();
    for (const p of allPermissions) {
      await db.rolePermission.create({
        data: { conferenceRoleId: adminRole.id, permissionId: p.id, conferenceEditionId: editionId },
      });
      if (p.code === 'conference.read') {
        await db.rolePermission.create({
          data: { conferenceRoleId: participantRole.id, permissionId: p.id, conferenceEditionId: editionId },
        });
      }
    }
    for (const [code, grants] of [
      ['SPEAKER_MANAGER', ['speaker.manage', 'invitation.create']],
      ['SPEAKER_MANAGER_ONLY', ['speaker.manage']],
      ['SPEAKER_CREATOR', ['speaker.create']],
    ] as const) {
      const role = await db.conferenceRole.create({
        data: { conferenceEditionId: editionId, name: code.replace('_', ' '), code, isSystemRole: false },
      });
      for (const permissionCode of grants) {
        const permission = await db.permission.findUniqueOrThrow({ where: { code: permissionCode } });
        await db.rolePermission.create({
          data: { conferenceRoleId: role.id, permissionId: permission.id, conferenceEditionId: editionId },
        });
      }
    }

    // Create second conference for isolation tests
    const otherOrg = await db.organization.create({ data: { name: `Isolation Org ${suffix}`, slug: `iso-org-${suffix}` } });
    otherOrganizationId = otherOrg.id;
    const otherSeries = await db.conferenceSeries.create({
      data: { organizationId: otherOrg.id, name: 'Isolation Series', slug: `iso-series-${suffix}` },
    });
    otherSeriesId = otherSeries.id;
    const otherEdition = await db.conferenceEdition.create({
      data: {
        organizationId: otherOrg.id,
        conferenceSeriesId: otherSeries.id,
        name: 'Other Isolation Conference',
        editionCode: `ISO-${suffix.slice(0, 6)}`,
        year: 2027,
        startDate: new Date('2027-04-01T00:00:00.000Z'),
        endDate: new Date('2027-04-03T00:00:00.000Z'),
        timezone: 'Asia/Kolkata',
      },
    });
    otherEditionId = otherEdition.id;

    // Copy system roles to other edition for tests
    const otherAdminRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: otherEditionId,
        code: 'ADMINISTRATOR',
        name: 'Administrator',
        isSystemRole: true,
      },
    });
    for (const permission of await db.permission.findMany()) {
      await db.rolePermission.create({
        data: { conferenceRoleId: otherAdminRole.id, permissionId: permission.id, conferenceEditionId: otherEditionId },
      });
    }

    const admin = await createAccount(`speaker-admin-${suffix}@example.com`, 'Speaker Admin', 'ADMINISTRATOR');
    adminUserId = admin.userId;
    adminMembershipId = admin.membershipId;
    adminToken = admin.token;
    ownedUserIds.push(admin.userId);
    ownedMembershipIds.push(admin.membershipId);

    const participant = await createAccount(`speaker-participant-${suffix}@example.com`, 'Regular Participant', 'PARTICIPANT');
    participantUserId = participant.userId;
    participantMembershipId = participant.membershipId;
    participantToken = participant.token;
    ownedUserIds.push(participant.userId);
    ownedMembershipIds.push(participant.membershipId);

  });

  afterEach(async () => {
    await cleanupCreated();
  });

  afterAll(async () => {
    await cleanupCreated();
    await db.invitation.deleteMany({
      where: {
        OR: [
          { conferenceEditionId: editionId },
          { conferenceEditionId: otherEditionId },
          { createdByMembershipId: adminMembershipId },
        ],
      },
    });
    await db.userSession.deleteMany({ where: { userId: { in: [adminUserId, participantUserId] } } });
    await db.auditLog.deleteMany({
      where: {
        OR: [
          { conferenceEditionId: { in: [editionId, otherEditionId] } },
          { organizationId: { in: [organizationId, otherOrganizationId] } },
          { actorUserId: { in: [adminUserId, participantUserId] } },
        ],
      },
    });
    await db.speakerProfile.deleteMany({
      where: { OR: [{ conferenceEditionId: editionId }, { conferenceEditionId: otherEditionId }] },
    });
    await db.membershipRole.deleteMany({
      where: { OR: [{ conferenceEditionId: editionId }, { conferenceEditionId: otherEditionId }] },
    });
    await db.conferenceMembership.deleteMany({
      where: { OR: [{ conferenceEditionId: editionId }, { conferenceEditionId: otherEditionId }] },
    });
    await db.user.deleteMany({ where: { id: { in: [adminUserId, participantUserId] } } });
    await db.rolePermission.deleteMany({
      where: { OR: [{ conferenceEditionId: editionId }, { conferenceEditionId: otherEditionId }] },
    });
    await db.conferenceRole.deleteMany({
      where: { OR: [{ conferenceEditionId: editionId }, { conferenceEditionId: otherEditionId }] },
    });
    await db.conferenceEdition.deleteMany({ where: { id: { in: [editionId, otherEditionId] } } });
    await db.conferenceSeries.deleteMany({ where: { id: { in: [seriesId, otherSeriesId] } } });
    await db.organization.deleteMany({ where: { id: { in: [organizationId, otherOrganizationId] } } });
    await db.$disconnect();
  });

  it('allows an administrator to create a speaker profile for an existing conference member', async () => {
    const member = await createAccount(`member-${randomUUID()}@example.com`, 'Dr. Jane Smith', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);

    const res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        membershipId: member.membershipId,
        displayName: 'Prof. Jane Smith, PhD',
        bio: 'Expert in distributed systems and open learning architectures.',
        designation: 'Professor of Computer Science',
        affiliation: 'National Institute of Technology',
        department: 'School of Computing',
        country: 'India',
        expertise: ['Distributed Systems', 'Cloud Architecture'],
        websiteUrl: 'https://janesmith.example.org',
        status: 'CONFIRMED',
        internalNotes: 'Keynote speaker for day 1 opening plenary.',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.speaker.displayName).toBe('Prof. Jane Smith, PhD');
    expect(res.body.data.speaker.status).toBe('CONFIRMED');
    expect(res.body.data.speaker.expertise).toEqual(['Distributed Systems', 'Cloud Architecture']);
    expect(res.body.data.speaker.internalNotes).toBe('Keynote speaker for day 1 opening plenary.');

    ownedSpeakerIds.push(res.body.data.speaker.id);

    // Verify existing membership and user remain intact
    const checkMember = await db.conferenceMembership.findUnique({
      where: { id: member.membershipId },
      include: { user: true, speakerProfile: true },
    });
    expect(checkMember?.user.name).toBe('Dr. Jane Smith');
    expect(checkMember?.speakerProfile?.displayName).toBe('Prof. Jane Smith, PhD');
  });

  it('prevents duplicate speaker profile creation for the same conference member', async () => {
    const member = await createAccount(`dupe-${randomUUID()}@example.com`, 'Dr. Alex Stone', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);

    const first = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member.membershipId, status: 'DRAFT' });
    expect(first.status).toBe(201);
    ownedSpeakerIds.push(first.body.data.speaker.id);

    // Attempt second creation for same membership
    const second = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member.membershipId, status: 'CONFIRMED' });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('SPEAKER_ALREADY_EXISTS');
  });

  it('invites an external speaker with a new email and issues an activation invitation', async () => {
    const uniqueEmail = `external-speaker-${randomUUID()}@example.org`;
    const res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dr. Alan Turing',
        email: uniqueEmail,
        displayName: 'Alan M. Turing',
        affiliation: 'Cambridge University',
        country: 'United Kingdom',
        expertise: ['Theoretical Computer Science', 'Cryptography'],
        internalNotes: 'Invited for Plenary Lecture.',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.name).toBe('Dr. Alan Turing');
    expect(res.body.data.status).toBe('INVITED');
    expect(res.body.data.invitationDeliveryStatus).toBe('SENT');

    ownedUserIds.push(res.body.data.userId);
    ownedMembershipIds.push(res.body.data.membershipId);
    ownedSpeakerIds.push(res.body.data.speakerId);

    // Verify invitation was recorded
    const invitation = await db.invitation.findFirst({
      where: { userId: res.body.data.userId, conferenceEditionId: editionId },
    });
    expect(invitation).not.toBeNull();

    const invitedMembership = await db.conferenceMembership.findUniqueOrThrow({
      where: { id: res.body.data.membershipId },
      include: { membershipRoles: { include: { conferenceRole: { include: { rolePermissions: { include: { permission: true } } } } } } },
    });
    const roleCodes = invitedMembership.membershipRoles.flatMap(({ conferenceRole }) => conferenceRole.rolePermissions.map(({ permission }) => permission.code));
    expect(invitedMembership.membershipRoles.map(({ conferenceRole }) => conferenceRole.code)).toEqual(['PARTICIPANT']);
    expect(roleCodes).not.toContain('speaker.read');
    expect(roleCodes).not.toContain('speaker.manage');
    expect(roleCodes).not.toContain('speaker.create');
    expect(roleCodes).not.toContain('speaker.status.manage');
    expect(roleCodes).not.toContain('role.manage');

    // Activation consumes this invitation and changes the exact linked membership, preserving the speaker profile.
    const activationToken = new URL(email.messages.find(({ to }) => to === uniqueEmail)!.activationUrl).searchParams.get('token');
    expect(activationToken).toBeTruthy();
    await new ActivationService(db).activate({
      invitationToken: activationToken!,
      password: 'A secure speaker password 42!',
      passwordConfirmation: 'A secure speaker password 42!',
    });
    const activatedMembership = await db.conferenceMembership.findUniqueOrThrow({
      where: { id: res.body.data.membershipId },
      include: { user: true, speakerProfile: true },
    });
    expect(activatedMembership).toMatchObject({ status: 'ACTIVE', user: { status: 'ACTIVE' } });
    expect(activatedMembership.speakerProfile?.id).toBe(res.body.data.speakerId);

    // A retry cannot create another identity or profile for the same email.
    const retry = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Dr. Alan Turing', email: uniqueEmail });
    expect(retry.status).toBe(409);
    expect(retry.body.error.code).toBe('SPEAKER_ALREADY_EXISTS');
    expect(await db.conferenceMembership.count({ where: { conferenceEditionId: editionId, userId: res.body.data.userId } })).toBe(1);
    expect(await db.speakerProfile.count({ where: { membershipId: res.body.data.membershipId } })).toBe(1);
  });

  it('serializes concurrent external invitations to the same normalized email', async () => {
    const address = `concurrent-external-${randomUUID()}@example.org`;
    const endpoint = `/api/v1/admin/conferences/${editionId}/speakers/invite-external`;
    const responses = await Promise.all([
      request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).send({ name: 'Concurrent Speaker', email: address }),
      request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).send({ name: 'Concurrent Speaker', email: address.toUpperCase() }),
    ]);
    const created = responses.find(({ status }) => status === 201);
    const conflict = responses.find(({ status }) => status === 409);
    expect(created).toBeDefined();
    expect(['SPEAKER_ALREADY_EXISTS', 'ACCOUNT_LINK_REQUIRED', 'EXTERNAL_SPEAKER_CONFLICT']).toContain(conflict?.body.error.code);
    if (!created) throw new Error('Expected one external speaker invitation');
    ownedUserIds.push(created.body.data.userId);
    ownedMembershipIds.push(created.body.data.membershipId);
    ownedSpeakerIds.push(created.body.data.speakerId);
    expect(await db.user.count({ where: { normalizedEmail: address.toLowerCase() } })).toBe(1);
    expect(await db.conferenceMembership.count({ where: { conferenceEditionId: editionId, userId: created.body.data.userId } })).toBe(1);
    expect(await db.speakerProfile.count({ where: { membershipId: created.body.data.membershipId } })).toBe(1);
  });

  it('leaves a durable speaker record and revokes the unusable invitation after delivery failure', async () => {
    email.fail = true;
    const address = `delivery-failure-${randomUUID()}@example.org`;
    const response = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Delivery Failure Speaker', email: address })
      .expect(201);
    email.fail = false;
    expect(response.body.data.invitationDeliveryStatus).toBe('FAILED');
    const [membership, speaker, invitation, audit] = await Promise.all([
      db.conferenceMembership.findUniqueOrThrow({ where: { id: response.body.data.membershipId } }),
      db.speakerProfile.findUniqueOrThrow({ where: { id: response.body.data.speakerId } }),
      db.invitation.findFirstOrThrow({ where: { conferenceMembershipId: response.body.data.membershipId } }),
      db.auditLog.findFirstOrThrow({ where: { entityId: response.body.data.speakerId, action: 'speaker.invitation_failed' } }),
    ]);
    expect(membership.status).toBe('PENDING');
    expect(speaker.status).toBe('INVITED');
    expect(invitation.revokedAt).not.toBeNull();
    expect(audit.metadata).toMatchObject({ membershipId: membership.id });

    const resend = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speaker.id}/resend-invitation`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({})
      .expect(200);
    expect(resend.body.data.status).toBe('SENT');
    expect(await db.invitation.count({ where: { conferenceMembershipId: membership.id, revokedAt: null } })).toBe(1);
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speaker.id}/resend-invitation`)
      .set('Authorization', `Bearer ${adminToken}`).send({}).expect(429);
    ownedUserIds.push(response.body.data.userId);
    ownedMembershipIds.push(response.body.data.membershipId);
    ownedSpeakerIds.push(response.body.data.speakerId);
  });

  it('prevents physical membership deletion from cascading away speaker history', async () => {
    const member = await createAccount(`retained-speaker-${randomUUID()}@example.com`, 'Retained Speaker', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);
    const created = await request(app()).post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`).send({ membershipId: member.membershipId }).expect(201);
    ownedSpeakerIds.push(created.body.data.speaker.id);

    await expect(db.conferenceMembership.delete({ where: { id: member.membershipId } })).rejects.toMatchObject({ code: 'P2003' });
    expect(await db.speakerProfile.findUnique({ where: { id: created.body.data.speaker.id } })).not.toBeNull();
    await db.conferenceMembership.update({ where: { id: member.membershipId }, data: { status: 'CANCELLED' } });
    expect((await db.speakerProfile.findUniqueOrThrow({ where: { id: created.body.data.speaker.id } })).status).toBe('DRAFT');
  });

  it('allows speaker.manage as the speaker umbrella while keeping invitation.create separate', async () => {
    const managerWithoutInvite = await createAccount(`speaker-manager-no-invite-${randomUUID()}@example.com`, 'Speaker Manager Without Invite', 'SPEAKER_MANAGER_ONLY');
    ownedUserIds.push(managerWithoutInvite.userId);
    ownedMembershipIds.push(managerWithoutInvite.membershipId);
    const target = await createAccount(`manager-resend-target-${randomUUID()}@example.com`, 'Resend Permission Target', 'PARTICIPANT');
    ownedUserIds.push(target.userId);
    ownedMembershipIds.push(target.membershipId);
    const targetSpeaker = await request(app()).post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`).send({ membershipId: target.membershipId }).expect(201);
    ownedSpeakerIds.push(targetSpeaker.body.data.speaker.id);
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${managerWithoutInvite.token}`)
      .send({ name: 'Should Not Be Invited', email: `no-invite-${randomUUID()}@example.org` })
      .expect(403);
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${targetSpeaker.body.data.speaker.id}/resend-invitation`)
      .set('Authorization', `Bearer ${managerWithoutInvite.token}`).send({}).expect(403);

    const manager = await createAccount(`speaker-manager-${randomUUID()}@example.com`, 'Speaker Manager', 'SPEAKER_MANAGER');
    ownedUserIds.push(manager.userId);
    ownedMembershipIds.push(manager.membershipId);
    const response = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${manager.token}`)
      .send({ name: 'Managed Speaker', email: `managed-${randomUUID()}@example.org`, internalNotes: 'Speaker management note' })
      .expect(201);
    expect(response.body.data.invitationDeliveryStatus).toBe('SENT');
    ownedUserIds.push(response.body.data.userId);
    ownedMembershipIds.push(response.body.data.membershipId);
    ownedSpeakerIds.push(response.body.data.speakerId);
    const detail = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers/${response.body.data.speakerId}`)
      .set('Authorization', `Bearer ${manager.token}`)
      .expect(200);
    expect(detail.body.data.speaker.internalNotes).toBe('Speaker management note');
  });

  it('prevents create-only speakers from setting notes or bypassing lifecycle authorization', async () => {
    const creator = await createAccount(`speaker-creator-${randomUUID()}@example.com`, 'Speaker Creator', 'SPEAKER_CREATOR');
    const member = await createAccount(`speaker-target-${randomUUID()}@example.com`, 'Speaker Target', 'PARTICIPANT');
    ownedUserIds.push(creator.userId, member.userId);
    ownedMembershipIds.push(creator.membershipId, member.membershipId);
    const endpoint = `/api/v1/admin/conferences/${editionId}/speakers`;
    await request(app()).post(endpoint).set('Authorization', `Bearer ${creator.token}`)
      .send({ membershipId: member.membershipId, status: 'CONFIRMED' }).expect(403);
    await request(app()).post(endpoint).set('Authorization', `Bearer ${creator.token}`)
      .send({ membershipId: member.membershipId, internalNotes: 'Attempted private note' }).expect(403);
    const allowed = await request(app()).post(endpoint).set('Authorization', `Bearer ${creator.token}`)
      .send({ membershipId: member.membershipId }).expect(201);
    ownedSpeakerIds.push(allowed.body.data.speaker.id);
    expect(allowed.body.data.speaker.status).toBe('DRAFT');
    expect(allowed.body.data.speaker.internalNotes).toBeNull();
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/speakers/${allowed.body.data.speaker.id}/status`)
      .set('Authorization', `Bearer ${creator.token}`).send({ status: 'INVITED' }).expect(403);
  });

  it('rejects external speaker invitation when email belongs to an existing member of this conference (MEMBER_ALREADY_EXISTS)', async () => {
    const existingEmail = `existing-member-${randomUUID()}@example.com`;
    const existing = await createAccount(existingEmail, 'Existing Member', 'PARTICIPANT');
    ownedUserIds.push(existing.userId);
    ownedMembershipIds.push(existing.membershipId);

    const res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Different Name',
        email: existingEmail,
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MEMBER_ALREADY_EXISTS');
  });

  it('lists speakers with search, status filtering, and pagination', async () => {
    const member1 = await createAccount(`spk1-${randomUUID()}@example.com`, 'Alice Quantum', 'PARTICIPANT');
    const member2 = await createAccount(`spk2-${randomUUID()}@example.com`, 'Bob Security', 'PARTICIPANT');
    ownedUserIds.push(member1.userId, member2.userId);
    ownedMembershipIds.push(member1.membershipId, member2.membershipId);

    const spk1 = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member1.membershipId, affiliation: 'Quantum Lab', expertise: ['Quantum Computing'], status: 'CONFIRMED' });
    const spk2 = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member2.membershipId, affiliation: 'Cyber Defense Center', expertise: ['Network Security'], status: 'DRAFT' });

    ownedSpeakerIds.push(spk1.body.data.speaker.id, spk2.body.data.speaker.id);

    // Directory listing
    const listRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.speakers.length).toBeGreaterThanOrEqual(2);

    // Filter by status CONFIRMED
    const filterRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers?status=CONFIRMED`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(filterRes.status).toBe(200);
    const confirmed = filterRes.body.data.speakers.find((s: { id: string }) => s.id === spk1.body.data.speaker.id);
    const draft = filterRes.body.data.speakers.find((s: { id: string }) => s.id === spk2.body.data.speaker.id);
    expect(confirmed).toBeDefined();
    expect(draft).toBeUndefined();

    // Search by affiliation
    const searchRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers?search=Quantum`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.speakers.some((s: { id: string }) => s.id === spk1.body.data.speaker.id)).toBe(true);
  });

  it('lists eligible conference members who do not yet have a speaker profile', async () => {
    const memberWithoutSpeaker = await createAccount(`eligible-${randomUUID()}@example.com`, 'Eligible Member', 'PARTICIPANT');
    ownedUserIds.push(memberWithoutSpeaker.userId);
    ownedMembershipIds.push(memberWithoutSpeaker.membershipId);

    const res = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers/eligible-members?search=Eligible`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.members.some((m: { membershipId: string }) => m.membershipId === memberWithoutSpeaker.membershipId)).toBe(true);
  });

  it('denies ordinary participants access to the administrative speaker directory and detail', async () => {
    const member = await createAccount(`private-notes-${randomUUID()}@example.com`, 'Private Notes Speaker', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);

    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        membershipId: member.membershipId,
        displayName: 'Honored Guest',
        internalNotes: 'SECRET_ADMIN_NOTE: Needs special VIP airport transfer and security clearance.',
      });
    expect(createRes.status).toBe(201);
    const speakerId = createRes.body.data.speaker.id;
    ownedSpeakerIds.push(speakerId);

    // Admin detail view: internalNotes is visible
    const adminView = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminView.status).toBe(200);
    expect(adminView.body.data.speaker.internalNotes).toBe(
      'SECRET_ADMIN_NOTE: Needs special VIP airport transfer and security clearance.',
    );

    // Participant role has no speaker.read permission, so both direct detail and directory requests are denied.
    const participantView = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${participantToken}`);
    expect(participantView.status).toBe(403);
    const participantDirectory = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(403);
  });

  it('updates speaker profile fields with PATCH', async () => {
    const member = await createAccount(`patch-test-${randomUUID()}@example.com`, 'Update Target', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);

    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member.membershipId, displayName: 'Original Name' });
    const speakerId = createRes.body.data.speaker.id;
    ownedSpeakerIds.push(speakerId);

    const patchRes = await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        displayName: 'Updated Display Name',
        bio: 'Updated biography with rich credentials.',
        expertise: ['Artificial Intelligence', 'Ethics'],
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.speaker.displayName).toBe('Updated Display Name');
    expect(patchRes.body.data.speaker.bio).toBe('Updated biography with rich credentials.');
    expect(patchRes.body.data.speaker.expertise).toEqual(['Artificial Intelligence', 'Ethics']);
  });

  it('enforces valid speaker lifecycle state transitions and rejects illegal transitions', async () => {
    const member = await createAccount(`lifecycle-${randomUUID()}@example.com`, 'Lifecycle Speaker', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);

    // Start at DRAFT
    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member.membershipId, status: 'DRAFT' });
    const speakerId = createRes.body.data.speaker.id;
    ownedSpeakerIds.push(speakerId);

    // Valid: DRAFT -> INVITED
    const inviteRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INVITED', reason: 'Formally invited via conference committee' });
    expect(inviteRes.status).toBe(200);
    expect(inviteRes.body.data.speaker.status).toBe('INVITED');

    // Valid: INVITED -> CONFIRMED
    const confirmRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CONFIRMED' });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.speaker.status).toBe('CONFIRMED');

    // Invalid: CONFIRMED -> DRAFT (illegal transition)
    const invalidRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'DRAFT' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.error.code).toBe('INVALID_SPEAKER_STATUS_TRANSITION');

    // Valid: CONFIRMED -> WITHDRAWN
    const withdrawRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'WITHDRAWN', reason: 'Speaker unable to attend due to scheduling conflict' });
    expect(withdrawRes.status).toBe(200);
    expect(withdrawRes.body.data.speaker.status).toBe('WITHDRAWN');
    const reactivated = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INVITED', reason: 'Committee approved renewed invitation' })
      .expect(200);
    expect(reactivated.body.data.speaker.status).toBe('INVITED');
    const auditRows = await db.auditLog.findMany({ where: { entityId: speakerId, action: 'speaker.status_changed' } });
    expect(auditRows).toHaveLength(4);
    expect(auditRows.map(({ metadata }) => metadata)).toEqual(expect.arrayContaining([
      expect.objectContaining({ previousStatus: 'DRAFT', newStatus: 'INVITED' }),
      expect.objectContaining({ previousStatus: 'INVITED', newStatus: 'CONFIRMED' }),
      expect.objectContaining({ previousStatus: 'CONFIRMED', newStatus: 'WITHDRAWN', reason: 'Speaker unable to attend due to scheduling conflict' }),
      expect.objectContaining({ previousStatus: 'WITHDRAWN', newStatus: 'INVITED', reason: 'Committee approved renewed invitation' }),
    ]));
  });

  it('keeps concurrent lifecycle requests on valid transitions and records only committed changes', async () => {
    const member = await createAccount(`concurrent-lifecycle-${randomUUID()}@example.com`, 'Concurrent Lifecycle Speaker', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);
    const created = await request(app()).post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`).send({ membershipId: member.membershipId, status: 'DRAFT' }).expect(201);
    const speakerId = created.body.data.speaker.id as string;
    ownedSpeakerIds.push(speakerId);
    const endpoint = `/api/v1/admin/conferences/${editionId}/speakers/${speakerId}/status`;
    const responses = await Promise.all([
      request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).send({ status: 'INVITED', reason: 'Concurrent transition A' }),
      request(app()).post(endpoint).set('Authorization', `Bearer ${adminToken}`).send({ status: 'WITHDRAWN', reason: 'Concurrent transition B' }),
    ]);
    expect(responses.every(({ status }) => status === 200 || status === 409)).toBe(true);
    const record = await db.speakerProfile.findUniqueOrThrow({ where: { id: speakerId } });
    const audits = await db.auditLog.findMany({ where: { entityId: speakerId, action: 'speaker.status_changed' } });
    expect(['INVITED', 'WITHDRAWN']).toContain(record.status);
    expect(audits.length).toBeGreaterThanOrEqual(1);
    for (const audit of audits) {
      const { previousStatus, newStatus } = audit.metadata as { previousStatus: keyof typeof VALID_SPEAKER_TRANSITIONS; newStatus: string };
      expect(VALID_SPEAKER_TRANSITIONS[previousStatus]).toContain(newStatus);
    }
  });

  it('enforces multi-conference isolation (cross-conference access rejected)', async () => {
    const member = await createAccount(`iso-speaker-${randomUUID()}@example.com`, 'Edition A Speaker', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);

    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member.membershipId });
    const speakerId = createRes.body.data.speaker.id;
    ownedSpeakerIds.push(speakerId);

    // Attempting to access speaker from otherEditionId must return 403 (actor has no membership in otherEdition) or 404
    const crossRes = await request(app())
      .get(`/api/v1/admin/conferences/${otherEditionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect([403, 404]).toContain(crossRes.status);
  });

  it('enforces cross-organization and speaker-ID isolation for a valid administrator in the other tenant', async () => {
    const member = await createAccount(`tenant-speaker-${randomUUID()}@example.com`, 'Tenant A Speaker', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);
    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ membershipId: member.membershipId })
      .expect(201);
    const speakerId = createRes.body.data.speaker.id as string;
    ownedSpeakerIds.push(speakerId);

    const otherOrgAdmin = await createAccount(`speaker-other-tenant-${randomUUID()}@example.com`, 'Other Tenant Admin', 'ADMINISTRATOR', otherEditionId);
    ownedUserIds.push(otherOrgAdmin.userId);
    ownedMembershipIds.push(otherOrgAdmin.membershipId);

    await request(app()).get(`/api/v1/admin/conferences/${otherEditionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${otherOrgAdmin.token}`).expect(404);
    await request(app()).patch(`/api/v1/admin/conferences/${otherEditionId}/speakers/${speakerId}`)
      .set('Authorization', `Bearer ${otherOrgAdmin.token}`).send({ displayName: 'Cross tenant tampering' }).expect(404);
    await request(app()).post(`/api/v1/admin/conferences/${otherEditionId}/speakers/${speakerId}/status`)
      .set('Authorization', `Bearer ${otherOrgAdmin.token}`).send({ status: 'WITHDRAWN' }).expect(404);

    const otherMemberEmail = `speaker-foreign-member-${randomUUID()}@example.com`;
    const otherMember = await createAccount(otherMemberEmail, 'Foreign Member', 'ADMINISTRATOR', otherEditionId);
    ownedUserIds.push(otherMember.userId);
    ownedMembershipIds.push(otherMember.membershipId);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`).send({ membershipId: otherMember.membershipId }).expect(404);
    await request(app()).post(`/api/v1/admin/conferences/${editionId}/speakers/invite-external`)
      .set('Authorization', `Bearer ${adminToken}`).send({ name: 'Attempted Cross Tenant Link', email: otherMemberEmail }).expect(409)
      .expect(({ body }) => expect(body.error.code).toBe('ACCOUNT_LINK_REQUIRED'));
  });

  it('rejects unauthorized users lacking speaker creation permissions', async () => {
    const member = await createAccount(`unauth-${randomUUID()}@example.com`, 'Unauth Member', 'PARTICIPANT');
    ownedUserIds.push(member.userId);
    ownedMembershipIds.push(member.membershipId);

    const res = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/speakers`)
      .set('Authorization', `Bearer ${participantToken}`) // Participant lacks speaker.create
      .send({ membershipId: member.membershipId });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
