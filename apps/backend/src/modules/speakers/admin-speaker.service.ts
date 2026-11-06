import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient, SpeakerStatus } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { normalizeEmail } from '../../common/utils/email.js';
import { assertPermissions, hasPermissions, resolveAuthorizationContext, type AuthorizationContext } from '../authorization/authorization.service.js';
import type { InvitationService } from '../invitations/invitation.service.js';
import type {
  ParsedCreateSpeakerFromMember,
  ParsedInviteExternalSpeaker,
  ParsedSpeakerDirectoryQuery,
  ParsedTransitionSpeakerStatus,
  ParsedUpdateSpeakerProfile,
} from './speaker-validation.js';

export const VALID_SPEAKER_TRANSITIONS: Record<SpeakerStatus, readonly SpeakerStatus[]> = {
  DRAFT: ['INVITED', 'CONFIRMED', 'WITHDRAWN'],
  INVITED: ['CONFIRMED', 'DECLINED', 'WITHDRAWN'],
  CONFIRMED: ['WITHDRAWN'],
  DECLINED: ['INVITED', 'WITHDRAWN'],
  WITHDRAWN: ['DRAFT', 'INVITED'],
};

const forbidden = () => new AppError('You are not authorized to perform this action', 403, 'FORBIDDEN');
const accountLinkRequired = () => new AppError(
  'This email cannot be used for a new speaker record until secure account linking is available.',
  409,
  'ACCOUNT_LINK_REQUIRED',
);
const speakerConflict = () => new AppError('This member is already registered as a speaker in this conference.', 409, 'SPEAKER_ALREADY_EXISTS');
const memberAlreadyExists = () => new AppError('This user is already a member of this conference. Assign a speaker profile to their existing membership instead.', 409, 'MEMBER_ALREADY_EXISTS');
const externalSpeakerConflict = () => new AppError('An external speaker record conflicts with an existing account or registration.', 409, 'EXTERNAL_SPEAKER_CONFLICT');
const isUniqueConstraintError = (error: unknown): error is { code: string; meta?: { target?: unknown } } =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
const uniqueConstraintTarget = (error: { meta?: { target?: unknown } }) => {
  const target = error.meta?.target;
  return (Array.isArray(target) ? target.join('_') : String(target ?? '')).toLowerCase();
};
const canViewInternalNotes = (context: AuthorizationContext) =>
  hasPermissions(context, ['speaker.update', 'speaker.status.manage', 'speaker.manage'], 'ANY');

