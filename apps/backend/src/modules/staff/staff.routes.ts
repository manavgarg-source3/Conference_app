import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { PermissionMode } from '../authorization/authorization.service.js';
import { InvitationService } from '../invitations/invitation.service.js';
import { createEmailDelivery } from '../../infrastructure/email/email-delivery.js';
import { buildCategorizedPermissionCatalog } from '../authorization/permission-registry.js';
import { StaffService } from './staff.service.js';
import {
  createStaffSchema,
  deleteStaffSchema,
  reorderStaffSchema,
  staffListQuerySchema,
  updateStaffPermissionsSchema,
  updateStaffSchema,
  updateStaffStatusSchema,
} from './staff-validation.js';

const uuid = z.string().uuid();

function resolveEditionId(request: Request): string | undefined {
  return typeof request.params.conferenceEditionId === 'string'
    ? request.params.conferenceEditionId
    : undefined;
}

const wrap = (
  fn: (request: Request) => Promise<unknown>,
  statusCode = 200,
): RequestHandler => async (request, response, next) => {
  response.set({ 'Cache-Control': 'private, no-store', Pragma: 'no-cache' });
  try {
    const data = await fn(request);
    response.status(statusCode).json({
      success: true,
      data,
      requestId: request.requestId,
    });
  } catch (error) {
    next(error);
  }
};

export function createStaffRoutes(
  client: PrismaClient,
  service = new StaffService(client, new InvitationService(client, createEmailDelivery())),
) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, resolveEditionId);
  const protect = (permissions: string[], mode: PermissionMode = 'ALL') =>
    createPermissionMiddleware(client, permissions, mode);

  const requireAuthContext = (request: Request) => {
    if (!request.authorization) {
      throw new AppError('Conference access is not authorized', 403, 'FORBIDDEN');
    }
    return request.authorization;
  };

  router.get(
    '/conferences/:conferenceEditionId/staff/next-registration-id',
    authenticate,
    resolveAuthorization,
    protect(['staff.create']),
    wrap(async (request) => {
      return service.previewNextStaffId(requireAuthContext(request));
    }),
  );

  router.get(
    '/conferences/:conferenceEditionId/staff/permissions-registry',
    authenticate,
    resolveAuthorization,
    protect(['staff.read', 'staff.permissions.manage', 'role.read', 'role.manage'], 'ANY'),
    wrap(async () => {
      const dbPermissions = await client.permission.findMany({
        orderBy: { code: 'asc' },
        select: { id: true, code: true, description: true },
      });
      return buildCategorizedPermissionCatalog(dbPermissions, {
        includeDeprecated: false,
        includeNonAssignable: false,
      });
    }),
  );

  router.put(
    '/conferences/:conferenceEditionId/staff/reorder',
    authenticate,
    resolveAuthorization,
    protect(['staff.update']),
    wrap(async (request) => {
      const body = reorderStaffSchema.parse(request.body);
      return service.reorderStaff(requireAuthContext(request), body);
    }),
  );

  router.get(
    '/conferences/:conferenceEditionId/staff',
    authenticate,
    resolveAuthorization,
    protect(['staff.read']),
    wrap(async (request) => {
      const query = staffListQuerySchema.parse(request.query);
      return service.listStaff(requireAuthContext(request), query);
    }),
  );

  router.post(
    '/conferences/:conferenceEditionId/staff',
    authenticate,
    resolveAuthorization,
    protect(['staff.create']),
    wrap(async (request) => {
      const body = createStaffSchema.parse(request.body);
      return service.createStaff(requireAuthContext(request), body);
    }, 201),
  );

  router.get(
    '/conferences/:conferenceEditionId/staff/:membershipId',
    authenticate,
    resolveAuthorization,
    protect(['staff.read']),
    wrap(async (request) => {
      const membershipId = uuid.parse(request.params.membershipId);
      return service.getStaffDetail(requireAuthContext(request), membershipId);
    }),
  );

  router.patch(
    '/conferences/:conferenceEditionId/staff/:membershipId',
    authenticate,
    resolveAuthorization,
    protect(['staff.update']),
    wrap(async (request) => {
      const membershipId = uuid.parse(request.params.membershipId);
      const body = updateStaffSchema.parse(request.body);
      const staff = await service.updateStaff(requireAuthContext(request), membershipId, body);
      return { staff };
    }),
  );

  router.patch(
    '/conferences/:conferenceEditionId/staff/:membershipId/status',
    authenticate,
    resolveAuthorization,
    protect(['staff.status.manage']),
    wrap(async (request) => {
      const membershipId = uuid.parse(request.params.membershipId);
      const body = updateStaffStatusSchema.parse(request.body);
      const staff = await service.updateStaffStatus(requireAuthContext(request), membershipId, body);
      return { staff };
    }),
  );

  router.delete(
    '/conferences/:conferenceEditionId/staff/:membershipId',
    authenticate,
    resolveAuthorization,
    protect(['staff.delete']),
    wrap(async (request) => {
      const membershipId = uuid.parse(request.params.membershipId);
      const body = deleteStaffSchema.parse(request.body ?? {});
      return service.deleteStaff(requireAuthContext(request), membershipId, body.reason);
    }),
  );

  router.get(
    '/conferences/:conferenceEditionId/staff/:membershipId/permissions',
    authenticate,
    resolveAuthorization,
    protect(['staff.permissions.manage', 'staff.read', 'role.read', 'role.manage'], 'ANY'),
    wrap(async (request) => {
      const membershipId = uuid.parse(request.params.membershipId);
      return service.getStaffPermissions(requireAuthContext(request), membershipId);
    }),
  );

  router.put(
    '/conferences/:conferenceEditionId/staff/:membershipId/permissions',
    authenticate,
    resolveAuthorization,
    protect(['staff.permissions.manage', 'role.manage'], 'ANY'),
    wrap(async (request) => {
      const membershipId = uuid.parse(request.params.membershipId);
      const body = updateStaffPermissionsSchema.parse(request.body);
      return service.updateStaffPermissions(requireAuthContext(request), membershipId, body);
    }),
  );

  return router;
}
