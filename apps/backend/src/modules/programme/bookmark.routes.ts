import { Router } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { BookmarkService } from './bookmark.service.js';

const bookmarkBodySchema = z.object({
  sessionId: z.string().uuid(),
});

export function createBookmarkRoutes(client: PrismaClient, service: BookmarkService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });
  const authorizeAgenda = createPermissionMiddleware(
    client,
    ['agenda.read', 'programme.read', 'programme.manage'],
    'ANY'
  );

  // List bookmarks for the authenticated participant
  router.get(
    '/conferences/:conferenceEditionId/programme/bookmarks',
    authenticate,
    resolveAuthorization,
    authorizeAgenda,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const bookmarks = await service.listBookmarks(request.authorization);
        response.status(200).json({ success: true, data: { bookmarks }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    }
  );

  // Add bookmark
  router.post(
    '/conferences/:conferenceEditionId/programme/bookmarks',
    authenticate,
    resolveAuthorization,
    authorizeAgenda,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = bookmarkBodySchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const result = await service.addBookmark(request.authorization, parsed.data.sessionId);
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    }
  );

  // Remove bookmark
  router.delete(
    '/conferences/:conferenceEditionId/programme/bookmarks/:sessionId',
    authenticate,
    resolveAuthorization,
    authorizeAgenda,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const sessionId = request.params.sessionId;
      if (!sessionId || typeof sessionId !== 'string') {
        next(new AppError('Invalid sessionId parameter', 400, 'VALIDATION_ERROR'));
        return;
      }
      try {
        const result = await service.removeBookmark(request.authorization, sessionId);
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}
