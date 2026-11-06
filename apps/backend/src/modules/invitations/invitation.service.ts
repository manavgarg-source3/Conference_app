import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { env } from '../../config/env.js';
import type { EmailDelivery } from '../../infrastructure/email/email-delivery.js';
import { buildInvitationEmail } from './invitation-email.js';
import { createInvitationToken } from './invitation-token.js';
import { assertPermissions, resolveAuthorizationContext } from '../authorization/authorization.service.js';

const invitationError = () => new AppError('Invitation could not be issued', 400, 'INVITATION_UNAVAILABLE');

/** Construct this identity only from verified server-side authentication state, never request fields. */
export interface TrustedInvitationActor {
  userId: string;
  sessionId: string;
}

export interface IssuedInvitation {
  invitationId: string;
  expiresAt: Date;
}

export class InvitationService {
  constructor(
    private readonly client: PrismaClient,
    private readonly emailDelivery: EmailDelivery,
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * Issue or resend an invitation for an existing pending membership. The caller must pass
   * the user ID from a verified JWT/session principal; the target membership is never trusted
   * as proof of administrator authority.
   */
  async issueOrResend(
    actor: TrustedInvitationActor,
    membershipId: string,
    options: { minimumIntervalMs?: number } = {},
  ): Promise<IssuedInvitation> {
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(actor.userId) || !uuidPattern.test(actor.sessionId)
      || !uuidPattern.test(membershipId)) {
      throw invitationError();
    }

    const now = this.now();
    const token = createInvitationToken(env.INVITATION_TTL_SECONDS * 1000, now);
    const created = await this.client.$transaction(async (tx) => {
      const authenticatedSession = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "UserSession"
        WHERE "id" = ${actor.sessionId}::uuid AND "userId" = ${actor.userId}::uuid
          AND "revokedAt" IS NULL AND "expiresAt" > ${now}
        FOR SHARE
      `;
      if (!authenticatedSession.length) throw invitationError();

      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "ConferenceMembership" WHERE "id" = ${membershipId}::uuid FOR UPDATE
      `;
      if (!locked.length) throw invitationError();

      const target = await tx.conferenceMembership.findUnique({
        where: { id: membershipId },
        include: { user: true, conferenceEdition: { select: { id: true, organizationId: true, name: true } } },
      });
      if (!target || target.status !== 'PENDING' || target.user.status !== 'PENDING'
        || target.user.passwordHash !== null || target.user.emailVerifiedAt !== null) {
        throw invitationError();
      }

      let authorization;
      try {
        authorization = await resolveAuthorizationContext(tx, actor, target.conferenceEditionId);
        assertPermissions(authorization, ['invitation.create']);
      } catch {
        throw invitationError();
      }

      if (options.minimumIntervalMs && options.minimumIntervalMs > 0) {
        const recentActive = await tx.invitation.findFirst({
          where: {
            conferenceMembershipId: membershipId,
            acceptedAt: null,
            revokedAt: null,
            expiresAt: { gt: now },
            createdAt: { gt: new Date(now.getTime() - options.minimumIntervalMs) },
          },
          select: { id: true },
        });
        if (recentActive) throw new AppError('An invitation was issued recently. Wait before resending.', 429, 'RATE_LIMITED');
      }

      const superseded = await tx.invitation.findMany({
        where: { conferenceMembershipId: membershipId, acceptedAt: null, revokedAt: null },
        select: { id: true },
      });
      if (superseded.length) {
        await tx.invitation.updateMany({
          where: { id: { in: superseded.map(({ id }) => id) }, acceptedAt: null, revokedAt: null },
          data: { revokedAt: now },
        });
        for (const invitation of superseded) {
          await tx.auditLog.create({
            data: {
              organizationId: target.conferenceEdition.organizationId,
              conferenceEditionId: target.conferenceEditionId,
              actorUserId: actor.userId,
              action: 'invitation.revoked',
              entityType: 'Invitation',
              entityId: invitation.id,
              metadata: { reason: 'resend' },
            },
          });
        }
      }

      const invitation = await tx.invitation.create({
        data: {
          userId: target.userId,
          conferenceEditionId: target.conferenceEditionId,
          conferenceMembershipId: target.id,
          tokenHash: token.tokenHash,
          expiresAt: token.expiresAt,
          createdByMembershipId: authorization.membershipId,
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId: target.conferenceEdition.organizationId,
          conferenceEditionId: target.conferenceEditionId,
          actorUserId: actor.userId,
          action: 'invitation.issued',
          entityType: 'Invitation',
          entityId: invitation.id,
          metadata: { recipientUserId: target.userId },
        },
      });

      return {
        invitationId: invitation.id,
        expiresAt: invitation.expiresAt,
        token: token.rawToken,
        email: target.user.email,
        name: target.user.name,
        conferenceName: target.conferenceEdition.name,
        organizationId: target.conferenceEdition.organizationId,
        conferenceEditionId: target.conferenceEditionId,
      };
    });

    try {
      await this.emailDelivery.sendInvitation(buildInvitationEmail({
        to: created.email,
        recipientName: created.name,
        conferenceName: created.conferenceName,
        rawToken: created.token,
        expiresAt: created.expiresAt,
      }));
      await this.client.auditLog.create({
        data: {
          organizationId: created.organizationId,
          conferenceEditionId: created.conferenceEditionId,
          actorUserId: actor.userId,
          action: 'invitation.delivery_succeeded',
          entityType: 'Invitation',
          entityId: created.invitationId,
          metadata: { expiresAt: created.expiresAt.toISOString() },
        },
      });
    } catch {
      const failedAt = this.now();
      await this.client.$transaction(async (tx) => {
        await tx.invitation.updateMany({
          where: { id: created.invitationId, acceptedAt: null, revokedAt: null },
          data: { revokedAt: failedAt },
        });
        await tx.auditLog.create({
          data: {
            organizationId: created.organizationId,
            conferenceEditionId: created.conferenceEditionId,
            actorUserId: actor.userId,
            action: 'invitation.delivery_failed',
            entityType: 'Invitation',
            entityId: created.invitationId,
            metadata: { retryable: true },
          },
        });
      });
      throw new AppError('Invitation email could not be delivered; issue a new invitation to retry', 503, 'INVITATION_DELIVERY_FAILED');
    }

    return { invitationId: created.invitationId, expiresAt: created.expiresAt };
  }
}
