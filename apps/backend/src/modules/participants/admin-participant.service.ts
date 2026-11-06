import { createHash } from 'node:crypto';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { normalizeEmail } from '../../common/utils/email.js';
import { assertPermissions, resolveAuthorizationContext, type AuthorizationContext } from '../authorization/authorization.service.js';
import type { InvitationService } from '../invitations/invitation.service.js';
import { createParticipantSchema, updateParticipantProfileSchema, type ParsedCreateParticipant, type ParsedParticipantProfileUpdate } from './participant-validation.js';

export interface CreateParticipantInput {
  name: string;
  email: string;
  phone?: string | undefined;
  registrationId: string;
  affiliation?: string | undefined;
  designation?: string | undefined;
  department?: string | undefined;
  country?: string | undefined;
  participantCategory: string;
}

export interface CreatedParticipant {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  participantCategory: string;
  membershipStatus: 'PENDING';
  invitationDeliveryStatus: 'SENT' | 'FAILED';
}

export interface ParticipantDirectoryFilters {
  page: number;
  limit: number;
  search?: string | undefined;
  category?: string | undefined;
  membershipStatus?: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | undefined;
  accountStatus?: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | undefined;
  activationStatus?: 'ACTIVATED' | 'PENDING' | undefined;
  registeredFrom?: string | undefined;
  registeredTo?: string | undefined;
  sortBy: 'createdAt' | 'name' | 'registrationId';
  sortOrder: 'asc' | 'desc';
}

export interface ParticipantDirectoryRecord {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  affiliation: string | null;
  designation: string | null;
  department: string | null;
  country: string | null;
  participantCategory: string | null;
  membershipStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  accountStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  activationStatus: 'ACTIVATED' | 'PENDING';
  createdAt: Date;
}

export interface ParticipantInvitationDetails {
  status: 'PENDING' | 'SENT' | 'FAILED' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;
  expiresAt: Date | null;
  lastDeliveryStatus: 'SENT' | 'FAILED' | 'PENDING' | null;
}

export interface ParticipantDetailRecord extends ParticipantDirectoryRecord {
  invitation: ParticipantInvitationDetails;
}

export interface ParticipantImportRowResult {
  rowNumber: number;
  status: 'IMPORTED' | 'DUPLICATE' | 'INVALID' | 'FAILED';
  registrationId?: string;
  membershipId?: string;
  errorCode?: string;
  errorFields?: string[];
  invitationDeliveryStatus?: 'PENDING' | 'SENT' | 'FAILED';
}

export interface ParticipantImportReport {
  idempotencyKey: string;
  status: 'PROCESSING' | 'COMPLETE';
  totalRows: number;
  successfulRecords: number;
  failedRows: number;
  duplicateRows: number;
  invalidRows: number;
  invitationDeliveryFailures: number;
  rows: ParticipantImportRowResult[];
}

interface ValidatedImportRow {
  rowNumber: number;
  input: ParsedCreateParticipant | null;
  duplicateCode?: string;
  errorFields?: string[];
}

const toJsonInput = (value: unknown): Prisma.InputJsonValue => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

export interface ParticipantDirectoryPage {
  participants: ParticipantDirectoryRecord[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const accountLinkRequired = () => new AppError(
  'This email cannot be used for a new participant record until secure account linking is available.',
  409,
  'ACCOUNT_LINK_REQUIRED',
);
const registrationConflict = () => new AppError('That registration ID is already used in this conference.', 409, 'REGISTRATION_ID_CONFLICT');

function uniqueConstraintTarget(error: unknown): string {
  if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'P2002') return '';
  const meta = 'meta' in error && error.meta && typeof error.meta === 'object' ? error.meta : undefined;
  const target = meta && 'target' in meta ? meta.target : undefined;
  return Array.isArray(target) ? target.join(' ').toLowerCase() : typeof target === 'string' ? target.toLowerCase() : '';
}

export class AdminParticipantService {
  constructor(private readonly client: PrismaClient, private readonly invitations: InvitationService) {}

