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
import { hasPermissions, recordSensitiveAdministrativeAccess } from '../authorization/authorization.service.js';
import type { AdminSpeakerService } from './admin-speaker.service.js';
import {
  createSpeakerFromMemberSchema,
  inviteExternalSpeakerSchema,
  reactivateSpeakerAccountSchema,
  revokeSpeakerAccountSchema,
  speakerDirectoryQuerySchema,
  transitionSpeakerStatusSchema,
  updateSpeakerProfileSchema,
} from './speaker-validation.js';

function createDirectoryLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 240,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => {
      response.status(429).json({
        success: false,
        message: 'Too many speaker directory requests; please try again later',
        error: { code: 'RATE_LIMITED' },
        requestId: request.requestId,
      });
    },
  });
}

function createActionLimiter(limit: number, message: string) {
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

export function createAdminSpeakerRoutes(client: PrismaClient, service: AdminSpeakerService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });

  const authorizeRead = createPermissionMiddleware(client, ['speaker.read', 'speaker.manage'], 'ANY');
  const authorizeCreate = createPermissionMiddleware(client, ['speaker.create', 'speaker.manage'], 'ANY');
  const authorizeInvitationResend = async (request: import('express').Request, _response: import('express').Response, next: import('express').NextFunction) => {
    const authorization = request.authorization;
    if (!authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    if ((hasPermissions(authorization, ['speaker.read']) || hasPermissions(authorization, ['speaker.manage']))
      && hasPermissions(authorization, ['invitation.create'])) {
      next();
      return;
    }
    try {
      await client.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'auth.permission_denied',
          entityType: 'ConferenceEdition',
          entityId: authorization.conferenceEditionId,
          metadata: { permissionAlternatives: [['speaker.read', 'invitation.create'], ['speaker.manage', 'invitation.create']] },
        },
      });
    } catch {
      // Keep the denial in effect if the audit write fails.
    }
    next(new AppError('You are not authorized to perform this action', 403, 'FORBIDDEN'));
  };
  const authorizeUpdate = createPermissionMiddleware(client, ['speaker.update', 'speaker.manage'], 'ANY');
  const authorizeStatus = createPermissionMiddleware(client, ['speaker.status.manage', 'speaker.manage'], 'ANY');
  const authorizeAccountRevoke = createPermissionMiddleware(client, ['speaker.status.manage', 'speaker.manage', 'participant.revoke'], 'ANY');

  const directoryLimiter = createDirectoryLimiter();
  const actionLimiter = createActionLimiter(30, 'Too many speaker creation/update attempts; please try again later');
  const resendLimiter = createActionLimiter(5, 'Too many speaker invitation resend attempts; please try again later');

  // Speaker Overview Analytics
  router.get(
    '/conferences/:conferenceEditionId/speakers/overview',
    directoryLimiter,
    authenticate,
    resolveAuthorization,
    authorizeRead,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const data = await service.overview(request.authorization);
        response.json({ success: true, message: 'Speaker overview analytics', data, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Preview next Speaker ID
  router.get(
    '/conferences/:conferenceEditionId/speakers/next-speaker-id',
    directoryLimiter,
    authenticate,
    resolveAuthorization,
    authorizeCreate,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const data = await service.previewNextSpeakerId(request.authorization);
        response.json({ success: true, message: 'Next speaker ID preview', data, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // List speakers
  router.get(
    '/conferences/:conferenceEditionId/speakers',
    directoryLimiter,
    authenticate,
    resolveAuthorization,
    authorizeRead,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const parsed = speakerDirectoryQuerySchema.safeParse(request.query);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const data = await service.list(request.authorization, parsed.data);
        await recordSensitiveAdministrativeAccess(client, request.authorization, 'speaker_directory');
        response.json({ success: true, message: 'Speakers', data, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // List eligible conference members who do not yet have a speaker profile (kept for backward API compatibility)
  router.get(
    '/conferences/:conferenceEditionId/speakers/eligible-members',
    directoryLimiter,
    authenticate,
    resolveAuthorization,
    authorizeCreate,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const search = typeof request.query.search === 'string' ? request.query.search.trim() : undefined;
      try {
        const members = await service.eligibleMembers(request.authorization, search);
        response.json({ success: true, message: 'Eligible conference members', data: { members }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Detail
  router.get(
    '/conferences/:conferenceEditionId/speakers/:speakerId',
    directoryLimiter,
    authenticate,
    resolveAuthorization,
    authorizeRead,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const speakerId = z.string().uuid().safeParse(request.params.speakerId);
      if (!speakerId.success) {
        next(new AppError('Speaker was not found in this conference.', 404, 'SPEAKER_NOT_FOUND'));
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const speaker = await service.detail(request.authorization, speakerId.data);
        await recordSensitiveAdministrativeAccess(client, request.authorization, 'speaker_detail');
        response.json({ success: true, message: 'Speaker', data: { speaker }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Create speaker from existing member (preserved for backward API compatibility)
  router.post(
    '/conferences/:conferenceEditionId/speakers',
    actionLimiter,
    authenticate,
    resolveAuthorization,
    authorizeCreate,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const parsed = createSpeakerFromMemberSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const speaker = await service.createFromMember(request.authorization, parsed.data);
        response.status(201).json({
          success: true,
          message: 'Speaker profile created for existing conference member',
          data: { speaker },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  // Invite external speaker (supports optional password vs invitation email)
  router.post(
    '/conferences/:conferenceEditionId/speakers/invite-external',
    actionLimiter,
    authenticate,
    resolveAuthorization,
    authorizeCreate,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const parsed = inviteExternalSpeakerSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const data = await service.inviteExternal(request.authorization, parsed.data);
        const message = data.creationMethod === 'PASSWORD_CREATED'
          ? 'Speaker account created with credentials (no invitation email sent)'
          : data.invitationDeliveryStatus === 'SENT'
            ? 'External speaker invited and activation email sent'
            : 'External speaker registered; activation email delivery failed';
        response.status(201).json({
          success: true,
          message,
          data,
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/conferences/:conferenceEditionId/speakers/:speakerId/resend-invitation',
    resendLimiter,
    authenticate,
    resolveAuthorization,
    authorizeInvitationResend,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const speakerId = z.string().uuid().safeParse(request.params.speakerId);
      if (!speakerId.success) {
        next(new AppError('Speaker was not found in this conference.', 404, 'SPEAKER_NOT_FOUND'));
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const data = await service.resendInvitation(request.authorization, speakerId.data);
        response.json({ success: true, message: 'Speaker activation email sent', data, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Revoke speaker login account while preserving profile and session assignments
  router.post(
    '/conferences/:conferenceEditionId/speakers/:speakerId/revoke-account',
    actionLimiter,
    authenticate,
    resolveAuthorization,
    authorizeAccountRevoke,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const speakerId = z.string().uuid().safeParse(request.params.speakerId);
      const parsed = revokeSpeakerAccountSchema.safeParse(request.body);
      if (!speakerId.success) {
        next(new AppError('Speaker was not found in this conference.', 404, 'SPEAKER_NOT_FOUND'));
        return;
      }
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const speaker = await service.revokeAccount(request.authorization, speakerId.data, parsed.data.reason);
        response.json({ success: true, message: 'Speaker account access revoked', data: { speaker }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Reactivate revoked speaker account
  router.post(
    '/conferences/:conferenceEditionId/speakers/:speakerId/reactivate',
    actionLimiter,
    authenticate,
    resolveAuthorization,
    authorizeAccountRevoke,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const speakerId = z.string().uuid().safeParse(request.params.speakerId);
      const parsed = reactivateSpeakerAccountSchema.safeParse(request.body ?? {});
      if (!speakerId.success) {
        next(new AppError('Speaker was not found in this conference.', 404, 'SPEAKER_NOT_FOUND'));
        return;
      }
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const speaker = await service.reactivateAccount(request.authorization, speakerId.data, parsed.data.reason);
        response.json({ success: true, message: 'Speaker account reactivated', data: { speaker }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    },
  );

  // Update speaker profile
  router.patch(
    '/conferences/:conferenceEditionId/speakers/:speakerId',
    actionLimiter,
    authenticate,
    resolveAuthorization,
    authorizeUpdate,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const speakerId = z.string().uuid().safeParse(request.params.speakerId);
      const parsed = updateSpeakerProfileSchema.safeParse(request.body);
      if (!speakerId.success) {
        next(new AppError('Speaker was not found in this conference.', 404, 'SPEAKER_NOT_FOUND'));
        return;
      }
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const speaker = await service.updateProfile(request.authorization, speakerId.data, parsed.data);
        response.json({
          success: true,
          message: 'Speaker profile updated',
          data: { speaker },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  // Transition speaker lifecycle status
  router.post(
    '/conferences/:conferenceEditionId/speakers/:speakerId/status',
    actionLimiter,
    authenticate,
    resolveAuthorization,
    authorizeStatus,
    async (request, response, next) => {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
      const speakerId = z.string().uuid().safeParse(request.params.speakerId);
      const parsed = transitionSpeakerStatusSchema.safeParse(request.body);
      if (!speakerId.success) {
        next(new AppError('Speaker was not found in this conference.', 404, 'SPEAKER_NOT_FOUND'));
        return;
      }
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const speaker = await service.transitionStatus(request.authorization, speakerId.data, parsed.data);
        response.json({
          success: true,
          message: `Speaker status updated to ${speaker.status}`,
          data: { speaker },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
