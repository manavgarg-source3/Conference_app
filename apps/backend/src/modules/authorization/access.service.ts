import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthorizationContext } from './authorization.service.js';
import {
  assertNotLastAdministrator,
  calculateMembershipPermissions,
  resolveAuthorizationContext,
} from './authorization.service.js';
import {
  buildCategorizedPermissionCatalog,
  getPermissionMetadata,
} from './permission-registry.js';
import type {
  CreateRoleInput,
  ListAccessUsersQuery,
  ListPermissionsQuery,
  ListRolesQuery,
  PermissionOverrideItem,
  UpdateRoleInput,
  UpdateRolePermissionsInput,
  UpdateRolesInput,
  UpdateRoleStatusInput,
} from './access-validation.js';

type Db = PrismaClient | Prisma.TransactionClient;

export class AccessService {
  constructor(private readonly client: PrismaClient) {}

  /** List users and their access status in the selected conference edition */
  async listUsers(conferenceEditionId: string, query: ListAccessUsersQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ConferenceMembershipWhereInput = {
      conferenceEditionId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.role
        ? {
            membershipRoles: {
              some: {
                conferenceRole: {
                  code: query.role,
                  conferenceEditionId,
                },
              },
            },
          }
        : {}),
      ...(query.q
        ? {
            OR: [
              { user: { name: { contains: query.q, mode: 'insensitive' } } },
              { user: { email: { contains: query.q, mode: 'insensitive' } } },
              { registrationId: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    let orderBy: Prisma.ConferenceMembershipOrderByWithRelationInput[] = [{ user: { name: 'asc' } }];
    const order = query.sortOrder === 'desc' ? 'desc' : 'asc';
    if (query.sortBy === 'name') {
      orderBy = [{ user: { name: order } }];
    } else if (query.sortBy === 'email') {
      orderBy = [{ user: { email: order } }];
    } else if (query.sortBy === 'joinedAt') {
      orderBy = [{ joinedAt: order }];
    } else if (query.sortBy === 'createdAt') {
      orderBy = [{ createdAt: order }];
    }

    const [total, memberships] = await Promise.all([
      this.client.conferenceMembership.count({ where }),
      this.client.conferenceMembership.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: {
          id: true,
          userId: true,
          registrationId: true,
          membershipType: true,
          status: true,
          joinedAt: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
          membershipRoles: {
            where: { conferenceEditionId },
            select: {
              conferenceRole: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                  isSystemRole: true,
                  isActive: true,
                  rolePermissions: {
                    where: { conferenceEditionId },
                    select: { permission: { select: { code: true } } },
                  },
                },
              },
            },
          },
          permissionOverrides: {
            where: {
              conferenceEditionId,
              OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
            },
            select: {
              id: true,
              effect: true,
              permission: { select: { code: true } },
            },
          },
        },
      }),
    ]);

    const items = memberships.map((m) => {
      const inheritedCodes = new Set(
        m.membershipRoles
          .filter((r) => r.conferenceRole.isActive)
          .flatMap((r) =>
            r.conferenceRole.rolePermissions.map((rp) => rp.permission.code)
          )
      );

      for (const override of m.permissionOverrides) {
        if (override.effect === 'GRANT') {
          inheritedCodes.add(override.permission.code);
        } else if (override.effect === 'DENY') {
          inheritedCodes.delete(override.permission.code);
        }
      }

      return {
        id: m.id,
        userId: m.userId,
        registrationId: m.registrationId,
        membershipType: m.membershipType,
        status: m.status,
        name: m.user.name,
        email: m.user.email,
        phone: m.user.phone,
        joinedAt: m.joinedAt?.toISOString() ?? m.createdAt.toISOString(),
        roles: m.membershipRoles.map((r) => ({
          id: r.conferenceRole.id,
          code: r.conferenceRole.code,
          name: r.conferenceRole.name,
          isSystemRole: r.conferenceRole.isSystemRole,
          isActive: r.conferenceRole.isActive,
        })),
        effectivePermissionCount: inheritedCodes.size,
        overrideCount: m.permissionOverrides.length,
      };
    });

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /** Get comprehensive user access detail, roles, overrides, and recent history */
  async getUserDetail(conferenceEditionId: string, membershipId: string) {
    const membership = await this.client.conferenceMembership.findFirst({
      where: { id: membershipId, conferenceEditionId },
      select: {
        id: true,
        userId: true,
        registrationId: true,
        membershipType: true,
        status: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
          },
        },
        conferenceEdition: {
          select: {
            id: true,
            name: true,
            editionCode: true,
            organizationId: true,
          },
        },
        membershipRoles: {
          where: { conferenceEditionId },
          select: {
            conferenceRole: {
              select: {
                id: true,
                code: true,
                name: true,
                description: true,
                isSystemRole: true,
                isActive: true,
                rolePermissions: {
                  where: { conferenceEditionId },
                  select: {
                    permission: {
                      select: { id: true, code: true, description: true },
                    },
                  },
                },
              },
            },
          },
        },
        permissionOverrides: {
          where: { conferenceEditionId },
          select: {
            id: true,
            effect: true,
            reason: true,
            expiresAt: true,
            createdAt: true,
            updatedAt: true,
            permission: {
              select: { id: true, code: true, description: true },
            },
            grantedByMembership: {
              select: {
                id: true,
                user: { select: { name: true, email: true } },
              },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new AppError('Conference member not found', 404, 'MEMBERSHIP_NOT_FOUND');
    }

    const roles = membership.membershipRoles.map((r) => ({
      id: r.conferenceRole.id,
      code: r.conferenceRole.code,
      name: r.conferenceRole.name,
      description: r.conferenceRole.description,
      isSystemRole: r.conferenceRole.isSystemRole,
      isActive: r.conferenceRole.isActive,
      permissions: r.conferenceRole.rolePermissions.map((rp) => rp.permission.code),
    }));

    const inheritedPermissions = [
      ...new Set(roles.filter((r) => r.isActive).flatMap((r) => r.permissions)),
    ].sort();

    const activeOverrides = membership.permissionOverrides.filter(
      (o) => !o.expiresAt || new Date(o.expiresAt) > new Date()
    );

    const grantedPermissions = activeOverrides
      .filter((o) => o.effect === 'GRANT')
      .map((o) => ({
        id: o.id,
        permissionId: o.permission.id,
        code: o.permission.code,
        description: o.permission.description,
        reason: o.reason,
        expiresAt: o.expiresAt?.toISOString() ?? null,
        grantedBy: o.grantedByMembership?.user.name ?? null,
        createdAt: o.createdAt.toISOString(),
      }));

    const deniedPermissions = activeOverrides
      .filter((o) => o.effect === 'DENY')
      .map((o) => ({
        id: o.id,
        permissionId: o.permission.id,
        code: o.permission.code,
        description: o.permission.description,
        reason: o.reason,
        expiresAt: o.expiresAt?.toISOString() ?? null,
        grantedBy: o.grantedByMembership?.user.name ?? null,
        createdAt: o.createdAt.toISOString(),
      }));

    const effectiveSet = new Set(inheritedPermissions);
    for (const g of grantedPermissions) {
      effectiveSet.add(g.code);
    }
    for (const d of deniedPermissions) {
      effectiveSet.delete(d.code);
    }

    // Fetch recent audit logs for this user/membership
    const auditLogs = await this.client.auditLog.findMany({
      where: {
        conferenceEditionId,
        entityId: { contains: membership.id },
        action: {
          in: [
            'membership.roles_updated',
            'role.assigned',
            'role.revoked',
            'permission.override_granted',
            'permission.override_denied',
            'permission.override_reset',
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        action: true,
        entityType: true,
        metadata: true,
        createdAt: true,
        actorUser: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    return {
      membership: {
        id: membership.id,
        userId: membership.userId,
        registrationId: membership.registrationId,
        membershipType: membership.membershipType,
        status: membership.status,
        createdAt: membership.createdAt.toISOString(),
      },
      user: {
        id: membership.user.id,
        name: membership.user.name,
        email: membership.user.email,
        phone: membership.user.phone,
        status: membership.user.status,
      },
      edition: membership.conferenceEdition,
      roles,
      inheritedPermissions,
      grantedPermissions,
      deniedPermissions,
      effectivePermissions: [...effectiveSet].sort(),
      recentAuditHistory: auditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        metadata: log.metadata,
        timestamp: log.createdAt.toISOString(),
        actorName: log.actorUser?.name ?? 'System',
        actorEmail: log.actorUser?.email ?? 'system@platform.local',
      })),
    };
  }

  /** List all roles defined in this conference edition with members count, permissions count, and optional search/pagination */
  async listRoles(conferenceEditionId: string, query?: ListRolesQuery) {
    const isPaginated = query?.page !== undefined || query?.limit !== undefined;
    const page = query?.page ?? 1;
    const limit = query?.limit ?? 50;

    const where: Prisma.ConferenceRoleWhereInput = {
      conferenceEditionId,
      ...(query?.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query?.isSystemRole !== undefined ? { isSystemRole: query.isSystemRole } : {}),
      ...(query?.q
        ? {
            OR: [
              { code: { contains: query.q, mode: 'insensitive' } },
              { name: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [roles, total] = await Promise.all([
      this.client.conferenceRole.findMany({
        where,
        orderBy: [{ isSystemRole: 'desc' }, { name: 'asc' }],
        ...(isPaginated ? { skip: (page - 1) * limit, take: limit } : {}),
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          isSystemRole: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
          rolePermissions: {
            where: { conferenceEditionId },
            select: {
              permission: {
                select: { id: true, code: true, description: true },
              },
            },
          },
          _count: {
            select: { membershipRoles: true },
          },
        },
      }),
      this.client.conferenceRole.count({ where }),
    ]);

    const items = roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      isSystemRole: r.isSystemRole,
      isActive: r.isActive,
      memberCount: r._count.membershipRoles,
      permissionCount: r.rolePermissions.length,
      permissions: r.rolePermissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        description: rp.permission.description,
      })),
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));

    if (isPaginated) {
      return {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit) || 1,
        },
      };
    }

    return items;
  }

  /** Get single conference role detail */
  async getRole(conferenceEditionId: string, roleId: string) {
    const role = await this.client.conferenceRole.findFirst({
      where: { id: roleId, conferenceEditionId },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        isSystemRole: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        rolePermissions: {
          where: { conferenceEditionId },
          select: {
            permission: {
              select: { id: true, code: true, description: true },
            },
          },
        },
        _count: {
          select: { membershipRoles: true },
        },
      },
    });

    if (!role) {
      throw new AppError('Role not found in this conference edition', 404, 'ROLE_NOT_FOUND');
    }

    return {
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      isSystemRole: role.isSystemRole,
      isActive: role.isActive,
      memberCount: role._count.membershipRoles,
      permissionCount: role.rolePermissions.length,
      permissions: role.rolePermissions.map((rp) => ({
        id: rp.permission.id,
        code: rp.permission.code,
        description: rp.permission.description,
      })),
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString(),
    };
  }

  /** Create custom conference role */
  async createRole(
    actor: AuthorizationContext,
    conferenceEditionId: string,
    input: CreateRoleInput
  ) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(input.code)) {
      throw new AppError(
        "Role code must start with an uppercase letter and contain only uppercase letters, numbers, and underscores (e.g. 'REGISTRATION_MANAGER')",
        400,
        'INVALID_ROLE_CODE'
      );
    }

    return this.client.$transaction(async (tx) => {
      const freshActor = await resolveAuthorizationContext(tx, actor, conferenceEditionId);
      if (!freshActor.permissionCodes.includes('role.manage')) {
        throw new AppError('Forbidden: role.manage permission required', 403, 'FORBIDDEN');
      }

      const existing = await tx.conferenceRole.findUnique({
        where: {
          conferenceEditionId_code: {
            conferenceEditionId,
            code: input.code,
          },
        },
      });

      if (existing) {
        throw new AppError(
          `A role with code '${input.code}' already exists in this conference edition`,
          409,
          'ROLE_CODE_ALREADY_EXISTS'
        );
      }

      const newRole = await tx.conferenceRole.create({
        data: {
          conferenceEditionId,
          code: input.code,
          name: input.name,
          description: input.description ?? null,
          isSystemRole: false,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: freshActor.organizationId,
          conferenceEditionId,
          actorUserId: freshActor.userId,
          action: 'role.created',
          entityType: 'ConferenceRole',
          entityId: newRole.id,
          metadata: {
            roleId: newRole.id,
            code: newRole.code,
            name: newRole.name,
            description: newRole.description,
            isSystemRole: false,
            isActive: true,
          },
        },
      });

      return {
        id: newRole.id,
        code: newRole.code,
        name: newRole.name,
        description: newRole.description,
        isSystemRole: newRole.isSystemRole,
        isActive: newRole.isActive,
        memberCount: 0,
        permissionCount: 0,
        permissions: [],
        createdAt: newRole.createdAt.toISOString(),
        updatedAt: newRole.updatedAt.toISOString(),
      };
    });
  }

