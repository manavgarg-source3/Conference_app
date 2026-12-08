import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { VolunteerService } from './volunteer.service.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';
import {
  addTeamMemberSchema,
  createShiftAssignmentSchema,
  createVolunteerDutySchema,
  createVolunteerProfileSchema,
  createVolunteerShiftSchema,
  createVolunteerTeamSchema,
  shiftAttendanceCheckInSchema,
  shiftAttendanceCorrectionSchema,
  updateVolunteerDutySchema,
  updateVolunteerProfileSchema,
  updateVolunteerShiftSchema,
  updateVolunteerTeamSchema,
  volunteerQuerySchema,
  volunteerResponseSchema,
} from './volunteer-validation.js';

const adminBase = '/admin/conferences/:conferenceEditionId/volunteers';
const memberBase = '/conferences/:conferenceEditionId/me/volunteer';
const uuid = z.uuid();

const handler = (
  run: (req: Request) => Promise<unknown>,
  status = 200,
  event?: string,
  entityParam?: string
): RequestHandler =>
  async (req, res, next) => {
    try {
      const data = await run(req);
      if (event && req.authorization) {
        const entityId =
          entityParam && typeof req.params[entityParam] === 'string'
            ? req.params[entityParam]
            : data && typeof (data as any).id === 'string'
            ? (data as any).id
            : undefined;
        publishConferenceEvent('volunteers', req.authorization.conferenceEditionId, event, entityId);
      }
      res.status(status).json({ success: true, data, requestId: req.requestId });
    } catch (error) {
      next(error);
    }
  };

const id = (value: unknown) => uuid.parse(value);
const query = (req: Request) => volunteerQuerySchema.parse(req.query);

