import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { EmailDelivery, InvitationEmail } from '../../src/infrastructure/email/email-delivery.js';
import { ActivationService } from '../../src/modules/auth/activation.service.js';
import { hashPassword, verifyPassword } from '../../src/modules/auth/password.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { InvitationService } from '../../src/modules/invitations/invitation.service.js';
import { createInvitationToken } from '../../src/modules/invitations/invitation-token.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Activation integration tests require conference_platform_test; development data is never a fallback.');
}

class MemoryEmailDelivery implements EmailDelivery {
  readonly messages: InvitationEmail[] = [];
  fail = false;

  async sendInvitation(message: InvitationEmail): Promise<void> {
    if (this.fail) throw new Error('simulated transport failure');
    this.messages.push(message);
  }
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const email = new MemoryEmailDelivery();
const invitationService = new InvitationService(db, email);
const activationService = new ActivationService(db);
const actorUserId = randomUUID();
const actorMembershipId = randomUUID();
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
let actor = { userId: actorUserId, sessionId: '' };
let actorSessionId = '';
let editionId = '';
let adminRoleId = '';

async function createPendingParticipant() {
  const suffix = randomUUID();
  const user = await db.user.create({
    data: {
      email: `activation-${suffix}@example.invalid`,
      normalizedEmail: `activation-${suffix}@example.invalid`,
      name: `Participant ${suffix.slice(0, 8)}`,
      status: 'PENDING',
    },
  });
  ownedUserIds.push(user.id);
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: editionId,
      registrationId: `ACT-${suffix}`,
      status: 'PENDING',
    },
  });
  ownedMembershipIds.push(membership.id);
  return { user, membership };
}

function tokenFromMessage(message: InvitationEmail): string {
  const token = new URL(message.activationUrl).searchParams.get('token');
  if (!token) throw new Error('The activation message did not contain an invitation token.');
  return token;
}

async function createInvitationRow(membershipId: string, userId: string, options: { createdAt?: Date; expiresAt?: Date; revokedAt?: Date } = {}) {
  const material = createInvitationToken(72 * 60 * 60 * 1000);
  const row = await db.invitation.create({
    data: {
      userId,
      conferenceEditionId: editionId,
      conferenceMembershipId: membershipId,
      tokenHash: material.tokenHash,
      expiresAt: options.expiresAt ?? material.expiresAt,
      ...(options.revokedAt === undefined ? {} : { revokedAt: options.revokedAt }),
      ...(options.createdAt === undefined ? {} : { createdAt: options.createdAt }),
      createdByMembershipId: actorMembershipId,
    },
  });
  return { row, rawToken: material.rawToken };
}