  async create(context: AuthorizationContext, input: CreateParticipantInput): Promise<CreatedParticipant> {
    let created: Omit<CreatedParticipant, 'invitationDeliveryStatus'>;
    try {
      created = await this.client.$transaction(async (tx) => {
        const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
        assertPermissions(authorization, ['participant.create', 'invitation.create']);
        return this.createWithinTransaction(tx, authorization, input);
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      const target = uniqueConstraintTarget(error);
      if (target.includes('normalizedemail') || target.includes('normalized_email')) throw accountLinkRequired();
      if (target.includes('registrationid') || target.includes('registration_id')) throw registrationConflict();
      if (target) throw new AppError('A participant with these details already exists.', 409, 'PARTICIPANT_CONFLICT');
      throw error;
    }

    let invitationDeliveryStatus: CreatedParticipant['invitationDeliveryStatus'] = 'SENT';
    try {
      await this.invitations.issueOrResend({ userId: context.userId, sessionId: context.sessionId }, created.membershipId);
    } catch (error) {
      invitationDeliveryStatus = 'FAILED';
      const reason = error instanceof AppError && error.code === 'INVITATION_DELIVERY_FAILED'
        ? 'delivery_failed'
        : 'issuance_failed';
      await this.client.auditLog.create({
        data: {
          organizationId: context.organizationId,
          conferenceEditionId: context.conferenceEditionId,
          actorUserId: context.userId,
          action: 'participant.invitation_failed',
          entityType: 'ConferenceMembership',
          entityId: created.membershipId,
          metadata: { reason },
        },
      });
    }
    return { ...created, invitationDeliveryStatus };
  }

  private async createWithinTransaction(
    tx: Prisma.TransactionClient,
    authorization: AuthorizationContext,
    input: CreateParticipantInput,
  ): Promise<Omit<CreatedParticipant, 'invitationDeliveryStatus'>> {
    const normalizedEmail = normalizeEmail(input.email);
    if (await tx.user.findUnique({ where: { normalizedEmail }, select: { id: true } })) throw accountLinkRequired();
    if (await tx.conferenceMembership.findUnique({
      where: { registrationId_conferenceEditionId: { registrationId: input.registrationId, conferenceEditionId: authorization.conferenceEditionId } },
      select: { id: true },
    })) throw registrationConflict();

    const participantRole = await tx.conferenceRole.findFirst({
      where: { conferenceEditionId: authorization.conferenceEditionId, code: 'PARTICIPANT', isSystemRole: true },
      select: { id: true },
    });
    if (!participantRole) throw new AppError('Participant role is not configured for this conference.', 500, 'PARTICIPANT_ROLE_UNAVAILABLE');

    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        normalizedEmail,
        name: input.name,
        ...(input.phone === undefined ? {} : { phone: input.phone }),
        status: 'PENDING',
        passwordHash: null,
        emailVerifiedAt: null,
      },
      select: { id: true, name: true, email: true },
    });
    const membership = await tx.conferenceMembership.create({
      data: {
        userId: user.id,
        conferenceEditionId: authorization.conferenceEditionId,
        registrationId: input.registrationId,
        membershipType: 'PARTICIPANT',
        status: 'PENDING',
      },
      select: { id: true, registrationId: true },
    });
    await tx.participantProfile.create({
      data: {
        membershipId: membership.id,
        participantCategory: input.participantCategory,
        ...(input.affiliation === undefined ? {} : { affiliation: input.affiliation }),
        ...(input.designation === undefined ? {} : { designation: input.designation }),
        ...(input.department === undefined ? {} : { department: input.department }),
        ...(input.country === undefined ? {} : { country: input.country }),
      },
    });
    await tx.membershipRole.create({
      data: { membershipId: membership.id, conferenceRoleId: participantRole.id, conferenceEditionId: authorization.conferenceEditionId },
    });
    await tx.auditLog.create({
      data: {
        organizationId: authorization.organizationId,
        conferenceEditionId: authorization.conferenceEditionId,
        actorUserId: authorization.userId,
        action: 'participant.created',
        entityType: 'ConferenceMembership',
        entityId: membership.id,
        metadata: { registrationId: membership.registrationId, participantCategory: input.participantCategory },
      },
    });
    return {
      participantId: user.id,
      membershipId: membership.id,
      registrationId: membership.registrationId,
      name: user.name,
      email: user.email,
      participantCategory: input.participantCategory,
      membershipStatus: 'PENDING',
    };
  }

