import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { AdminProgrammeService } from './admin-programme.service.js';
import {
  applySessionDelaySchema,
  assignSpeakerSchema,
  createSessionSchema,
  createTrackSchema,
  schedulePublishSchema,
  scheduleQuerySchema,
  sessionDirectoryQuerySchema,
  transitionSessionStatusSchema,
  unpublishSessionSchema,
  updateSessionSchema,
  updateSpeakerAssignmentSchema,
  updateTrackSchema,
} from './programme-validation.js';

function createLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => response.status(429).json({
      success: false,
      message,
      error: { code: 'RATE_LIMITED' },
      requestId: request.requestId,
    }),
  });
}

export function createAdminProgrammeRoutes(client: PrismaClient, service: AdminProgrammeService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });

  const authorizeRead = createPermissionMiddleware(client, ['programme.read', 'programme.manage', 'agenda.read', 'programme.schedule.read.own'], 'ANY');
  const authorizeTrack = createPermissionMiddleware(client, ['programme.track.manage', 'programme.manage'], 'ANY');
  const authorizeSessionCreate = createPermissionMiddleware(client, ['programme.session.create', 'programme.manage'], 'ANY');
  const authorizeSessionUpdate = createPermissionMiddleware(client, ['programme.session.update', 'programme.manage'], 'ANY');
  const authorizeSessionStatus = createPermissionMiddleware(client, ['programme.session.update', 'programme.session.publish', 'programme.manage'], 'ANY');
  const authorizeSessionPublish = createPermissionMiddleware(client, ['programme.session.publish', 'programme.manage'], 'ANY');
  const authorizeSpeakerAssign = createPermissionMiddleware(client, ['programme.speaker.assign', 'programme.manage'], 'ANY');

  const baseLimiter = createLimiter(200, 'Too many programme read requests; please try again later');
  const actionLimiter = createLimiter(60, 'Too many programme modification requests; please try again later');

  // Overview
  router.get(
    '/conferences/:conferenceEditionId/programme/overview',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const result = await service.getOverview(request.authorization);
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Tracks
  router.get(
    '/conferences/:conferenceEditionId/programme/tracks',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const tracks = await service.listTracks(request.authorization);
        response.status(200).json({ success: true, data: { tracks }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/tracks',
    authenticate,
    resolveAuthorization,
    authorizeTrack,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = createTrackSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const track = await service.createTrack(request.authorization, parsed.data);
        response.status(201).json({ success: true, data: track, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.patch(
    '/conferences/:conferenceEditionId/programme/tracks/:trackId',
    authenticate,
    resolveAuthorization,
    authorizeTrack,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = updateTrackSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const track = await service.updateTrack(
          request.authorization,
          request.params.trackId as string,
          parsed.data,
        );
        response.status(200).json({ success: true, data: track, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/tracks/:trackId/chairs',
    authenticate,
    resolveAuthorization,
    authorizeTrack,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const trackId = z.string().uuid().safeParse(request.params.trackId);
      const membershipId = z.string().uuid().safeParse(request.body?.membershipId);
      if (!trackId.success || !membershipId.success) {
        next(new AppError('A valid track ID and membership ID are required.', 400, 'VALIDATION_ERROR'));
        return;
      }
      try {
        const assignment = await service.assignTrackChair(request.authorization, trackId.data, membershipId.data);
        response.status(201).json({ success: true, data: assignment, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.delete(
    '/conferences/:conferenceEditionId/programme/tracks/:trackId/chairs/:membershipId',
    authenticate,
    resolveAuthorization,
    authorizeTrack,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const trackId = z.string().uuid().safeParse(request.params.trackId);
      const membershipId = z.string().uuid().safeParse(request.params.membershipId);
      if (!trackId.success || !membershipId.success) {
        next(new AppError('A valid track ID and membership ID are required.', 400, 'VALIDATION_ERROR'));
        return;
      }
      try {
        const result = await service.removeTrackChair(request.authorization, trackId.data, membershipId.data);
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Shared Venues & Rooms (Read-only for Programme; master data owned by Locations/Venues module)
  router.get(
    '/conferences/:conferenceEditionId/programme/venues',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const activeOnly = request.query.activeOnly === 'true';
        const venues = await service.listVenues(request.authorization, { activeOnly });
        response.status(200).json({ success: true, data: { venues }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Sessions
  router.get(
    '/conferences/:conferenceEditionId/programme/sessions',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = sessionDirectoryQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const result = await service.listSessions(request.authorization, parsed.data);
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/sessions',
    authenticate,
    resolveAuthorization,
    authorizeSessionCreate,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = createSessionSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const session = await service.createSession(request.authorization, parsed.data);
        response.status(201).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/sessions/apply-delay',
    authenticate,
    resolveAuthorization,
    authorizeSessionUpdate,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = applySessionDelaySchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const result = await service.applySessionDelay(request.authorization, parsed.data);
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const session = await service.getSession(
          request.authorization,
          request.params.sessionId as string,
        );
        response.status(200).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.patch(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId',
    authenticate,
    resolveAuthorization,
    authorizeSessionUpdate,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = updateSessionSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const session = await service.updateSession(
          request.authorization,
          request.params.sessionId as string,
          parsed.data,
        );
        response.status(200).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/status',
    authenticate,
    resolveAuthorization,
    authorizeSessionStatus,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = transitionSessionStatusSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const session = await service.transitionStatus(
          request.authorization,
          request.params.sessionId as string,
          parsed.data,
        );
        response.status(200).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/schedule-publish',
    authenticate,
    resolveAuthorization,
    authorizeSessionPublish,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = schedulePublishSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const session = await service.schedulePublish(
          request.authorization,
          request.params.sessionId as string,
          parsed.data,
        );
        response.status(200).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/cancel-schedule',
    authenticate,
    resolveAuthorization,
    authorizeSessionPublish,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const session = await service.cancelScheduledPublish(
          request.authorization,
          request.params.sessionId as string,
        );
        response.status(200).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/publish-now',
    authenticate,
    resolveAuthorization,
    authorizeSessionPublish,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const session = await service.publishNow(
          request.authorization,
          request.params.sessionId as string,
        );
        response.status(200).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/unpublish',
    authenticate,
    resolveAuthorization,
    authorizeSessionPublish,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = unpublishSessionSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const session = await service.unpublishSession(
          request.authorization,
          request.params.sessionId as string,
          parsed.data,
        );
        response.status(200).json({ success: true, data: session, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/publishing-history',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const history = await service.getSessionPublishingHistory(
          request.authorization,
          request.params.sessionId as string,
        );
        response.status(200).json({ success: true, data: { history }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Speaker Assignments
  router.post(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/speakers',
    authenticate,
    resolveAuthorization,
    authorizeSpeakerAssign,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = assignSpeakerSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const assignment = await service.assignSpeaker(
          request.authorization,
          request.params.sessionId as string,
          parsed.data,
        );
        response.status(201).json({ success: true, data: assignment, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.patch(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/speakers/:speakerProfileId',
    authenticate,
    resolveAuthorization,
    authorizeSpeakerAssign,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = updateSpeakerAssignmentSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const updated = await service.updateSpeakerAssignment(
          request.authorization,
          request.params.sessionId as string,
          request.params.speakerProfileId as string,
          parsed.data,
        );
        response.status(200).json({ success: true, data: updated, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.delete(
    '/conferences/:conferenceEditionId/programme/sessions/:sessionId/speakers/:speakerProfileId',
    authenticate,
    resolveAuthorization,
    authorizeSpeakerAssign,
    actionLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const result = await service.removeSpeakerAssignment(
          request.authorization,
          request.params.sessionId as string,
          request.params.speakerProfileId as string,
        );
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Eligible speakers selector
  router.get(
    '/conferences/:conferenceEditionId/programme/eligible-speakers',
    authenticate,
    resolveAuthorization,
    authorizeSpeakerAssign,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const q = typeof request.query.q === 'string' ? request.query.q : undefined;
      try {
        const speakers = await service.listEligibleSpeakers(
          request.authorization,
          q !== undefined ? { q } : undefined,
        );
        response.status(200).json({ success: true, data: { speakers }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Schedule Views
  router.get(
    '/conferences/:conferenceEditionId/programme/schedule',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = scheduleQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const schedule = await service.getSchedule(
          request.authorization,
          parsed.data,
        );
        response.status(200).json({ success: true, data: schedule, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    '/conferences/:conferenceEditionId/programme/speakers/:speakerProfileId/schedule',
    authenticate,
    resolveAuthorization,
    authorizeRead,
    baseLimiter,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const schedule = await service.getSpeakerSchedule(
          request.authorization,
          request.params.speakerProfileId as string,
        );
        response.status(200).json({ success: true, data: { schedule }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