  /** Update custom conference role name and description */
  async updateRole(
    actor: AuthorizationContext,
    conferenceEditionId: string,
    roleId: string,
    input: UpdateRoleInput
  ) {
    return this.client.$transaction(async (tx) => {
      const freshActor = await resolveAuthorizationContext(tx, actor, conferenceEditionId);
      if (!freshActor.permissionCodes.includes('role.manage')) {
        throw new AppError('Forbidden: role.manage permission required', 403, 'FORBIDDEN');
      }

      const role = await tx.conferenceRole.findFirst({
        where: { id: roleId, conferenceEditionId },
        include: {
          _count: { select: { membershipRoles: true } },
          rolePermissions: {
            where: { conferenceEditionId },
            select: { permission: { select: { id: true, code: true, description: true } } },
          },
        },
      });

      if (!role) {
        throw new AppError('Role not found in this conference edition', 404, 'ROLE_NOT_FOUND');
      }

      if (role.isSystemRole) {
        throw new AppError('System roles are protected and cannot be modified', 400, 'SYSTEM_ROLE_PROTECTED');
      }

      const before = {
        name: role.name,
        description: role.description,
      };

      const updatedRole = await tx.conferenceRole.update({
        where: { id: role.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
        },
      });

      const after = {
        name: updatedRole.name,
        description: updatedRole.description,
      };

      await tx.auditLog.create({
        data: {
          organizationId: freshActor.organizationId,
          conferenceEditionId,
          actorUserId: freshActor.userId,
          action: 'role.updated',
          entityType: 'ConferenceRole',
          entityId: updatedRole.id,
          metadata: {
            roleId: updatedRole.id,
            code: updatedRole.code,
            before,
            after,
          },
        },
      });

      return {
        id: updatedRole.id,
        code: updatedRole.code,
        name: updatedRole.name,
        description: updatedRole.description,
        isSystemRole: updatedRole.isSystemRole,
        isActive: updatedRole.isActive,
        memberCount: role._count.membershipRoles,
        permissionCount: role.rolePermissions.length,
        permissions: role.rolePermissions.map((rp) => rp.permission),
        createdAt: updatedRole.createdAt.toISOString(),
        updatedAt: updatedRole.updatedAt.toISOString(),
      };
    });
  }

