import { Router } from 'express';
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { AnnouncementService } from './announcement.service.js';
import { hasPermissions } from '../authorization/authorization.service.js';
import {
  announcementDirectoryQuerySchema,
  announcementIdSchema,
  createAnnouncementSchema,
  memberAnnouncementQuerySchema,
  scheduleAnnouncementSchema,
  updateAnnouncementSchema,
} from './announcement-validation.js';

const emptyBodySchema = z.object({}).strict();
function sendError(error: unknown, next: (error?: unknown) => void) { next(error); }

export function createAnnouncementRoutes(client: PrismaClient, service: AnnouncementService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });
  const adminRead = createPermissionMiddleware(client, ['announcement.admin.read', 'announcement.manage'], 'ANY');
  const adminCreate = createPermissionMiddleware(client, ['announcement.create', 'announcement.manage'], 'ANY');
  const immediatePublish: RequestHandler = (request, _response, next) => {
    const context = request.authorization;
    if (context && (hasPermissions(context, ['announcement.manage']) || hasPermissions(context, ['announcement.create', 'announcement.publish']))) {
      next();
      return;
    }
    next(new AppError('You are not authorized to publish announcements.', 403, 'FORBIDDEN'));
  };
  const memberRead = createPermissionMiddleware(client, ['announcement.read']);
  const emptyBody = (request: Request) => {
    const parsed = emptyBodySchema.safeParse(request.body ?? {});
    if (!parsed.success) throw parsed.error;
  };
  const adminBase = '/admin/conferences/:conferenceEditionId/announcements';
  const memberBase = '/conferences/:conferenceEditionId/announcements';

  const handler = (action: (request: Request) => Promise<unknown>, status = 200): RequestHandler => async (request, response, next) => {
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const result = await action(request);
      response.status(status).json({ success: true, data: result, requestId: request.requestId });
    } catch (error) { sendError(error, next); }
  };
  const validId = (request: Request) => {
    const parsed = announcementIdSchema.safeParse(request.params.announcementId);
    if (!parsed.success) throw parsed.error;
    return parsed.data;
  };

  router.get(adminBase, authenticate, resolveAuthorization, adminRead, handler((request) => {
    const parsed = announcementDirectoryQuerySchema.safeParse(request.query);
    if (!parsed.success) throw parsed.error;
    return service.listAdmin(request.authorization!, parsed.data);
  }));
  router.get(`${adminBase}/audiences`, authenticate, resolveAuthorization, adminCreate, handler((request) => service.eligibleAudience(request.authorization!)));
  router.post(adminBase, authenticate, resolveAuthorization, adminCreate, handler((request) => {
    const parsed = createAnnouncementSchema.safeParse(request.body);
    if (!parsed.success) throw parsed.error;
    return service.createDraft(request.authorization!, parsed.data);
  }, 201));
  router.post(`${adminBase}/publish`, authenticate, resolveAuthorization, immediatePublish, handler((request) => {
    const parsed = createAnnouncementSchema.safeParse(request.body);
    if (!parsed.success) throw parsed.error;
    return service.createAndPublish(request.authorization!, parsed.data);
  }, 201));
  router.get(`${adminBase}/:announcementId`, authenticate, resolveAuthorization, adminRead, handler((request) => service.getAdmin(request.authorization!, validId(request))));
  router.patch(`${adminBase}/:announcementId`, authenticate, resolveAuthorization,
    createPermissionMiddleware(client, ['announcement.update', 'announcement.manage'], 'ANY'), handler((request) => {
      const parsed = updateAnnouncementSchema.safeParse(request.body);
      if (!parsed.success) throw parsed.error;
      return service.updateDraft(request.authorization!, validId(request), parsed.data);
    }));
  router.get(`${adminBase}/:announcementId/analytics`, authenticate, resolveAuthorization,
    createPermissionMiddleware(client, ['announcement.analytics.read', 'announcement.manage'], 'ANY'), handler((request) => service.analytics(request.authorization!, validId(request))));
  router.post(`${adminBase}/:announcementId/publish`, authenticate, resolveAuthorization,
    createPermissionMiddleware(client, ['announcement.publish', 'announcement.manage'], 'ANY'), handler((request) => {
      emptyBody(request);
      return service.publishNow(request.authorization!, validId(request));
    }));
  router.post(`${adminBase}/:announcementId/schedule`, authenticate, resolveAuthorization,
    createPermissionMiddleware(client, ['announcement.schedule', 'announcement.manage'], 'ANY'), handler((request) => {
      const parsed = scheduleAnnouncementSchema.safeParse(request.body);
      if (!parsed.success) throw parsed.error;
      return service.schedule(request.authorization!, validId(request), parsed.data.scheduledAt);
    }));
  router.post(`${adminBase}/:announcementId/cancel`, authenticate, resolveAuthorization,
    createPermissionMiddleware(client, ['announcement.schedule', 'announcement.manage'], 'ANY'), handler((request) => {
      emptyBody(request);
      return service.cancelScheduled(request.authorization!, validId(request));
    }));
  router.post(`${adminBase}/:announcementId/archive`, authenticate, resolveAuthorization,
    createPermissionMiddleware(client, ['announcement.archive', 'announcement.manage'], 'ANY'), handler((request) => {
      emptyBody(request);
      return service.archive(request.authorization!, validId(request));
    }));

  router.get(memberBase, authenticate, resolveAuthorization, memberRead, handler((request) => {
    const parsed = memberAnnouncementQuerySchema.safeParse(request.query);
    if (!parsed.success) throw parsed.error;
    return service.listForMember(request.authorization!, parsed.data);
  }));
  router.get(`${memberBase}/unread-count`, authenticate, resolveAuthorization, memberRead, handler((request) => service.unreadCount(request.authorization!)));
  router.get(`${memberBase}/:announcementId`, authenticate, resolveAuthorization, memberRead, handler((request) => service.getForMember(request.authorization!, validId(request))));
  router.post(`${memberBase}/:announcementId/read`, authenticate, resolveAuthorization, memberRead, handler((request) => {
    emptyBody(request);
    return service.markRead(request.authorization!, validId(request));
  }));
  return router;
}
