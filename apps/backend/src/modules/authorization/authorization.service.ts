import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthenticatedPrincipal } from '../auth/authenticated-principal.js';

type AuthorizationDb = PrismaClient | Prisma.TransactionClient;

export interface AuthorizationContext {
  userId: string;
  sessionId: string;
  organizationId: string;
  conferenceEditionId: string;
  membershipId: string;
  roleCodes: readonly string[];
  permissionCodes: readonly string[];
}

export type PermissionMode = 'ALL' | 'ANY';

const forbidden = () => new AppError('You are not authorized to perform this action', 403, 'FORBIDDEN');

/** Resolve every authorization fact from the verified principal and current database state. */
export async function resolveAuthorizationContext(
  db: AuthorizationDb,
  principal: Pick<AuthenticatedPrincipal, 'userId' | 'sessionId'>,
  conferenceEditionId: string,
): Promise<AuthorizationContext> {
  const session = await db.userSession.findFirst({
    where: {
      id: principal.sessionId,
      userId: principal.userId,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      user: { status: 'ACTIVE' },
    },
    select: {
      user: {
        select: {
          memberships: {
            where: {
              conferenceEditionId,
              status: 'ACTIVE',
              conferenceEdition: { organization: { status: 'ACTIVE' } },
            },
            select: {
              id: true,
              conferenceEditionId: true,
              conferenceEdition: { select: { organizationId: true } },
              membershipRoles: {
                where: {
                  conferenceEditionId,
                  conferenceRole: { isActive: true },
                },
                select: {
                  conferenceRole: {
                    select: {
                      code: true,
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
                  OR: [
                    { expiresAt: null },
                    { expiresAt: { gt: new Date() } },
                  ],
                },
                select: {
                  effect: true,
                  permission: { select: { code: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const membership = session?.user.memberships[0];
  if (!membership) throw forbidden();
  const effectiveSet = new Set(
    membership.membershipRoles.flatMap(({ conferenceRole }) =>
      conferenceRole.rolePermissions.map(({ permission }) => permission.code)
    )
  );
  for (const override of membership.permissionOverrides) {
    if (override.effect === 'GRANT') {
      effectiveSet.add(override.permission.code);
    }
  }
  for (const override of membership.permissionOverrides) {
    if (override.effect === 'DENY') {
      effectiveSet.delete(override.permission.code);
    }
  }
  const permissionCodes = [...effectiveSet].sort();
  const roleCodes = [...new Set(membership.membershipRoles.map(({ conferenceRole }) => conferenceRole.code))].sort();
  return {
    userId: principal.userId,
    sessionId: principal.sessionId,
    organizationId: membership.conferenceEdition.organizationId,
    conferenceEditionId: membership.conferenceEditionId,
    membershipId: membership.id,
    roleCodes,
    permissionCodes,
  };
}

/** Calculate all role, override, and effective permissions for any membership in an edition. */
export async function calculateMembershipPermissions(
  db: AuthorizationDb,
  membershipId: string,
  conferenceEditionId: string,
): Promise<{
  roleCodes: string[];
  inheritedPermissionCodes: string[];
  grantedPermissionCodes: string[];
  deniedPermissionCodes: string[];
  effectivePermissionCodes: string[];
}> {
  const membership = await db.conferenceMembership.findFirst({
    where: { id: membershipId, conferenceEditionId, status: 'ACTIVE' },
    select: {
      membershipRoles: {
        where: {
          conferenceEditionId,
          conferenceRole: { isActive: true },
        },
        select: {
          conferenceRole: {
            select: {
              code: true,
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
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } },
          ],
        },
        select: {
          effect: true,
          permission: { select: { code: true } },
        },
      },
    },
  });

  if (!membership) throw forbidden();

  const roleCodes = [...new Set(membership.membershipRoles.map((r) => r.conferenceRole.code))].sort();
  const inheritedPermissionCodes = [...new Set(membership.membershipRoles.flatMap((r) =>
    r.conferenceRole.rolePermissions.map((rp) => rp.permission.code)
  ))].sort();

  const grantedPermissionCodes = membership.permissionOverrides
    .filter((o) => o.effect === 'GRANT')
    .map((o) => o.permission.code)
    .sort();

  const deniedPermissionCodes = membership.permissionOverrides
    .filter((o) => o.effect === 'DENY')
    .map((o) => o.permission.code)
    .sort();

  const effectiveSet = new Set(inheritedPermissionCodes);
  for (const code of grantedPermissionCodes) {
    effectiveSet.add(code);
  }
  for (const code of deniedPermissionCodes) {
    effectiveSet.delete(code);
  }

  return {
    roleCodes,
    inheritedPermissionCodes,
    grantedPermissionCodes,
    deniedPermissionCodes,
    effectivePermissionCodes: [...effectiveSet].sort(),
  };
}

/** Protect against accidental removal of the sole administrator in an edition. */
export async function assertNotLastAdministrator(
  db: AuthorizationDb,
  conferenceEditionId: string,
  targetMembershipId: string,
): Promise<void> {
  const adminMemberships = await db.conferenceMembership.findMany({
    where: {
      conferenceEditionId,
      status: 'ACTIVE',
      membershipRoles: {
        some: {
          conferenceRole: {
            code: 'ADMINISTRATOR',
            conferenceEditionId,
          },
        },
      },
    },
    select: { id: true },
  });

  if (adminMemberships.length <= 1 && adminMemberships.some((m) => m.id === targetMembershipId)) {
    throw new AppError(
      'Cannot remove administrative access: this user is the last active conference administrator',
      409,
      'LAST_ADMINISTRATOR_PROTECTION',
    );
  }
}

export function hasPermissions(context: AuthorizationContext, required: readonly string[], mode: PermissionMode = 'ALL') {
  if (!required.length) return false;
  const assigned = new Set(context.permissionCodes);
  return mode === 'ALL' ? required.every((code) => assigned.has(code)) : required.some((code) => assigned.has(code));
}

export function assertPermissions(context: AuthorizationContext, required: readonly string[], mode: PermissionMode = 'ALL'): void {
  if (!hasPermissions(context, required, mode)) throw forbidden();
}

/** A grant is allowed only when the actor already holds every permission on the target role. */
export async function assertRoleGrantAllowed(
  db: AuthorizationDb,
  context: AuthorizationContext,
  targetRoleId: string,
): Promise<void> {
  assertPermissions(context, ['role.manage']);
  const role = await db.conferenceRole.findFirst({
    where: { id: targetRoleId, conferenceEditionId: context.conferenceEditionId },
    select: {
      rolePermissions: {
        where: { conferenceEditionId: context.conferenceEditionId },
        select: { permission: { select: { code: true } } },
      },
    },
  });
  if (!role) throw forbidden();
  const assigned = new Set(context.permissionCodes);
  if (!role.rolePermissions.every(({ permission }) => assigned.has(permission.code))) throw forbidden();
}

export async function assignMembershipRole(
  client: PrismaClient,
  actor: Pick<AuthorizationContext, 'userId' | 'sessionId' | 'conferenceEditionId'>,
  targetMembershipId: string,
  targetRoleId: string,
): Promise<void> {
  await client.$transaction(async (tx) => {
    const freshActor = await resolveAuthorizationContext(tx, actor, actor.conferenceEditionId);
    assertPermissions(freshActor, ['role.manage']);
    const target = await tx.conferenceMembership.findFirst({
      where: { id: targetMembershipId, conferenceEditionId: freshActor.conferenceEditionId },
      select: { id: true, userId: true },
    });
    if (!target) throw forbidden();
    await assertRoleGrantAllowed(tx, freshActor, targetRoleId);
    const existing = await tx.membershipRole.findUnique({
      where: { membershipId_conferenceRoleId: { membershipId: target.id, conferenceRoleId: targetRoleId } },
      select: { membershipId: true },
    });
    if (existing) return;
    const assigned = await tx.membershipRole.upsert({
      where: { membershipId_conferenceRoleId: { membershipId: target.id, conferenceRoleId: targetRoleId } },
      update: {},
      create: {
        membershipId: target.id,
        conferenceRoleId: targetRoleId,
        conferenceEditionId: freshActor.conferenceEditionId,
      },
    });
    await tx.auditLog.create({
      data: {
        organizationId: freshActor.organizationId,
        conferenceEditionId: freshActor.conferenceEditionId,
        actorUserId: freshActor.userId,
        action: 'role.assigned',
        entityType: 'MembershipRole',
        entityId: `${assigned.membershipId}:${assigned.conferenceRoleId}`,
        metadata: { targetMembershipId: target.id, targetUserId: target.userId, roleId: targetRoleId },
      },
    });
  });
}

export async function revokeMembershipRole(
  client: PrismaClient,
  actor: Pick<AuthorizationContext, 'userId' | 'sessionId' | 'conferenceEditionId'>,
  targetMembershipId: string,
  targetRoleId: string,
): Promise<void> {
  await client.$transaction(async (tx) => {
    const freshActor = await resolveAuthorizationContext(tx, actor, actor.conferenceEditionId);
    assertPermissions(freshActor, ['role.manage']);
    const target = await tx.conferenceMembership.findFirst({
      where: {
        id: targetMembershipId,
        conferenceEditionId: freshActor.conferenceEditionId,
        membershipRoles: { some: { conferenceRoleId: targetRoleId, conferenceEditionId: freshActor.conferenceEditionId } },
      },
      select: { id: true, userId: true },
    });
    if (!target) throw forbidden();
    const result = await tx.membershipRole.deleteMany({
      where: {
        membershipId: target.id,
        conferenceRoleId: targetRoleId,
        conferenceEditionId: freshActor.conferenceEditionId,
      },
    });
    if (result.count) {
      await tx.auditLog.create({
        data: {
          organizationId: freshActor.organizationId,
          conferenceEditionId: freshActor.conferenceEditionId,
          actorUserId: freshActor.userId,
          action: 'role.revoked',
          entityType: 'MembershipRole',
          entityId: `${target.id}:${targetRoleId}`,
          metadata: { targetMembershipId: target.id, targetUserId: target.userId, roleId: targetRoleId },
        },
      });
    }
  });
}

export async function setRolePermission(
  client: PrismaClient,
  actor: Pick<AuthorizationContext, 'userId' | 'sessionId' | 'conferenceEditionId'>,
  roleId: string,
  permissionCode: string,
  granted: boolean,
): Promise<void> {
  await client.$transaction(async (tx) => {
    const freshActor = await resolveAuthorizationContext(tx, actor, actor.conferenceEditionId);
    assertPermissions(freshActor, ['role.manage']);
    const [role, permission] = await Promise.all([
      tx.conferenceRole.findFirst({
        where: { id: roleId, conferenceEditionId: freshActor.conferenceEditionId },
        select: { id: true, isSystemRole: true },
      }),
      tx.permission.findUnique({ where: { code: permissionCode }, select: { id: true, code: true } }),
    ]);
    if (!role || role.isSystemRole || !permission) throw forbidden();
    if (granted && !freshActor.permissionCodes.includes(permission.code)) throw forbidden();

    const existing = await tx.rolePermission.findUnique({
      where: { conferenceRoleId_permissionId: { conferenceRoleId: role.id, permissionId: permission.id } },
      select: { conferenceRoleId: true },
    });
    if (granted && !existing) {
      await tx.rolePermission.create({
        data: { conferenceRoleId: role.id, permissionId: permission.id, conferenceEditionId: freshActor.conferenceEditionId },
      });
    } else if (!granted && existing) {
      await tx.rolePermission.delete({
        where: { conferenceRoleId_permissionId: { conferenceRoleId: role.id, permissionId: permission.id } },
      });
    } else {
      return;
    }
    await tx.auditLog.create({
      data: {
        organizationId: freshActor.organizationId,
        conferenceEditionId: freshActor.conferenceEditionId,
        actorUserId: freshActor.userId,
        action: granted ? 'permission.granted' : 'permission.revoked',
        entityType: 'RolePermission',
        entityId: `${role.id}:${permission.id}`,
        metadata: { roleId: role.id, permissionCode: permission.code },
      },
    });
  });
}

/** Call after a sensitive read has passed its permission guard; routine reads need no audit row. */
export async function recordSensitiveAdministrativeAccess(
  client: PrismaClient,
  context: AuthorizationContext,
  module: string,
): Promise<void> {
  const safeModule = module.trim().slice(0, 80);
  if (!safeModule) throw new Error('A sensitive module name is required.');
  await client.auditLog.create({
    data: {
      organizationId: context.organizationId,
      conferenceEditionId: context.conferenceEditionId,
      actorUserId: context.userId,
      action: 'admin.sensitive_access',
      entityType: 'ConferenceEdition',
      entityId: context.conferenceEditionId,
      metadata: { module: safeModule },
    },
  });
}