  /** Deactivate or reactivate a custom conference role */
  async updateRoleStatus(
    actor: AuthorizationContext,
    conferenceEditionId: string,
    roleId: string,
    input: UpdateRoleStatusInput
  ) {
    return this.client.$transaction(async (tx) => {
      const freshActor = await resolveAuthorizationContext(tx, actor, conferenceEditionId);
      if (!freshActor.permissionCodes.includes('role.manage')) {
        throw new AppError('Forbidden: role.manage permission required', 403, 'FORBIDDEN');
      }

      const role = await tx.conferenceRole.findFirst({
        where: { id: roleId, conferenceEditionId },
        include: {
          _count: { select: { membershipRoles: true } },
          rolePermissions: {
            where: { conferenceEditionId },
            select: { permission: { select: { id: true, code: true, description: true } } },
          },
        },
      });

      if (!role) {
        throw new AppError('Role not found in this conference edition', 404, 'ROLE_NOT_FOUND');
      }

      if (role.isSystemRole) {
        throw new AppError('System roles cannot be deactivated or have their status changed', 400, 'SYSTEM_ROLE_PROTECTED');
      }

      const previousStatus = role.isActive;
      const newStatus = input.isActive;

      const updatedRole = await tx.conferenceRole.update({
        where: { id: role.id },
        data: {
          isActive: newStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: freshActor.organizationId,
          conferenceEditionId,
          actorUserId: freshActor.userId,
          action: newStatus ? 'role.reactivated' : 'role.deactivated',
          entityType: 'ConferenceRole',
          entityId: updatedRole.id,
          metadata: {
            roleId: updatedRole.id,
            code: updatedRole.code,
            previousStatus,
            newStatus,
            reason: input.reason ?? null,
          },
        },
      });

      return {
        id: updatedRole.id,
        code: updatedRole.code,
        name: updatedRole.name,
        description: updatedRole.description,
        isSystemRole: updatedRole.isSystemRole,
        isActive: updatedRole.isActive,
        memberCount: role._count.membershipRoles,
        permissionCount: role.rolePermissions.length,
        permissions: role.rolePermissions.map((rp) => rp.permission),
        createdAt: updatedRole.createdAt.toISOString(),
        updatedAt: updatedRole.updatedAt.toISOString(),
      };
    });
  }