export function createVolunteerRoutes(client: PrismaClient, service: VolunteerService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const edition = (req: Request) =>
    typeof req.params.conferenceEditionId === 'string' ? req.params.conferenceEditionId : undefined;
  const authorization = createAuthorizationContextMiddleware(client, edition);
  const protect = (permissions: string[], mode: 'ALL' | 'ANY' = 'ANY') =>
    createPermissionMiddleware(client, permissions, mode);

  // Volunteer Self-Service
  router.get(
    `${memberBase}`,
    authenticate,
    authorization,
    protect(['volunteer.schedule.read', 'volunteer.task.read', 'volunteer.read', 'volunteer.manage']),
    handler((r) => service.getSelfVolunteerData(r.authorization!)),
  );
  router.post(
    `${memberBase}/assignments/:assignmentId/respond`,
    authenticate,
    authorization,
    protect(['volunteer.assignment.respond', 'volunteer.task.read', 'volunteer.manage']),
    handler((r) => service.respondToAssignment(r.authorization!, id(r.params.assignmentId), volunteerResponseSchema.parse(r.body)), 200, 'volunteer.assignment.updated'),
  );

  // Operations Dashboard
  router.get(
    `${adminBase}/dashboard`,
    authenticate,
    authorization,
    protect(['volunteer.read', 'volunteer.manage']),
    handler((r) => service.dashboard(r.authorization!)),
  );

  // Directory & Profiles
  router.get(
    `${adminBase}/directory`,
    authenticate,
    authorization,
    protect(['volunteer.read', 'volunteer.manage']),
    handler((r) => service.listVolunteers(r.authorization!, query(r))),
  );
  router.get(
    `${adminBase}/eligible-members`,
    authenticate,
    authorization,
    protect(['volunteer.manage']),
    handler((r) => {
      const q = typeof r.query.q === 'string' ? r.query.q : undefined;
      const page = r.query.page ? Number(r.query.page) : undefined;
      const limit = r.query.limit ? Number(r.query.limit) : undefined;
      return service.listEligibleMembers(r.authorization!, {
        ...(q !== undefined ? { q } : {}),
        ...(page !== undefined ? { page } : {}),
        ...(limit !== undefined ? { limit } : {}),
      });
    }),
  );
  router.post(
    `${adminBase}/profiles`,
    authenticate,
    authorization,
    protect(['volunteer.manage']),
    handler((r) => service.createVolunteerProfile(r.authorization!, createVolunteerProfileSchema.parse(r.body)), 201),
  );
  router.get(
    `${adminBase}/profiles/:volunteerProfileId`,
    authenticate,
    authorization,
    protect(['volunteer.read', 'volunteer.manage']),
    handler((r) => service.getVolunteerProfile(r.authorization!, id(r.params.volunteerProfileId))),
  );
  router.patch(
    `${adminBase}/profiles/:volunteerProfileId`,
    authenticate,
    authorization,
    protect(['volunteer.manage']),
    handler((r) => service.updateVolunteerProfile(r.authorization!, id(r.params.volunteerProfileId), updateVolunteerProfileSchema.parse(r.body))),
  );

  // Teams
  router.get(
    `${adminBase}/teams`,
    authenticate,
    authorization,
    protect(['volunteer.read', 'volunteer.team.manage', 'volunteer.manage']),
    handler((r) => service.listTeams(r.authorization!, query(r))),
  );
  router.post(
    `${adminBase}/teams`,
    authenticate,
    authorization,
    protect(['volunteer.team.manage', 'volunteer.manage']),
    handler((r) => service.createTeam(r.authorization!, createVolunteerTeamSchema.parse(r.body)), 201),
  );
  router.patch(
    `${adminBase}/teams/:teamId`,
    authenticate,
    authorization,
    protect(['volunteer.team.manage', 'volunteer.manage']),
    handler((r) => service.updateTeam(r.authorization!, id(r.params.teamId), updateVolunteerTeamSchema.parse(r.body))),
  );
  router.post(
    `${adminBase}/teams/:teamId/members`,
    authenticate,
    authorization,
    protect(['volunteer.team.manage', 'volunteer.manage']),
    handler((r) => service.addTeamMember(r.authorization!, id(r.params.teamId), addTeamMemberSchema.parse(r.body)), 201),
  );
  router.delete(
    `${adminBase}/teams/:teamId/members/:volunteerProfileId`,
    authenticate,
    authorization,
    protect(['volunteer.team.manage', 'volunteer.manage']),
    handler((r) => service.removeTeamMember(r.authorization!, id(r.params.teamId), id(r.params.volunteerProfileId))),
  );

  // Duties
  router.get(
    `${adminBase}/duties`,
    authenticate,
    authorization,
    protect(['volunteer.read', 'volunteer.duty.manage', 'volunteer.manage']),
    handler((r) => service.listDuties(r.authorization!, query(r))),
  );
  router.post(
    `${adminBase}/duties`,
    authenticate,
    authorization,
    protect(['volunteer.duty.manage', 'volunteer.manage']),
    handler((r) => service.createDuty(r.authorization!, createVolunteerDutySchema.parse(r.body)), 201),
  );
  router.patch(
    `${adminBase}/duties/:dutyId`,
    authenticate,
    authorization,
    protect(['volunteer.duty.manage', 'volunteer.manage']),
    handler(
      (r) => service.updateDuty(r.authorization!, id(r.params.dutyId), updateVolunteerDutySchema.parse(r.body)),
      200,
      'volunteer.task.status_changed',
      'dutyId'
    ),
  );

  // Shifts
  router.get(
    `${adminBase}/shifts`,
    authenticate,
    authorization,
    protect(['volunteer.read', 'volunteer.shift.manage', 'volunteer.manage']),
    handler((r) => service.listShifts(r.authorization!, query(r))),
  );
  router.post(
    `${adminBase}/shifts`,
    authenticate,
    authorization,
    protect(['volunteer.shift.manage', 'volunteer.manage']),
    handler((r) => service.createShift(r.authorization!, createVolunteerShiftSchema.parse(r.body)), 201),
  );
  router.patch(
    `${adminBase}/shifts/:shiftId`,
    authenticate,
    authorization,
    protect(['volunteer.shift.manage', 'volunteer.manage']),
    handler((r) => service.updateShift(r.authorization!, id(r.params.shiftId), updateVolunteerShiftSchema.parse(r.body))),
  );

  // Shift Assignments
  router.post(
    `${adminBase}/shifts/:shiftId/assignments`,
    authenticate,
    authorization,
    protect(['volunteer.assignment.manage', 'volunteer.manage']),
    handler((r) => service.assignVolunteerToShift(r.authorization!, id(r.params.shiftId), createShiftAssignmentSchema.parse(r.body)), 201, 'volunteer.assignment.created'),
  );
  router.delete(
    `${adminBase}/shifts/:shiftId/assignments/:assignmentId`,
    authenticate,
    authorization,
    protect(['volunteer.assignment.manage', 'volunteer.manage']),
    handler((r) => service.cancelAssignment(r.authorization!, id(r.params.shiftId), id(r.params.assignmentId)), 200, 'volunteer.assignment.updated'),
  );

  // Shift Attendance
  router.get(
    `${adminBase}/shifts/:shiftId/attendances`,
    authenticate,
    authorization,
    protect(['volunteer.attendance.manage', 'volunteer.manage']),
    handler((r) => service.listShiftAttendances(r.authorization!, id(r.params.shiftId))),
  );
  router.post(
    `${adminBase}/shifts/:shiftId/assignments/:assignmentId/check-in`,
    authenticate,
    authorization,
    protect(['volunteer.attendance.manage', 'volunteer.manage']),
    handler((r) => {
      const body = shiftAttendanceCheckInSchema.parse(r.body);
      return service.checkInVolunteer(
        r.authorization!,
        id(r.params.shiftId),
        id(r.params.assignmentId),
        {
          checkInMethod: body.checkInMethod,
          notes: body.notes ?? null,
        },
      );
    }, 200, 'volunteer.assignment.updated'),
  );
  router.post(
    `${adminBase}/shifts/:shiftId/assignments/:assignmentId/check-out`,
    authenticate,
    authorization,
    protect(['volunteer.attendance.manage', 'volunteer.manage']),
    handler(
      (r) => service.checkOutVolunteer(r.authorization!, id(r.params.shiftId), id(r.params.assignmentId)),
      200,
      'volunteer.assignment.updated',
      'assignmentId'
    ),
  );
  router.patch(
    `${adminBase}/attendances/:attendanceId`,
    authenticate,
    authorization,
    protect(['volunteer.attendance.manage', 'volunteer.manage']),
    handler(
      (r) =>
        service.correctAttendance(
          r.authorization!,
          id(r.params.attendanceId),
          shiftAttendanceCorrectionSchema.parse(r.body)
        ),
      200,
      'volunteer.assignment.updated',
      'attendanceId'
    ),
  );

  // Reports
  router.get(
    `${adminBase}/reports`,
    authenticate,
    authorization,
    protect(['volunteer.report.read', 'volunteer.manage']),
    handler((r) => service.reports(r.authorization!, query(r))),
  );

  return router;
}
