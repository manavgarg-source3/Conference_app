import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { createAuthenticationMiddleware, requireAuthenticated } from '../../middleware/authentication.middleware.js';
import type { DeviceTokenService } from './device-token.service.js';
import type { NotificationService } from './notification.service.js';
import {
  registerDeviceTokenSchema,
  listNotificationsQuerySchema,
  notificationIdParamSchema,
  deviceIdParamSchema,
} from './notification.validation.js';

function createNotificationLimiter(limit: number, message: string) {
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

export function createNotificationRoutes(
  client: PrismaClient,
  deviceTokenService: DeviceTokenService,
  notificationService: NotificationService
) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const registerLimiter = createNotificationLimiter(60, 'Too many device registration requests');

  /**
   * POST /me/devices/register
   * Registers or updates an FCM device token for push delivery.
   */
  router.post('/me/devices/register', authenticate, registerLimiter, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const parsed = registerDeviceTokenSchema.parse(req.body);
      const device = await deviceTokenService.registerDeviceToken(req.auth.userId, {
        token: parsed.token,
        platform: parsed.platform,
        deviceId: parsed.deviceId,
        deviceName: parsed.deviceName,
        appVersion: parsed.appVersion,
      });

      res.status(200).json({
        success: true,
        message: 'Device token registered successfully',
        device,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /me/devices
   * Lists all active registered devices for the current participant.
   */
  router.get('/me/devices', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const devices = await deviceTokenService.listUserDevices(req.auth.userId);

      res.status(200).json({
        success: true,
        devices,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * DELETE /me/devices/:deviceId
   * Unregisters/deactivates a device upon sign-out.
   */
  router.delete('/me/devices/:deviceId', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const { deviceId } = deviceIdParamSchema.parse(req.params);
      const result = await deviceTokenService.unregisterDevice(req.auth.userId, deviceId);

      res.status(200).json({
        success: true,
        message: 'Device unregistered successfully',
        count: result.count,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /me/devices/:deviceId/revoke
   * Revokes a registered device.
   */
  router.post('/me/devices/:deviceId/revoke', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const { deviceId } = deviceIdParamSchema.parse(req.params);
      const revoked = await deviceTokenService.revokeDevice(req.auth.userId, deviceId);

      res.status(200).json({
        success: true,
        message: revoked ? 'Device revoked successfully' : 'Device not found or already revoked',
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /me/notifications
   * Paginated list of notifications for the authenticated participant.
   */
  router.get('/me/notifications', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const query = listNotificationsQuerySchema.parse(req.query);
      const result = await notificationService.listUserNotifications(req.auth.userId, {
        page: query.page,
        limit: query.limit,
        type: query.type,
        unreadOnly: query.unreadOnly,
        conferenceEditionId: query.conferenceEditionId,
      });

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * GET /me/notifications/unread-count
   * Returns current count of unread notifications.
   */
  router.get('/me/notifications/unread-count', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const conferenceEditionId =
        typeof req.query.conferenceEditionId === 'string' ? req.query.conferenceEditionId : undefined;
      const result = await notificationService.getUnreadCount(req.auth.userId, conferenceEditionId);

      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /me/notifications/:id/read
   * Marks a single notification as read.
   */
  router.post('/me/notifications/:id/read', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const { id } = notificationIdParamSchema.parse(req.params);
      const notification = await notificationService.markAsRead(req.auth.userId, id);

      res.status(200).json({
        success: true,
        notification,
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * POST /me/notifications/read-all & /me/notifications/mark-all-read
   * Marks all unread notifications as read.
   */
  router.post(['/me/notifications/read-all', '/me/notifications/mark-all-read'], authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const conferenceEditionId =
        (typeof req.query.conferenceEditionId === 'string' ? req.query.conferenceEditionId : undefined) ??
        (typeof req.body?.conferenceEditionId === 'string' ? req.body.conferenceEditionId : undefined);
      const result = await notificationService.markAllAsRead(req.auth.userId, conferenceEditionId);

      res.status(200).json({
        success: true,
        message: 'All notifications marked as read',
        data: { count: result.updatedCount },
        count: result.updatedCount,
        updatedCount: result.updatedCount,
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