  /** Delete custom conference role (only if unassigned) */
  async deleteRole(
    actor: AuthorizationContext,
    conferenceEditionId: string,
    roleId: string
  ) {
    return this.client.$transaction(async (tx) => {
      const freshActor = await resolveAuthorizationContext(tx, actor, conferenceEditionId);
      if (!freshActor.permissionCodes.includes('role.manage')) {
        throw new AppError('Forbidden: role.manage permission required', 403, 'FORBIDDEN');
      }

      const role = await tx.conferenceRole.findFirst({
        where: { id: roleId, conferenceEditionId },
        include: {
          _count: { select: { membershipRoles: true } },
        },
      });

      if (!role) {
        throw new AppError('Role not found in this conference edition', 404, 'ROLE_NOT_FOUND');
      }

      if (role.isSystemRole) {
        throw new AppError('System roles are protected and cannot be deleted', 400, 'SYSTEM_ROLE_PROTECTED');
      }

      if (role._count.membershipRoles > 0) {
        throw new AppError(
          `Cannot delete role '${role.name}' because it is currently assigned to ${role._count.membershipRoles} member(s)`,
          409,
          'ROLE_IN_USE'
        );
      }

      await tx.conferenceRole.delete({
        where: { id: role.id },
      });

      await tx.auditLog.create({
        data: {
          organizationId: freshActor.organizationId,
          conferenceEditionId,
          actorUserId: freshActor.userId,
          action: 'role.deleted',
          entityType: 'ConferenceRole',
          entityId: role.id,
          metadata: {
            roleId: role.id,
            code: role.code,
            name: role.name,
            description: role.description,
          },
        },
      });

      return {
        id: role.id,
        code: role.code,
        name: role.name,
        deleted: true,
      };
    });
  }

  /** Helper to determine functional module and action from permission code */
  private parsePermissionCode(code: string) {
    const parts = code.split('.');
    let mod = parts[0] ?? 'general';
    if (mod === 'building' || mod === 'room' || mod === 'facility') mod = 'venue';
    if (mod === 'profile') mod = 'participant';
    if (mod === 'agenda' || mod === 'schedule') mod = 'programme';
    const action = parts.slice(1).join('.');
    return { module: mod, action };
  }

  /** List all available conference permissions grouped by module with optional module/search filters */
  async listPermissions(query?: ListPermissionsQuery) {
    const permissions = await this.client.permission.findMany({
      orderBy: { code: 'asc' },
      select: { id: true, code: true, description: true },
    });

    const enriched = permissions.map((p) => {
      const { module: mod, action } = this.parsePermissionCode(p.code);
      const reg = getPermissionMetadata(p.code);
      return {
        id: p.id,
        key: p.code,
        code: p.code,
        name: reg?.name ?? p.code,
        description: reg?.description ?? p.description,
        category: reg?.category ?? 'Management',
        module: mod,
        action,
        riskLevel: reg?.riskLevel ?? 'LOW',
        assignableToStaff: reg?.assignableToStaff ?? true,
        deprecated: reg?.deprecated ?? false,
      };
    });

    const moduleFilter = query?.module?.trim().toLowerCase();
    const searchFilter = query?.q?.trim().toLowerCase();

    const filtered = enriched.filter((p) => {
      if (moduleFilter && p.module.toLowerCase() !== moduleFilter) {
        return false;
      }
      if (searchFilter) {
        const matchesCode = p.code.toLowerCase().includes(searchFilter);
        const matchesDesc = p.description.toLowerCase().includes(searchFilter);
        const matchesMod = p.module.toLowerCase().includes(searchFilter);
        if (!matchesCode && !matchesDesc && !matchesMod) {
          return false;
        }
      }
      return true;
    });

    // Group filtered permissions logically by module
    const moduleMap = new Map<string, Array<(typeof enriched)[number]>>();
    for (const p of filtered) {
      const list = moduleMap.get(p.module) ?? [];
      list.push(p);
      moduleMap.set(p.module, list);
    }

    const categories = Array.from(moduleMap.entries()).map(([moduleName, items]) => ({
      module: moduleName,
      label: moduleName.charAt(0).toUpperCase() + moduleName.slice(1),
      permissions: items,
    }));

    const registry = buildCategorizedPermissionCatalog(permissions, {
      includeDeprecated: false,
      includeNonAssignable: false,
      ...(query?.module ? { moduleFilter: query.module } : {}),
      ...(query?.q ? { search: query.q } : {}),
    });

    return {
      all: filtered,
      categories,
      registryCategories: registry.categories,
    };
  }

