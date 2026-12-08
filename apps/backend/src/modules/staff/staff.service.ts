import type { Prisma, PrismaClient, StaffTier } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { normalizeEmail } from '../../common/utils/email.js';
import { hashPassword } from '../auth/password.service.js';
import {
  assertNotLastAdministrator,
  assertPermissions,
  resolveAuthorizationContext,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';
import {
  buildCategorizedPermissionCatalog,
  getPermissionMetadata,
  STAFF_MINIMAL_DEFAULT_PERMISSIONS,
  syncPermissionRegistry,
} from '../authorization/permission-registry.js';
import type { InvitationService } from '../invitations/invitation.service.js';
import type {
  CreateStaffInput,
  ReorderStaffInput,
  StaffListQuery,
  StaffTierValue,
  UpdateStaffInput,
  UpdateStaffPermissionsInput,
  UpdateStaffStatusInput,
} from './staff-validation.js';

export interface StaffDirectoryItem {
  membershipId: string;
  userId: string;
  registrationId: string;
  firstName: string;
  lastName: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  designation: string | null;
  department: string | null;
  staffTier: StaffTierValue;
  displayOrder: number;
  linkedinUrl: string | null;
  academicProfileUrl: string | null;
  googleScholarUrl: string | null;
  showOnMobileApp: boolean;
  isActive: boolean;
  membershipStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  accountStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  emailVerified: boolean;
  invitationStatus: 'PENDING' | 'SENT' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;
  roles: Array<{ id: string; code: string; name: string; isSystemRole: boolean; isActive: boolean }>;
  effectivePermissionCount: number;
  overrideCount: number;
  version: number;
  permissionsVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StaffSummaryMetrics {
  total: number;
  active: number;
  pending: number;
  inactive: number;
  visibleOnMobileApp: number;
  departments: string[];
  roles: Array<{ code: string; name: string }>;
}

const staffNotFound = () => new AppError('Staff member was not found in this conference edition.', 404, 'STAFF_NOT_FOUND');

function buildStaffIdPrefix(editionCode: string): string {
  const cleaned = editionCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) || 'CONF';
  return `STF-${cleaned}`;
}

export class StaffService {
  constructor(
    private readonly client: PrismaClient,
    private readonly invitations: InvitationService,
  ) {}

  private async ensureBaseStaffRole(
    tx: Prisma.TransactionClient,
    conferenceEditionId: string,
  ): Promise<{ id: string; code: string; name: string; permissionCodes: string[] }> {
    const existing = await tx.conferenceRole.findUnique({
      where: { conferenceEditionId_code: { conferenceEditionId, code: 'STAFF' } },
      select: {
        id: true,
        code: true,
        name: true,
        rolePermissions: {
          where: { conferenceEditionId },
          select: { permission: { select: { code: true } } },
        },
      },
    });
    if (existing) {
      return {
        id: existing.id,
        code: existing.code,
        name: existing.name,
        permissionCodes: existing.rolePermissions.map((rp) => rp.permission.code),
      };
    }

    const permMap = await syncPermissionRegistry(tx);
    const role = await tx.conferenceRole.create({
      data: {
        conferenceEditionId,
        code: 'STAFF',
        name: 'Conference Staff',
        description: 'Base staff identity with minimal read-only access until explicit permissions are granted.',
        isSystemRole: true,
        isActive: true,
      },
      select: { id: true, code: true, name: true },
    });

    const minimalCodes: string[] = [];
    for (const permCode of STAFF_MINIMAL_DEFAULT_PERMISSIONS) {
      const permId = permMap.get(permCode);
      if (permId) {
        await tx.rolePermission.create({
          data: {
            conferenceRoleId: role.id,
            permissionId: permId,
            conferenceEditionId,
          },
        });
        minimalCodes.push(permCode);
      }
    }

    return {
      id: role.id,
      code: role.code,
      name: role.name,
      permissionCodes: minimalCodes,
    };
  }

  private async findNextStaffSequence(
    db: PrismaClient | Prisma.TransactionClient,
    conferenceEditionId: string,
    prefix: string,
  ): Promise<number> {
    const pattern = `^${prefix}-([0-9]+)$`;
    const rows = await db.$queryRaw<Array<{ max_num: number | null }>>`
      SELECT MAX(CAST((regexp_match("registrationId", ${pattern}))[1] AS INTEGER)) AS max_num
      FROM "ConferenceMembership"
      WHERE "conferenceEditionId" = ${conferenceEditionId}::uuid
        AND "registrationId" ~ ${pattern}
    `;
    return (rows[0]?.max_num ?? 0) + 1;
  }

  private async generateUniqueStaffId(
    tx: Prisma.TransactionClient,
    conferenceEditionId: string,
  ): Promise<string> {
    await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${conferenceEditionId} || ':staff-reg-id', 0)) IS NULL`;
    const edition = await tx.conferenceEdition.findUnique({
      where: { id: conferenceEditionId },
      select: { editionCode: true },
    });
    const prefix = buildStaffIdPrefix(edition?.editionCode ?? 'CONF');
    let seq = await this.findNextStaffSequence(tx, conferenceEditionId, prefix);
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const candidate = `${prefix}-${String(seq).padStart(4, '0')}`;
      const exists = await tx.conferenceMembership.findUnique({
        where: { registrationId_conferenceEditionId: { registrationId: candidate, conferenceEditionId } },
        select: { id: true },
      });
      if (!exists) return candidate;
      seq += 1;
    }
    throw new AppError('Could not allocate a unique staff registration ID.', 500, 'STAFF_ID_GENERATION_FAILED');
  }

  async previewNextStaffId(context: AuthorizationContext): Promise<{ previewRegistrationId: string }> {
    const edition = await this.client.conferenceEdition.findUnique({
      where: { id: context.conferenceEditionId },
      select: { editionCode: true },
    });
    if (!edition) throw new AppError('Conference edition was not found.', 404, 'EDITION_NOT_FOUND');
    const prefix = buildStaffIdPrefix(edition.editionCode);
    const seq = await this.findNextStaffSequence(this.client, context.conferenceEditionId, prefix);
    return { previewRegistrationId: `${prefix}-${String(seq).padStart(4, '0')}` };
  }

  private get staffSelect() {
    return {
      id: true,
      userId: true,
      registrationId: true,
      status: true,
      permissionsVersion: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          avatarUrl: true,
          status: true,
          emailVerifiedAt: true,
        },
      },
      staffProfile: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          designation: true,
          department: true,
          staffTier: true,
          displayOrder: true,
          linkedinUrl: true,
          academicProfileUrl: true,
          googleScholarUrl: true,
          showOnMobileApp: true,
          isActive: true,
          version: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      invitations: {
        orderBy: { createdAt: 'desc' as const },
        take: 1,
        select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true },
      },
      membershipRoles: {
        select: {
          conferenceRole: {
            select: {
              id: true,
              code: true,
              name: true,
              isSystemRole: true,
              isActive: true,
              rolePermissions: {
                select: { permission: { select: { code: true } } },
              },
            },
          },
        },
      },
      permissionOverrides: {
        where: {
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        select: {
          effect: true,
          permission: { select: { code: true } },
        },
      },
    };
  }

  private mapStaffRecord(row: {
    id: string;
    userId: string;
    registrationId: string;
    status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
    permissionsVersion: number;
    createdAt: Date;
    updatedAt: Date;
    user: {
      id: string;
      name: string;
      email: string;
      phone: string | null;
      avatarUrl: string | null;
      status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
      emailVerifiedAt: Date | null;
    };
    staffProfile: {
      firstName: string;
      lastName: string | null;
      designation: string | null;
      department: string | null;
      staffTier: StaffTier;
      displayOrder: number;
      linkedinUrl: string | null;
      academicProfileUrl: string | null;
      googleScholarUrl: string | null;
      showOnMobileApp: boolean;
      isActive: boolean;
      version: number;
      createdAt: Date;
      updatedAt: Date;
    } | null;
    invitations: Array<{ id: string; expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null }>;
    membershipRoles: Array<{
      conferenceRole: {
        id: string;
        code: string;
        name: string;
        isSystemRole: boolean;
        isActive: boolean;
        rolePermissions: Array<{ permission: { code: string } }>;
      };
    }>;
    permissionOverrides: Array<{ effect: 'GRANT' | 'DENY'; permission: { code: string } }>;
  }): StaffDirectoryItem {
    const profile = row.staffProfile!;
    const effective = new Set<string>(
      row.membershipRoles
        .filter((mr) => mr.conferenceRole.isActive)
        .flatMap((mr) => mr.conferenceRole.rolePermissions.map((rp) => rp.permission.code)),
    );
    for (const o of row.permissionOverrides) {
      if (o.effect === 'GRANT') effective.add(o.permission.code);
    }
    for (const o of row.permissionOverrides) {
      if (o.effect === 'DENY') effective.delete(o.permission.code);
    }

    const latestInv = row.invitations[0];
    let invitationStatus: StaffDirectoryItem['invitationStatus'] = null;
    if (latestInv) {
      if (latestInv.acceptedAt) invitationStatus = 'ACCEPTED';
      else if (latestInv.revokedAt) invitationStatus = 'REVOKED';
      else if (latestInv.expiresAt <= new Date()) invitationStatus = 'EXPIRED';
      else invitationStatus = 'SENT';
    }

    const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim() || row.user.name;

    return {
      membershipId: row.id,
      userId: row.userId,
      registrationId: row.registrationId,
      firstName: profile.firstName,
      lastName: profile.lastName,
      fullName,
      email: row.user.email,
      phone: row.user.phone,
      avatarUrl: row.user.avatarUrl,
      designation: profile.designation,
      department: profile.department,
      staffTier: profile.staffTier as StaffTierValue,
      displayOrder: profile.displayOrder,
      linkedinUrl: profile.linkedinUrl,
      academicProfileUrl: profile.academicProfileUrl,
      googleScholarUrl: profile.googleScholarUrl,
      showOnMobileApp: profile.showOnMobileApp,
      isActive: profile.isActive && row.status === 'ACTIVE',
      membershipStatus: row.status,
      accountStatus: row.user.status,
      emailVerified: row.user.emailVerifiedAt !== null,
      invitationStatus,
      roles: row.membershipRoles.map((mr) => ({
        id: mr.conferenceRole.id,
        code: mr.conferenceRole.code,
        name: mr.conferenceRole.name,
        isSystemRole: mr.conferenceRole.isSystemRole,
        isActive: mr.conferenceRole.isActive,
      })),
      effectivePermissionCount: effective.size,
      overrideCount: row.permissionOverrides.length,
      version: profile.version,
      permissionsVersion: row.permissionsVersion,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }

  async listStaff(
    context: AuthorizationContext,
    query: StaffListQuery,
  ): Promise<{
    items: StaffDirectoryItem[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
    summary: StaffSummaryMetrics;
  }> {
    const editionId = context.conferenceEditionId;
    const clauses: Prisma.ConferenceMembershipWhereInput[] = [];

    if (query.search && query.search.trim().length > 0) {
      const q = query.search.trim();
      clauses.push({
        OR: [
          { registrationId: { contains: q, mode: 'insensitive' } },
          { user: { is: { name: { contains: q, mode: 'insensitive' } } } },
          { user: { is: { email: { contains: q, mode: 'insensitive' } } } },
          { staffProfile: { is: { firstName: { contains: q, mode: 'insensitive' } } } },
          { staffProfile: { is: { lastName: { contains: q, mode: 'insensitive' } } } },
          { staffProfile: { is: { designation: { contains: q, mode: 'insensitive' } } } },
          { staffProfile: { is: { department: { contains: q, mode: 'insensitive' } } } },
        ],
      });
    }

    if (query.role) {
      clauses.push({
        membershipRoles: {
          some: {
            conferenceEditionId: editionId,
            conferenceRole: { code: query.role, conferenceEditionId: editionId },
          },
        },
      });
    }

    if (query.tier) {
      clauses.push({
        staffProfile: { is: { staffTier: query.tier } },
      });
    }

    if (query.department) {
      clauses.push({
        staffProfile: { is: { department: { equals: query.department, mode: 'insensitive' } } },
      });
    }

    if (query.status === 'INACTIVE') {
      clauses.push({
        OR: [
          { status: { in: ['SUSPENDED', 'CANCELLED'] } },
          { staffProfile: { is: { isActive: false } } },
        ],
      });
    } else if (query.status) {
      clauses.push({ status: query.status });
    }

    const where: Prisma.ConferenceMembershipWhereInput = {
      conferenceEditionId: editionId,
      staffProfile: { isNot: null },
      ...(clauses.length > 0 ? { AND: clauses } : {}),
    };

    const dir = query.sortOrder;
    const orderBy: Prisma.ConferenceMembershipOrderByWithRelationInput[] =
      query.sortBy === 'name'
        ? [{ user: { name: dir } }, { id: 'asc' }]
        : query.sortBy === 'registrationId'
          ? [{ registrationId: dir }, { id: 'asc' }]
          : query.sortBy === 'createdAt'
            ? [{ createdAt: dir }, { id: 'asc' }]
            : [{ staffProfile: { displayOrder: dir } }, { createdAt: 'asc' }, { id: 'asc' }];

    const skip = (query.page - 1) * query.limit;

    const [total, rows, allStats, departmentsRaw, rolesRaw] = await Promise.all([
      this.client.conferenceMembership.count({ where }),
      this.client.conferenceMembership.findMany({
        where,
        orderBy,
        skip,
        take: query.limit,
        select: this.staffSelect,
      }),
      this.client.conferenceMembership.findMany({
        where: { conferenceEditionId: editionId, staffProfile: { isNot: null } },
        select: {
          status: true,
          staffProfile: { select: { isActive: true, showOnMobileApp: true } },
        },
      }),
      this.client.staffProfile.findMany({
        where: { conferenceEditionId: editionId, department: { not: null } },
        distinct: ['department'],
        select: { department: true },
        orderBy: { department: 'asc' },
      }),
      this.client.conferenceRole.findMany({
        where: { conferenceEditionId: editionId, isActive: true },
        select: { code: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const summary: StaffSummaryMetrics = {
      total: allStats.length,
      active: allStats.filter((s) => s.status === 'ACTIVE' && s.staffProfile?.isActive).length,
      pending: allStats.filter((s) => s.status === 'PENDING').length,
      inactive: allStats.filter((s) => s.status !== 'ACTIVE' && s.status !== 'PENDING' || s.staffProfile?.isActive === false).length,
      visibleOnMobileApp: allStats.filter((s) => s.staffProfile?.showOnMobileApp).length,
      departments: departmentsRaw.map((d) => d.department).filter((d): d is string => Boolean(d)),
      roles: rolesRaw,
    };

    return {
      items: rows.map((row) => this.mapStaffRecord(row)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
      },
      summary,
    };
  }

  async createStaff(
    context: AuthorizationContext,
    input: CreateStaffInput,
  ): Promise<{ staff: StaffDirectoryItem; invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED' }> {
    const editionId = context.conferenceEditionId;
    const emailNormalized = normalizeEmail(input.email);
    const fullName = [input.firstName.trim(), input.lastName?.trim()].filter(Boolean).join(' ');
    const passwordHash =
      input.accountSetupMode === 'PASSWORD' && input.password
        ? await hashPassword(input.password)
        : null;

    const createdMembershipId = await this.client.$transaction(async (tx) => {
      const actor = await resolveAuthorizationContext(tx, context, editionId);
      assertPermissions(actor, ['staff.create']);
      if (input.accountSetupMode === 'INVITATION') {
        assertPermissions(actor, ['invitation.create']);
      }

      // Check existing user by normalizedEmail
      const existingUser = await tx.user.findUnique({
        where: { normalizedEmail: emailNormalized },
        select: { id: true, passwordHash: true, status: true },
      });

      if (existingUser) {
        const existingMembership = await tx.conferenceMembership.findUnique({
          where: { userId_conferenceEditionId: { userId: existingUser.id, conferenceEditionId: editionId } },
          select: { id: true, staffProfile: { select: { id: true } } },
        });
        if (existingMembership) {
          throw new AppError(
            existingMembership.staffProfile
              ? 'A staff member with this email already exists in this conference edition.'
              : 'This email already belongs to a member in this conference edition.',
            409,
            'STAFF_EMAIL_ALREADY_EXISTS',
          );
        }
        // Reject cross-account takeover via password/invite if user already has another conference account
        throw new AppError(
          'This email belongs to an existing platform account and cannot be overwritten from staff creation.',
          409,
          'ACCOUNT_LINK_REQUIRED',
        );
      }

      // Determine target role (default minimal STAFF role; never copies admin permissions)
      let targetRole: { id: string; code: string; name: string; permissionCodes: string[] };
      if (input.roleCode && input.roleCode.trim().toUpperCase() !== 'STAFF') {
        const roleRow = await tx.conferenceRole.findFirst({
          where: { conferenceEditionId: editionId, code: input.roleCode.trim() },
          select: {
            id: true,
            code: true,
            name: true,
            isActive: true,
            rolePermissions: {
              where: { conferenceEditionId: editionId },
              select: { permission: { select: { code: true } } },
            },
          },
        });
        if (!roleRow) {
          throw new AppError('Selected role was not found in this conference edition.', 400, 'INVALID_ROLE_SELECTION');
        }
        if (!roleRow.isActive) {
          throw new AppError('Selected role is inactive and cannot be assigned.', 400, 'INACTIVE_ROLE_ASSIGNMENT_PROHIBITED');
        }
        const rolePermissionCodes = roleRow.rolePermissions.map((rp) => rp.permission.code);
        const actorPerms = new Set(actor.permissionCodes);
        if (!rolePermissionCodes.every((code) => actorPerms.has(code))) {
          throw new AppError(
            'Privilege escalation denied: you cannot assign a role with permissions you do not hold.',
            403,
            'PRIVILEGE_ESCALATION_DENIED',
          );
        }
        targetRole = {
          id: roleRow.id,
          code: roleRow.code,
          name: roleRow.name,
          permissionCodes: rolePermissionCodes,
        };
      } else {
        targetRole = await this.ensureBaseStaffRole(tx, editionId);
      }

      // Registration ID: explicit or securely auto-generated
      const registrationId = input.registrationId
        ? input.registrationId.trim()
        : await this.generateUniqueStaffId(tx, editionId);

      const regConflict = await tx.conferenceMembership.findUnique({
        where: { registrationId_conferenceEditionId: { registrationId, conferenceEditionId: editionId } },
        select: { id: true },
      });
      if (regConflict) {
        throw new AppError('That staff registration ID is already used in this conference edition.', 409, 'REGISTRATION_ID_CONFLICT');
      }

      // Determine next displayOrder if omitted
      let displayOrder = input.displayOrder;
      if (displayOrder === undefined) {
        const agg = await tx.staffProfile.aggregate({
          where: { conferenceEditionId: editionId },
          _max: { displayOrder: true },
        });
        displayOrder = (agg._max.displayOrder ?? -1) + 1;
      }

      const isPasswordMode = input.accountSetupMode === 'PASSWORD';
      const now = new Date();
      const user = await tx.user.create({
        data: {
          email: input.email.trim(),
          normalizedEmail: emailNormalized,
          name: fullName,
          phone: input.phone ?? null,
          passwordHash,
          status: isPasswordMode ? 'ACTIVE' : 'PENDING',
          emailVerifiedAt: isPasswordMode ? now : null,
        },
        select: { id: true },
      });

      const membership = await tx.conferenceMembership.create({
        data: {
          userId: user.id,
          conferenceEditionId: editionId,
          registrationId,
          membershipType: 'STAFF',
          status: isPasswordMode ? 'ACTIVE' : 'PENDING',
          joinedAt: isPasswordMode ? now : null,
        },
        select: { id: true },
      });

      await tx.staffProfile.create({
        data: {
          membershipId: membership.id,
          conferenceEditionId: editionId,
          firstName: input.firstName.trim(),
          lastName: input.lastName ?? null,
          designation: input.designation ?? null,
          department: input.department ?? null,
          staffTier: input.staffTier,
          displayOrder,
          linkedinUrl: input.linkedinUrl ?? null,
          academicProfileUrl: input.academicProfileUrl ?? null,
          googleScholarUrl: input.googleScholarUrl ?? null,
          showOnMobileApp: input.showOnMobileApp,
          isActive: true,
        },
      });

      await tx.membershipRole.create({
        data: {
          membershipId: membership.id,
          conferenceRoleId: targetRole.id,
          conferenceEditionId: editionId,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: actor.organizationId,
          conferenceEditionId: editionId,
          actorUserId: actor.userId,
          action: 'staff.created',
          entityType: 'StaffProfile',
          entityId: membership.id,
          metadata: {
            targetMembershipId: membership.id,
            targetUserId: user.id,
            email: input.email.trim(),
            registrationId,
            staffTier: input.staffTier,
            roleCode: targetRole.code,
            accountSetupMode: input.accountSetupMode,
            showOnMobileApp: input.showOnMobileApp,
          },
        },
      });

      return membership.id;
    });

    let invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED' = 'NOT_REQUIRED';
    if (input.accountSetupMode === 'INVITATION') {
      try {
        await this.invitations.issueOrResend(
          { userId: context.userId, sessionId: context.sessionId },
          createdMembershipId,
        );
        invitationDeliveryStatus = 'SENT';
      } catch {
        invitationDeliveryStatus = 'FAILED';
      }
    }

    const row = await this.client.conferenceMembership.findFirstOrThrow({
      where: { id: createdMembershipId, conferenceEditionId: editionId },
      select: this.staffSelect,
    });

    return {
      staff: this.mapStaffRecord(row),
      invitationDeliveryStatus,
    };
  }

  async getStaffDetail(context: AuthorizationContext, membershipId: string) {
    const editionId = context.conferenceEditionId;
    const row = await this.client.conferenceMembership.findFirst({
      where: { id: membershipId, conferenceEditionId: editionId, staffProfile: { isNot: null } },
      select: this.staffSelect,
    });
    if (!row || !row.staffProfile) throw staffNotFound();

    const auditLogs = await this.client.auditLog.findMany({
      where: {
        conferenceEditionId: editionId,
        OR: [
          { entityId: membershipId },
          { metadata: { path: ['targetMembershipId'], equals: membershipId } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        metadata: true,
        createdAt: true,
        actorUser: { select: { id: true, name: true, email: true } },
      },
    });

    return {
      staff: this.mapStaffRecord(row),
      auditLogs,
    };
  }

  async updateStaff(
    context: AuthorizationContext,
    membershipId: string,
    input: UpdateStaffInput,
  ): Promise<StaffDirectoryItem> {
    const editionId = context.conferenceEditionId;

    await this.client.$transaction(async (tx) => {
      const actor = await resolveAuthorizationContext(tx, context, editionId);
      assertPermissions(actor, ['staff.update']);

      const existing = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: editionId, staffProfile: { isNot: null } },
        select: {
          id: true,
          userId: true,
          staffProfile: {
            select: {
              firstName: true,
              lastName: true,
              designation: true,
              department: true,
              staffTier: true,
              displayOrder: true,
              linkedinUrl: true,
              academicProfileUrl: true,
              googleScholarUrl: true,
              showOnMobileApp: true,
              version: true,
            },
          },
          membershipRoles: {
            where: { conferenceEditionId: editionId },
            select: { conferenceRole: { select: { id: true, code: true } } },
          },
        },
      });
      if (!existing || !existing.staffProfile) throw staffNotFound();

      if (input.expectedVersion !== undefined && existing.staffProfile.version !== input.expectedVersion) {
        throw new AppError(
          'This staff profile was updated by another administrator. Refresh and retry.',
          409,
          'CONCURRENT_MODIFICATION',
        );
      }

      const nextFirstName = input.firstName !== undefined ? input.firstName.trim() : existing.staffProfile.firstName;
      const nextLastName = input.lastName !== undefined ? input.lastName : existing.staffProfile.lastName;
      const nextFullName = [nextFirstName, nextLastName].filter(Boolean).join(' ').trim();

      if (input.firstName !== undefined || input.lastName !== undefined || input.phone !== undefined) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            ...(input.firstName !== undefined || input.lastName !== undefined ? { name: nextFullName } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
          },
        });
      }

      await tx.staffProfile.update({
        where: { membershipId },
        data: {
          firstName: nextFirstName,
          ...(input.lastName !== undefined ? { lastName: input.lastName } : {}),
          ...(input.designation !== undefined ? { designation: input.designation } : {}),
          ...(input.department !== undefined ? { department: input.department } : {}),
          ...(input.staffTier !== undefined ? { staffTier: input.staffTier } : {}),
          ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
          ...(input.linkedinUrl !== undefined ? { linkedinUrl: input.linkedinUrl } : {}),
          ...(input.academicProfileUrl !== undefined ? { academicProfileUrl: input.academicProfileUrl } : {}),
          ...(input.googleScholarUrl !== undefined ? { googleScholarUrl: input.googleScholarUrl } : {}),
          ...(input.showOnMobileApp !== undefined ? { showOnMobileApp: input.showOnMobileApp } : {}),
          version: { increment: 1 },
        },
      });

      let roleChanged: { from: string[]; to: string } | undefined;
      if (input.roleCode !== undefined) {
        const currentRoleCodes = existing.membershipRoles.map((mr) => mr.conferenceRole.code);
        const requestedCode = input.roleCode.trim();
        if (currentRoleCodes.length !== 1 || currentRoleCodes[0] !== requestedCode) {
          if (actor.membershipId === membershipId) {
            throw new AppError('Administrators cannot change their own assigned role.', 400, 'SELF_MODIFICATION_PROHIBITED');
          }
          const targetRole = await tx.conferenceRole.findFirst({
            where: { conferenceEditionId: editionId, code: requestedCode },
            select: {
              id: true,
              code: true,
              isActive: true,
              rolePermissions: {
                where: { conferenceEditionId: editionId },
                select: { permission: { select: { code: true } } },
              },
            },
          });
          if (!targetRole) {
            throw new AppError('Selected role was not found in this conference edition.', 400, 'INVALID_ROLE_SELECTION');
          }
          if (!targetRole.isActive) {
            throw new AppError('Selected role is inactive and cannot be assigned.', 400, 'INACTIVE_ROLE_ASSIGNMENT_PROHIBITED');
          }
          const actorPerms = new Set(actor.permissionCodes);
          if (!targetRole.rolePermissions.every((rp) => actorPerms.has(rp.permission.code))) {
            throw new AppError(
              'Privilege escalation denied: cannot assign a role beyond your own permissions.',
              403,
              'PRIVILEGE_ESCALATION_DENIED',
            );
          }
          if (currentRoleCodes.includes('ADMINISTRATOR') && targetRole.code !== 'ADMINISTRATOR') {
            await assertNotLastAdministrator(tx, editionId, membershipId);
          }

          await tx.membershipRole.deleteMany({
            where: { membershipId, conferenceEditionId: editionId },
          });
          await tx.membershipRole.create({
            data: {
              membershipId,
              conferenceRoleId: targetRole.id,
              conferenceEditionId: editionId,
            },
          });
          await tx.conferenceMembership.update({
            where: { id: membershipId },
            data: { permissionsVersion: { increment: 1 } },
          });
          roleChanged = { from: currentRoleCodes, to: targetRole.code };
        }
      }

      await tx.auditLog.create({
        data: {
          organizationId: actor.organizationId,
          conferenceEditionId: editionId,
          actorUserId: actor.userId,
          action: 'staff.updated',
          entityType: 'StaffProfile',
          entityId: membershipId,
          metadata: {
            targetMembershipId: membershipId,
            targetUserId: existing.userId,
            updatedFields: Object.keys(input).filter((k) => k !== 'expectedVersion'),
            ...(roleChanged ? { roleChanged } : {}),
          },
        },
      });
    });

    const refreshed = await this.client.conferenceMembership.findFirstOrThrow({
      where: { id: membershipId, conferenceEditionId: editionId },
      select: this.staffSelect,
    });
    return this.mapStaffRecord(refreshed);
  }

  async updateStaffStatus(
    context: AuthorizationContext,
    membershipId: string,
    input: UpdateStaffStatusInput,
  ): Promise<StaffDirectoryItem> {
    const editionId = context.conferenceEditionId;

    await this.client.$transaction(async (tx) => {
      const actor = await resolveAuthorizationContext(tx, context, editionId);
      assertPermissions(actor, ['staff.status.manage']);

      if (actor.membershipId === membershipId) {
        throw new AppError('Administrators cannot deactivate or reactivate their own account.', 400, 'SELF_MODIFICATION_PROHIBITED');
      }

      const target = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: editionId, staffProfile: { isNot: null } },
        select: {
          id: true,
          userId: true,
          status: true,
          staffProfile: { select: { isActive: true, version: true } },
          membershipRoles: {
            where: { conferenceEditionId: editionId },
            select: { conferenceRole: { select: { code: true } } },
          },
        },
      });
      if (!target || !target.staffProfile) throw staffNotFound();

      if (input.expectedVersion !== undefined && target.staffProfile.version !== input.expectedVersion) {
        throw new AppError(
          'This staff profile was updated by another administrator. Refresh and retry.',
          409,
          'CONCURRENT_MODIFICATION',
        );
      }

      if (!input.isActive && target.membershipRoles.some((mr) => mr.conferenceRole.code === 'ADMINISTRATOR')) {
        await assertNotLastAdministrator(tx, editionId, membershipId);
      }

      const now = new Date();
      await tx.staffProfile.update({
        where: { membershipId },
        data: {
          isActive: input.isActive,
          version: { increment: 1 },
        },
      });

      await tx.conferenceMembership.update({
        where: { id: membershipId },
        data: {
          status: input.isActive ? 'ACTIVE' : 'SUSPENDED',
          ...(input.isActive ? { joinedAt: now } : {}),
        },
      });

      if (!input.isActive) {
        // Immediately revoke active sessions when deactivated so stale tokens cannot continue.
        await tx.userSession.updateMany({
          where: { userId: target.userId, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: actor.organizationId,
          conferenceEditionId: editionId,
          actorUserId: actor.userId,
          action: input.isActive ? 'staff.activated' : 'staff.deactivated',
          entityType: 'StaffProfile',
          entityId: membershipId,
          metadata: {
            targetMembershipId: membershipId,
            targetUserId: target.userId,
            reason: input.reason,
          },
        },
      });
    });

    const refreshed = await this.client.conferenceMembership.findFirstOrThrow({
      where: { id: membershipId, conferenceEditionId: editionId },
      select: this.staffSelect,
    });
    return this.mapStaffRecord(refreshed);
  }

  async deleteStaff(
    context: AuthorizationContext,
    membershipId: string,
    reason?: string,
  ): Promise<{ deleted: true; membershipId: string }> {
    const editionId = context.conferenceEditionId;

    return this.client.$transaction(async (tx) => {
      const actor = await resolveAuthorizationContext(tx, context, editionId);
      assertPermissions(actor, ['staff.delete']);

      if (actor.membershipId === membershipId) {
        throw new AppError('Administrators cannot delete their own staff account.', 400, 'SELF_MODIFICATION_PROHIBITED');
      }

      const target = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: editionId, staffProfile: { isNot: null } },
        select: {
          id: true,
          userId: true,
          registrationId: true,
          user: { select: { email: true, _count: { select: { auditLogs: true, memberships: true } } } },
          membershipRoles: {
            where: { conferenceEditionId: editionId },
            select: { conferenceRole: { select: { code: true } } },
          },
          _count: {
            select: {
              authoredAnnouncements: true,
              createdInvitations: true,
              assignedTickets: true,
              participantTickets: true,
              assignedShiftAssignments: true,
              verifiedVolunteerAttendances: true,
              grantedPermissionOverrides: true,
              eventAttendances: true,
              sessionAttendances: true,
            },
          },
        },
      });
      if (!target) throw staffNotFound();

      if (target.membershipRoles.some((mr) => mr.conferenceRole.code === 'ADMINISTRATOR')) {
        await assertNotLastAdministrator(tx, editionId, membershipId);
      }

      const hasHistory =
        target.user._count.auditLogs > 0 ||
        Object.values(target._count).some((count) => count > 0);

      if (hasHistory) {
        throw new AppError(
          'Cannot delete staff member with existing operational or audit history. Deactivate this staff member instead.',
          409,
          'STAFF_HAS_HISTORICAL_RECORDS',
        );
      }

      await tx.invitation.deleteMany({ where: { conferenceMembershipId: membershipId, conferenceEditionId: editionId } });
      await tx.staffProfile.delete({ where: { membershipId } });
      await tx.conferenceMembership.delete({ where: { id: membershipId } });

      if (target.user._count.memberships <= 1) {
        await tx.userSession.deleteMany({ where: { userId: target.userId } });
        await tx.user.delete({ where: { id: target.userId } });
      }

      await tx.auditLog.create({
        data: {
          organizationId: actor.organizationId,
          conferenceEditionId: editionId,
          actorUserId: actor.userId,
          action: 'staff.deleted',
          entityType: 'StaffProfile',
          entityId: membershipId,
          metadata: {
            targetMembershipId: membershipId,
            targetUserId: target.userId,
            email: target.user.email,
            registrationId: target.registrationId,
            ...(reason ? { reason } : {}),
          },
        },
      });

      return { deleted: true as const, membershipId };
    });
  }

  async reorderStaff(
    context: AuthorizationContext,
    input: ReorderStaffInput,
  ): Promise<{ updatedCount: number }> {
    const editionId = context.conferenceEditionId;

    return this.client.$transaction(async (tx) => {
      const actor = await resolveAuthorizationContext(tx, context, editionId);
      assertPermissions(actor, ['staff.update']);

      const ids = input.items.map((item) => item.membershipId);
      const existing = await tx.staffProfile.findMany({
        where: { conferenceEditionId: editionId, membershipId: { in: ids } },
        select: { membershipId: true },
      });
      if (existing.length !== new Set(ids).size) {
        throw new AppError('One or more staff records were not found in this conference edition.', 404, 'STAFF_NOT_FOUND');
      }

      for (const item of input.items) {
        await tx.staffProfile.update({
          where: { membershipId: item.membershipId },
          data: { displayOrder: item.displayOrder, version: { increment: 1 } },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: actor.organizationId,
          conferenceEditionId: editionId,
          actorUserId: actor.userId,
          action: 'staff.reordered',
          entityType: 'StaffProfile',
          entityId: editionId,
          metadata: {
            count: input.items.length,
            order: input.items,
          },
        },
      });

      return { updatedCount: input.items.length };
    });
  }

  async getStaffPermissions(context: AuthorizationContext, membershipId: string) {
    const editionId = context.conferenceEditionId;

    const [member, edition, roles, dbPermissions, auditLogs] = await Promise.all([
      this.client.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: editionId, staffProfile: { isNot: null } },
        select: this.staffSelect,
      }),
      this.client.conferenceEdition.findUnique({
        where: { id: editionId },
        select: { id: true, name: true, editionCode: true },
      }),
      this.client.conferenceRole.findMany({
        where: { conferenceEditionId: editionId, isActive: true },
        orderBy: { name: 'asc' },
        select: {
          id: true,
          code: true,
          name: true,
          description: true,
          isSystemRole: true,
          rolePermissions: {
            where: { conferenceEditionId: editionId },
            select: { permission: { select: { code: true } } },
          },
        },
      }),
      this.client.permission.findMany({
        orderBy: { code: 'asc' },
        select: { id: true, code: true, description: true },
      }),
      this.client.auditLog.findMany({
        where: {
          conferenceEditionId: editionId,
          action: { in: ['staff.permissions_updated', 'staff.created', 'staff.updated', 'membership.roles_updated', 'permission.overrides_updated'] },
          OR: [
            { entityId: membershipId },
            { metadata: { path: ['targetMembershipId'], equals: membershipId } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: {
          id: true,
          action: true,
          metadata: true,
          createdAt: true,
          actorUser: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    if (!member || !member.staffProfile) throw staffNotFound();

    const mapped = this.mapStaffRecord(member);
    const inheritedPermissions = [
      ...new Set(
        member.membershipRoles
          .filter((mr) => mr.conferenceRole.isActive)
          .flatMap((mr) => mr.conferenceRole.rolePermissions.map((rp) => rp.permission.code)),
      ),
    ].sort();

    const grantedPermissions = member.permissionOverrides
      .filter((o) => o.effect === 'GRANT')
      .map((o) => o.permission.code)
      .sort();

    const deniedPermissions = member.permissionOverrides
      .filter((o) => o.effect === 'DENY')
      .map((o) => o.permission.code)
      .sort();

    const effectiveSet = new Set(inheritedPermissions);
    for (const c of grantedPermissions) effectiveSet.add(c);
    for (const c of deniedPermissions) effectiveSet.delete(c);

    const catalog = buildCategorizedPermissionCatalog(dbPermissions, {
      includeDeprecated: false,
      includeNonAssignable: false,
    });

    return {
      staff: mapped,
      conferenceEdition: edition,
      permissionsVersion: member.permissionsVersion,
      assignedRoleCodes: mapped.roles.map((r) => r.code),
      availableRoles: roles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        isSystemRole: r.isSystemRole,
        permissionCodes: r.rolePermissions.map((rp) => rp.permission.code),
      })),
      inheritedPermissions,
      grantedPermissions,
      deniedPermissions,
      effectivePermissions: [...effectiveSet].sort(),
      categories: catalog.categories,
      actorPermissionCodes: [...context.permissionCodes],
      auditLogs,
    };
  }

  async updateStaffPermissions(
    context: AuthorizationContext,
    membershipId: string,
    input: UpdateStaffPermissionsInput,
  ) {
    const editionId = context.conferenceEditionId;

    await this.client.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${editionId} || ':staff-perms:' || ${membershipId}, 0)) IS NULL`;

      const actor = await resolveAuthorizationContext(tx, context, editionId);
      assertPermissions(actor, ['staff.permissions.manage', 'role.manage'], 'ANY');

      if (actor.membershipId === membershipId) {
        throw new AppError(
          'Administrators cannot modify their own roles or individual permissions.',
          400,
          'SELF_MODIFICATION_PROHIBITED',
        );
      }

      const target = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: editionId, staffProfile: { isNot: null } },
        select: {
          id: true,
          userId: true,
          permissionsVersion: true,
          membershipRoles: {
            where: { conferenceEditionId: editionId },
            select: {
              conferenceRole: { select: { id: true, code: true } },
            },
          },
          permissionOverrides: {
            where: { conferenceEditionId: editionId },
            select: {
              id: true,
              effect: true,
              permissionId: true,
              permission: { select: { code: true } },
            },
          },
        },
      });
      if (!target) throw staffNotFound();

      if (
        input.expectedPermissionsVersion !== undefined &&
        target.permissionsVersion !== input.expectedPermissionsVersion
      ) {
        throw new AppError(
          'Permissions were updated concurrently by another administrator. Reload and review before saving.',
          409,
          'CONCURRENT_MODIFICATION',
        );
      }

      const actorPerms = new Set(actor.permissionCodes);
      const previousRoleCodes = target.membershipRoles.map((mr) => mr.conferenceRole.code);
      let nextRoleCodes = previousRoleCodes;

      if (input.roleCodes !== undefined) {
        const uniqueCodes = [...new Set(input.roleCodes.map((c) => c.trim()))];
        const roles = await tx.conferenceRole.findMany({
          where: { conferenceEditionId: editionId, code: { in: uniqueCodes } },
          select: {
            id: true,
            code: true,
            isActive: true,
            rolePermissions: {
              where: { conferenceEditionId: editionId },
              select: { permission: { select: { code: true } } },
            },
          },
        });
        if (roles.length !== uniqueCodes.length) {
          throw new AppError('One or more selected roles do not exist in this conference edition.', 400, 'INVALID_ROLE_SELECTION');
        }
        if (roles.some((r) => !r.isActive)) {
          throw new AppError('Inactive roles cannot be assigned.', 400, 'INACTIVE_ROLE_ASSIGNMENT_PROHIBITED');
        }

        for (const r of roles) {
          if (!r.rolePermissions.every((rp) => actorPerms.has(rp.permission.code))) {
            throw new AppError(
              `Privilege escalation denied: role "${r.code}" includes permissions you do not hold.`,
              403,
              'PRIVILEGE_ESCALATION_DENIED',
            );
          }
        }

        if (previousRoleCodes.includes('ADMINISTRATOR') && !uniqueCodes.includes('ADMINISTRATOR')) {
          await assertNotLastAdministrator(tx, editionId, membershipId);
        }

        await tx.membershipRole.deleteMany({
          where: { membershipId, conferenceEditionId: editionId },
        });
        await tx.membershipRole.createMany({
          data: roles.map((r) => ({
            membershipId,
            conferenceRoleId: r.id,
            conferenceEditionId: editionId,
          })),
        });
        nextRoleCodes = uniqueCodes;
      }

      const grantsAdded: string[] = [];
      const deniesAdded: string[] = [];
      const overridesReset: string[] = [];

      if (input.overrides.length > 0) {
        const requestedCodes = [...new Set(input.overrides.map((o) => o.permissionCode))];
        const dbPerms = await tx.permission.findMany({
          where: { code: { in: requestedCodes } },
          select: { id: true, code: true },
        });
        const permByCode = new Map(dbPerms.map((p) => [p.code, p]));

        for (const item of input.overrides) {
          const perm = permByCode.get(item.permissionCode);
          if (!perm) {
            throw new AppError(`Unknown permission key: ${item.permissionCode}`, 400, 'INVALID_PERMISSION_CODE');
          }
          const reg = getPermissionMetadata(item.permissionCode);
          if (item.effect === 'GRANT') {
            if (reg && (!reg.assignableToStaff || reg.deprecated)) {
              throw new AppError(
                `Permission "${item.permissionCode}" is deprecated or not assignable to staff.`,
                400,
                'PERMISSION_NOT_ASSIGNABLE',
              );
            }
            if (!actorPerms.has(item.permissionCode)) {
              throw new AppError(
                `Privilege escalation denied: you cannot grant "${item.permissionCode}".`,
                403,
                'PRIVILEGE_ESCALATION_DENIED',
              );
            }
            await tx.membershipPermissionOverride.upsert({
              where: {
                membershipId_permissionId_conferenceEditionId: {
                  membershipId,
                  permissionId: perm.id,
                  conferenceEditionId: editionId,
                },
              },
              update: {
                effect: 'GRANT',
                grantedByMembershipId: actor.membershipId,
                reason: item.reason ?? input.reason ?? null,
                expiresAt: null,
              },
              create: {
                membershipId,
                permissionId: perm.id,
                conferenceEditionId: editionId,
                effect: 'GRANT',
                grantedByMembershipId: actor.membershipId,
                reason: item.reason ?? input.reason ?? null,
              },
            });
            grantsAdded.push(item.permissionCode);
          } else if (item.effect === 'DENY') {
            await tx.membershipPermissionOverride.upsert({
              where: {
                membershipId_permissionId_conferenceEditionId: {
                  membershipId,
                  permissionId: perm.id,
                  conferenceEditionId: editionId,
                },
              },
              update: {
                effect: 'DENY',
                grantedByMembershipId: actor.membershipId,
                reason: item.reason ?? input.reason ?? null,
                expiresAt: null,
              },
              create: {
                membershipId,
                permissionId: perm.id,
                conferenceEditionId: editionId,
                effect: 'DENY',
                grantedByMembershipId: actor.membershipId,
                reason: item.reason ?? input.reason ?? null,
              },
            });
            deniesAdded.push(item.permissionCode);
          } else {
            await tx.membershipPermissionOverride.deleteMany({
              where: {
                membershipId,
                permissionId: perm.id,
                conferenceEditionId: editionId,
              },
            });
            overridesReset.push(item.permissionCode);
          }
        }
      }

      if (
        target.membershipRoles.some((mr) => mr.conferenceRole.code === 'ADMINISTRATOR') &&
        (deniesAdded.includes('role.manage') || deniesAdded.includes('staff.permissions.manage'))
      ) {
        await assertNotLastAdministrator(tx, editionId, membershipId);
      }

      const updatedMembership = await tx.conferenceMembership.update({
        where: { id: membershipId },
        data: { permissionsVersion: { increment: 1 } },
        select: { permissionsVersion: true },
      });

      await tx.auditLog.create({
        data: {
          organizationId: actor.organizationId,
          conferenceEditionId: editionId,
          actorUserId: actor.userId,
          action: 'staff.permissions_updated',
          entityType: 'ConferenceMembership',
          entityId: membershipId,
          metadata: {
            targetMembershipId: membershipId,
            targetUserId: target.userId,
            previousRoleCodes,
            newRoleCodes: nextRoleCodes,
            grantsAdded,
            deniesAdded,
            overridesReset,
            permissionsVersion: updatedMembership.permissionsVersion,
            ...(input.reason ? { reason: input.reason } : {}),
          },
        },
      });
    });

    return this.getStaffPermissions(context, membershipId);
  }
}
