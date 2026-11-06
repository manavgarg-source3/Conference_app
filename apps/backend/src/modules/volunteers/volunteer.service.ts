import type { Prisma, PrismaClient, VolunteerAssignmentStatus, VolunteerDutyPriority, VolunteerShiftAttendanceStatus, VolunteerShiftStatus, VolunteerStatus, VolunteerTeamRole } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { assertPermissions, hasPermissions, type AuthorizationContext } from '../authorization/authorization.service.js';
import type {
  AddTeamMemberInput,
  CreateShiftAssignmentInput,
  CreateVolunteerDutyInput,
  CreateVolunteerProfileInput,
  CreateVolunteerShiftInput,
  CreateVolunteerTeamInput,
  ShiftAttendanceCorrectionInput,
  UpdateVolunteerDutyInput,
  UpdateVolunteerProfileInput,
  UpdateVolunteerShiftInput,
  UpdateVolunteerTeamInput,
  VolunteerQuery,
  VolunteerResponseInput,
} from './volunteer-validation.js';

const notFound = (msg = 'Volunteer record not found in this conference.') => new AppError(msg, 404, 'VOLUNTEER_NOT_FOUND');
const conflict = (code: string, message: string) => new AppError(message, 409, code);
const forbidden = (msg = 'You are not authorized for this volunteer operation.') => new AppError(msg, 403, 'FORBIDDEN');
const badRequest = (msg: string, code = 'VALIDATION_ERROR') => new AppError(msg, 400, code);

export interface VolunteerConflictInfo {
  conflictingShiftId: string;
  conflictingDutyTitle: string;
  startTime: Date;
  endTime: Date;
}

export class VolunteerService {
  constructor(private readonly db: PrismaClient) {}

  private require(ctx: AuthorizationContext, ...permissions: string[]) {
    assertPermissions(ctx, permissions);
  }

  private requireAny(ctx: AuthorizationContext, ...permissions: string[]) {
    if (!hasPermissions(ctx, permissions, 'ANY')) {
      throw forbidden();
    }
  }

  private async audit(
    tx: Prisma.TransactionClient,
    ctx: AuthorizationContext,
    action: string,
    entity: string,
    id: string,
    metadata: Prisma.InputJsonObject = {},
  ) {
    await tx.auditLog.create({
      data: {
        organizationId: ctx.organizationId,
        conferenceEditionId: ctx.conferenceEditionId,
        actorUserId: ctx.userId,
        action: `volunteer.${action}`,
        entityType: entity,
        entityId: id,
        metadata,
      },
    });
  }