  /** Get assigned permissions for a single role */
  async getRolePermissions(conferenceEditionId: string, roleId: string) {
    const role = await this.client.conferenceRole.findFirst({
      where: { id: roleId, conferenceEditionId },
      include: {
        rolePermissions: {
          where: { conferenceEditionId },
          include: {
            permission: {
              select: { id: true, code: true, description: true },
            },
          },
          orderBy: { permission: { code: 'asc' } },
        },
      },
    });

    if (!role) {
      throw new AppError('Role not found in this conference edition', 404, 'ROLE_NOT_FOUND');
    }

    const permissions = role.rolePermissions.map((rp) => {
      const { module: mod, action } = this.parsePermissionCode(rp.permission.code);
      return {
        id: rp.permission.id,
        code: rp.permission.code,
        description: rp.permission.description,
        module: mod,
        action,
      };
    });

    const moduleMap = new Map<string, Array<(typeof permissions)[number]>>();
    for (const p of permissions) {
      const list = moduleMap.get(p.module) ?? [];
      list.push(p);
      moduleMap.set(p.module, list);
    }

    const categories = Array.from(moduleMap.entries()).map(([moduleName, items]) => ({
      module: moduleName,
      label: moduleName.charAt(0).toUpperCase() + moduleName.slice(1),
      permissions: items,
    }));

    return {
      role: {
        id: role.id,
        code: role.code,
        name: role.name,
        description: role.description,
        isSystemRole: role.isSystemRole,
        isActive: role.isActive,
      },
      permissionCodes: permissions.map((p) => p.code),
      permissions,
      categories,
      permissionCount: permissions.length,
    };
  }

  /** Atomically configure / replace permissions for a custom role */
  async updateRolePermissions(
    actor: AuthorizationContext,
    conferenceEditionId: string,
    roleId: string,
    input: UpdateRolePermissionsInput
  ) {
    return this.client.$transaction(async (tx) => {
      const freshActor = await resolveAuthorizationContext(tx, actor, conferenceEditionId);
      if (!freshActor.permissionCodes.includes('role.manage')) {
        throw new AppError('Forbidden: role.manage permission required', 403, 'FORBIDDEN');
      }

      const role = await tx.conferenceRole.findFirst({
        where: { id: roleId, conferenceEditionId },
        include: {
          rolePermissions: {
            where: { conferenceEditionId },
            include: { permission: true },
          },
        },
      });

      if (!role) {
        throw new AppError('Role not found in this conference edition', 404, 'ROLE_NOT_FOUND');
      }

      if (role.isSystemRole) {
        throw new AppError('System role permissions are protected and cannot be modified', 400, 'SYSTEM_ROLE_PROTECTED');
      }

      if (!role.isActive) {
        throw new AppError('Cannot configure permissions for a deactivated role. Reactivate the role first.', 400, 'ROLE_INACTIVE');
      }

      // Deduplicate submitted permission codes
      const uniqueCodes = [...new Set(input.permissionCodes)];

      let foundPermissions: Array<{ id: string; code: string; description: string }> = [];
      if (uniqueCodes.length > 0) {
        foundPermissions = await tx.permission.findMany({
          where: { code: { in: uniqueCodes } },
          select: { id: true, code: true, description: true },
        });

        if (foundPermissions.length !== uniqueCodes.length) {
          const foundSet = new Set(foundPermissions.map((p) => p.code));
          const unknownCodes = uniqueCodes.filter((c) => !foundSet.has(c));
          throw new AppError(
            `One or more permission codes are invalid or unknown: ${unknownCodes.join(', ')}`,
            400,
            'INVALID_PERMISSION_SELECTION'
          );
        }
      }

      // Privilege escalation protection: actor must currently hold every permission being assigned
      const actorPermissions = new Set(freshActor.permissionCodes);
      const unpossessedCodes = uniqueCodes.filter((c) => !actorPermissions.has(c));
      if (unpossessedCodes.length > 0) {
        throw new AppError(
          `Privilege escalation prohibited: you do not possess permission(s) '${unpossessedCodes.join(', ')}' you are attempting to delegate`,
          403,
          'PRIVILEGE_ESCALATION_DENIED'
        );
      }

      // Extract previous permission codes
      const previousCodes = role.rolePermissions.map((rp) => rp.permission.code);

      // Atomically replace permissions
      await tx.rolePermission.deleteMany({
        where: { conferenceRoleId: role.id, conferenceEditionId },
      });

      if (foundPermissions.length > 0) {
        await tx.rolePermission.createMany({
          data: foundPermissions.map((p) => ({
            conferenceRoleId: role.id,
            permissionId: p.id,
            conferenceEditionId,
          })),
        });
      }

      const addedCodes = uniqueCodes.filter((c) => !previousCodes.includes(c)).sort();
      const removedCodes = previousCodes.filter((c) => !uniqueCodes.includes(c)).sort();

      // Transactional audit log
      await tx.auditLog.create({
        data: {
          organizationId: freshActor.organizationId,
          conferenceEditionId,
          actorUserId: freshActor.userId,
          action: 'role.permissions_updated',
          entityType: 'ConferenceRole',
          entityId: role.id,
          metadata: {
            conferenceEditionId,
            roleId: role.id,
            roleCode: role.code,
            operatorMembershipId: freshActor.membershipId,
            previousPermissionCodes: [...previousCodes].sort(),
            newPermissionCodes: [...uniqueCodes].sort(),
            addedPermissionCodes: addedCodes,
            removedPermissionCodes: removedCodes,
            reason: input.reason ?? null,
            timestamp: new Date().toISOString(),
          },
        },
      });

      return {
        role: {
          id: role.id,
          code: role.code,
          name: role.name,
          description: role.description,
          isSystemRole: role.isSystemRole,
          isActive: role.isActive,
        },
        permissionCodes: [...uniqueCodes].sort(),
        permissionCount: uniqueCodes.length,
        reason: input.reason ?? null,
        updatedAt: new Date().toISOString(),
      };
    });
  }

