import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
  requireAuthenticated,
} from '../../middleware/authentication.middleware.js';
import type { AttendanceService } from './attendance.service.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';

const base = '/admin/conferences/:conferenceEditionId/attendance';
const uuid = z.uuid();
const registration = z.string().trim().min(1).max(80);

const handler = (
  run: (request: import('express').Request) => Promise<unknown>,
  status = 200,
  event?: string,
  entityParam?: string
): RequestHandler => async (req, res, next) => {
  try {
    const data = await run(req);
    if (event && req.authorization) {
      const entityId =
        entityParam && typeof req.params[entityParam] === 'string'
          ? req.params[entityParam]
          : data && typeof (data as any).id === 'string'
          ? (data as any).id
          : undefined;
      publishConferenceEvent('attendance', req.authorization.conferenceEditionId, event, entityId);
    }
    res.status(status).json({ success: true, message: 'Attendance request completed', data, requestId: req.requestId });
  } catch (error) {
    next(error);
  }
};

export function createAttendanceRoutes(client: PrismaClient, service: AttendanceService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const edition = (req: import('express').Request) =>
    typeof req.params.conferenceEditionId === 'string' ? req.params.conferenceEditionId : undefined;
  const authorization = createAuthorizationContextMiddleware(client, edition);
  const permission = (code: string) => createPermissionMiddleware(client, [code]);
  const parseId = (value: unknown) => {
    const result = uuid.safeParse(value);
    if (!result.success) throw result.error;
    return result.data;
  };

  router.get('/conferences/:conferenceEditionId/attendance-token', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const result = await service.issueToken(req.auth.userId, parseId(req.params.conferenceEditionId));
      res.set({ 'Cache-Control': 'no-store' }).json({ success: true, message: 'Attendance token issued', data: result, requestId: req.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get('/conferences/:conferenceEditionId/me/attendance', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const result = await service.getParticipantAttendance(req.auth.userId, parseId(req.params.conferenceEditionId));
      res.set({ 'Cache-Control': 'no-store' }).json({ success: true, message: 'Participant attendance retrieved', data: result, requestId: req.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get(`${base}/overview`, authenticate, authorization, permission('attendance.report.read'), handler((req) => service.overview(req.authorization!)));

  router.get(`${base}/reports`, authenticate, authorization, permission('attendance.report.read'), handler((req) => {
    const dateFilter = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
    const query = z.object({ from: dateFilter.optional(), to: dateFilter.optional(), sessionId: z.uuid().optional() }).strict().parse(req.query);
    if (query.from && query.to && query.from > query.to) throw new AppError('The report end time must be after its start time.', 400, 'INVALID_REPORT_RANGE');
    return service.reports(req.authorization!, query.from, query.to, query.sessionId);
  }));

  router.get(`${base}/events`, authenticate, authorization, permission('attendance.event.read'), handler((req) => {
    const page = z.coerce.number().int().min(1).default(1).parse(req.query.page);
    const limit = z.coerce.number().int().min(1).max(100).default(25).parse(req.query.limit);
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : undefined;
    const status = z.enum(['CHECKED_IN', 'CHECKED_OUT']).optional().parse(req.query.status);
    return service.listEvent(req.authorization!, page, limit, q, status);
  }));

  router.patch(
    `${base}/events/:attendanceId`,
    authenticate,
    authorization,
    permission('attendance.correct'),
    handler(
      (req) => {
        const body = z
          .object({
            checkInAt: z.iso.datetime({ offset: true }).optional(),
            checkOutAt: z.iso.datetime({ offset: true }).nullable().optional(),
            reason: z.string().trim().min(5).max(500),
          })
          .strict()
          .parse(req.body);
        return service.correctEvent(req.authorization!, parseId(req.params.attendanceId), {
          reason: body.reason,
          ...(body.checkInAt === undefined ? {} : { checkInAt: body.checkInAt }),
          ...(body.checkOutAt === undefined ? {} : { checkOutAt: body.checkOutAt }),
        });
      },
      200,
      'attendance.checkin.updated',
      'attendanceId'
    )
  );

  router.get(`${base}/events/:attendanceId`, authenticate, authorization, permission('attendance.event.read'), handler((req) => service.eventDetail(req.authorization!, parseId(req.params.attendanceId))));

  router.post(
    `${base}/check-in`,
    authenticate,
    authorization,
    permission('attendance.event.checkin'),
    handler(
      (req) => {
        const body = z.object({ registrationId: registration, method: z.literal('MANUAL').default('MANUAL') }).strict().parse(req.body);
        return service.checkIn(req.authorization!, body.registrationId, body.method);
      },
      201,
      'attendance.checkin.created'
    )
  );

  router.post(
    `${base}/check-out`,
    authenticate,
    authorization,
    permission('attendance.event.checkout'),
    handler(
      (req) => {
        const body = z.object({ registrationId: registration, method: z.literal('MANUAL').default('MANUAL') }).strict().parse(req.body);
        return service.checkOut(req.authorization!, body.registrationId, body.method);
      },
      200,
      'attendance.checkout.created'
    )
  );

  router.get(`${base}/history/:registrationId`, authenticate, authorization, permission('attendance.event.read'), handler((req) => service.history(req.authorization!, registration.parse(req.params.registrationId))));
  router.get(`${base}/sessions`, authenticate, authorization, permission('attendance.session.read'), handler((req) => service.listSessions(req.authorization!)));
  router.get(`${base}/sessions/:sessionId`, authenticate, authorization, permission('attendance.session.read'), handler((req) => service.sessionDirectory(req.authorization!, parseId(req.params.sessionId), typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : undefined)));

  router.post(
    `${base}/sessions/:sessionId/mark`,
    authenticate,
    authorization,
    permission('attendance.session.mark'),
    handler(
      (req) => {
        const body = z.object({ registrationId: registration, status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']), reason: z.string().trim().min(5).max(500).optional() }).strict().parse(req.body);
        if (body.reason === undefined && (body.status === 'ABSENT' || body.status === 'EXCUSED')) throw new AppError('A reason is required when marking absent or excused.', 400, 'CORRECTION_REASON_REQUIRED');
        return service.markSession(req.authorization!, parseId(req.params.sessionId), body.registrationId, body.status, body.reason);
      },
      201,
      'attendance.session.count_updated',
      'sessionId'
    )
  );

  router.post(
    `${base}/sessions/:sessionId/scan`,
    authenticate,
    authorization,
    createPermissionMiddleware(client, ['attendance.scan', 'attendance.session.mark'], 'ALL'),
    handler(
      (req) => {
        const body = z.object({ token: z.string().min(1).max(4096) }).strict().parse(req.body);
        return service.scanSessionToken(req.authorization!, parseId(req.params.sessionId), body.token);
      },
      201,
      'attendance.session.count_updated',
      'sessionId'
    )
  );

  router.post(
    `${base}/scan`,
    authenticate,
    authorization,
    permission('attendance.scan'),
    handler(
      (req) => {
        const body = z.object({
          token: z.string().min(1).max(4096),
          gateType: z.enum(['ALL', 'CONFERENCE', 'WORKSHOP']).optional(),
        }).strict().parse(req.body);
        return service.scanToken(req.authorization!, body.token, body.gateType ?? 'ALL');
      },
      201,
      'attendance.checkin.created'
    )
  );

  router.get(`${base}/geofences`, authenticate, authorization, permission('attendance.report.read'), handler((req) => service.listGeofences(req.authorization!)));
  router.post(`${base}/geofences`, authenticate, authorization, permission('attendance.correct'), handler((req) => {
    const body = z.object({
      name: z.string().trim().min(1).max(200),
      latitude: z.number().finite().min(-90).max(90),
      longitude: z.number().finite().min(-180).max(180),
      radiusMeters: z.number().int().min(10).max(5000).default(100),
      sessionId: z.uuid().nullable().optional(),
      isActive: z.boolean().default(true),
    }).strict().parse(req.body);
    return service.createGeofence(req.authorization!, body);
  }, 201));
  router.delete(`${base}/geofences/:geofenceId`, authenticate, authorization, permission('attendance.correct'), handler((req) => service.deleteGeofence(req.authorization!, parseId(req.params.geofenceId))));

  router.post('/conferences/:conferenceEditionId/attendance/geofence-checkin', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const targetEditionId = parseId(req.params.conferenceEditionId);
      const body = z.object({
        latitude: z.number().finite().min(-90).max(90),
        longitude: z.number().finite().min(-180).max(180),
        accuracyMeters: z.number().finite().positive().optional(),
        sessionId: z.uuid().optional(),
      }).strict().parse(req.body);
      const result = await service.geofenceCheckIn(req.auth.userId, targetEditionId, body);

      // Publish real-time attendance checkin event to conference attendance room
      publishConferenceEvent('attendance', targetEditionId, 'attendance.checkin.created', result.attendanceId);

      res.status(201).json({ success: true, message: 'Geofence check-in verified successfully', data: result, requestId: req.requestId });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
