import { isIP } from 'node:net';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { logger } from '../../common/logger/logger.js';
import { normalizeEmail } from '../../common/utils/email.js';
import { env } from '../../config/env.js';
import { invalidAuthentication } from './auth-error.js';
import { accessTokenService, type AccessTokenService } from './access-token.service.js';
import { verifyPassword } from './password.service.js';
import { SessionService } from './session.service.js';
import type { SessionDeviceMetadata } from './session.service.js';

const LOGIN_FAILURE_LIMIT = 5;
const LOGIN_FAILURE_WINDOW_MINUTES = 15;
const LOGIN_LOCK_MINUTES = 15;

interface LoginUser {
  id: string;
  email: string;
  name: string;
  passwordHash: string | null;
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  emailVerifiedAt: Date | null;
  loginBlockedUntil: Date | null;
}

export interface LoginInput {
  identifier: string;
  password: string;
  conferenceEditionId?: string;
}

export interface LoginRequestContext extends SessionDeviceMetadata {
  requestId?: string;
}

export interface LoginResult {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  session: { id: string; expiresAt: Date };
  user: { id: string; email: string; name: string };
}

export class LoginService {
  constructor(
    private readonly client: PrismaClient,
    private readonly sessions = new SessionService(client),
    private readonly tokenService: Pick<AccessTokenService, 'sign'> = accessTokenService,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async login(input: LoginInput, context: LoginRequestContext = {}): Promise<LoginResult> {
    const identifier = input.identifier.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
    let user: LoginUser | null = null;
    let membershipAllowed = false;
    const loginMethod: 'email' | 'registration_id' = isEmail ? 'email' : 'registration_id';

    if (isEmail) {
      user = await this.client.user.findUnique({
        where: { normalizedEmail: normalizeEmail(identifier) },
        select: {
          id: true,
          email: true,
          name: true,
          passwordHash: true,
          status: true,
          emailVerifiedAt: true,
          loginBlockedUntil: true,
        },
      });
      if (user && input.conferenceEditionId) {
        membershipAllowed = await this.client.conferenceMembership.findFirst({
          where: { userId: user.id, conferenceEditionId: input.conferenceEditionId, status: 'ACTIVE' },
          select: { id: true },
        }).then((membership) => membership !== null);
      } else if (user) {
        membershipAllowed = (await this.client.conferenceMembership.count({
          where: { userId: user.id, status: 'ACTIVE' },
        })) > 0;
      }
    } else if (input.conferenceEditionId) {
      const membership = await this.client.conferenceMembership.findUnique({
        where: {
          registrationId_conferenceEditionId: {
            registrationId: identifier,
            conferenceEditionId: input.conferenceEditionId,
          },
        },
        select: {
          status: true,
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              passwordHash: true,
              status: true,
              emailVerifiedAt: true,
              loginBlockedUntil: true,
            },
          },
        },
      });
      if (membership) {
        user = membership.user;
        membershipAllowed = membership.status === 'ACTIVE';
      }
    }

    if (!user) {
      await verifyPassword(input.password, null);
      logger.warn({ requestId: context.requestId, reason: 'unknown_login_identifier' }, 'Authentication attempt failed');
      throw invalidAuthentication();
    }

    const passwordMatches = await verifyPassword(input.password, user.passwordHash);
    const now = this.now();
    const accountActive = user.status === 'ACTIVE' && user.emailVerifiedAt !== null;
    const accountBlocked = user.loginBlockedUntil !== null && user.loginBlockedUntil > now;

    if (!passwordMatches || !accountActive || !membershipAllowed || accountBlocked) {
      const reason = accountBlocked ? 'account_throttled'
        : !accountActive ? 'inactive_account'
          : !membershipAllowed ? 'inactive_membership' : 'invalid_password';
      if (accountActive && !accountBlocked && !passwordMatches) {
        await this.recordFailedPassword(user.id, context);
      } else {
        await this.recordSecurityFailure(user.id, reason, context);
      }
      throw invalidAuthentication();
    }

