import type { PrismaClient } from '../../generated/prisma/client.js';
import { hashPassword } from './password.service.js';
import { hashInvitationToken, isInvitationTokenUsable } from '../invitations/invitation-token.js';
import { AppError } from '../../common/errors/app-error.js';

const invalidInvitation = () => new AppError('This invitation is invalid or no longer available', 400, 'INVALID_INVITATION');

interface LockedInvitation {
  id: string;
  userId: string;
  conferenceMembershipId: string;
  conferenceEditionId: string;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
}

export type ActivationPreview =
  | { valid: false; expiresAt: null; conference: null }
  | {
    valid: true;
    expiresAt: Date;
    conference: { name: string; startDate: Date; endDate: Date; venueName: string | null };
  };

export class ActivationService {
  constructor(private readonly client: PrismaClient, private readonly now: () => Date = () => new Date()) {}

  async verifyInvitation(rawToken: string): Promise<ActivationPreview> {
    const invitation = await this.client.invitation.findUnique({
      where: { tokenHash: hashInvitationToken(rawToken) },
    });
    if (!invitation || !isInvitationTokenUsable(rawToken, invitation, this.now())) {
      return { valid: false, expiresAt: null, conference: null };
    }
    const conference = await this.client.conferenceEdition.findUnique({
      where: { id: invitation.conferenceEditionId },
      select: { name: true, startDate: true, endDate: true, venueName: true },
    });
    const membership = await this.client.conferenceMembership.findUnique({
      where: { id: invitation.conferenceMembershipId },
      select: { status: true, user: { select: { status: true, passwordHash: true, emailVerifiedAt: true } } },
    });
    if (!conference || !membership || membership.status !== 'PENDING' || membership.user.status !== 'PENDING'
      || membership.user.passwordHash !== null || membership.user.emailVerifiedAt !== null) {
      return { valid: false, expiresAt: null, conference: null };
    }

    return {
      valid: true,
      expiresAt: invitation.expiresAt,
      conference: {
        name: conference.name,
        startDate: conference.startDate,
        endDate: conference.endDate,
        venueName: conference.venueName,
      },
    };
  }

  async activate(input: { invitationToken: string; password: string; passwordConfirmation: string }): Promise<void> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(input.invitationToken)
      || input.password !== input.passwordConfirmation
      || input.password.length < 12
      || Buffer.byteLength(input.password, 'utf8') > 1024) {
      throw new AppError('Activation request is invalid', 400, 'VALIDATION_ERROR');
    }
    const tokenHash = hashInvitationToken(input.invitationToken);
    const candidate = await this.client.invitation.findUnique({ where: { tokenHash } });
    if (!candidate || !isInvitationTokenUsable(input.invitationToken, candidate, this.now())) throw invalidInvitation();

    // Hash outside the row-lock transaction; the token is rechecked under lock before any writes.
    const passwordHash = await hashPassword(input.password);
    const now = this.now();

    await this.client.$transaction(async (tx) => {
      const membershipLock = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "ConferenceMembership" WHERE "id" = ${candidate.conferenceMembershipId}::uuid FOR UPDATE
      `;
      if (!membershipLock.length) throw invalidInvitation();

      const rows = await tx.$queryRaw<LockedInvitation[]>`
        SELECT "id", "userId", "conferenceMembershipId", "conferenceEditionId", "tokenHash",
               "expiresAt", "acceptedAt", "revokedAt"
        FROM "Invitation" WHERE "tokenHash" = ${tokenHash} FOR UPDATE
      `;
      const invitation = rows[0];
      if (!invitation || !isInvitationTokenUsable(input.invitationToken, invitation, now)) throw invalidInvitation();

      const membership = await tx.conferenceMembership.findUnique({
        where: { id: invitation.conferenceMembershipId },
        include: { user: { select: { status: true, passwordHash: true, emailVerifiedAt: true } }, conferenceEdition: { select: { organizationId: true } } },
      });
      if (!membership || membership.userId !== invitation.userId || membership.conferenceEditionId !== invitation.conferenceEditionId
        || membership.status !== 'PENDING' || membership.user.status !== 'PENDING'
        || membership.user.passwordHash !== null || membership.user.emailVerifiedAt !== null) {
        throw invalidInvitation();
      }

      const claimed = await tx.invitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: now } },
        data: { acceptedAt: now },
      });
      if (claimed.count !== 1) throw invalidInvitation();

      const activatedUser = await tx.user.updateMany({
        where: { id: invitation.userId, status: 'PENDING', passwordHash: null, emailVerifiedAt: null },
        data: { passwordHash, status: 'ACTIVE', emailVerifiedAt: now },
      });
      if (activatedUser.count !== 1) throw invalidInvitation();

      const activatedMembership = await tx.conferenceMembership.updateMany({
        where: { id: invitation.conferenceMembershipId, userId: invitation.userId, conferenceEditionId: invitation.conferenceEditionId, status: 'PENDING' },
        data: { status: 'ACTIVE', joinedAt: now },
      });
      if (activatedMembership.count !== 1) throw invalidInvitation();

      await tx.auditLog.create({
        data: {
          organizationId: membership.conferenceEdition.organizationId,
          conferenceEditionId: invitation.conferenceEditionId,
          actorUserId: invitation.userId,
          action: 'account.activated',
          entityType: 'Invitation',
          entityId: invitation.id,
          metadata: { membershipId: invitation.conferenceMembershipId },
        },
      });
    });
  }
}