  async list(context: AuthorizationContext, filters: ParticipantDirectoryFilters): Promise<ParticipantDirectoryPage> {
    const clauses: Prisma.ConferenceMembershipWhereInput[] = [];
    if (filters.category !== undefined) {
      clauses.push({ participantProfile: { is: { participantCategory: filters.category } } });
    }
    if (filters.accountStatus !== undefined) {
      clauses.push({ user: { is: { status: filters.accountStatus } } });
    }
    if (filters.activationStatus !== undefined) {
      clauses.push({ user: { is: { emailVerifiedAt: filters.activationStatus === 'ACTIVATED' ? { not: null } : null } } });
    }
    if (filters.registeredFrom !== undefined || filters.registeredTo !== undefined) {
      const createdAt: Prisma.DateTimeFilter = {};
      if (filters.registeredFrom !== undefined) createdAt.gte = new Date(`${filters.registeredFrom}T00:00:00.000Z`);
      if (filters.registeredTo !== undefined) createdAt.lte = new Date(`${filters.registeredTo}T23:59:59.999Z`);
      clauses.push({ createdAt });
    }
    if (filters.search !== undefined) {
      const search = this.escapeLikePattern(filters.search);
      clauses.push({
        OR: [
          { registrationId: { contains: search, mode: 'insensitive' } },
          { user: { is: { name: { contains: search, mode: 'insensitive' } } } },
          { user: { is: { normalizedEmail: { contains: search, mode: 'insensitive' } } } },
        ],
      });
    }
    const where: Prisma.ConferenceMembershipWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      participantProfile: { isNot: null },
      ...(filters.membershipStatus === undefined ? {} : { status: filters.membershipStatus }),
      ...(clauses.length === 0 ? {} : { AND: clauses }),
    };
    const direction = filters.sortOrder;
    const orderBy: Prisma.ConferenceMembershipOrderByWithRelationInput[] = filters.sortBy === 'name'
      ? [{ user: { name: direction } }, { id: 'asc' }]
      : filters.sortBy === 'registrationId'
        ? [{ registrationId: direction }, { id: 'asc' }]
        : [{ createdAt: direction }, { id: 'asc' }];
    const skip = (filters.page - 1) * filters.limit;
    const [total, rows] = await Promise.all([
      this.client.conferenceMembership.count({ where }),
      this.client.conferenceMembership.findMany({
        where,
        orderBy,
        skip,
        take: filters.limit,
        select: {
          id: true,
          registrationId: true,
          status: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, status: true, emailVerifiedAt: true } },
          participantProfile: { select: { affiliation: true, designation: true, department: true, country: true, participantCategory: true } },
        },
      }),
    ]);
    return {
      participants: rows.map((row) => this.directoryRecord(row)),
      pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) },
    };
  }

  async detail(context: AuthorizationContext, membershipId: string): Promise<ParticipantDetailRecord> {
    const row = await this.client.conferenceMembership.findFirst({
      where: { id: membershipId, conferenceEditionId: context.conferenceEditionId, participantProfile: { isNot: null } },
      select: {
        id: true,
        registrationId: true,
        status: true,
        createdAt: true,
        invitations: { orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true } },
        user: { select: { id: true, name: true, email: true, status: true, emailVerifiedAt: true } },
        participantProfile: { select: { affiliation: true, designation: true, department: true, country: true, participantCategory: true } },
      },
    });
    if (!row) throw new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND');
    const invitation = row.invitations[0];
    const delivery = invitation ? await this.client.auditLog.findFirst({
      where: { entityType: 'Invitation', entityId: invitation.id, action: { in: ['invitation.delivery_succeeded', 'invitation.delivery_failed'] } },
      orderBy: { createdAt: 'desc' },
      select: { action: true },
    }) : null;
    const now = new Date();
    const invitationStatus = !invitation ? null
      : invitation.acceptedAt ? 'ACCEPTED'
        : delivery?.action === 'invitation.delivery_failed' ? 'FAILED'
          : invitation.revokedAt ? 'REVOKED'
            : invitation.expiresAt <= now ? 'EXPIRED'
              : delivery?.action === 'invitation.delivery_succeeded' ? 'SENT' : 'PENDING';
    return {
      ...this.directoryRecord(row),
      invitation: {
        status: invitationStatus,
        expiresAt: invitation?.expiresAt ?? null,
        lastDeliveryStatus: !invitation ? null
          : delivery?.action === 'invitation.delivery_failed' ? 'FAILED'
            : delivery?.action === 'invitation.delivery_succeeded' ? 'SENT' : 'PENDING',
      },
    };
  }

  async updateProfile(
    context: AuthorizationContext,
    membershipId: string,
    input: ParsedParticipantProfileUpdate,
  ): Promise<ParticipantDetailRecord> {
    const parsed = updateParticipantProfileSchema.safeParse(input);
    if (!parsed.success) throw new AppError('Participant profile changes are invalid.', 400, 'VALIDATION_ERROR');
    const data: Prisma.ParticipantProfileUpdateInput = {
      ...(parsed.data.affiliation === undefined ? {} : { affiliation: parsed.data.affiliation }),
      ...(parsed.data.designation === undefined ? {} : { designation: parsed.data.designation }),
      ...(parsed.data.department === undefined ? {} : { department: parsed.data.department }),
      ...(parsed.data.country === undefined ? {} : { country: parsed.data.country }),
      ...(parsed.data.participantCategory === undefined ? {} : { participantCategory: parsed.data.participantCategory }),
    };
    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.update']);
      const membership = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: authorization.conferenceEditionId, status: { not: 'CANCELLED' }, participantProfile: { isNot: null } },
        select: { id: true },
      });
      if (!membership) throw new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND');
      await tx.participantProfile.update({ where: { membershipId }, data });
      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant.profile_updated',
          entityType: 'ConferenceMembership',
          entityId: membership.id,
          metadata: { fields: Object.keys(data).sort() },
        },
      });
    });
    return this.detail(context, membershipId);
  }

  async resendInvitation(context: AuthorizationContext, membershipId: string) {
    const authorization = await resolveAuthorizationContext(this.client, context, context.conferenceEditionId);
    assertPermissions(authorization, ['invitation.create']);
    const issued = await this.invitations.issueOrResend(
      { userId: authorization.userId, sessionId: authorization.sessionId },
      membershipId,
      { minimumIntervalMs: 30_000 },
    );
    return { status: 'SENT' as const, expiresAt: issued.expiresAt };
  }

  async revokeMembership(context: AuthorizationContext, membershipId: string, reason: string): Promise<ParticipantDetailRecord> {
    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.revoke']);
      await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${authorization.conferenceEditionId} || ':programme-schedule', 0)) IS NULL`;
      const membership = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: authorization.conferenceEditionId, participantProfile: { isNot: null } },
        select: {
          id: true,
          status: true,
          membershipType: true,
          userId: true,
          membershipRoles: { select: { conferenceRole: { select: { code: true } } } },
          user: { select: { status: true } },
          conferenceEdition: { select: { organizationId: true } },
        },
      });
      if (!membership) throw new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND');
      if (membership.membershipType === 'ADMINISTRATOR'
        || membership.membershipRoles.some(({ conferenceRole }) => conferenceRole.code === 'ADMINISTRATOR')) {
        throw new AppError('Administrator memberships are protected from participant revocation.', 409, 'PROTECTED_MEMBERSHIP');
      }
      if (membership.status === 'CANCELLED') throw new AppError('This membership is already revoked.', 409, 'INVALID_MEMBERSHIP_TRANSITION');

      const invitations = await tx.invitation.findMany({
        where: { conferenceMembershipId: membership.id, acceptedAt: null, revokedAt: null },
        select: { id: true },
      });
      const now = new Date();
      await tx.invitation.updateMany({
        where: { id: { in: invitations.map(({ id }) => id) }, acceptedAt: null, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.conferenceMembership.update({ where: { id: membership.id }, data: { status: 'CANCELLED' } });
      for (const invitation of invitations) {
        await tx.auditLog.create({
          data: {
            organizationId: membership.conferenceEdition.organizationId,
            conferenceEditionId: authorization.conferenceEditionId,
            actorUserId: authorization.userId,
            action: 'invitation.revoked',
            entityType: 'Invitation',
            entityId: invitation.id,
            metadata: { reason: 'membership_revoked' },
          },
        });
      }
      await tx.auditLog.create({
        data: {
          organizationId: membership.conferenceEdition.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant.membership_revoked',
          entityType: 'ConferenceMembership',
          entityId: membership.id,
          metadata: { reason, priorStatus: membership.status, userId: membership.userId },
        },
      });
    });
    return this.detail(context, membershipId);
  }

  async importBatch(
    context: AuthorizationContext,
    idempotencyKey: string,
    rawRows: unknown[],
  ): Promise<ParticipantImportReport> {
    if (rawRows.length < 1 || rawRows.length > 100) throw new AppError('An import must contain between 1 and 100 rows.', 400, 'VALIDATION_ERROR');
    const payloadHash = createHash('sha256').update(JSON.stringify(rawRows)).digest('hex');
    let batch = await this.client.participantImportBatch.findUnique({
      where: { conferenceEditionId_idempotencyKey: { conferenceEditionId: context.conferenceEditionId, idempotencyKey } },
    });
    if (!batch) {
      try {
        batch = await this.client.$transaction(async (tx) => {
          const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
          assertPermissions(authorization, ['participant.create', 'invitation.create']);
          const created = await tx.participantImportBatch.create({
            data: {
              organizationId: authorization.organizationId,
              conferenceEditionId: authorization.conferenceEditionId,
              requestedByUserId: authorization.userId,
              idempotencyKey,
              payloadHash,
              totalRows: rawRows.length,
            },
          });
          await tx.auditLog.create({
            data: {
              organizationId: authorization.organizationId,
              conferenceEditionId: authorization.conferenceEditionId,
              actorUserId: authorization.userId,
              action: 'participant.import_started',
              entityType: 'ParticipantImportBatch',
              entityId: created.id,
              metadata: { totalRows: rawRows.length },
            },
          });
          return created;
        });
      } catch (error) {
        if (!uniqueConstraintTarget(error).includes('participant_import_edition_key')) throw error;
        batch = await this.client.participantImportBatch.findUnique({
          where: { conferenceEditionId_idempotencyKey: { conferenceEditionId: context.conferenceEditionId, idempotencyKey } },
        });
      }
    }
    if (!batch) throw new AppError('The participant import could not be started.', 500, 'IMPORT_START_FAILED');
    if (batch.payloadHash !== payloadHash || batch.requestedByUserId !== context.userId) {
      throw new AppError('This idempotency key is already bound to another import payload.', 409, 'IDEMPOTENCY_KEY_CONFLICT');
    }
    const authorization = await resolveAuthorizationContext(this.client, context, context.conferenceEditionId);
    assertPermissions(authorization, ['participant.create', 'invitation.create']);

    const validated: ValidatedImportRow[] = rawRows.map((raw, index) => {
      const result = createParticipantSchema.safeParse(raw);
      return result.success
        ? { rowNumber: index + 2, input: result.data }
        : { rowNumber: index + 2, input: null, duplicateCode: 'ROW_INVALID', errorFields: [...new Set(result.error.issues.map((issue) => String(issue.path[0] ?? 'row')))] };
    });
    const seenEmails = new Set<string>();
    const seenRegistrationIds = new Set<string>();
    for (const row of validated) {
      if (!row.input) continue;
      const normalizedEmail = normalizeEmail(row.input.email);
      if (seenEmails.has(normalizedEmail)) row.duplicateCode = 'DUPLICATE_EMAIL_IN_FILE';
      else seenEmails.add(normalizedEmail);
      if (seenRegistrationIds.has(row.input.registrationId)) row.duplicateCode = 'DUPLICATE_REGISTRATION_ID_IN_FILE';
      else seenRegistrationIds.add(row.input.registrationId);
    }

    for (const row of validated) {
      let ownsProcessingRow = false;
      let stored = await this.client.participantImportRow.findUnique({
        where: { batchId_rowNumber: { batchId: batch.id, rowNumber: row.rowNumber } },
      });
      if (stored?.status === 'COMPLETE') continue;
      if (!stored && row.duplicateCode) {
        const result: ParticipantImportRowResult = {
          rowNumber: row.rowNumber,
          status: row.duplicateCode === 'ROW_INVALID' ? 'INVALID' : 'DUPLICATE',
          errorCode: row.duplicateCode,
          ...(row.errorFields ? { errorFields: row.errorFields } : {}),
          ...(row.input ? { registrationId: row.input.registrationId } : {}),
        };
        stored = await this.createImportRowResult(batch.id, row.rowNumber, null, 'COMPLETE', result);
        continue;
      }

      if (!stored) {
        try {
          stored = await this.client.$transaction(async (tx) => {
            const freshAuthorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
            assertPermissions(freshAuthorization, ['participant.create', 'invitation.create']);
            if (!row.input) throw new AppError('Import row is invalid.', 400, 'ROW_INVALID');
            const created = await this.createWithinTransaction(tx, freshAuthorization, row.input);
            const result: ParticipantImportRowResult = {
              rowNumber: row.rowNumber,
              status: 'IMPORTED',
              registrationId: created.registrationId,
              membershipId: created.membershipId,
              invitationDeliveryStatus: 'PENDING',
            };
            return tx.participantImportRow.create({
              data: { batchId: batch.id, rowNumber: row.rowNumber, status: 'PROCESSING', membershipId: created.membershipId, result: toJsonInput(result) },
            });
          });
          ownsProcessingRow = true;
        } catch (error) {
          if (error instanceof AppError && error.statusCode === 403) throw error;
          const failure = this.importFailure(error, row.rowNumber, row.input!.registrationId);
          try {
            stored = await this.createImportRowResult(batch.id, row.rowNumber, null, 'COMPLETE', failure);
          } catch (writeError) {
            if (!uniqueConstraintTarget(writeError).includes('participant_import_row_batch_number')) throw writeError;
            stored = await this.client.participantImportRow.findUnique({
              where: { batchId_rowNumber: { batchId: batch.id, rowNumber: row.rowNumber } },
            });
          }
        }
      } else {
        const staleBefore = new Date(Date.now() - 15 * 60_000);
        const claimed = await this.client.participantImportRow.updateMany({
          where: { id: stored.id, status: 'PROCESSING', updatedAt: { lt: staleBefore } },
          data: { updatedAt: new Date() },
        });
        if (claimed.count === 0) continue;
        ownsProcessingRow = true;
        stored = await this.client.participantImportRow.findUniqueOrThrow({ where: { id: stored.id } });
      }

      if (!ownsProcessingRow || !stored || stored.status !== 'PROCESSING' || !stored.membershipId) continue;
      await this.deliverImportInvitation(context, batch.id, stored.id, stored.membershipId, stored.result as unknown as ParticipantImportRowResult);
    }

    const incomplete = await this.client.participantImportRow.count({ where: { batchId: batch.id, status: 'PROCESSING' } });
    if (incomplete === 0) {
      await this.client.$transaction(async (tx) => {
        const updated = await tx.participantImportBatch.updateMany({
          where: { id: batch.id, status: 'PROCESSING' },
          data: { status: 'COMPLETE', completedAt: new Date() },
        });
        if (updated.count > 0) {
          const report = await this.importReportFromClient(tx, batch!.id);
          await tx.auditLog.create({
            data: {
              organizationId: authorization.organizationId,
              conferenceEditionId: authorization.conferenceEditionId,
              actorUserId: authorization.userId,
              action: 'participant.import_completed',
              entityType: 'ParticipantImportBatch',
              entityId: batch!.id,
              metadata: {
                totalRows: report.totalRows,
                successfulRecords: report.successfulRecords,
                failedRows: report.failedRows,
                duplicateRows: report.duplicateRows,
                invalidRows: report.invalidRows,
                invitationDeliveryFailures: report.invitationDeliveryFailures,
              },
            },
          });
        }
      });
    }
    return this.getImportReport(context, idempotencyKey);
  }

  async getImportReport(context: AuthorizationContext, idempotencyKey: string): Promise<ParticipantImportReport> {
    const authorization = await resolveAuthorizationContext(this.client, context, context.conferenceEditionId);
    assertPermissions(authorization, ['participant.read']);
    const batch = await this.client.participantImportBatch.findUnique({
      where: { conferenceEditionId_idempotencyKey: { conferenceEditionId: authorization.conferenceEditionId, idempotencyKey } },
      select: { id: true },
    });
    if (!batch) throw new AppError('Import report was not found in this conference.', 404, 'IMPORT_NOT_FOUND');
    return this.importReportFromClient(this.client, batch.id);
  }

  private async createImportRowResult(
    batchId: string,
    rowNumber: number,
    membershipId: string | null,
    status: 'PROCESSING' | 'COMPLETE',
    result: ParticipantImportRowResult,
  ) {
    return this.client.participantImportRow.create({
      data: { batchId, rowNumber, membershipId, status, result: toJsonInput(result) },
    });
  }

  private importFailure(error: unknown, rowNumber: number, registrationId: string): ParticipantImportRowResult {
    const code = error instanceof AppError
      ? error.code
      : uniqueConstraintTarget(error).includes('normalizedemail') ? 'ACCOUNT_LINK_REQUIRED'
        : uniqueConstraintTarget(error).includes('registrationid') ? 'REGISTRATION_ID_CONFLICT'
          : 'PARTICIPANT_CREATE_FAILED';
    return { rowNumber, status: 'FAILED', registrationId, errorCode: code };
  }

  private async deliverImportInvitation(
    context: AuthorizationContext,
    batchId: string,
    rowId: string,
    membershipId: string,
    priorResult: ParticipantImportRowResult,
  ) {
    let deliveryStatus: 'SENT' | 'FAILED' = 'SENT';
    try {
      await this.invitations.issueOrResend({ userId: context.userId, sessionId: context.sessionId }, membershipId);
    } catch {
      deliveryStatus = 'FAILED';
      await this.client.auditLog.create({
        data: {
          organizationId: context.organizationId,
          conferenceEditionId: context.conferenceEditionId,
          actorUserId: context.userId,
          action: 'participant.invitation_failed',
          entityType: 'ConferenceMembership',
          entityId: membershipId,
          metadata: { reason: 'import_delivery_failed', batchId },
        },
      });
    }
    await this.client.participantImportRow.update({
      where: { id: rowId },
      data: {
        status: 'COMPLETE',
        result: toJsonInput({ ...priorResult, invitationDeliveryStatus: deliveryStatus }),
      },
    });
  }

  private async importReportFromClient(client: PrismaClient | Prisma.TransactionClient, batchId: string): Promise<ParticipantImportReport> {
    const batch = await client.participantImportBatch.findUniqueOrThrow({
      where: { id: batchId },
      select: { idempotencyKey: true, status: true, totalRows: true, rows: { orderBy: { rowNumber: 'asc' }, select: { result: true } } },
    });
    const rows = batch.rows.map(({ result }) => result as unknown as ParticipantImportRowResult);
    return {
      idempotencyKey: batch.idempotencyKey,
      status: batch.status,
      totalRows: batch.totalRows,
      successfulRecords: rows.filter(({ status }) => status === 'IMPORTED').length,
      failedRows: rows.filter(({ status }) => status === 'FAILED' || status === 'INVALID').length,
      duplicateRows: rows.filter(({ status }) => status === 'DUPLICATE').length,
      invalidRows: rows.filter(({ status }) => status === 'INVALID').length,
      invitationDeliveryFailures: rows.filter(({ invitationDeliveryStatus }) => invitationDeliveryStatus === 'FAILED').length,
      rows,
    };
  }

  private directoryRecord(row: {
    id: string;
    registrationId: string;
    status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
    createdAt: Date;
    user: { id: string; name: string; email: string; status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED'; emailVerifiedAt: Date | null };
    participantProfile: { affiliation: string | null; designation: string | null; department: string | null; country: string | null; participantCategory: string | null } | null;
  }): ParticipantDirectoryRecord {
    return {
      participantId: row.user.id,
      membershipId: row.id,
      registrationId: row.registrationId,
      name: row.user.name,
      email: row.user.email,
      affiliation: row.participantProfile?.affiliation ?? null,
      designation: row.participantProfile?.designation ?? null,
      department: row.participantProfile?.department ?? null,
      country: row.participantProfile?.country ?? null,
      participantCategory: row.participantProfile?.participantCategory ?? null,
      membershipStatus: row.status,
      accountStatus: row.user.status,
      activationStatus: row.user.emailVerifiedAt ? 'ACTIVATED' : 'PENDING',
      createdAt: row.createdAt,
    };
  }

  private escapeLikePattern(value: string): string {
    return value.replace(/[\\%_]/g, (character) => `\\${character}`);
  }
}
