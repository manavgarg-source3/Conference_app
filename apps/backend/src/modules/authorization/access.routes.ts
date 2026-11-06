import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import { AccessService } from './access.service.js';
import {
  createRoleSchema,
  listAccessUsersQuerySchema,
  listPermissionsQuerySchema,
  listRolesQuerySchema,
  permissionPreviewSchema,
  updatePermissionOverridesSchema,
  updateRolePermissionsSchema,
  updateRoleSchema,
  updateRoleStatusSchema,
  updateRolesSchema,
} from './access-validation.js';
import { calculateMembershipPermissions } from './authorization.service.js';

const adminBase = '/admin/conferences/:conferenceEditionId/access';
const uuid = z.uuid();

const handler = (run: (req: Request) => Promise<unknown>, status = 200): RequestHandler =>
  async (req, res, next) => {
    try {
      res.status(status).json({ success: true, data: await run(req), requestId: req.requestId });
    } catch (error) {
      next(error);
    }
  };

const id = (value: unknown) => uuid.parse(value);

export function createAccessRoutes(client: PrismaClient, service = new AccessService(client)) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const edition = (req: Request) =>
    typeof req.params.conferenceEditionId === 'string' ? req.params.conferenceEditionId : undefined;
  const authorization = createAuthorizationContextMiddleware(client, edition);
  const protect = (permissions: string[], mode: 'ALL' | 'ANY' = 'ANY') =>
    createPermissionMiddleware(client, permissions, mode);

  // User directory
  router.get(
    `${adminBase}/users`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      const parsed = listAccessUsersQuerySchema.parse(req.query);
      return service.listUsers(id(req.params.conferenceEditionId), parsed);
    })
  );

  // User access detail
  router.get(
    `${adminBase}/users/:membershipId`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      return service.getUserDetail(
        id(req.params.conferenceEditionId),
        id(req.params.membershipId)
      );
    })
  );

  // Available conference roles
  router.get(
    `${adminBase}/roles`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      const parsed = listRolesQuerySchema.parse(req.query);
      return service.listRoles(id(req.params.conferenceEditionId), parsed);
    })
  );

  // Single role detail
  router.get(
    `${adminBase}/roles/:roleId`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      return service.getRole(id(req.params.conferenceEditionId), id(req.params.roleId));
    })
  );

  // Create custom role
  router.post(
    `${adminBase}/roles`,
    authenticate,
    authorization,
    protect(['role.manage']),
    handler(async (req) => {
      if (
        typeof req.body === 'object' &&
        req.body !== null &&
        ('isSystemRole' in req.body || 'is_system_role' in req.body || 'isSystem' in req.body)
      ) {
        throw new AppError('Client-supplied system role flag is prohibited', 400, 'VALIDATION_ERROR');
      }
      const parsed = createRoleSchema.parse(req.body);
      return service.createRole(req.authorization!, id(req.params.conferenceEditionId), parsed);
    }, 201)
  );

  // Update custom role
  router.patch(
    `${adminBase}/roles/:roleId`,
    authenticate,
    authorization,
    protect(['role.manage']),
    handler(async (req) => {
      if (
        typeof req.body === 'object' &&
        req.body !== null &&
        ('code' in req.body || 'isSystemRole' in req.body || 'is_system_role' in req.body)
      ) {
        throw new AppError('Role code and system role flag cannot be modified', 400, 'VALIDATION_ERROR');
      }
      const parsed = updateRoleSchema.parse(req.body);
      return service.updateRole(
        req.authorization!,
        id(req.params.conferenceEditionId),
        id(req.params.roleId),
        parsed
      );
    })
  );

  // Deactivate or reactivate custom role
  router.patch(
    `${adminBase}/roles/:roleId/status`,
    authenticate,
    authorization,
    protect(['role.manage']),
    handler(async (req) => {
      const parsed = updateRoleStatusSchema.parse(req.body);
      return service.updateRoleStatus(
        req.authorization!,
        id(req.params.conferenceEditionId),
        id(req.params.roleId),
        parsed
      );
    })
  );

  // Delete custom role
  router.delete(
    `${adminBase}/roles/:roleId`,
    authenticate,
    authorization,
    protect(['role.manage']),
    handler(async (req) => {
      return service.deleteRole(
        req.authorization!,
        id(req.params.conferenceEditionId),
        id(req.params.roleId)
      );
    })
  );

  // View permissions assigned to a role
  router.get(
    `${adminBase}/roles/:roleId/permissions`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      return service.getRolePermissions(
        id(req.params.conferenceEditionId),
        id(req.params.roleId)
      );
    })
  );

  // Configure / replace permissions for a custom role
  router.put(
    `${adminBase}/roles/:roleId/permissions`,
    authenticate,
    authorization,
    protect(['role.manage']),
    handler(async (req) => {
      const parsed = updateRolePermissionsSchema.parse(req.body);
      return service.updateRolePermissions(
        req.authorization!,
        id(req.params.conferenceEditionId),
        id(req.params.roleId),
        parsed
      );
    })
  );

  // Permissions catalog
  router.get(
    `${adminBase}/permissions`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      const parsed = listPermissionsQuerySchema.parse(req.query);
      return service.listPermissions(parsed);
    })
  );

  // Recalculated effective permissions
  router.get(
    `${adminBase}/users/:membershipId/effective-permissions`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      return calculateMembershipPermissions(
        client,
        id(req.params.membershipId),
        id(req.params.conferenceEditionId)
      );
    })
  );

  // Preview effective permissions with proposed changes
  router.post(
    `${adminBase}/users/:membershipId/permission-preview`,
    authenticate,
    authorization,
    protect(['role.read', 'role.manage']),
    handler(async (req) => {
      const body = permissionPreviewSchema.parse(req.body);
      return service.previewPermissions(
        id(req.params.conferenceEditionId),
        id(req.params.membershipId),
        body.roleIds,
        body.overrides
      );
    })
  );

  // Update assigned roles
  router.put(
    `${adminBase}/users/:membershipId/roles`,
    authenticate,
    authorization,
    protect(['role.manage']),
    handler(async (req) => {
      const body = updateRolesSchema.parse(req.body);
      return service.updateRoles(
        req.authorization!,
        id(req.params.conferenceEditionId),
        id(req.params.membershipId),
        body
      );
    })
  );

  // Update permission overrides (GRANT, DENY, RESET)
  router.put(
    `${adminBase}/users/:membershipId/permission-overrides`,
    authenticate,
    authorization,
    protect(['role.manage']),
    handler(async (req) => {
      const body = updatePermissionOverridesSchema.parse(req.body);
      return service.updatePermissionOverrides(
        req.authorization!,
        id(req.params.conferenceEditionId),
        id(req.params.membershipId),
        body.overrides
      );
    })
  );

  return router;
}
