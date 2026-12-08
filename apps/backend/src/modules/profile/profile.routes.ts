import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { createAuthenticationMiddleware, requireAuthenticated } from '../../middleware/authentication.middleware.js';
import type { ProfileService } from './profile.service.js';
import {
  updateProfileSchema,
  uploadPhotoSchema,
  changePasswordSchema,
} from './profile-validation.js';

function createProfileLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) =>
      response.status(429).json({
        success: false,
        message,
        error: { code: 'RATE_LIMITED' },
        requestId: request.requestId,
      }),
  });
}

const sessionIdParamSchema = z.string().uuid();

export function createParticipantProfileRoutes(
  client: PrismaClient,
  profileService: ProfileService
) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);

  router.use(authenticate);

  /**
   * GET /me/profile
   * Inspect own participant profile and conference memberships
   */
  router.get('/profile', async (request, response, next) => {
    try {
      requireAuthenticated(request);
      const editionId = typeof request.query.conferenceEditionId === 'string'
        ? request.query.conferenceEditionId
        : undefined;

      const data = await profileService.getProfile(
        request.auth.userId,
        request.auth.sessionId,
        editionId
      );

      response.json({
        success: true,
        message: 'Participant profile retrieved',
        data,
        requestId: request.requestId,
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * PATCH /me/profile
   * Update permitted participant profile fields
   */
  router.patch(
    '/profile',
    createProfileLimiter(30, 'Too many profile update requests. Please wait.'),
    async (request, response, next) => {
      try {
        requireAuthenticated(request);
        const parsed = updateProfileSchema.safeParse(request.body);
        if (!parsed.success) {
          next(parsed.error);
          return;
        }

        const data = await profileService.updateProfile(
          request.auth.userId,
          parsed.data,
          request.auth.sessionId
        );

        response.json({
          success: true,
          message: 'Profile updated successfully',
          data,
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * PUT /me/photo
   * Upload or replace profile photo
   */
  router.put(
    '/photo',
    createProfileLimiter(20, 'Too many photo upload attempts. Please wait.'),
    async (request, response, next) => {
      try {
        requireAuthenticated(request);
        const parsed = uploadPhotoSchema.safeParse(request.body);
        if (!parsed.success) {
          next(parsed.error);
          return;
        }

        const data = await profileService.updatePhoto(request.auth.userId, parsed.data);

        response.json({
          success: true,
          message: data.message,
          data: { avatarUrl: data.avatarUrl },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  /**
   * DELETE /me/photo
   * Remove profile photo
   */
  router.delete('/photo', async (request, response, next) => {
    try {
      requireAuthenticated(request);
      const data = await profileService.removePhoto(request.auth.userId);

      response.json({
        success: true,
        message: data.message,
        data: { avatarUrl: null },
        requestId: request.requestId,
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * POST /me/change-password
   * Re-authenticates and updates password, revoking other sessions
   */
  router.post(
    '/change-password',
    createProfileLimiter(5, 'Too many password change attempts. Please wait.'),
    async (request, response, next) => {
      try {
        requireAuthenticated(request);
        const parsed = changePasswordSchema.safeParse(request.body);
        if (!parsed.success) {
          next(parsed.error);
          return;
        }

        const data = await profileService.changePassword(
          request.auth.userId,
          request.auth.sessionId,
          parsed.data
        );

        response.json({
          success: true,
          message: data.message,
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}