describe('admin-issued participant activation', () => {
  beforeAll(async () => {
    await db.$connect();
    const seeded = await seedPlatformData(db);
    editionId = seeded.editionId;
    const adminRole = await db.conferenceRole.findUniqueOrThrow({
      where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
    });
    adminRoleId = adminRole.id;
    const adminEmail = `activation-admin-${randomUUID()}@example.invalid`;
    await db.user.create({
      data: {
        id: actorUserId,
        email: adminEmail,
        normalizedEmail: adminEmail,
        name: 'Activation Test Administrator',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    const actorMembership = await db.conferenceMembership.create({
      data: {
        id: actorMembershipId,
        userId: actorUserId,
        conferenceEditionId: editionId,
        registrationId: `ACT-ADMIN-${randomUUID()}`,
        status: 'ACTIVE',
      },
    });
    await db.membershipRole.create({
      data: { membershipId: actorMembership.id, conferenceRoleId: adminRoleId, conferenceEditionId: editionId },
    });
    const adminSession = await new SessionService(db).createSession(actorUserId);
    actorSessionId = adminSession.sessionId;
    actor = { userId: actorUserId, sessionId: adminSession.sessionId };
  });

  afterEach(async () => {
    email.messages.length = 0;
    email.fail = false;
    const invitations = await db.invitation.findMany({
      where: { conferenceMembershipId: { in: ownedMembershipIds } },
      select: { id: true },
    });
    const invitationIds = invitations.map(({ id }) => id);
    await db.auditLog.deleteMany({
      where: {
        OR: [
          { entityId: { in: invitationIds } },
          { actorUserId: { in: ownedUserIds } },
        ],
      },
    });
    await db.invitation.deleteMany({ where: { conferenceMembershipId: { in: ownedMembershipIds } } });
    await db.membershipRole.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
    await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
    await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
    ownedMembershipIds.length = 0;
    ownedUserIds.length = 0;
  });

  afterAll(async () => {
    await db.auditLog.deleteMany({ where: { actorUserId } });
    await db.userSession.deleteMany({ where: { id: actorSessionId } });
    await db.membershipRole.deleteMany({ where: { membershipId: actorMembershipId } });
    await db.conferenceMembership.deleteMany({ where: { id: actorMembershipId } });
    await db.user.deleteMany({ where: { id: actorUserId } });
    await db.$disconnect();
  });

  it('activates a valid invitation, hashes the chosen password, activates membership, and records an audit event', async () => {
    const { user, membership } = await createPendingParticipant();
    const issued = await invitationService.issueOrResend(actor, membership.id);
    expect(issued).not.toHaveProperty('token');
    expect(email.messages).toHaveLength(1);

    const rawToken = tokenFromMessage(email.messages[0]!);
    const preview = await activationService.verifyInvitation(rawToken);
    expect(preview).toMatchObject({ valid: true, conference: { name: expect.any(String) } });
    if (preview.valid) {
      expect(preview.conference).not.toHaveProperty('id');
      expect(preview.conference).not.toHaveProperty('email');
    }

    const password = 'Participant chooses this long password 2026!';
    await activationService.activate({ invitationToken: rawToken, password, passwordConfirmation: password });
    const [activatedUser, activatedMembership, audit] = await Promise.all([
      db.user.findUniqueOrThrow({ where: { id: user.id } }),
      db.conferenceMembership.findUniqueOrThrow({ where: { id: membership.id } }),
      db.auditLog.findFirstOrThrow({ where: { entityId: issued.invitationId, action: 'account.activated' } }),
    ]);
    expect(activatedUser).toMatchObject({ status: 'ACTIVE', emailVerifiedAt: expect.any(Date) });
    expect(activatedUser.passwordHash).toMatch(/^\$argon2id\$/);
    await expect(verifyPassword(password, activatedUser.passwordHash)).resolves.toBe(true);
    expect(activatedMembership).toMatchObject({ status: 'ACTIVE', joinedAt: expect.any(Date) });
    expect(await db.userSession.count({ where: { userId: user.id } })).toBe(0);
    expect(audit.actorUserId).toBe(user.id);
    expect(await activationService.verifyInvitation(rawToken)).toEqual({ valid: false, expiresAt: null, conference: null });
  });

  it('exposes a generic invalid response for unknown tokens and rejects activation', async () => {
    const rawToken = randomBytes(32).toString('base64url');
    await expect(activationService.verifyInvitation(rawToken)).resolves.toEqual({ valid: false, expiresAt: null, conference: null });
    await expect(activationService.activate({
      invitationToken: rawToken,
      password: 'Participant chooses this long password 2026!',
      passwordConfirmation: 'Participant chooses this long password 2026!',
    })).rejects.toMatchObject({ code: 'INVALID_INVITATION' });
  });

  it('rejects an expired invitation with the same public failure', async () => {
    const { user, membership } = await createPendingParticipant();
    const now = new Date();
    const { row, rawToken } = await createInvitationRow(membership.id, user.id, {
      createdAt: new Date(now.getTime() - 2 * 86400_000),
      expiresAt: new Date(now.getTime() - 86400_000),
    });
    expect((await db.invitation.findUniqueOrThrow({ where: { id: row.id } })).revokedAt).toBeNull();
    await expect(activationService.verifyInvitation(rawToken)).resolves.toEqual({ valid: false, expiresAt: null, conference: null });
    await expect(activationService.activate({
      invitationToken: rawToken,
      password: 'Participant chooses this long password 2026!',
      passwordConfirmation: 'Participant chooses this long password 2026!',
    })).rejects.toMatchObject({ code: 'INVALID_INVITATION' });
  });

  it('rejects a revoked invitation', async () => {
    const { user, membership } = await createPendingParticipant();
    const { row, rawToken } = await createInvitationRow(membership.id, user.id, { revokedAt: new Date() });
    expect(row.revokedAt).not.toBeNull();
    await expect(activationService.verifyInvitation(rawToken)).resolves.toEqual({ valid: false, expiresAt: null, conference: null });
  });

  it('prevents a second activation after an invitation was consumed', async () => {
    const { membership } = await createPendingParticipant();
    await invitationService.issueOrResend(actor, membership.id);
    const rawToken = tokenFromMessage(email.messages[0]!);
    const password = 'Participant chooses this long password 2026!';
    await activationService.activate({ invitationToken: rawToken, password, passwordConfirmation: password });
    await expect(activationService.activate({ invitationToken: rawToken, password, passwordConfirmation: password }))
      .rejects.toMatchObject({ code: 'INVALID_INVITATION' });
  });

  it('allows only one of two concurrent activation attempts to consume an invitation', async () => {
    const { membership } = await createPendingParticipant();
    await invitationService.issueOrResend(actor, membership.id);
    const rawToken = tokenFromMessage(email.messages[0]!);
    const password = 'Participant chooses this long password 2026!';
    const results = await Promise.allSettled([
      activationService.activate({ invitationToken: rawToken, password, passwordConfirmation: password }),
      activationService.activate({ invitationToken: rawToken, password, passwordConfirmation: password }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
  });

  it('resends with a new token, revokes the old invitation, and audits both actions', async () => {
    const { membership } = await createPendingParticipant();
    const first = await invitationService.issueOrResend(actor, membership.id);
    const oldToken = tokenFromMessage(email.messages[0]!);
    const second = await invitationService.issueOrResend(actor, membership.id);
    const newToken = tokenFromMessage(email.messages[1]!);
    expect(second.invitationId).not.toBe(first.invitationId);
    expect(oldToken).not.toBe(newToken);
    await expect(activationService.verifyInvitation(oldToken)).resolves.toEqual({ valid: false, expiresAt: null, conference: null });
    await expect(activationService.verifyInvitation(newToken)).resolves.toMatchObject({ valid: true });
    await expect(db.auditLog.count({ where: { entityId: first.invitationId, action: 'invitation.revoked' } })).resolves.toBe(1);
    await expect(db.auditLog.count({ where: { entityId: second.invitationId, action: 'invitation.issued' } })).resolves.toBe(1);
  });

  it('rejects existing password-bearing accounts without changing credentials or verification state', async () => {
    const existingPassword = 'Existing user keeps this password 2026!';
    const originalHash = await hashPassword(existingPassword);
    const suffix = randomUUID();
    const user = await db.user.create({
      data: {
        email: `existing-${suffix}@example.invalid`,
        normalizedEmail: `existing-${suffix}@example.invalid`,
        name: 'Existing Account',
        status: 'ACTIVE',
        passwordHash: originalHash,
        emailVerifiedAt: new Date('2026-10-01T00:00:00.000Z'),
      },
    });
    ownedUserIds.push(user.id);
    const membership = await db.conferenceMembership.create({
      data: { userId: user.id, conferenceEditionId: editionId, registrationId: `EXIST-${suffix}`, status: 'PENDING' },
    });
    ownedMembershipIds.push(membership.id);
    await expect(invitationService.issueOrResend(actor, membership.id)).rejects.toMatchObject({ code: 'INVITATION_UNAVAILABLE' });
    const unchanged = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(unchanged.passwordHash).toBe(originalHash);
    expect(unchanged.emailVerifiedAt).toEqual(new Date('2026-10-01T00:00:00.000Z'));
    expect(unchanged.status).toBe('ACTIVE');
  });

  it('requires an active edition administrator with invitation.create permission', async () => {
    const { membership } = await createPendingParticipant();
    const suffix = randomUUID();
    const nonAdmin = await db.user.create({
      data: {
        email: `nonadmin-${suffix}@example.invalid`,
        normalizedEmail: `nonadmin-${suffix}@example.invalid`,
        name: 'Non-admin',
        status: 'ACTIVE',
      },
    });
    ownedUserIds.push(nonAdmin.id);
    const nonAdminMembership = await db.conferenceMembership.create({
      data: { userId: nonAdmin.id, conferenceEditionId: editionId, registrationId: `NONADMIN-${suffix}`, status: 'ACTIVE' },
    });
    ownedMembershipIds.push(nonAdminMembership.id);
    const nonAdminSession = await new SessionService(db).createSession(nonAdmin.id);
    await expect(invitationService.issueOrResend({ userId: nonAdmin.id, sessionId: nonAdminSession.sessionId }, membership.id))
      .rejects.toMatchObject({ code: 'INVITATION_UNAVAILABLE' });
    await expect(db.invitation.count({ where: { conferenceMembershipId: membership.id } })).resolves.toBe(0);
  });

  it('revokes undelivered invitations on transport failure so a later resend can succeed safely', async () => {
    const { membership } = await createPendingParticipant();
    email.fail = true;
    await expect(invitationService.issueOrResend(actor, membership.id)).rejects.toMatchObject({ code: 'INVITATION_DELIVERY_FAILED' });
    const failed = await db.invitation.findFirstOrThrow({ where: { conferenceMembershipId: membership.id } });
    expect(failed.revokedAt).not.toBeNull();
    await expect(db.auditLog.count({ where: { entityId: failed.id, action: 'invitation.delivery_failed' } })).resolves.toBe(1);

    email.fail = false;
    const retry = await invitationService.issueOrResend(actor, membership.id);
    expect(retry.invitationId).not.toBe(failed.id);
    expect(email.messages).toHaveLength(1);
  });

  it('serves the verify and activation APIs without exposing IDs or invitation hashes', async () => {
    const { user, membership } = await createPendingParticipant();
    const issued = await invitationService.issueOrResend(actor, membership.id);
    const rawToken = tokenFromMessage(email.messages[0]!);
    const app = createApp({ isReady: async () => true }, { client: db, activationService });
    const verified = await request(app)
      .get('/api/v1/auth/activation/verify')
      .set('Authorization', `Bearer ${rawToken}`)
      .expect(200);
    expect(verified.body.data).toMatchObject({ valid: true, conference: { name: expect.any(String) } });
    expect(JSON.stringify(verified.body)).not.toContain(user.id);
    expect(JSON.stringify(verified.body)).not.toContain(issued.invitationId);

    const password = 'Participant chooses this long password 2026!';
    await request(app).post('/api/v1/auth/activate').send({
      invitationToken: rawToken,
      password,
      passwordConfirmation: password,
    }).expect(200);
  });
});
