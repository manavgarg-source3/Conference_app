import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { env } from '../../config/env.js';
import { accessTokenService, type AccessTokenService } from './access-token.service.js';
import { SessionService } from './session.service.js';
import type { SessionDeviceMetadata } from './session.service.js';
import { resolveAuthorizationContext } from '../authorization/authorization.service.js';
import { getPermissionMetadata } from '../authorization/permission-registry.js';

export class AuthApiService {
  constructor(
    private readonly client: PrismaClient,
    private readonly sessions = new SessionService(client),
    private readonly tokenService: Pick<AccessTokenService, 'sign'> = accessTokenService,
  ) {}

  async refresh(rawToken: string, metadata: SessionDeviceMetadata = {}) {
    const issued = await this.sessions.rotateRefreshToken(rawToken, metadata);
    try {
      const accessToken = await this.tokenService.sign({ userId: issued.userId, sessionId: issued.sessionId });
      return {
        accessToken,
        refreshToken: issued.refreshToken,
        tokenType: 'Bearer' as const,
        expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
        session: { id: issued.sessionId, expiresAt: issued.expiresAt },
      };
    } catch {
      await this.sessions.revokeSession(issued.userId, issued.tokenFamilyId);
      throw new AppError('Authentication failed', 401, 'AUTHENTICATION_FAILED');
    }
  }

  async currentUser(userId: string, sessionId: string) {
    const [user, session] = await Promise.all([
      this.client.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          status: true,
          emailVerifiedAt: true,
          memberships: {
            where: { status: 'ACTIVE' },
            orderBy: { createdAt: 'asc' },
            select: {
              id: true,
              registrationId: true,
              membershipType: true,
              status: true,
              permissionsVersion: true,
              conferenceEdition: {
                select: { id: true, name: true, editionCode: true, startDate: true, endDate: true, status: true, timezone: true },
              },
              membershipRoles: {
                select: { conferenceRole: { select: { code: true, name: true } } },
              },
              participantProfile: {
                select: { passType: true },
              },
              staffProfile: {
                select: {
                  firstName: true,
                  lastName: true,
                  designation: true,
                  department: true,
                  staffTier: true,
                  showOnMobileApp: true,
                  isActive: true,
                },
              },
            },
          },
        },
      }),
      this.client.userSession.findFirst({
        where: { id: sessionId, userId, revokedAt: null, expiresAt: { gt: new Date() } },
        select: {
          id: true,
          deviceId: true,
          deviceName: true,
          platform: true,
          createdAt: true,
          lastUsedAt: true,
          expiresAt: true,
        },
      }),
    ]);
    if (!user || !session || user.status !== 'ACTIVE') {
      throw new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
    }

    const memberships = await Promise.all(user.memberships.map(async (membership) => {
      const authorization = await resolveAuthorizationContext(this.client, { userId, sessionId }, membership.conferenceEdition.id);
      return {
        id: membership.id,
        conferenceEditionId: membership.conferenceEdition.id,
        registrationId: membership.registrationId,
        membershipType: membership.membershipType,
        passType: membership.participantProfile?.passType ?? 'BOTH',
        status: membership.status,
        conference: membership.conferenceEdition,
        roles: membership.membershipRoles.map(({ conferenceRole }) => ({ code: conferenceRole.code, name: conferenceRole.name })),
        permissionCodes: authorization.permissionCodes,
        permissionsVersion: membership.permissionsVersion,
        isStaff: Boolean(membership.staffProfile) || membership.membershipType === 'ADMINISTRATOR' || membership.membershipType === 'STAFF',
        staffProfile: membership.staffProfile,
      };
    }));

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        status: user.status,
        emailVerified: user.emailVerifiedAt !== null,
      },
      session,
      memberships,
    };
  }

  async availableConferenceEditions() {
    return this.client.conferenceEdition.findMany({
      where: { status: { in: ['SCHEDULED', 'ACTIVE'] }, organization: { status: 'ACTIVE' } },
      orderBy: [{ startDate: 'desc' }, { name: 'asc' }],
      select: { id: true, name: true, editionCode: true },
    });
  }

  /**
   * Platform-independent effective permissions contract used by Admin Web and future Mobile Admin clients.
   * Evaluated live from authoritative DB state scoped to the requested conference edition.
   */
  async effectivePermissions(userId: string, sessionId: string, conferenceEditionId: string) {
    const context = await resolveAuthorizationContext(this.client, { userId, sessionId }, conferenceEditionId);
    const membership = await this.client.conferenceMembership.findFirst({
      where: { id: context.membershipId, conferenceEditionId },
      select: {
        id: true,
        registrationId: true,
        membershipType: true,
        permissionsVersion: true,
        membershipRoles: {
          where: { conferenceEditionId, conferenceRole: { isActive: true } },
          select: { conferenceRole: { select: { code: true, name: true } } },
        },
        staffProfile: {
          select: {
            firstName: true,
            lastName: true,
            designation: true,
            department: true,
            staffTier: true,
            showOnMobileApp: true,
            isActive: true,
          },
        },
      },
    });
    if (!membership) {
      throw new AppError('You are not authorized to access this conference edition', 403, 'FORBIDDEN');
    }

    return {
      userId: context.userId,
      membershipId: context.membershipId,
      registrationId: membership.registrationId,
      organizationId: context.organizationId,
      conferenceEditionId: context.conferenceEditionId,
      membershipType: membership.membershipType,
      isStaff: Boolean(membership.staffProfile) || membership.membershipType === 'ADMINISTRATOR' || membership.membershipType === 'STAFF',
      staffProfile: membership.staffProfile,
      roles: membership.membershipRoles.map(({ conferenceRole }) => conferenceRole),
      permissionCodes: [...context.permissionCodes],
      permissionsMetadata: context.permissionCodes.map((code) => {
        const reg = getPermissionMetadata(code);
        return {
          key: code,
          name: reg?.name ?? code,
          category: reg?.category ?? 'Management',
          module: reg?.module ?? (code.split('.')[0] ?? 'general'),
          riskLevel: reg?.riskLevel ?? 'LOW',
        };
      }),
      permissionsVersion: membership.permissionsVersion,
      evaluatedAt: new Date().toISOString(),
    };
  }

  async activeSessions(userId: string, currentSessionId: string) {
    return new SessionService(this.client).listActiveSessions(userId, currentSessionId);
  }

  async logout(userId: string, sessionId: string): Promise<void> {
    await new SessionService(this.client).logoutSession(userId, sessionId);
  }

  async logoutAll(userId: string): Promise<void> {
    await new SessionService(this.client).logoutAll(userId);
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    await new SessionService(this.client).logoutSession(userId, sessionId);
  }
}