  private page(page: number, limit: number, total: number) {
    return { page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  private queryPaging(query: VolunteerQuery) {
    return { skip: (query.page - 1) * query.limit, take: query.limit };
  }

  // --- VOLUNTEER PROFILES ---

  async listVolunteers(ctx: AuthorizationContext, query: VolunteerQuery) {
    this.requireAny(ctx, 'volunteer.read', 'volunteer.manage');
    const editionId = ctx.conferenceEditionId;
    const canManage = hasPermissions(ctx, ['volunteer.manage'], 'ANY');

    const where: Prisma.VolunteerProfileWhereInput = {
      conferenceEditionId: editionId,
      ...(query.status ? { status: query.status as VolunteerStatus } : {}),
      ...(query.teamId ? { teamMemberships: { some: { teamId: query.teamId, isActive: true } } } : {}),
      ...(query.q
        ? {
            OR: [
              { membership: { user: { name: { contains: query.q, mode: 'insensitive' } } } },
              { membership: { user: { email: { contains: query.q, mode: 'insensitive' } } } },
              { membership: { registrationId: { contains: query.q, mode: 'insensitive' } } },
              { skills: { has: query.q } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.db.volunteerProfile.findMany({
        where,
        include: {
          membership: {
            select: {
              id: true,
              registrationId: true,
              user: { select: { id: true, name: true, email: true, phone: true } },
            },
          },
          teamMemberships: {
            where: { isActive: true },
            include: { team: { select: { id: true, name: true, code: true } } },
          },
          _count: {
            select: {
              shiftAssignments: { where: { status: { in: ['ASSIGNED', 'CONFIRMED'] } } },
            },
          },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        ...this.queryPaging(query),
      }),
      this.db.volunteerProfile.count({ where }),
    ]);

    // Mask sensitive emergency contact and admin notes if caller does not have volunteer.manage
    const sanitized = items.map((profile) => ({
      ...profile,
      emergencyContactName: canManage ? profile.emergencyContactName : undefined,
      emergencyContactPhone: canManage ? profile.emergencyContactPhone : undefined,
      adminNotes: canManage ? profile.adminNotes : undefined,
    }));

    return { items: sanitized, pagination: this.page(query.page, query.limit, total) };
  }

  async getVolunteerProfile(ctx: AuthorizationContext, id: string) {
    this.requireAny(ctx, 'volunteer.read', 'volunteer.manage');
    const canManage = hasPermissions(ctx, ['volunteer.manage'], 'ANY');

    const profile = await this.db.volunteerProfile.findFirst({
      where: { id, conferenceEditionId: ctx.conferenceEditionId },
      include: {
        membership: {
          select: {
            id: true,
            registrationId: true,
            user: { select: { id: true, name: true, email: true, phone: true } },
          },
        },
        teamMemberships: {
          include: { team: true },
          orderBy: { joinedAt: 'desc' },
        },
        shiftAssignments: {
          include: {
            shift: {
              include: {
                duty: { select: { id: true, name: true, code: true, priority: true } },
                venue: { select: { id: true, name: true } },
                room: { select: { id: true, name: true } },
              },
            },
            attendance: true,
          },
          orderBy: { shift: { startTime: 'desc' } },
        },
      },
    });

    if (!profile) throw notFound();

    const isSelf = profile.membershipId === ctx.membershipId;
    return {
      ...profile,
      emergencyContactName: canManage || isSelf ? profile.emergencyContactName : undefined,
      emergencyContactPhone: canManage || isSelf ? profile.emergencyContactPhone : undefined,
      adminNotes: canManage ? profile.adminNotes : undefined,
    };
  }

  async listEligibleMembers(ctx: AuthorizationContext, query: { q?: string; page?: number; limit?: number }) {
    this.require(ctx, 'volunteer.manage');
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;

    const where: Prisma.ConferenceMembershipWhereInput = {
      conferenceEditionId: ctx.conferenceEditionId,
      status: 'ACTIVE',
      volunteerProfile: null,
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

    const [items, total] = await Promise.all([
      this.db.conferenceMembership.findMany({
        where,
        select: {
          id: true,
          registrationId: true,
          membershipType: true,
          user: { select: { id: true, name: true, email: true, phone: true } },
        },
        orderBy: { user: { name: 'asc' } },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.db.conferenceMembership.count({ where }),
    ]);

    return { items, pagination: this.page(page, limit, total) };
  }

  async createVolunteerProfile(ctx: AuthorizationContext, input: CreateVolunteerProfileInput) {
    this.require(ctx, 'volunteer.manage');

    const membership = await this.db.conferenceMembership.findFirst({
      where: { id: input.membershipId, conferenceEditionId: ctx.conferenceEditionId },
      include: { volunteerProfile: true },
    });

    if (!membership) throw notFound('Conference membership was not found in this edition.');
    if (membership.status !== 'ACTIVE') {
      throw conflict('MEMBERSHIP_NOT_ACTIVE', 'Only active conference members can be assigned as volunteers.');
    }
    if (membership.volunteerProfile) {
      throw conflict('VOLUNTEER_PROFILE_EXISTS', 'A volunteer profile already exists for this conference member.');
    }

    return this.db.$transaction(async (tx) => {
      const profile = await tx.volunteerProfile.create({
        data: {
          conferenceEditionId: ctx.conferenceEditionId,
          membershipId: input.membershipId,
          status: input.status,
          skills: input.skills,
          languages: input.languages,
          preferredDutyAreas: input.preferredDutyAreas,
          availabilityNotes: input.availabilityNotes ?? null,
          emergencyContactName: input.emergencyContactName ?? null,
          emergencyContactPhone: input.emergencyContactPhone ?? null,
          adminNotes: input.adminNotes ?? null,
        },
        include: {
          membership: {
            select: {
              id: true,
              registrationId: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });

      await this.audit(tx, ctx, 'profile.created', 'VolunteerProfile', profile.id, {
        membershipId: input.membershipId,
        status: input.status,
      });

      return profile;
    });
  }

  async updateVolunteerProfile(ctx: AuthorizationContext, id: string, input: UpdateVolunteerProfileInput) {
    this.require(ctx, 'volunteer.manage');

    const existing = await this.db.volunteerProfile.findFirst({
      where: { id, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!existing) throw notFound();

    return this.db.$transaction(async (tx) => {
      const updated = await tx.volunteerProfile.update({
        where: { id },
        data: {
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.skills !== undefined ? { skills: input.skills } : {}),
          ...(input.languages !== undefined ? { languages: input.languages } : {}),
          ...(input.preferredDutyAreas !== undefined ? { preferredDutyAreas: input.preferredDutyAreas } : {}),
          ...(input.availabilityNotes !== undefined ? { availabilityNotes: input.availabilityNotes ?? null } : {}),
          ...(input.emergencyContactName !== undefined ? { emergencyContactName: input.emergencyContactName ?? null } : {}),
          ...(input.emergencyContactPhone !== undefined ? { emergencyContactPhone: input.emergencyContactPhone ?? null } : {}),
          ...(input.adminNotes !== undefined ? { adminNotes: input.adminNotes ?? null } : {}),
        },
        include: {
          membership: {
            select: {
              id: true,
              registrationId: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });

      await this.audit(tx, ctx, 'profile.updated', 'VolunteerProfile', id, {
        changes: Object.keys(input),
      });

      return updated;
    });
  }

  // --- VOLUNTEER TEAMS ---

  async listTeams(ctx: AuthorizationContext, query: VolunteerQuery) {
    this.requireAny(ctx, 'volunteer.read', 'volunteer.team.manage', 'volunteer.manage');
    const editionId = ctx.conferenceEditionId;

    const where: Prisma.VolunteerTeamWhereInput = {
      conferenceEditionId: editionId,
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { code: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.db.volunteerTeam.findMany({
        where,
        include: {
          coordinator: {
            select: {
              id: true,
              registrationId: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
          _count: {
            select: {
              members: { where: { isActive: true } },
              duties: { where: { isActive: true } },
            },
          },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        ...this.queryPaging(query),
      }),
      this.db.volunteerTeam.count({ where }),
    ]);

    return { items, pagination: this.page(query.page, query.limit, total) };
  }

  async createTeam(ctx: AuthorizationContext, input: CreateVolunteerTeamInput) {
    this.requireAny(ctx, 'volunteer.team.manage', 'volunteer.manage');

    const duplicateCode = await this.db.volunteerTeam.findFirst({
      where: { conferenceEditionId: ctx.conferenceEditionId, code: input.code },
    });
    if (duplicateCode) throw conflict('TEAM_CODE_ALREADY_EXISTS', `A team with code "${input.code}" already exists.`);

    const duplicateName = await this.db.volunteerTeam.findFirst({
      where: { conferenceEditionId: ctx.conferenceEditionId, name: input.name },
    });
    if (duplicateName) throw conflict('TEAM_NAME_ALREADY_EXISTS', `A team with name "${input.name}" already exists.`);

    if (input.coordinatorMembershipId) {
      const coordinator = await this.db.conferenceMembership.findFirst({
        where: { id: input.coordinatorMembershipId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!coordinator) throw notFound('Coordinator membership was not found in this edition.');
    }

    return this.db.$transaction(async (tx) => {
      const team = await tx.volunteerTeam.create({
        data: {
          conferenceEditionId: ctx.conferenceEditionId,
          name: input.name,
          code: input.code,
          description: input.description ?? null,
          coordinatorMembershipId: input.coordinatorMembershipId ?? null,
          isActive: input.isActive,
        },
        include: {
          coordinator: {
            select: {
              id: true,
              registrationId: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });

      await this.audit(tx, ctx, 'team.created', 'VolunteerTeam', team.id, {
        code: team.code,
        name: team.name,
      });

      return team;
    });
  }

  async updateTeam(ctx: AuthorizationContext, id: string, input: UpdateVolunteerTeamInput) {
    this.requireAny(ctx, 'volunteer.team.manage', 'volunteer.manage');

    const existing = await this.db.volunteerTeam.findFirst({
      where: { id, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!existing) throw notFound('Volunteer team not found.');

    if (input.code && input.code !== existing.code) {
      const dup = await this.db.volunteerTeam.findFirst({
        where: { conferenceEditionId: ctx.conferenceEditionId, code: input.code, id: { not: id } },
      });
      if (dup) throw conflict('TEAM_CODE_ALREADY_EXISTS', `A team with code "${input.code}" already exists.`);
    }

    if (input.name && input.name !== existing.name) {
      const dup = await this.db.volunteerTeam.findFirst({
        where: { conferenceEditionId: ctx.conferenceEditionId, name: input.name, id: { not: id } },
      });
      if (dup) throw conflict('TEAM_NAME_ALREADY_EXISTS', `A team with name "${input.name}" already exists.`);
    }

    if (input.coordinatorMembershipId) {
      const coordinator = await this.db.conferenceMembership.findFirst({
        where: { id: input.coordinatorMembershipId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!coordinator) throw notFound('Coordinator membership was not found in this edition.');
    }

    return this.db.$transaction(async (tx) => {
      const updated = await tx.volunteerTeam.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.description !== undefined ? { description: input.description ?? null } : {}),
          ...(input.coordinatorMembershipId !== undefined ? { coordinatorMembershipId: input.coordinatorMembershipId ?? null } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: {
          coordinator: {
            select: {
              id: true,
              registrationId: true,
              user: { select: { id: true, name: true, email: true } },
            },
          },
        },
      });

      await this.audit(tx, ctx, 'team.updated', 'VolunteerTeam', id, {
        changes: Object.keys(input),
      });

      return updated;
    });
  }

  async addTeamMember(ctx: AuthorizationContext, teamId: string, input: AddTeamMemberInput) {
    this.requireAny(ctx, 'volunteer.team.manage', 'volunteer.manage');

    const team = await this.db.volunteerTeam.findFirst({
      where: { id: teamId, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!team) throw notFound('Volunteer team not found.');
    if (!team.isActive) throw conflict('TEAM_INACTIVE', 'Cannot add volunteers to an inactive team.');

    const volunteer = await this.db.volunteerProfile.findFirst({
      where: { id: input.volunteerProfileId, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!volunteer) throw notFound('Volunteer profile not found.');

    return this.db.$transaction(async (tx) => {
      const member = await tx.volunteerTeamMember.upsert({
        where: { teamId_volunteerProfileId: { teamId, volunteerProfileId: input.volunteerProfileId } },
        update: {
          role: input.role,
          isActive: true,
          leftAt: null,
          notes: input.notes ?? null,
        },
        create: {
          teamId,
          volunteerProfileId: input.volunteerProfileId,
          conferenceEditionId: ctx.conferenceEditionId,
          role: input.role,
          isActive: true,
          notes: input.notes ?? null,
        },
        include: {
          volunteer: {
            include: {
              membership: {
                select: {
                  id: true,
                  registrationId: true,
                  user: { select: { id: true, name: true, email: true } },
                },
              },
            },
          },
        },
      });

      await this.audit(tx, ctx, 'team.member_added', 'VolunteerTeamMember', member.id, {
        teamId,
        volunteerProfileId: input.volunteerProfileId,
        role: input.role,
      });

      return member;
    });
  }

  async removeTeamMember(ctx: AuthorizationContext, teamId: string, volunteerProfileId: string) {
    this.requireAny(ctx, 'volunteer.team.manage', 'volunteer.manage');

    const membership = await this.db.volunteerTeamMember.findFirst({
      where: { teamId, volunteerProfileId, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!membership) throw notFound('Volunteer is not an active member of this team.');

    return this.db.$transaction(async (tx) => {
      const updated = await tx.volunteerTeamMember.update({
        where: { id: membership.id },
        data: { isActive: false, leftAt: new Date() },
      });

      await this.audit(tx, ctx, 'team.member_removed', 'VolunteerTeamMember', updated.id, {
        teamId,
        volunteerProfileId,
      });

      return { success: true };
    });
  }

  // --- VOLUNTEER DUTIES ---

  async listDuties(ctx: AuthorizationContext, query: VolunteerQuery) {
    this.requireAny(ctx, 'volunteer.read', 'volunteer.duty.manage', 'volunteer.manage');

    const where: Prisma.VolunteerDutyWhereInput = {
      conferenceEditionId: ctx.conferenceEditionId,
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.teamId ? { teamId: query.teamId } : {}),
      ...(query.venueId ? { venueId: query.venueId } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { code: { contains: query.q, mode: 'insensitive' } },
              { description: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.db.volunteerDuty.findMany({
        where,
        include: {
          team: { select: { id: true, name: true, code: true } },
          venue: { select: { id: true, name: true } },
          room: { select: { id: true, name: true, roomCode: true } },
          _count: { select: { shifts: true } },
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        ...this.queryPaging(query),
      }),
      this.db.volunteerDuty.count({ where }),
    ]);

    return { items, pagination: this.page(query.page, query.limit, total) };
  }

  async createDuty(ctx: AuthorizationContext, input: CreateVolunteerDutyInput) {
    this.requireAny(ctx, 'volunteer.duty.manage', 'volunteer.manage');

    const duplicateCode = await this.db.volunteerDuty.findFirst({
      where: { conferenceEditionId: ctx.conferenceEditionId, code: input.code },
    });
    if (duplicateCode) throw conflict('DUTY_CODE_ALREADY_EXISTS', `A duty with code "${input.code}" already exists.`);

    if (input.teamId) {
      const team = await this.db.volunteerTeam.findFirst({
        where: { id: input.teamId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!team) throw notFound('Referenced team does not exist in this edition.');
    }

    if (input.venueId) {
      const venue = await this.db.venue.findFirst({
        where: { id: input.venueId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!venue) throw notFound('Referenced venue does not exist in this edition.');
    }

    if (input.roomId) {
      const room = await this.db.room.findFirst({
        where: { id: input.roomId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!room) throw notFound('Referenced room does not exist in this edition.');
    }

    return this.db.$transaction(async (tx) => {
      const duty = await tx.volunteerDuty.create({
        data: {
          conferenceEditionId: ctx.conferenceEditionId,
          name: input.name,
          code: input.code,
          description: input.description ?? null,
          teamId: input.teamId ?? null,
          venueId: input.venueId ?? null,
          roomId: input.roomId ?? null,
          requiredSkills: input.requiredSkills,
          requiredVolunteerCount: input.requiredVolunteerCount,
          priority: input.priority,
          isActive: input.isActive,
        },
        include: {
          team: { select: { id: true, name: true, code: true } },
          venue: { select: { id: true, name: true } },
          room: { select: { id: true, name: true } },
        },
      });

      await this.audit(tx, ctx, 'duty.created', 'VolunteerDuty', duty.id, {
        code: duty.code,
        name: duty.name,
      });

      return duty;
    });
  }

  async updateDuty(ctx: AuthorizationContext, id: string, input: UpdateVolunteerDutyInput) {
    this.requireAny(ctx, 'volunteer.duty.manage', 'volunteer.manage');

    const existing = await this.db.volunteerDuty.findFirst({
      where: { id, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!existing) throw notFound('Volunteer duty not found.');

    if (input.code && input.code !== existing.code) {
      const dup = await this.db.volunteerDuty.findFirst({
        where: { conferenceEditionId: ctx.conferenceEditionId, code: input.code, id: { not: id } },
      });
      if (dup) throw conflict('DUTY_CODE_ALREADY_EXISTS', `A duty with code "${input.code}" already exists.`);
    }

    return this.db.$transaction(async (tx) => {
      const updated = await tx.volunteerDuty.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.description !== undefined ? { description: input.description ?? null } : {}),
          ...(input.teamId !== undefined ? { teamId: input.teamId ?? null } : {}),
          ...(input.venueId !== undefined ? { venueId: input.venueId ?? null } : {}),
          ...(input.roomId !== undefined ? { roomId: input.roomId ?? null } : {}),
          ...(input.requiredSkills !== undefined ? { requiredSkills: input.requiredSkills } : {}),
          ...(input.requiredVolunteerCount !== undefined ? { requiredVolunteerCount: input.requiredVolunteerCount } : {}),
          ...(input.priority !== undefined ? { priority: input.priority } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: {
          team: { select: { id: true, name: true, code: true } },
          venue: { select: { id: true, name: true } },
          room: { select: { id: true, name: true } },
        },
      });

      await this.audit(tx, ctx, 'duty.updated', 'VolunteerDuty', id, {
        changes: Object.keys(input),
      });

      return updated;
    });
  }

  // --- VOLUNTEER SHIFTS & SCHEDULING ---

  async listShifts(ctx: AuthorizationContext, query: VolunteerQuery) {
    this.requireAny(ctx, 'volunteer.read', 'volunteer.shift.manage', 'volunteer.manage');

    const where: Prisma.VolunteerShiftWhereInput = {
      conferenceEditionId: ctx.conferenceEditionId,
      ...(query.status ? { status: query.status as VolunteerShiftStatus } : {}),
      ...(query.dutyId ? { dutyId: query.dutyId } : {}),
      ...(query.venueId ? { venueId: query.venueId } : {}),
      ...(query.startDate || query.endDate
        ? {
            startTime: {
              ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
              ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.db.volunteerShift.findMany({
        where,
        include: {
          duty: {
            select: {
              id: true,
              name: true,
              code: true,
              priority: true,
              team: { select: { id: true, name: true, code: true } },
            },
          },
          venue: { select: { id: true, name: true } },
          room: { select: { id: true, name: true, roomCode: true } },
          assignments: {
            where: { status: { in: ['ASSIGNED', 'CONFIRMED'] } },
            include: {
              volunteer: {
                select: {
                  id: true,
                  status: true,
                  membership: {
                    select: {
                      id: true,
                      registrationId: true,
                      user: { select: { id: true, name: true, email: true } },
                    },
                  },
                },
              },
              attendance: { select: { id: true, status: true, checkInTime: true, checkOutTime: true } },
            },
          },
        },
        orderBy: [{ startTime: 'asc' }, { id: 'asc' }],
        ...this.queryPaging(query),
      }),
      this.db.volunteerShift.count({ where }),
    ]);

    return { items, pagination: this.page(query.page, query.limit, total) };
  }

  async createShift(ctx: AuthorizationContext, input: CreateVolunteerShiftInput) {
    this.requireAny(ctx, 'volunteer.shift.manage', 'volunteer.manage');

    const duty = await this.db.volunteerDuty.findFirst({
      where: { id: input.dutyId, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!duty) throw notFound('Referenced duty does not exist in this edition.');
    if (!duty.isActive) throw conflict('DUTY_INACTIVE', 'Cannot schedule shifts for an inactive duty.');

    const start = new Date(input.startTime);
    const end = new Date(input.endTime);
    if (end <= start) throw conflict('INVALID_TIME_RANGE', 'Shift end time must follow start time.');

    const edition = await this.db.conferenceEdition.findUnique({
      where: { id: ctx.conferenceEditionId },
      select: { timezone: true },
    });
    const effectiveTimezone = edition?.timezone ?? input.timezone ?? 'UTC';

    return this.db.$transaction(async (tx) => {
      const shift = await tx.volunteerShift.create({
        data: {
          conferenceEditionId: ctx.conferenceEditionId,
          dutyId: input.dutyId,
          venueId: input.venueId ?? duty.venueId ?? null,
          roomId: input.roomId ?? duty.roomId ?? null,
          locationDetails: input.locationDetails ?? null,
          startTime: start,
          endTime: end,
          timezone: effectiveTimezone,
          requiredVolunteerCount: input.requiredVolunteerCount,
          status: input.status,
          notes: input.notes ?? null,
        },
        include: {
          duty: { select: { id: true, name: true, code: true } },
          venue: { select: { id: true, name: true } },
          room: { select: { id: true, name: true } },
        },
      });

      await this.audit(tx, ctx, 'shift.created', 'VolunteerShift', shift.id, {
        dutyId: shift.dutyId,
        startTime: shift.startTime.toISOString(),
        endTime: shift.endTime.toISOString(),
      });

      return shift;
    });
  }

  async updateShift(ctx: AuthorizationContext, id: string, input: UpdateVolunteerShiftInput) {
    this.requireAny(ctx, 'volunteer.shift.manage', 'volunteer.manage');

    const existing = await this.db.volunteerShift.findFirst({
      where: { id, conferenceEditionId: ctx.conferenceEditionId },
      include: { assignments: { where: { status: { in: ['ASSIGNED', 'CONFIRMED'] } } } },
    });
    if (!existing) throw notFound('Volunteer shift not found.');

    const newStart = input.startTime ? new Date(input.startTime) : existing.startTime;
    const newEnd = input.endTime ? new Date(input.endTime) : existing.endTime;
    if (newEnd <= newStart) throw conflict('INVALID_TIME_RANGE', 'Shift end time must follow start time.');

    return this.db.$transaction(async (tx) => {
      // Lock the shift record to serialize concurrent shift reschedules
      await tx.$queryRaw`SELECT id FROM "VolunteerShift" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      // If times changed, check if assigned volunteers have conflicting shifts during new window
      if (input.startTime || input.endTime) {
        const sortedAssignments = [...existing.assignments].sort((a, b) => a.volunteerProfileId.localeCompare(b.volunteerProfileId));
        for (const assignment of sortedAssignments) {
          // Lock the volunteer profile in deterministic sorted order to prevent lock-inversion deadlocks
          await tx.$queryRaw`SELECT id FROM "VolunteerProfile" WHERE id = ${assignment.volunteerProfileId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

          const conflicting = await this.findConflict(
            tx,
            ctx.conferenceEditionId,
            assignment.volunteerProfileId,
            newStart,
            newEnd,
            id,
          );
          if (conflicting) {
            throw conflict(
              'VOLUNTEER_SCHEDULE_CONFLICT',
              `Cannot reschedule: assigned volunteer already has an overlapping shift "${conflicting.conflictingDutyTitle}".`,
            );
          }
        }
      }

      const updated = await tx.volunteerShift.update({
        where: { id },
        data: {
          ...(input.dutyId !== undefined ? { dutyId: input.dutyId } : {}),
          ...(input.venueId !== undefined ? { venueId: input.venueId ?? null } : {}),
          ...(input.roomId !== undefined ? { roomId: input.roomId ?? null } : {}),
          ...(input.locationDetails !== undefined ? { locationDetails: input.locationDetails ?? null } : {}),
          ...(input.startTime !== undefined ? { startTime: newStart } : {}),
          ...(input.endTime !== undefined ? { endTime: newEnd } : {}),
          ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
          ...(input.requiredVolunteerCount !== undefined ? { requiredVolunteerCount: input.requiredVolunteerCount } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.notes !== undefined ? { notes: input.notes ?? null } : {}),
        },
        include: {
          duty: { select: { id: true, name: true, code: true } },
          venue: { select: { id: true, name: true } },
          room: { select: { id: true, name: true } },
        },
      });

      await this.audit(tx, ctx, 'shift.updated', 'VolunteerShift', id, {
        changes: Object.keys(input),
      });

      return updated;
    });
  }

  // --- VOLUNTEER CONFLICT DETECTION HELPER ---

  private async findConflict(
    tx: Prisma.TransactionClient,
    conferenceEditionId: string,
    volunteerProfileId: string,
    startTime: Date,
    endTime: Date,
    excludeShiftId?: string,
  ): Promise<VolunteerConflictInfo | null> {
    const overlapping = await tx.volunteerShiftAssignment.findFirst({
      where: {
        conferenceEditionId,
        volunteerProfileId,
        status: { in: ['ASSIGNED', 'CONFIRMED'] },
        ...(excludeShiftId ? { shiftId: { not: excludeShiftId } } : {}),
        shift: {
          status: { not: 'CANCELLED' },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
      },
      include: {
        shift: {
          include: {
            duty: { select: { name: true } },
          },
        },
      },
    });

    if (!overlapping) return null;
    return {
      conflictingShiftId: overlapping.shiftId,
      conflictingDutyTitle: overlapping.shift.duty.name,
      startTime: overlapping.shift.startTime,
      endTime: overlapping.shift.endTime,
    };
  }

  // --- VOLUNTEER ASSIGNMENTS ---

  async assignVolunteerToShift(ctx: AuthorizationContext, shiftId: string, input: CreateShiftAssignmentInput) {
    this.requireAny(ctx, 'volunteer.assignment.manage', 'volunteer.manage');

    // Elevate authorization: overriding staffing capacity requires volunteer.manage
    if (input.overrideCapacity) {
      this.require(ctx, 'volunteer.manage');
      if (!input.overrideReason || input.overrideReason.trim().length === 0) {
        throw badRequest('An override reason is required when overriding staffing capacity.');
      }
    }

    return this.db.$transaction(async (tx) => {
      // 1. Lock shift row to serialize concurrent capacity allocation
      await tx.$queryRaw`SELECT id FROM "VolunteerShift" WHERE id = ${shiftId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      // 2. Lock volunteer profile row to serialize concurrent shift assignments for the same volunteer
      await tx.$queryRaw`SELECT id FROM "VolunteerProfile" WHERE id = ${input.volunteerProfileId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      const shift = await tx.volunteerShift.findFirst({
        where: { id: shiftId, conferenceEditionId: ctx.conferenceEditionId },
        include: {
          duty: true,
          assignments: { where: { status: { in: ['ASSIGNED', 'CONFIRMED'] } } },
        },
      });
      if (!shift) throw notFound('Volunteer shift not found.');
      if (shift.status === 'CANCELLED') throw conflict('SHIFT_CANCELLED', 'Cannot assign volunteers to a cancelled shift.');

      const volunteer = await tx.volunteerProfile.findFirst({
        where: { id: input.volunteerProfileId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!volunteer) throw notFound('Volunteer profile not found.');
      if (volunteer.status !== 'ACTIVE') {
        throw conflict('VOLUNTEER_NOT_ACTIVE', 'Only active volunteers can be assigned to shifts.');
      }

      // Check if already assigned
      const alreadyAssigned = shift.assignments.find((a) => a.volunteerProfileId === input.volunteerProfileId);
      if (alreadyAssigned) {
        throw conflict('VOLUNTEER_ALREADY_ASSIGNED', 'Volunteer is already assigned to this shift.');
      }

      // Detect schedule overlap
      const conflicting = await this.findConflict(
        tx,
        ctx.conferenceEditionId,
        input.volunteerProfileId,
        shift.startTime,
        shift.endTime,
        shift.id,
      );
      if (conflicting) {
        throw conflict(
          'VOLUNTEER_SCHEDULE_CONFLICT',
          `Volunteer has a schedule conflict with shift "${conflicting.conflictingDutyTitle}" (${conflicting.startTime.toISOString()} - ${conflicting.endTime.toISOString()}).`,
        );
      }

      // Capacity check
      const currentActiveCount = shift.assignments.length;
      if (currentActiveCount >= shift.requiredVolunteerCount && !input.overrideCapacity) {
        throw conflict(
          'SHIFT_CAPACITY_EXCEEDED',
          `Shift is at capacity (${currentActiveCount}/${shift.requiredVolunteerCount}). Provide overrideCapacity: true to override.`,
        );
      }

      const assignment = await tx.volunteerShiftAssignment.create({
        data: {
          conferenceEditionId: ctx.conferenceEditionId,
          shiftId,
          volunteerProfileId: input.volunteerProfileId,
          status: 'ASSIGNED',
          assignedById: ctx.membershipId,
          isCapacityOverride: input.overrideCapacity,
          notes: input.notes ?? null,
        },
        include: {
          volunteer: {
            include: {
              membership: {
                select: {
                  id: true,
                  registrationId: true,
                  user: { select: { id: true, name: true, email: true } },
                },
              },
            },
          },
          shift: {
            include: {
              duty: { select: { id: true, name: true, code: true } },
            },
          },
        },
      });

      await this.audit(tx, ctx, 'assignment.created', 'VolunteerShiftAssignment', assignment.id, {
        shiftId,
        volunteerProfileId: input.volunteerProfileId,
        isCapacityOverride: input.overrideCapacity,
        ...(input.overrideCapacity
          ? {
              overrideReason: input.overrideReason!.trim(),
              configuredCapacity: shift.requiredVolunteerCount,
              resultingStaffingCount: currentActiveCount + 1,
              operatorMembershipId: ctx.membershipId,
            }
          : {}),
      });

      return assignment;
    });
  }

  async cancelAssignment(ctx: AuthorizationContext, shiftId: string, assignmentId: string) {
    this.requireAny(ctx, 'volunteer.assignment.manage', 'volunteer.manage');

    const assignment = await this.db.volunteerShiftAssignment.findFirst({
      where: { id: assignmentId, shiftId, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!assignment) throw notFound('Shift assignment not found.');

    return this.db.$transaction(async (tx) => {
      // Lock shift and assignment
      await tx.$queryRaw`SELECT id FROM "VolunteerShift" WHERE id = ${shiftId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "VolunteerShiftAssignment" WHERE id = ${assignmentId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      const updated = await tx.volunteerShiftAssignment.update({
        where: { id: assignmentId },
        data: { status: 'CANCELLED' },
      });

      await this.audit(tx, ctx, 'assignment.cancelled', 'VolunteerShiftAssignment', assignmentId, {
        shiftId,
        volunteerProfileId: assignment.volunteerProfileId,
        operatorMembershipId: ctx.membershipId,
      });

      return updated;
    });
  }

  // --- VOLUNTEER SELF-SERVICE ---

  async getSelfVolunteerData(ctx: AuthorizationContext) {
    this.requireAny(ctx, 'volunteer.schedule.read', 'volunteer.task.read', 'volunteer.read', 'volunteer.manage');

    const profile = await this.db.volunteerProfile.findFirst({
      where: { membershipId: ctx.membershipId, conferenceEditionId: ctx.conferenceEditionId },
      include: {
        teamMemberships: {
          where: { isActive: true },
          include: { team: true },
        },
        shiftAssignments: {
          where: { status: { in: ['ASSIGNED', 'CONFIRMED'] } },
          include: {
            shift: {
              include: {
                duty: { select: { id: true, name: true, code: true, priority: true } },
                venue: { select: { id: true, name: true, address: true } },
                room: { select: { id: true, name: true, floorNumber: true } },
              },
            },
            attendance: true,
          },
          orderBy: { shift: { startTime: 'asc' } },
        },
      },
    });

    if (!profile) {
      return {
        isVolunteer: false,
        profile: null,
        teams: [],
        assignments: [],
      };
    }

    return {
      isVolunteer: true,
      profile: {
        id: profile.id,
        status: profile.status,
        skills: profile.skills,
        languages: profile.languages,
        preferredDutyAreas: profile.preferredDutyAreas,
        availabilityNotes: profile.availabilityNotes,
      },
      teams: profile.teamMemberships.map((m) => ({
        id: m.team.id,
        name: m.team.name,
        code: m.team.code,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
      assignments: profile.shiftAssignments.map((a) => ({
        id: a.id,
        status: a.status,
        assignedAt: a.assignedAt,
        confirmedAt: a.confirmedAt,
        declinedAt: a.declinedAt,
        shift: {
          id: a.shift.id,
          dutyName: a.shift.duty.name,
          priority: a.shift.duty.priority,
          startTime: a.shift.startTime,
          endTime: a.shift.endTime,
          timezone: a.shift.timezone,
          locationDetails: a.shift.locationDetails,
          venueName: a.shift.venue?.name,
          roomName: a.shift.room?.name,
        },
        attendance: a.attendance ? {
          status: a.attendance.status,
          checkInTime: a.attendance.checkInTime,
          checkOutTime: a.attendance.checkOutTime,
        } : null,
      })),
    };
  }

  async respondToAssignment(ctx: AuthorizationContext, assignmentId: string, input: VolunteerResponseInput) {
    this.requireAny(ctx, 'volunteer.assignment.respond', 'volunteer.task.read', 'volunteer.manage');

    const assignment = await this.db.volunteerShiftAssignment.findFirst({
      where: { id: assignmentId, conferenceEditionId: ctx.conferenceEditionId },
      include: { volunteer: true },
    });
    if (!assignment) throw notFound('Shift assignment not found.');

    const canManage = hasPermissions(ctx, ['volunteer.manage'], 'ANY');
    if (assignment.volunteer.membershipId !== ctx.membershipId && !canManage) {
      throw forbidden('You can only confirm or decline your own volunteer shift assignments.');
    }

    return this.db.$transaction(async (tx) => {
      const updated = await tx.volunteerShiftAssignment.update({
        where: { id: assignmentId },
        data: {
          status: input.status,
          ...(input.status === 'CONFIRMED' ? { confirmedAt: new Date() } : {}),
          ...(input.status === 'DECLINED' ? { declinedAt: new Date(), declineReason: input.reason ?? null } : {}),
        },
      });

      await this.audit(tx, ctx, 'assignment.responded', 'VolunteerShiftAssignment', assignmentId, {
        status: input.status,
        reason: input.reason ?? null,
      });

      return updated;
    });
  }

  // --- VOLUNTEER SHIFT ATTENDANCE ---

  async listShiftAttendances(ctx: AuthorizationContext, shiftId: string) {
    this.requireAny(ctx, 'volunteer.attendance.manage', 'volunteer.manage');

    return this.db.volunteerShiftAttendance.findMany({
      where: { shiftId, conferenceEditionId: ctx.conferenceEditionId },
      include: {
        volunteer: {
          include: {
            membership: {
              select: {
                id: true,
                registrationId: true,
                user: { select: { id: true, name: true, email: true } },
              },
            },
          },
        },
        verifiedBy: {
          select: {
            id: true,
            registrationId: true,
            user: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { checkInTime: 'asc' },
    });
  }

  async checkInVolunteer(
    ctx: AuthorizationContext,
    shiftId: string,
    assignmentId: string,
    input: { checkInMethod?: 'MANUAL' | 'QR_SCAN'; notes?: string | null },
  ) {
    this.requireAny(ctx, 'volunteer.attendance.manage', 'volunteer.manage');

    const assignment = await this.db.volunteerShiftAssignment.findFirst({
      where: { id: assignmentId, shiftId, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!assignment) throw notFound('Shift assignment not found.');

    // Cancelled or declined assignments cannot create attendance records
    if (assignment.status === 'CANCELLED' || assignment.status === 'DECLINED') {
      throw conflict('ASSIGNMENT_INACTIVE', 'Cannot record attendance for a cancelled or declined assignment.');
    }

    return this.db.$transaction(async (tx) => {
      // Lock assignment row to prevent concurrent duplicate check-in
      await tx.$queryRaw`SELECT id FROM "VolunteerShiftAssignment" WHERE id = ${assignmentId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      const existing = await tx.volunteerShiftAttendance.findUnique({
        where: { shiftAssignmentId: assignmentId },
      });

      if (existing) {
        if (existing.checkOutTime) {
          throw conflict('ALREADY_CHECKED_OUT', 'Volunteer has already completed and checked out of this shift.');
        }
        throw conflict('ALREADY_CHECKED_IN', 'Volunteer has already checked in for this shift.');
      }

      const attendance = await tx.volunteerShiftAttendance.create({
        data: {
          conferenceEditionId: ctx.conferenceEditionId,
          shiftAssignmentId: assignmentId,
          shiftId,
          volunteerProfileId: assignment.volunteerProfileId,
          status: 'PRESENT',
          checkInTime: new Date(),
          checkInMethod: input.checkInMethod ?? 'MANUAL',
          verifiedById: ctx.membershipId,
          notes: input.notes ?? null,
        },
      });

      await this.audit(tx, ctx, 'attendance.checkin', 'VolunteerShiftAttendance', attendance.id, {
        shiftId,
        assignmentId,
        checkInMethod: input.checkInMethod ?? 'MANUAL',
        operatorMembershipId: ctx.membershipId,
      });

      return attendance;
    });
  }

  async checkOutVolunteer(ctx: AuthorizationContext, shiftId: string, assignmentId: string) {
    this.requireAny(ctx, 'volunteer.attendance.manage', 'volunteer.manage');

    return this.db.$transaction(async (tx) => {
      // 1. Lock assignment row first to prevent concurrent check-in/check-out races
      await tx.$queryRaw`SELECT id FROM "VolunteerShiftAssignment" WHERE id = ${assignmentId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      const attendance = await tx.volunteerShiftAttendance.findFirst({
        where: { shiftAssignmentId: assignmentId, shiftId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!attendance) throw notFound('No check-in record found for this assignment.');
      if (attendance.checkOutTime) {
        throw conflict('ALREADY_CHECKED_OUT', 'Volunteer has already checked out of this shift.');
      }

      // 2. Lock attendance row for checkout completion
      await tx.$queryRaw`SELECT id FROM "VolunteerShiftAttendance" WHERE id = ${attendance.id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      const updated = await tx.volunteerShiftAttendance.update({
        where: { id: attendance.id },
        data: {
          checkOutTime: new Date(),
          verifiedById: ctx.membershipId,
        },
      });

      await this.audit(tx, ctx, 'attendance.checkout', 'VolunteerShiftAttendance', attendance.id, {
        shiftId,
        assignmentId,
        operatorMembershipId: ctx.membershipId,
      });

      return updated;
    });
  }

  async correctAttendance(ctx: AuthorizationContext, attendanceId: string, input: ShiftAttendanceCorrectionInput) {
    this.requireAny(ctx, 'volunteer.attendance.manage', 'volunteer.manage');

    const attendance = await this.db.volunteerShiftAttendance.findFirst({
      where: { id: attendanceId, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!attendance) throw notFound('Volunteer shift attendance record not found.');

    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "VolunteerShiftAttendance" WHERE id = ${attendanceId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;

      const updated = await tx.volunteerShiftAttendance.update({
        where: { id: attendanceId },
        data: {
          status: input.status,
          correctionReason: input.correctionReason,
          verifiedById: ctx.membershipId,
          notes: input.notes ?? null,
        },
      });

      await this.audit(tx, ctx, 'attendance.corrected', 'VolunteerShiftAttendance', attendanceId, {
        previousStatus: attendance.status,
        newStatus: input.status,
        correctionReason: input.correctionReason,
        operatorMembershipId: ctx.membershipId,
      });

      return updated;
    });
  }

  // --- OPERATIONS DASHBOARD ---

  async dashboard(ctx: AuthorizationContext) {
    this.requireAny(ctx, 'volunteer.read', 'volunteer.manage');
    const editionId = ctx.conferenceEditionId;
    const now = new Date();

    const [
      totalVolunteers,
      activeVolunteers,
      teams,
      upcomingShifts,
      assignmentsByStatus,
      attendanceByStatus,
      shifts,
    ] = await Promise.all([
      this.db.volunteerProfile.count({ where: { conferenceEditionId: editionId } }),
      this.db.volunteerProfile.count({ where: { conferenceEditionId: editionId, status: 'ACTIVE' } }),
      this.db.volunteerTeam.findMany({
        where: { conferenceEditionId: editionId, isActive: true },
        select: {
          id: true,
          name: true,
          code: true,
          _count: { select: { members: { where: { isActive: true } } } },
        },
      }),
      this.db.volunteerShift.findMany({
        where: { conferenceEditionId: editionId, startTime: { gte: now } },
        include: {
          duty: { select: { name: true, priority: true } },
          venue: { select: { name: true } },
          room: { select: { name: true } },
          _count: { select: { assignments: { where: { status: { in: ['ASSIGNED', 'CONFIRMED'] } } } } },
        },
        orderBy: { startTime: 'asc' },
        take: 10,
      }),
      this.db.volunteerShiftAssignment.groupBy({
        by: ['status'],
        where: { conferenceEditionId: editionId },
        _count: { _all: true },
      }),
      this.db.volunteerShiftAttendance.groupBy({
        by: ['status'],
        where: { conferenceEditionId: editionId },
        _count: { _all: true },
      }),
      this.db.volunteerShift.findMany({
        where: { conferenceEditionId: editionId },
        select: {
          requiredVolunteerCount: true,
          _count: { select: { assignments: { where: { status: { in: ['ASSIGNED', 'CONFIRMED'] } } } } },
        },
      }),
    ]);

    const assignmentCounts = Object.fromEntries(assignmentsByStatus.map((g) => [g.status, g._count._all]));
    const attendanceCounts = Object.fromEntries(attendanceByStatus.map((g) => [g.status, g._count._all]));
    const unfilledCount = shifts.filter((s) => s._count.assignments < s.requiredVolunteerCount).length;

    return {
      totalVolunteers,
      activeVolunteers,
      unfilledDuties: unfilledCount,
      confirmedAssignments: assignmentCounts.CONFIRMED ?? 0,
      pendingConfirmations: assignmentCounts.ASSIGNED ?? 0,
      attendanceStats: {
        present: attendanceCounts.PRESENT ?? 0,
        late: attendanceCounts.LATE ?? 0,
        absent: attendanceCounts.ABSENT ?? 0,
        excused: attendanceCounts.EXCUSED ?? 0,
      },
      teamDistribution: teams.map((t) => ({
        id: t.id,
        name: t.name,
        code: t.code,
        memberCount: t._count.members,
      })),
      upcomingShifts: upcomingShifts.map((s) => ({
        id: s.id,
        dutyName: s.duty.name,
        priority: s.duty.priority,
        venueName: s.venue?.name,
        roomName: s.room?.name,
        startTime: s.startTime,
        endTime: s.endTime,
        requiredCount: s.requiredVolunteerCount,
        assignedCount: s._count.assignments,
      })),
    };
  }

  // --- REPORTS ---

  async reports(ctx: AuthorizationContext, query: VolunteerQuery) {
    this.requireAny(ctx, 'volunteer.report.read', 'volunteer.manage');
    const editionId = ctx.conferenceEditionId;

    const where: Prisma.VolunteerShiftAssignmentWhereInput = {
      conferenceEditionId: editionId,
      ...(query.status ? { status: query.status as VolunteerAssignmentStatus } : {}),
      ...(query.startDate || query.endDate
        ? {
            shift: {
              startTime: {
                ...(query.startDate ? { gte: new Date(query.startDate) } : {}),
                ...(query.endDate ? { lte: new Date(query.endDate) } : {}),
              },
            },
          }
        : {}),
    };

    const [assignments, total] = await Promise.all([
      this.db.volunteerShiftAssignment.findMany({
        where,
        include: {
          volunteer: {
            include: {
              membership: {
                select: {
                  registrationId: true,
                  user: { select: { name: true, email: true } },
                },
              },
            },
          },
          shift: {
            include: {
              duty: { select: { name: true, code: true } },
              venue: { select: { name: true } },
              room: { select: { name: true } },
            },
          },
          attendance: true,
        },
        orderBy: [{ shift: { startTime: 'desc' } }, { id: 'asc' }],
        ...this.queryPaging(query),
      }),
      this.db.volunteerShiftAssignment.count({ where }),
    ]);

    const rows = assignments.map((a) => ({
      assignmentId: a.id,
      volunteerName: a.volunteer.membership.user.name,
      volunteerEmail: a.volunteer.membership.user.email,
      registrationId: a.volunteer.membership.registrationId,
      dutyName: a.shift.duty.name,
      venue: a.shift.venue?.name ?? 'Main Venue',
      room: a.shift.room?.name ?? '-',
      shiftStart: a.shift.startTime.toISOString(),
      shiftEnd: a.shift.endTime.toISOString(),
      assignmentStatus: a.status,
      attendanceStatus: a.attendance?.status ?? 'UNRECORDED',
      checkInTime: a.attendance?.checkInTime?.toISOString() ?? '-',
      checkOutTime: a.attendance?.checkOutTime?.toISOString() ?? '-',
    }));

    return {
      rows,
      pagination: this.page(query.page, query.limit, total),
    };
  }
}

