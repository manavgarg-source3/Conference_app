import type { Request, RequestHandler } from 'express';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { AccessTokenService } from '../modules/auth/access-token.service.js';
import { accessTokenService } from '../modules/auth/access-token.service.js';
import { AppError } from '../common/errors/app-error.js';
import { logger } from '../common/logger/logger.js';
import { assertPermissions, resolveAuthorizationContext, type PermissionMode } from '../modules/authorization/authorization.service.js';

const authenticationFailure = () => new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
const bearerPattern = /^Bearer ([A-Za-z0-9_.-]{1,4096})$/;

export function createAuthenticationMiddleware(
  client: PrismaClient,
  tokens: Pick<AccessTokenService, 'verify'> = accessTokenService,
  options: { allowRevokedSession?: boolean } = {},
): RequestHandler {
  return async (request, _response, next) => {
    const match = bearerPattern.exec(request.get('authorization') ?? '');
    if (!match?.[1]) {
      next(authenticationFailure());
      return;
    }

    let claims;
    try {
      claims = await tokens.verify(match[1]);
    } catch {
      next(authenticationFailure());
      return;
    }

    try {
      const session = await client.userSession.findFirst({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          ...(options.allowRevokedSession ? {} : { revokedAt: null, expiresAt: { gt: new Date() } }),
          user: { status: 'ACTIVE' },
        },
        select: { id: true },
      });
      if (!session) {
        next(authenticationFailure());
        return;
      }

      request.auth = claims;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAuthenticated(request: Request): asserts request is Request & { auth: NonNullable<Request['auth']> } {
  if (!request.auth) throw authenticationFailure();
}

export function requireActiveConferenceMembership(
  client: PrismaClient,
  resolveEditionId: (request: Request) => string | undefined,
): RequestHandler {
  return async (request, _response, next) => {
    try {
      requireAuthenticated(request);
      const conferenceEditionId = resolveEditionId(request);
      if (!conferenceEditionId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conferenceEditionId)) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }

      const membership = await client.conferenceMembership.findFirst({
        where: { userId: request.auth.userId, conferenceEditionId, status: 'ACTIVE' },
        select: { id: true, conferenceEditionId: true },
      });
      if (!membership) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      request.activeMembership = membership;
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Resolve organization, edition membership and permission codes from trusted DB relations. */
export function createAuthorizationContextMiddleware(
  client: PrismaClient,
  resolveEditionId: (request: Request) => string | undefined,
): RequestHandler {
  return async (request, _response, next) => {
    if (!request.auth) {
      next(authenticationFailure());
      return;
    }
    const editionId = resolveEditionId(request);
    if (!editionId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(editionId)) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      request.authorization = await resolveAuthorizationContext(client, request.auth, editionId);
      request.activeMembership = {
        id: request.authorization.membershipId,
        conferenceEditionId: request.authorization.conferenceEditionId,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

/** Must follow authentication and createAuthorizationContextMiddleware. Multiple codes default to ALL. */
export function requirePermission(...permissions: string[]): RequestHandler;
export function requirePermission(options: { permissions: readonly string[]; mode: PermissionMode }): RequestHandler;
export function requirePermission(
  first: string | { permissions: readonly string[]; mode: PermissionMode },
  ...rest: string[]
): RequestHandler {
  const permissions = typeof first === 'string' ? [first, ...rest] : [...first.permissions];
  const mode: PermissionMode = typeof first === 'string' ? 'ALL' : first.mode;
  return async (request, _response, next) => {
    if (!request.auth) {
      next(authenticationFailure());
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      assertPermissions(request.authorization, permissions, mode);
      next();
    } catch (error) {
      if (error instanceof AppError && error.code === 'FORBIDDEN') {
        logger.warn({
          requestId: request.requestId,
          actorUserId: request.auth.userId,
          conferenceEditionId: request.authorization.conferenceEditionId,
          requiredPermissions: permissions,
          mode,
        }, 'Conference permission denied');
      }
      next(error);
    }
  };
}

/** Permission guard for routes that should also persist scoped denial audit events. */
export function createPermissionMiddleware(
  client: PrismaClient,
  permissions: readonly string[],
  mode: PermissionMode = 'ALL',
): RequestHandler {
  return async (request, _response, next) => {
    if (!request.auth) {
      next(authenticationFailure());
      return;
    }
    const context = request.authorization;
    if (!context) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      assertPermissions(context, permissions, mode);
      next();
    } catch (error) {
      if (error instanceof AppError && error.code === 'FORBIDDEN') {
        try {
          await client.auditLog.create({
            data: {
              organizationId: context.organizationId,
              conferenceEditionId: context.conferenceEditionId,
              actorUserId: context.userId,
              action: 'auth.permission_denied',
              entityType: 'ConferenceEdition',
              entityId: context.conferenceEditionId,
              metadata: { requiredPermissions: permissions, mode },
            },
          });
        } catch {
          logger.warn({ requestId: request.requestId, action: 'auth.permission_denied.audit_failed' }, 'Could not record authorization denial');
        }
      }
      next(error);
    }
  };
}
