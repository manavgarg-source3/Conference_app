import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import type { PrismaClient, UserSession } from '../../generated/prisma/client.js';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../common/logger/logger.js';
import { invalidAuthentication } from './auth-error.js';
import { generateRefreshToken, hashRefreshToken } from './refresh-token.js';

export interface SessionDeviceMetadata {
  deviceId?: string;
  deviceName?: string;
  platform?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface IssuedSession {
  userId: string;
  sessionId: string;
  tokenFamilyId: string;
  refreshToken: string;
  expiresAt: Date;
}

export interface ActiveSessionSummary {
  id: string;
  deviceId: string | null;
  deviceName: string | null;
  platform: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  current: boolean;
}

interface LockedSession extends Omit<UserSession, 'ipAddress'> {
  ipAddress: string | null;
}

type RotationOutcome =
  | { kind: 'rotated'; session: UserSession; rawToken: string }
  | { kind: 'reused' | 'expired' | 'inactive' | 'invalid' };

function metadataFields(metadata: SessionDeviceMetadata): SessionDeviceMetadata {
  const parsed = z.object({
    deviceId: z.string().max(160).optional(),
    deviceName: z.string().max(160).optional(),
    platform: z.string().max(32).optional(),
    ipAddress: z.string().refine((value) => isIP(value) !== 0, 'Must be an IP address').optional(),
    userAgent: z.string().max(1024).optional(),
  }).strict().parse(metadata);
  return Object.fromEntries(Object.entries(parsed).filter(([, value]) => value !== undefined)) as SessionDeviceMetadata;
}

export class SessionService {
  constructor(
    private readonly client: PrismaClient,
    private readonly refreshTokenTtlSeconds = env.REFRESH_TOKEN_TTL_SECONDS,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async createSession(userId: string, metadata: SessionDeviceMetadata = {}): Promise<IssuedSession> {
    const token = generateRefreshToken();
    const now = this.now();
    const expiresAt = new Date(now.getTime() + this.refreshTokenTtlSeconds * 1000);
    const tokenFamilyId = randomUUID();

    const session = await this.client.$transaction(async (tx) => {
      const activeUser = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid AND "status" = 'ACTIVE' FOR UPDATE
      `;
      if (!activeUser.length) return null;

      return tx.userSession.create({
        data: {
          userId,
          tokenHash: token.tokenHash,
          tokenFamilyId,
          generation: 0,
          ...metadataFields(metadata),
          expiresAt,
          lastUsedAt: now,
        },
      });
    });

    if (!session) throw invalidAuthentication();
    return {
      userId,
      sessionId: session.id,
      tokenFamilyId: session.tokenFamilyId,
      refreshToken: token.rawToken,
      expiresAt: session.expiresAt,
    };
  }

  async rotateRefreshToken(rawToken: string, metadata: SessionDeviceMetadata = {}): Promise<IssuedSession> {
    let presentedHash: string;
    try {
      presentedHash = hashRefreshToken(rawToken);
    } catch {
      throw invalidAuthentication();
    }

    const nextToken = generateRefreshToken();
    const now = this.now();
    const outcome = await this.client.$transaction<RotationOutcome>(async (tx) => {
      const lockedUser = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "User"
        WHERE "id" = (SELECT "userId" FROM "UserSession" WHERE "tokenHash" = ${presentedHash})
        FOR UPDATE
      `;
      if (!lockedUser.length) return { kind: 'invalid' };

      const rows = await tx.$queryRaw<LockedSession[]>`
        SELECT "id", "userId", "tokenHash", "tokenFamilyId", "generation", "deviceId", "deviceName",
               "platform", "ipAddress"::text AS "ipAddress", "userAgent", "expiresAt", "lastUsedAt",
               "revokedAt", "createdAt", "updatedAt"
        FROM "UserSession"
        WHERE "tokenHash" = ${presentedHash}
        FOR UPDATE
      `;
      const current = rows[0];
      if (!current) return { kind: 'invalid' };

      if (current.revokedAt) {
        await tx.userSession.updateMany({
          where: { tokenFamilyId: current.tokenFamilyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { kind: 'reused' };
      }

      if (current.expiresAt <= now) {
        await tx.userSession.update({ where: { id: current.id }, data: { revokedAt: now, lastUsedAt: now } });
        return { kind: 'expired' };
      }

      const user = await tx.user.findUnique({ where: { id: current.userId }, select: { status: true } });
      if (user?.status !== 'ACTIVE') {
        await tx.userSession.updateMany({
          where: { tokenFamilyId: current.tokenFamilyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return { kind: 'inactive' };
      }

      const revoked = await tx.userSession.updateMany({
        where: { id: current.id, tokenHash: presentedHash, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now, lastUsedAt: now },
      });
      if (revoked.count !== 1) return { kind: 'invalid' };

      const session = await tx.userSession.create({
        data: {
          userId: current.userId,
          tokenHash: nextToken.tokenHash,
          tokenFamilyId: current.tokenFamilyId,
          generation: current.generation + 1,
          deviceId: metadata.deviceId ?? current.deviceId,
          deviceName: metadata.deviceName ?? current.deviceName,
          platform: metadata.platform ?? current.platform,
          ipAddress: metadata.ipAddress ?? current.ipAddress,
          userAgent: metadata.userAgent ?? current.userAgent,
          expiresAt: current.expiresAt,
          lastUsedAt: now,
        },
      });
      return { kind: 'rotated', session, rawToken: nextToken.rawToken };
    });

    if (outcome.kind === 'reused') {
      logger.warn('Refresh token reuse detected; active session family revoked');
    }
    if (outcome.kind !== 'rotated') throw invalidAuthentication();

    return {
      userId: outcome.session.userId,
      sessionId: outcome.session.id,
      tokenFamilyId: outcome.session.tokenFamilyId,
      refreshToken: outcome.rawToken,
      expiresAt: outcome.session.expiresAt,
    };
  }

  async revokeSession(userId: string, tokenFamilyId: string): Promise<number> {
    const result = await this.client.userSession.updateMany({
      where: { userId, tokenFamilyId, revokedAt: null },
      data: { revokedAt: this.now() },
    });
    return result.count;
  }

  async revokeAllSessions(userId: string): Promise<number> {
    const result = await this.client.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: this.now() },
    });
    return result.count;
  }

  async logoutSession(userId: string, sessionId: string): Promise<number> {
    return this.client.$transaction(async (tx) => {
      const userLock = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE
      `;
      if (!userLock.length) return 0;
      const rows = await tx.$queryRaw<Array<{ tokenFamilyId: string }>>`
        SELECT "tokenFamilyId" FROM "UserSession"
        WHERE "id" = ${sessionId}::uuid AND "userId" = ${userId}::uuid
        FOR UPDATE
      `;
      const family = rows[0]?.tokenFamilyId;
      if (!family) return 0;

      const result = await tx.userSession.updateMany({
        where: { userId, tokenFamilyId: family, revokedAt: null },
        data: { revokedAt: this.now() },
      });
      if (result.count > 0) {
        await tx.auditLog.create({
          data: {
            actorUserId: userId,
            action: 'auth.logout',
            entityType: 'UserSession',
            entityId: sessionId,
            metadata: { revokedSessionCount: result.count },
          },
        });
      }
      return result.count;
    });
  }

  async logoutAll(userId: string): Promise<number> {
    return this.client.$transaction(async (tx) => {
      const userLock = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE
      `;
      if (!userLock.length) return 0;
      const result = await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: this.now() },
      });
      if (result.count > 0) {
        await tx.auditLog.create({
          data: {
            actorUserId: userId,
            action: 'auth.logout_all',
            entityType: 'User',
            entityId: userId,
            metadata: { revokedSessionCount: result.count },
          },
        });
      }
      return result.count;
    });
  }

  async listActiveSessions(userId: string, currentSessionId: string): Promise<ActiveSessionSummary[]> {
    const sessions = await this.client.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: this.now() }, user: { status: 'ACTIVE' } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        deviceId: true,
        deviceName: true,
        platform: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
    });
    return sessions.map((session) => ({ ...session, current: session.id === currentSessionId }));
  }

  async isSessionActive(userId: string, sessionId: string): Promise<boolean> {
    const session = await this.client.userSession.findFirst({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: this.now() },
        user: { status: 'ACTIVE' },
      },
      select: { id: true },
    });
    return session !== null;
  }

  async isSessionFamilyActive(userId: string, tokenFamilyId: string): Promise<boolean> {
    const activeSession = await this.client.userSession.findFirst({
      where: { userId, tokenFamilyId, revokedAt: null, expiresAt: { gt: this.now() }, user: { status: 'ACTIVE' } },
      select: { id: true },
    });
    return activeSession !== null;
  }
}