    const metadata = this.sessionMetadata(context);
    const issued = await this.sessions.createSession(user.id, metadata);
    let accessToken: string;
    try {
      accessToken = await this.tokenService.sign({ userId: user.id, sessionId: issued.sessionId });
      const auditIpAddress = this.safeIp(metadata.ipAddress);
      const auditUserAgent = metadata.userAgent;
      await this.client.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: {
            lastLoginAt: now,
            failedLoginAttempts: 0,
            loginFailureWindowStartedAt: null,
            loginBlockedUntil: null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorUserId: user.id,
            action: 'auth.login',
            entityType: 'UserSession',
            entityId: issued.sessionId,
            ...(auditIpAddress === undefined ? {} : { ipAddress: auditIpAddress }),
            ...(auditUserAgent === undefined ? {} : { userAgent: auditUserAgent }),
            metadata: {
              method: loginMethod,
              ...(input.conferenceEditionId ? { conferenceEditionId: input.conferenceEditionId } : {}),
            },
          },
        });
      });
    } catch {
      await this.sessions.revokeSession(user.id, issued.tokenFamilyId);
      throw invalidAuthentication();
    }

    return {
      accessToken,
      refreshToken: issued.refreshToken,
      tokenType: 'Bearer',
      expiresIn: env.ACCESS_TOKEN_TTL_SECONDS,
      session: { id: issued.sessionId, expiresAt: issued.expiresAt },
      user: { id: user.id, email: user.email, name: user.name },
    };
  }

  private sessionMetadata(context: LoginRequestContext): SessionDeviceMetadata {
    const ipAddress = context.ipAddress && isIP(context.ipAddress) !== 0 ? context.ipAddress : undefined;
    return {
      ...(context.deviceId === undefined ? {} : { deviceId: context.deviceId }),
      ...(context.deviceName === undefined ? {} : { deviceName: context.deviceName }),
      ...(context.platform === undefined ? {} : { platform: context.platform }),
      ...(ipAddress === undefined ? {} : { ipAddress }),
      ...(context.userAgent === undefined ? {} : { userAgent: context.userAgent.slice(0, 1024) }),
    };
  }

  private async recordFailedPassword(userId: string, context: LoginRequestContext): Promise<void> {
    const now = this.now();
    await this.client.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ failedLoginAttempts: number; loginFailureWindowStartedAt: Date | null }>>`
        SELECT "failedLoginAttempts", "loginFailureWindowStartedAt"
        FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE
      `;
      const previous = rows[0];
      if (!previous) return;
      const inWindow = previous.loginFailureWindowStartedAt !== null
        && previous.loginFailureWindowStartedAt.getTime() > now.getTime() - LOGIN_FAILURE_WINDOW_MINUTES * 60_000;
      const failedLoginAttempts = inWindow ? previous.failedLoginAttempts + 1 : 1;
      await tx.user.update({
        where: { id: userId },
        data: {
          failedLoginAttempts,
          loginFailureWindowStartedAt: inWindow ? previous.loginFailureWindowStartedAt : now,
          loginBlockedUntil: failedLoginAttempts >= LOGIN_FAILURE_LIMIT
            ? new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60_000)
            : null,
        },
      });
      const ipAddress = this.safeIp(context.ipAddress);
      const userAgent = context.userAgent?.slice(0, 1024);
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'auth.login_failed',
          entityType: 'User',
          entityId: userId,
          ...(ipAddress === undefined ? {} : { ipAddress }),
          ...(userAgent === undefined ? {} : { userAgent }),
          metadata: { reason: 'invalid_password', threshold: LOGIN_FAILURE_LIMIT, windowMinutes: LOGIN_FAILURE_WINDOW_MINUTES },
        },
      });
    });
  }

  private async recordSecurityFailure(userId: string, reason: string, context: LoginRequestContext): Promise<void> {
    const ipAddress = this.safeIp(context.ipAddress);
    const userAgent = context.userAgent?.slice(0, 1024);
    await this.client.auditLog.create({
      data: {
        actorUserId: userId,
        action: 'auth.login_failed',
        entityType: 'User',
        entityId: userId,
        ...(ipAddress === undefined ? {} : { ipAddress }),
        ...(userAgent === undefined ? {} : { userAgent }),
        metadata: { reason },
      },
    });
  }

  private safeIp(value: string | undefined): string | undefined {
    return value && isIP(value) !== 0 ? value : undefined;
  }
}