export interface SpeakerRecord {
  id: string;
  membershipId: string;
  conferenceEditionId: string;
  displayName: string | null;
  name: string;
  email: string;
  registrationId: string;
  membershipStatus: string;
  bio: string | null;
  designation: string | null;
  affiliation: string | null;
  department: string | null;
  country: string | null;
  expertise: string[];
  websiteUrl: string | null;
  photoUrl: string | null;
  status: SpeakerStatus;
  internalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpeakerDirectoryPage {
  speakers: SpeakerRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface EligibleMemberRecord {
  membershipId: string;
  userId: string;
  name: string;
  email: string;
  registrationId: string;
  membershipStatus: string;
  affiliation: string | null;
  designation: string | null;
}

export interface CreatedExternalSpeaker {
  speakerId: string;
  membershipId: string;
  userId: string;
  registrationId: string;
  name: string;
  email: string;
  status: SpeakerStatus;
  invitationDeliveryStatus: 'SENT' | 'FAILED';
}

export class AdminSpeakerService {
  constructor(
    private readonly client: PrismaClient,
    private readonly invitations: InvitationService,
  ) {}

  async list(context: AuthorizationContext, query: ParsedSpeakerDirectoryQuery): Promise<SpeakerDirectoryPage> {
    assertPermissions(context, ['speaker.read', 'speaker.manage'], 'ANY');
    const mayViewNotes = canViewInternalNotes(context);

    const where: Prisma.SpeakerProfileWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.country ? { country: { equals: query.country, mode: 'insensitive' } } : {}),
      ...(query.search ? {
        OR: [
          { displayName: { contains: query.search, mode: 'insensitive' } },
          { affiliation: { contains: query.search, mode: 'insensitive' } },
          { designation: { contains: query.search, mode: 'insensitive' } },
          { membership: { user: { name: { contains: query.search, mode: 'insensitive' } } } },
          { membership: { user: { normalizedEmail: { contains: query.search.toLowerCase() } } } },
          { membership: { registrationId: { contains: query.search, mode: 'insensitive' } } },
          { expertise: { has: query.search } },
        ],
      } : {}),
    };

    let orderBy: Prisma.SpeakerProfileOrderByWithRelationInput;
    switch (query.sortBy) {
      case 'displayName':
        orderBy = { displayName: query.sortOrder };
        break;
      case 'name':
        orderBy = { membership: { user: { name: query.sortOrder } } };
        break;
      case 'status':
        orderBy = { status: query.sortOrder };
        break;
      case 'createdAt':
      default:
        orderBy = { createdAt: query.sortOrder };
        break;
    }

    const [total, records] = await Promise.all([
      this.client.speakerProfile.count({ where }),
      this.client.speakerProfile.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          membership: {
            include: {
              user: {
                select: { id: true, name: true, email: true },
              },
            },
          },
        },
      }),
    ]);

    const speakers: SpeakerRecord[] = records.map((record) => ({
      id: record.id,
      membershipId: record.membershipId,
      conferenceEditionId: record.conferenceEditionId,
      displayName: record.displayName,
      name: record.membership.user.name,
      email: record.membership.user.email,
      registrationId: record.membership.registrationId,
      membershipStatus: record.membership.status,
      bio: record.bio,
      designation: record.designation,
      affiliation: record.affiliation,
      department: record.department,
      country: record.country,
      expertise: record.expertise,
      websiteUrl: record.websiteUrl,
      photoUrl: record.photoUrl,
      status: record.status,
      internalNotes: mayViewNotes ? record.internalNotes : null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    }));

    return {
      speakers,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  async detail(context: AuthorizationContext, speakerId: string): Promise<SpeakerRecord> {
    assertPermissions(context, ['speaker.read', 'speaker.manage'], 'ANY');
    const mayViewNotes = canViewInternalNotes(context);

    const record = await this.client.speakerProfile.findFirst({
      where: {
        id: speakerId,
        conferenceEditionId: context.conferenceEditionId,
      },
      include: {
        membership: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    if (!record) {
      throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
    }

    return {
      id: record.id,
      membershipId: record.membershipId,
      conferenceEditionId: record.conferenceEditionId,
      displayName: record.displayName,
      name: record.membership.user.name,
      email: record.membership.user.email,
      registrationId: record.membership.registrationId,
      membershipStatus: record.membership.status,
      bio: record.bio,
      designation: record.designation,
      affiliation: record.affiliation,
      department: record.department,
      country: record.country,
      expertise: record.expertise,
      websiteUrl: record.websiteUrl,
      photoUrl: record.photoUrl,
      status: record.status,
      internalNotes: mayViewNotes ? record.internalNotes : null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  async eligibleMembers(context: AuthorizationContext, search?: string): Promise<EligibleMemberRecord[]> {
    assertPermissions(context, ['speaker.create', 'speaker.manage'], 'ANY');

    const members = await this.client.conferenceMembership.findMany({
      where: {
        conferenceEditionId: context.conferenceEditionId,
        status: { in: ['ACTIVE', 'PENDING'] },
        speakerProfile: null, // Only members who do NOT yet have a speaker profile
        ...(search ? {
          OR: [
            { user: { name: { contains: search, mode: 'insensitive' } } },
            { user: { normalizedEmail: { contains: search.toLowerCase() } } },
            { registrationId: { contains: search, mode: 'insensitive' } },
          ],
        } : {}),
      },
      take: 20,
      include: {
        user: { select: { id: true, name: true, email: true } },
        participantProfile: { select: { affiliation: true, designation: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return members.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      registrationId: m.registrationId,
      membershipStatus: m.status,
      affiliation: m.participantProfile?.affiliation ?? null,
      designation: m.participantProfile?.designation ?? null,
    }));
  }

  async createFromMember(context: AuthorizationContext, input: ParsedCreateSpeakerFromMember): Promise<SpeakerRecord> {
    try {
      return await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['speaker.create', 'speaker.manage'], 'ANY');
      if (input.status !== 'DRAFT') assertPermissions(authorization, ['speaker.status.manage', 'speaker.manage'], 'ANY');
      if (input.internalNotes !== undefined && !canViewInternalNotes(authorization)) throw forbidden();

      const membership = await tx.conferenceMembership.findFirst({
        where: {
          id: input.membershipId,
          conferenceEditionId: authorization.conferenceEditionId,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
          speakerProfile: { select: { id: true } },
        },
      });

      if (!membership) {
        throw new AppError('Conference membership was not found in this conference.', 404, 'MEMBERSHIP_NOT_FOUND');
      }

      if (membership.speakerProfile) {
        throw speakerConflict();
      }

      const created = await tx.speakerProfile.create({
        data: {
          membershipId: membership.id,
          conferenceEditionId: authorization.conferenceEditionId,
          displayName: input.displayName ?? null,
          bio: input.bio ?? null,
          designation: input.designation ?? null,
          affiliation: input.affiliation ?? null,
          department: input.department ?? null,
          country: input.country ?? null,
          expertise: input.expertise ?? [],
          websiteUrl: input.websiteUrl ?? null,
          photoUrl: input.photoUrl ?? null,
          status: input.status,
          internalNotes: input.internalNotes ?? null,
        },
      });

      const speakerRole = await tx.conferenceRole.findFirst({
        where: { conferenceEditionId: authorization.conferenceEditionId, code: 'SPEAKER', isSystemRole: true },
        select: { id: true },
      });
      if (speakerRole) {
        await tx.membershipRole.upsert({
          where: { membershipId_conferenceRoleId: { membershipId: membership.id, conferenceRoleId: speakerRole.id } },
          update: { conferenceEditionId: authorization.conferenceEditionId },
          create: { membershipId: membership.id, conferenceRoleId: speakerRole.id, conferenceEditionId: authorization.conferenceEditionId },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'speaker.created',
          entityType: 'SpeakerProfile',
          entityId: created.id,
          metadata: {
            membershipId: membership.id,
            userId: membership.user.id,
            status: created.status,
          },
        },
      });

      return {
        id: created.id,
        membershipId: membership.id,
        conferenceEditionId: authorization.conferenceEditionId,
        displayName: created.displayName,
        name: membership.user.name,
        email: membership.user.email,
        registrationId: membership.registrationId,
        membershipStatus: membership.status,
        bio: created.bio,
        designation: created.designation,
        affiliation: created.affiliation,
        department: created.department,
        country: created.country,
        expertise: created.expertise,
        websiteUrl: created.websiteUrl,
        photoUrl: created.photoUrl,
        status: created.status,
        internalNotes: canViewInternalNotes(authorization) ? created.internalNotes : null,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      };
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) throw speakerConflict();
      throw error;
    }
  }

  async inviteExternal(context: AuthorizationContext, input: ParsedInviteExternalSpeaker): Promise<CreatedExternalSpeaker> {
    const normalizedEmail = normalizeEmail(input.email);

    let created: {
      speakerId: string;
      membershipId: string;
      userId: string;
      registrationId: string;
      name: string;
      email: string;
      status: SpeakerStatus;
    };

    try {
      created = await this.client.$transaction(async (tx) => {
        const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
        if ((!hasPermissions(authorization, ['speaker.manage']) && !hasPermissions(authorization, ['speaker.create']))
          || !hasPermissions(authorization, ['invitation.create'])) throw forbidden();
        if (input.internalNotes !== undefined && !canViewInternalNotes(authorization)) throw forbidden();

        // Check if user with this email already exists in this conference edition
        const existingMember = await tx.conferenceMembership.findFirst({
          where: {
            conferenceEditionId: authorization.conferenceEditionId,
            user: { normalizedEmail },
          },
          include: { speakerProfile: { select: { id: true } } },
        });

        if (existingMember) {
          if (existingMember.speakerProfile) throw speakerConflict();
          throw memberAlreadyExists();
        }

        // Check if user exists globally across the platform (account link required)
        const globalUser = await tx.user.findUnique({
          where: { normalizedEmail },
          select: { id: true },
        });
        if (globalUser) {
          throw accountLinkRequired();
        }

        // Generate registrationId if not provided
        const registrationId = input.registrationId ?? `SPK-${randomUUID().replaceAll('-', '').slice(0, 10).toUpperCase()}`;

        // Ensure registrationId uniqueness in edition
        const existingReg = await tx.conferenceMembership.findUnique({
          where: { registrationId_conferenceEditionId: { registrationId, conferenceEditionId: authorization.conferenceEditionId } },
          select: { id: true },
        });
        if (existingReg) {
          throw new AppError('Registration ID conflict for external speaker.', 409, 'REGISTRATION_ID_CONFLICT');
        }

        // Create User (PENDING)
        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            normalizedEmail,
            name: input.name,
            ...(input.phone ? { phone: input.phone } : {}),
            status: 'PENDING',
            passwordHash: null,
            emailVerifiedAt: null,
          },
        });

        // Create ConferenceMembership
        const membership = await tx.conferenceMembership.create({
          data: {
            userId: user.id,
            conferenceEditionId: authorization.conferenceEditionId,
            registrationId,
            membershipType: 'SPEAKER',
            status: 'PENDING',
          },
        });

        // Assign default PARTICIPANT role (which includes speaker.read and platform access)
        const participantRole = await tx.conferenceRole.findFirst({
          where: { conferenceEditionId: authorization.conferenceEditionId, code: 'PARTICIPANT', isSystemRole: true },
          select: { id: true },
        });
        if (participantRole) {
          await tx.membershipRole.create({
            data: {
              membershipId: membership.id,
              conferenceRoleId: participantRole.id,
              conferenceEditionId: authorization.conferenceEditionId,
            },
          });
        }

        const speakerRole = await tx.conferenceRole.findFirst({
          where: { conferenceEditionId: authorization.conferenceEditionId, code: 'SPEAKER', isSystemRole: true },
          select: { id: true },
        });
        if (speakerRole) {
          await tx.membershipRole.create({
            data: {
              membershipId: membership.id,
              conferenceRoleId: speakerRole.id,
              conferenceEditionId: authorization.conferenceEditionId,
            },
          });
        }

        // Create SpeakerProfile with status INVITED
        const speakerProfile = await tx.speakerProfile.create({
          data: {
            membershipId: membership.id,
            conferenceEditionId: authorization.conferenceEditionId,
            displayName: input.displayName ?? null,
            bio: input.bio ?? null,
            designation: input.designation ?? null,
            affiliation: input.affiliation ?? null,
            department: input.department ?? null,
            country: input.country ?? null,
            expertise: input.expertise ?? [],
            websiteUrl: input.websiteUrl ?? null,
            photoUrl: input.photoUrl ?? null,
            status: 'INVITED',
            internalNotes: input.internalNotes ?? null,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: authorization.organizationId,
            conferenceEditionId: authorization.conferenceEditionId,
            actorUserId: authorization.userId,
            action: 'speaker.external_invited',
            entityType: 'SpeakerProfile',
            entityId: speakerProfile.id,
            metadata: {
              membershipId: membership.id,
              userId: user.id,
              registrationId,
            },
          },
        });

        return {
          speakerId: speakerProfile.id,
          membershipId: membership.id,
          userId: user.id,
          registrationId,
          name: user.name,
          email: user.email,
          status: speakerProfile.status,
        };
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (isUniqueConstraintError(error)) {
        const target = uniqueConstraintTarget(error);
        if (target.includes('normalizedemail') || target.includes('user')) throw accountLinkRequired();
        if (target.includes('registrationid')) {
          throw new AppError('Registration ID conflict for external speaker.', 409, 'REGISTRATION_ID_CONFLICT');
        }
        throw externalSpeakerConflict();
      }
      throw error;
    }

    // Issue activation invitation
    let invitationDeliveryStatus: 'SENT' | 'FAILED' = 'SENT';
    try {
      await this.invitations.issueOrResend(
        { userId: context.userId, sessionId: context.sessionId },
        created.membershipId,
      );
    } catch {
      invitationDeliveryStatus = 'FAILED';
      await this.client.auditLog.create({
        data: {
          organizationId: context.organizationId,
          conferenceEditionId: context.conferenceEditionId,
          actorUserId: context.userId,
          action: 'speaker.invitation_failed',
          entityType: 'SpeakerProfile',
          entityId: created.speakerId,
          metadata: { membershipId: created.membershipId },
        },
      });
    }

    return {
      ...created,
      invitationDeliveryStatus,
    };
  }

  async resendInvitation(context: AuthorizationContext, speakerId: string): Promise<{ status: 'SENT'; expiresAt: Date }> {
    const authorization = await resolveAuthorizationContext(this.client, context, context.conferenceEditionId);
    if ((!hasPermissions(authorization, ['speaker.read']) && !hasPermissions(authorization, ['speaker.manage']))
      || !hasPermissions(authorization, ['invitation.create'])) throw forbidden();

    const speaker = await this.client.speakerProfile.findFirst({
      where: { id: speakerId, conferenceEditionId: authorization.conferenceEditionId },
      select: {
        membershipId: true,
        membership: { select: { status: true, user: { select: { status: true, passwordHash: true, emailVerifiedAt: true } } } },
      },
    });
    if (!speaker) throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
    if (speaker.membership.status !== 'PENDING' || speaker.membership.user.status !== 'PENDING'
      || speaker.membership.user.passwordHash !== null || speaker.membership.user.emailVerifiedAt !== null) {
      throw new AppError('An activation invitation is only available for an unactivated speaker account.', 409, 'INVITATION_NOT_AVAILABLE');
    }

    const issued = await this.invitations.issueOrResend(
      { userId: authorization.userId, sessionId: authorization.sessionId },
      speaker.membershipId,
      { minimumIntervalMs: 30_000 },
    );
    return { status: 'SENT', expiresAt: issued.expiresAt };
  }

  async updateProfile(
    context: AuthorizationContext,
    speakerId: string,
    input: ParsedUpdateSpeakerProfile,
  ): Promise<SpeakerRecord> {
    return this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['speaker.update', 'speaker.manage'], 'ANY');

      const existing = await tx.speakerProfile.findFirst({
        where: { id: speakerId, conferenceEditionId: authorization.conferenceEditionId },
        include: {
          membership: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      });

      if (!existing) {
        throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
      }

      const updated = await tx.speakerProfile.update({
        where: { id: existing.id },
        data: {
          ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
          ...(input.bio !== undefined ? { bio: input.bio } : {}),
          ...(input.designation !== undefined ? { designation: input.designation } : {}),
          ...(input.affiliation !== undefined ? { affiliation: input.affiliation } : {}),
          ...(input.department !== undefined ? { department: input.department } : {}),
          ...(input.country !== undefined ? { country: input.country } : {}),
          ...(input.expertise !== undefined ? { expertise: input.expertise } : {}),
          ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
          ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
          ...(input.internalNotes !== undefined ? { internalNotes: input.internalNotes } : {}),
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'speaker.updated',
          entityType: 'SpeakerProfile',
          entityId: updated.id,
          metadata: {
            changedFields: Object.keys(input),
          },
        },
      });

      return {
        id: updated.id,
        membershipId: existing.membershipId,
        conferenceEditionId: authorization.conferenceEditionId,
        displayName: updated.displayName,
        name: existing.membership.user.name,
        email: existing.membership.user.email,
        registrationId: existing.membership.registrationId,
        membershipStatus: existing.membership.status,
        bio: updated.bio,
        designation: updated.designation,
        affiliation: updated.affiliation,
        department: updated.department,
        country: updated.country,
        expertise: updated.expertise,
        websiteUrl: updated.websiteUrl,
        photoUrl: updated.photoUrl,
        status: updated.status,
        internalNotes: updated.internalNotes,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      };
    });
  }

  async transitionStatus(
    context: AuthorizationContext,
    speakerId: string,
    input: ParsedTransitionSpeakerStatus,
  ): Promise<SpeakerRecord> {
    return this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['speaker.status.manage', 'speaker.manage'], 'ANY');
      await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${authorization.conferenceEditionId} || ':programme-schedule', 0)) IS NULL`;

      const existing = await tx.speakerProfile.findFirst({
        where: { id: speakerId, conferenceEditionId: authorization.conferenceEditionId },
        include: {
          membership: {
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      });

      if (!existing) {
        throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
      }

      if (existing.status === input.status) {
        // No change needed
        return {
          id: existing.id,
          membershipId: existing.membershipId,
          conferenceEditionId: authorization.conferenceEditionId,
          displayName: existing.displayName,
          name: existing.membership.user.name,
          email: existing.membership.user.email,
          registrationId: existing.membership.registrationId,
          membershipStatus: existing.membership.status,
          bio: existing.bio,
          designation: existing.designation,
          affiliation: existing.affiliation,
          department: existing.department,
          country: existing.country,
          expertise: existing.expertise,
          websiteUrl: existing.websiteUrl,
          photoUrl: existing.photoUrl,
          status: existing.status,
          internalNotes: existing.internalNotes,
          createdAt: existing.createdAt,
          updatedAt: existing.updatedAt,
        };
      }

      const allowedNext = VALID_SPEAKER_TRANSITIONS[existing.status];
      if (!allowedNext.includes(input.status)) {
        throw new AppError(
          `Cannot transition speaker status from ${existing.status} to ${input.status}. Valid target states: ${allowedNext.join(', ')}`,
          400,
          'INVALID_SPEAKER_STATUS_TRANSITION',
        );
      }

      const claimed = await tx.speakerProfile.updateMany({
        where: { id: existing.id, conferenceEditionId: authorization.conferenceEditionId, status: existing.status },
        data: { status: input.status },
      });
      if (claimed.count !== 1) {
        throw new AppError('Speaker status changed while this update was being processed. Reload and try again.', 409, 'SPEAKER_STATUS_CONFLICT');
      }
      const updated = await tx.speakerProfile.findUniqueOrThrow({ where: { id: existing.id } });

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'speaker.status_changed',
          entityType: 'SpeakerProfile',
          entityId: updated.id,
          metadata: {
            previousStatus: existing.status,
            newStatus: input.status,
            reason: input.reason ?? null,
          },
        },
      });

      return {
        id: updated.id,
        membershipId: existing.membershipId,
        conferenceEditionId: authorization.conferenceEditionId,
        displayName: updated.displayName,
        name: existing.membership.user.name,
        email: existing.membership.user.email,
        registrationId: existing.membership.registrationId,
        membershipStatus: existing.membership.status,
        bio: updated.bio,
        designation: updated.designation,
        affiliation: updated.affiliation,
        department: updated.department,
        country: updated.country,
        expertise: updated.expertise,
        websiteUrl: updated.websiteUrl,
        photoUrl: updated.photoUrl,
        status: updated.status,
        internalNotes: updated.internalNotes,
        createdAt: updated.createdAt,
        updatedAt: updated.updatedAt,
      };
    });
  }
}