  /** Preview effective permissions diff without persisting */
  async previewPermissions(
    conferenceEditionId: string,
    membershipId: string,
    proposedRoleIds?: string[],
    proposedOverrides?: PermissionOverrideItem[]
  ) {
    const detail = await this.getUserDetail(conferenceEditionId, membershipId);
    const currentEffective = detail.effectivePermissions;

    let rolePermissions: string[];
    if (proposedRoleIds !== undefined) {
      const roles = await this.client.conferenceRole.findMany({
        where: { id: { in: proposedRoleIds }, conferenceEditionId, isActive: true },
        select: {
          rolePermissions: {
            where: { conferenceEditionId },
            select: { permission: { select: { code: true } } },
          },
        },
      });
      rolePermissions = [
        ...new Set(
          roles.flatMap((r) => r.rolePermissions.map((rp) => rp.permission.code))
        ),
      ];
    } else {
      rolePermissions = detail.inheritedPermissions;
    }

    // Build proposed overrides map
    const overrideMap = new Map<string, 'GRANT' | 'DENY'>();
    for (const g of detail.grantedPermissions) {
      overrideMap.set(g.code, 'GRANT');
    }
    for (const d of detail.deniedPermissions) {
      overrideMap.set(d.code, 'DENY');
    }

    if (proposedOverrides) {
      for (const item of proposedOverrides) {
        if (item.effect === 'RESET') {
          overrideMap.delete(item.permissionCode);
        } else {
          overrideMap.set(item.permissionCode, item.effect);
        }
      }
    }

    const proposedEffectiveSet = new Set(rolePermissions);
    for (const [code, effect] of overrideMap.entries()) {
      if (effect === 'GRANT') {
        proposedEffectiveSet.add(code);
      } else if (effect === 'DENY') {
        proposedEffectiveSet.delete(code);
      }
    }

    const proposedEffective = [...proposedEffectiveSet].sort();
    const currentSet = new Set(currentEffective);

    const newlyGranted = proposedEffective.filter((code) => !currentSet.has(code));
    const newlyDenied = currentEffective.filter((code) => !proposedEffectiveSet.has(code));

    return {
      currentEffective,
      proposedEffective,
      newlyGranted,
      newlyDenied,
      inheritedFromRoles: rolePermissions.sort(),
    };
  }

