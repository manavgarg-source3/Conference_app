import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/app-error.js';
import { createAuthenticationMiddleware, requireAuthenticated } from '../../middleware/authentication.middleware.js';
import type { AuthApiService } from './auth-api.service.js';
import type { LoginService } from './login.service.js';

export const REFRESH_COOKIE_NAME = '__Host-conference-refresh';

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(320),
  password: z.string().min(1).max(1024),
  conferenceEditionId: z.string().uuid().optional(),
}).strict().superRefine((input, context) => {
  if (!z.string().email().safeParse(input.identifier).success && !input.conferenceEditionId) {
    context.addIssue({ code: 'custom', path: ['conferenceEditionId'], message: 'Required when signing in with a conference registration ID' });
  }
});

const nativeRefreshSchema = z.object({ refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
const emptyBodySchema = z.object({}).strict();
const sessionIdSchema = z.string().uuid();

function limiter(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => {
      response.status(429).json({
        success: false,
        message: 'Too many authentication attempts; please try again later',
        error: { code: 'RATE_LIMITED' },
        requestId: request.requestId,
      });
    },
  });
}

function isBrowserOrigin(origin: string | undefined): boolean {
  return origin !== undefined && env.CORS_ORIGINS.includes(origin);
}

function cookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'strict' as const,
    path: '/',
    maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
  };
}

function clearCookieOptions() {
  return { httpOnly: true, secure: true, sameSite: 'strict' as const, path: '/' };
}

function readRefreshCookie(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  const prefix = `${REFRESH_COOKIE_NAME}=`;
  const value = cookieHeader.split(';').map((piece) => piece.trim()).find((piece) => piece.startsWith(prefix))?.slice(prefix.length);
  return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
}

function accessPayload(result: Awaited<ReturnType<LoginService['login']>>) {
  return {
    accessToken: result.accessToken,
    tokenType: result.tokenType,
    expiresIn: result.expiresIn,
    session: result.session,
    user: result.user,
  };
}

export function createAuthRoutes(client: PrismaClient, loginService: LoginService, authApi: AuthApiService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const authenticateForLogout = createAuthenticationMiddleware(client, undefined, { allowRevokedSession: true });

  router.post('/login', limiter(5), async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    try {
      const input = {
        identifier: parsed.data.identifier,
        password: parsed.data.password,
        ...(parsed.data.conferenceEditionId === undefined ? {} : { conferenceEditionId: parsed.data.conferenceEditionId }),
      };
      const userAgent = request.get('user-agent');
      const result = await loginService.login(input, {
        requestId: request.requestId,
        ...(request.ip ? { ipAddress: request.ip } : {}),
        ...(userAgent ? { userAgent } : {}),
      });
      if (isBrowserOrigin(request.get('origin'))) {
        response.cookie(REFRESH_COOKIE_NAME, result.refreshToken, cookieOptions(result.session.expiresAt));
        response.status(200).json({
          success: true,
          message: 'Signed in',
          data: accessPayload(result),
          requestId: request.requestId,
        });
        return;
      }

      response.status(200).json({
        success: true,
        message: 'Signed in',
        data: result,
        requestId: request.requestId,
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/conference-editions', async (_request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      const conferenceEditions = await authApi.availableConferenceEditions();
      response.json({ success: true, message: 'Available conference editions', data: { conferenceEditions } });
    } catch (error) {
      next(error);
    }
  });

  router.post('/refresh', limiter(20), async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      const browserOrigin = request.get('origin');
      const browser = isBrowserOrigin(browserOrigin);
      let rawToken: string | undefined;

      if (browser) {
        const parsedBody = emptyBodySchema.safeParse(request.body ?? {});
        if (!parsedBody.success) {
          next(parsedBody.error);
          return;
        }
        rawToken = readRefreshCookie(request.get('cookie'));
        if (!rawToken) throw new AppError('Authentication is required', 401, 'AUTHENTICATION_FAILED');
      } else {
        const parsedBody = nativeRefreshSchema.safeParse(request.body);
        if (!parsedBody.success) {
          next(parsedBody.error);
          return;
        }
        rawToken = parsedBody.data.refreshToken;
      }

      const result = await authApi.refresh(rawToken, {
        ...(request.ip ? { ipAddress: request.ip } : {}),
        ...(request.get('user-agent') ? { userAgent: request.get('user-agent')! } : {}),
      });
      if (browser) {
        response.cookie(REFRESH_COOKIE_NAME, result.refreshToken, cookieOptions(result.session.expiresAt));
        response.json({
          success: true,
          message: 'Session refreshed',
          data: {
            accessToken: result.accessToken,
            tokenType: result.tokenType,
            expiresIn: result.expiresIn,
            session: result.session,
          },
          requestId: request.requestId,
        });
        return;
      }

      response.json({ success: true, message: 'Session refreshed', data: result, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout', authenticateForLogout, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      requireAuthenticated(request);
      await authApi.logout(request.auth.userId, request.auth.sessionId);
      response.clearCookie(REFRESH_COOKIE_NAME, clearCookieOptions());
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.post('/logout-all', authenticateForLogout, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      requireAuthenticated(request);
      await authApi.logoutAll(request.auth.userId);
      response.clearCookie(REFRESH_COOKIE_NAME, clearCookieOptions());
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.get('/me', authenticate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      requireAuthenticated(request);
      const data = await authApi.currentUser(request.auth.userId, request.auth.sessionId);
      response.json({ success: true, message: 'Current user', data, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get('/permissions', authenticate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      requireAuthenticated(request);
      const editionParse = z.string().uuid().safeParse(request.query.conferenceEditionId);
      if (!editionParse.success) {
        next(new AppError('A valid conferenceEditionId query parameter is required', 400, 'VALIDATION_ERROR'));
        return;
      }
      const data = await authApi.effectivePermissions(
        request.auth.userId,
        request.auth.sessionId,
        editionParse.data,
      );
      response.json({ success: true, message: 'Effective permissions', data, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get('/sessions', authenticate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      requireAuthenticated(request);
      const sessions = await authApi.activeSessions(request.auth.userId, request.auth.sessionId);
      response.json({ success: true, message: 'Active sessions', data: { sessions }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/sessions/:sessionId', authenticate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    try {
      requireAuthenticated(request);
      const sessionId = sessionIdSchema.safeParse(request.params.sessionId);
      if (!sessionId.success) {
        next(sessionId.error);
        return;
      }
      await authApi.revokeSession(request.auth.userId, sessionId.data);
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