  /** Update assigned roles for a membership */
  async updateRoles(
    actor: AuthorizationContext,
    conferenceEditionId: string,
    targetMembershipId: string,
    inputOrRoleIds: string[] | UpdateRolesInput,
    reasonParam?: string
  ) {
    const input: UpdateRolesInput = Array.isArray(inputOrRoleIds)
      ? { roleIds: inputOrRoleIds, reason: reasonParam }
      : inputOrRoleIds;
    const reason = input.reason ?? reasonParam;

    return this.client.$transaction(async (tx) => {
      // Serialize role assignment modifications per conference edition to prevent concurrency race conditions
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('role_assignment:' || ${conferenceEditionId}))`;

      const freshActor = await resolveAuthorizationContext(tx, actor, conferenceEditionId);
      if (!freshActor.permissionCodes.includes('role.manage')) {
        throw new AppError('You are not authorized to manage roles', 403, 'FORBIDDEN');
      }

      const target = await tx.conferenceMembership.findFirst({
        where: { id: targetMembershipId, conferenceEditionId },
        select: {
          id: true,
          userId: true,
          conferenceEditionId: true,
          status: true,
          membershipRoles: {
            where: { conferenceEditionId },
            select: {
              conferenceRoleId: true,
              conferenceRole: {
                select: { id: true, code: true, name: true, isSystemRole: true, isActive: true },
              },
            },
          },
        },
      });

      if (!target) {
        throw new AppError('Target membership not found', 404, 'MEMBERSHIP_NOT_FOUND');
      }

      // Self-modification protection
      if (target.id === freshActor.membershipId || target.userId === freshActor.userId) {
        throw new AppError(
          'Cannot modify your own administrative roles or permissions',
          400,
          'SELF_MODIFICATION_PROHIBITED'
        );
      }

      // Resolve proposed role IDs
      let proposedRoleIds: string[] = [];
      if (input.roleIds !== undefined) {
        proposedRoleIds = Array.from(new Set<string>(input.roleIds));
      } else if (input.roleCodes !== undefined) {
        const uniqueCodes: string[] = Array.from(new Set<string>(input.roleCodes));
        const foundRoles = await tx.conferenceRole.findMany({
          where: { conferenceEditionId, code: { in: uniqueCodes } },
          select: { id: true, code: true },
        });
        if (foundRoles.length !== uniqueCodes.length) {
          throw new AppError(
            'One or more selected roles are invalid or belong to another conference',
            400,
            'INVALID_ROLE_SELECTION'
          );
        }
        proposedRoleIds = foundRoles.map((r) => r.id);
      }

      // Validate all proposed role IDs exist in this conference edition
      const proposedRoles = await tx.conferenceRole.findMany({
        where: { id: { in: proposedRoleIds }, conferenceEditionId },
        select: {
          id: true,
          code: true,
          name: true,
          isSystemRole: true,
          isActive: true,
          rolePermissions: {
            where: { conferenceEditionId },
            select: { permission: { select: { code: true } } },
          },
        },
      });

      if (proposedRoles.length !== proposedRoleIds.length) {
        throw new AppError(
          'One or more selected roles are invalid or belong to another conference',
          400,
          'INVALID_ROLE_SELECTION'
        );
      }

      // Ensure all proposed roles are active
      for (const role of proposedRoles) {
        if (!role.isActive) {
          throw new AppError(
            `Cannot assign deactivated role '${role.name}'`,
            400,
            'INACTIVE_ROLE_ASSIGNMENT_PROHIBITED'
          );
        }
      }

      // Privilege escalation protection: actor must hold every permission in the newly assigned roles
      const currentRoleIds = new Set(target.membershipRoles.map((r) => r.conferenceRoleId));
      const newlyAddedRoles = proposedRoles.filter((r) => !currentRoleIds.has(r.id));

      const actorPermissions = new Set(freshActor.permissionCodes);
      for (const role of newlyAddedRoles) {
        for (const rp of role.rolePermissions) {
          if (!actorPermissions.has(rp.permission.code)) {
            throw new AppError(
              `Privilege escalation prohibited: you do not possess permission '${rp.permission.code}' contained in role '${role.name}'`,
              403,
              'PRIVILEGE_ESCALATION_DENIED'
            );
          }
        }
      }

      // Last administrator protection: check if target currently holds active ADMINISTRATOR role
      const hadAdminRole = target.membershipRoles.some(
        (r) => r.conferenceRole.code === 'ADMINISTRATOR' && r.conferenceRole.isActive
      );
      const willHaveAdminRole = proposedRoles.some(
        (r) => r.code === 'ADMINISTRATOR' && r.isActive
      );

      if (hadAdminRole && !willHaveAdminRole) {
        await assertNotLastAdministrator(tx, conferenceEditionId, target.id);
      }

      // Delete removed roles (replacement semantics)
      const proposedSet = new Set(proposedRoleIds);
      const rolesToRemove = target.membershipRoles.filter(
        (r) => !proposedSet.has(r.conferenceRoleId)
      );

      for (const r of rolesToRemove) {
        await tx.membershipRole.delete({
          where: {
            membershipId_conferenceRoleId: {
              membershipId: target.id,
              conferenceRoleId: r.conferenceRoleId,
            },
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: freshActor.organizationId,
            conferenceEditionId,
            actorUserId: freshActor.userId,
            action: 'role.revoked',
            entityType: 'MembershipRole',
            entityId: `${target.id}:${r.conferenceRoleId}`,
            metadata: {
              targetMembershipId: target.id,
              targetUserId: target.userId,
              roleId: r.conferenceRoleId,
              roleCode: r.conferenceRole.code,
              reason: reason || 'Administrative role update',
            },
          },
        });
      }

      // Add newly assigned roles
      for (const r of newlyAddedRoles) {
        await tx.membershipRole.create({
          data: {
            membershipId: target.id,
            conferenceRoleId: r.id,
            conferenceEditionId,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: freshActor.organizationId,
            conferenceEditionId,
            actorUserId: freshActor.userId,
            action: 'role.assigned',
            entityType: 'MembershipRole',
            entityId: `${target.id}:${r.id}`,
            metadata: {
              targetMembershipId: target.id,
              targetUserId: target.userId,
              roleId: r.id,
              roleCode: r.code,
              reason: reason || 'Administrative role update',
            },
          },
        });
      }

      // Record aggregate role assignment audit event
      await tx.auditLog.create({
        data: {
          organizationId: freshActor.organizationId,
          conferenceEditionId,
          actorUserId: freshActor.userId,
          action: 'membership.roles_updated',
          entityType: 'ConferenceMembership',
          entityId: target.id,
          metadata: {
            conferenceEditionId,
            targetMembershipId: target.id,
            operatorMembershipId: freshActor.membershipId,
            previousRoleIds: target.membershipRoles.map((r) => r.conferenceRoleId),
            previousRoleCodes: target.membershipRoles.map((r) => r.conferenceRole.code),
            newRoleIds: proposedRoles.map((r) => r.id),
            newRoleCodes: proposedRoles.map((r) => r.code),
            addedRoles: newlyAddedRoles.map((r) => ({ id: r.id, code: r.code, name: r.name })),
            removedRoles: rolesToRemove.map((r) => ({ id: r.conferenceRoleId, code: r.conferenceRole.code })),
            reason: reason || 'Administrative role update',
            timestamp: new Date().toISOString(),
          },
        },
      });

      const updated = await calculateMembershipPermissions(tx, target.id, conferenceEditionId);
      return {
        membershipId: target.id,
        assignedRoles: proposedRoles.map((r) => ({
          id: r.id,
          code: r.code,
          name: r.name,
          isSystemRole: r.isSystemRole,
          isActive: r.isActive,
        })),
        effectivePermissions: updated.effectivePermissionCodes,
        effectivePermissionCodes: updated.effectivePermissionCodes,
        inheritedPermissionCodes: updated.inheritedPermissionCodes,
        grantedPermissionCodes: updated.grantedPermissionCodes,
        deniedPermissionCodes: updated.deniedPermissionCodes,
        roleCodes: updated.roleCodes,
      };
    });
  }

  /** Update individual membership permission overrides (GRANT, DENY, or RESET) */
  async updatePermissionOverrides(
    actor: AuthorizationContext,
    conferenceEditionId: string,
    targetMembershipId: string,
    overrides: PermissionOverrideItem[]
  ) {
    return this.client.$transaction(async (tx) => {
      const freshActor = await resolveAuthorizationContext(tx, actor, conferenceEditionId);
      if (!freshActor.permissionCodes.includes('role.manage')) {
        throw new AppError('You are not authorized to manage permissions', 403, 'FORBIDDEN');
      }

      const target = await tx.conferenceMembership.findFirst({
        where: { id: targetMembershipId, conferenceEditionId },
        select: {
          id: true,
          userId: true,
          conferenceEditionId: true,
          membershipRoles: {
            where: { conferenceEditionId },
            select: { conferenceRole: { select: { code: true } } },
          },
        },
      });

      if (!target) {
        throw new AppError('Target membership not found', 404, 'MEMBERSHIP_NOT_FOUND');
      }

      // Self-modification protection
      if (target.userId === freshActor.userId) {
        throw new AppError(
          'Cannot modify your own administrative roles or permissions',
          400,
          'SELF_MODIFICATION_PROHIBITED'
        );
      }

      const actorPermissions = new Set(freshActor.permissionCodes);

      for (const item of overrides) {
        const permission = await tx.permission.findUnique({
          where: { code: item.permissionCode },
          select: { id: true, code: true },
        });

        if (!permission) {
          throw new AppError(
            `Unknown permission code: '${item.permissionCode}'`,
            400,
            'INVALID_PERMISSION_CODE'
          );
        }

        if (item.effect === 'GRANT') {
          // Privilege escalation check
          if (!actorPermissions.has(permission.code)) {
            throw new AppError(
              `Privilege escalation prohibited: you do not possess permission '${permission.code}'`,
              403,
              'PRIVILEGE_ESCALATION_FORBIDDEN'
            );
          }

          const parsedExpiresAt = item.expiresAt ? new Date(item.expiresAt) : null;

          const override = await tx.membershipPermissionOverride.upsert({
            where: {
              membershipId_permissionId_conferenceEditionId: {
                membershipId: target.id,
                permissionId: permission.id,
                conferenceEditionId,
              },
            },
            update: {
              effect: 'GRANT',
              grantedByMembershipId: freshActor.membershipId,
              reason: item.reason || null,
              expiresAt: parsedExpiresAt,
            },
            create: {
              membershipId: target.id,
              permissionId: permission.id,
              conferenceEditionId,
              effect: 'GRANT',
              grantedByMembershipId: freshActor.membershipId,
              reason: item.reason || null,
              expiresAt: parsedExpiresAt,
            },
          });

          await tx.auditLog.create({
            data: {
              organizationId: freshActor.organizationId,
              conferenceEditionId,
              actorUserId: freshActor.userId,
              action: 'permission.override_granted',
              entityType: 'MembershipPermissionOverride',
              entityId: `${target.id}:${permission.id}`,
              metadata: {
                targetMembershipId: target.id,
                targetUserId: target.userId,
                permissionCode: permission.code,
                effect: 'GRANT',
                reason: item.reason || null,
                expiresAt: item.expiresAt || null,
              },
            },
          });
        } else if (item.effect === 'DENY') {
          // Check last administrator protection if denying administrative permissions
          if (permission.code === 'role.manage' || permission.code === 'conference.update' || permission.code === 'conference.manage') {
            const hasAdminRole = target.membershipRoles.some(
              (r) => r.conferenceRole.code === 'ADMINISTRATOR'
            );
            if (hasAdminRole) {
              await assertNotLastAdministrator(tx, conferenceEditionId, target.id);
            }
          }

          const parsedExpiresAt = item.expiresAt ? new Date(item.expiresAt) : null;

          await tx.membershipPermissionOverride.upsert({
            where: {
              membershipId_permissionId_conferenceEditionId: {
                membershipId: target.id,
                permissionId: permission.id,
                conferenceEditionId,
              },
            },
            update: {
              effect: 'DENY',
              grantedByMembershipId: freshActor.membershipId,
              reason: item.reason || null,
              expiresAt: parsedExpiresAt,
            },
            create: {
              membershipId: target.id,
              permissionId: permission.id,
              conferenceEditionId,
              effect: 'DENY',
              grantedByMembershipId: freshActor.membershipId,
              reason: item.reason || null,
              expiresAt: parsedExpiresAt,
            },
          });

          await tx.auditLog.create({
            data: {
              organizationId: freshActor.organizationId,
              conferenceEditionId,
              actorUserId: freshActor.userId,
              action: 'permission.override_denied',
              entityType: 'MembershipPermissionOverride',
              entityId: `${target.id}:${permission.id}`,
              metadata: {
                targetMembershipId: target.id,
                targetUserId: target.userId,
                permissionCode: permission.code,
                effect: 'DENY',
                reason: item.reason || null,
                expiresAt: item.expiresAt || null,
              },
            },
          });
        } else if (item.effect === 'RESET') {
          const deleted = await tx.membershipPermissionOverride.deleteMany({
            where: {
              membershipId: target.id,
              permissionId: permission.id,
              conferenceEditionId,
            },
          });

          if (deleted.count > 0) {
            await tx.auditLog.create({
              data: {
                organizationId: freshActor.organizationId,
                conferenceEditionId,
                actorUserId: freshActor.userId,
                action: 'permission.override_reset',
                entityType: 'MembershipPermissionOverride',
                entityId: `${target.id}:${permission.id}`,
                metadata: {
                  targetMembershipId: target.id,
                  targetUserId: target.userId,
                  permissionCode: permission.code,
                  reason: item.reason || 'Reset to role default',
                },
              },
            });
          }
        }
      }

      return calculateMembershipPermissions(tx, target.id, conferenceEditionId);
    });
  }
}

