import { createHash } from 'node:crypto';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { normalizeEmail } from '../../common/utils/email.js';
import { hashPassword } from '../auth/password.service.js';
import {
  assertPermissions,
  resolveAuthorizationContext,
  type AuthorizationContext,
} from '../authorization/authorization.service.js';
import { loadCertificateFontBytes } from '../certificates/certificate-fonts.js';
import type { InvitationService } from '../invitations/invitation.service.js';
import {
  formatPassTypeLabel,
  type ParticipantPassType,
} from './pass-type.js';
import {
  createParticipantSchema,
  updateParticipantProfileSchema,
  type ParsedCreateParticipant,
  type ParsedParticipantProfileUpdate,
} from './participant-validation.js';

export interface CreateParticipantInput {
  name: string;
  email: string;
  phone?: string | undefined;
  gender?: string | undefined;
  city?: string | undefined;
  registrationId?: string | undefined;
  affiliation?: string | undefined;
  designation?: string | undefined;
  department?: string | undefined;
  country?: string | undefined;
  categoryId?: string | undefined;
  participantCategory?: string | undefined;
  passType?: ParticipantPassType | undefined;
  registrationType?: string | undefined;
  membershipStatus?: 'PENDING' | 'ACTIVE' | undefined;
  password?: string | undefined;
}

export interface CreatedParticipant {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  participantCategory: string;
  categoryId: string | null;
  passType: ParticipantPassType;
  membershipStatus: 'PENDING' | 'ACTIVE';
  accountStatus: 'PENDING' | 'ACTIVE';
  creationMethod: 'PASSWORD_CREATED' | 'INVITATION_SENT';
  invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED';
}

export interface ParticipantDirectoryFilters {
  page: number;
  limit: number;
  search?: string | undefined;
  category?: string | undefined;
  passType?: ParticipantPassType | undefined;
  membershipStatus?: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED' | undefined;
  accountStatus?: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED' | undefined;
  activationStatus?: 'ACTIVATED' | 'PENDING' | undefined;
  registeredFrom?: string | undefined;
  registeredTo?: string | undefined;
  sortBy: 'createdAt' | 'name' | 'registrationId';
  sortOrder: 'asc' | 'desc';
}

export type ParticipantExportFilters = Omit<ParticipantDirectoryFilters, 'page' | 'limit'>;

export interface ParticipantDirectoryRecord {
  participantId: string;
  membershipId: string;
  registrationId: string;
  name: string;
  email: string;
  phone: string | null;
  affiliation: string | null;
  designation: string | null;
  department: string | null;
  country: string | null;
  city: string | null;
  gender: string | null;
  participantCategory: string | null;
  categoryId: string | null;
  categoryColor: string | null;
  passType: ParticipantPassType;
  registrationType: string;
  membershipStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  accountStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  activationStatus: 'ACTIVATED' | 'PENDING';
  invitationStatus: 'PENDING' | 'SENT' | 'FAILED' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;
  createdAt: Date;
}

export interface ParticipantInvitationDetails {
  status: 'PENDING' | 'SENT' | 'FAILED' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;
  expiresAt: Date | null;
  sentAt: Date | null;
  lastDeliveryStatus: 'SENT' | 'FAILED' | 'PENDING' | null;
}

export interface ParticipantAttendanceSummary {
  eventCheckedIn: boolean;
  eventCheckedInAt: Date | null;
  sessionsAttendedCount: number;
}

export interface ParticipantDetailRecord extends ParticipantDirectoryRecord {
  avatarUrl: string | null;
  joinedAt: Date | null;
  lastLoginAt: Date | null;
  invitation: ParticipantInvitationDetails;
  attendance: ParticipantAttendanceSummary;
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

function isUniqueConstraintError(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'code' in error && error.code === 'P2002');
}

function uniqueConstraintTarget(error: unknown): string {
  if (!isUniqueConstraintError(error)) return '';
  const meta = 'meta' in (error as { meta?: unknown }) ? (error as { meta?: unknown }).meta : undefined;
  if (!meta || typeof meta !== 'object') return '';
  const target = 'target' in meta ? (meta as { target?: unknown }).target : undefined;
  if (Array.isArray(target)) return target.join(' ').toLowerCase();
  if (typeof target === 'string') return target.toLowerCase();
  return JSON.stringify(meta).toLowerCase();
}

function buildRegistrationPrefix(editionCode: string): string {
  const cleaned = editionCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return (cleaned.slice(0, 10) || 'CONF');
}

export class AdminParticipantService {
  constructor(private readonly client: PrismaClient, private readonly invitations: InvitationService) {}

  async previewNextRegistrationId(context: AuthorizationContext): Promise<{ prefix: string; previewRegistrationId: string }> {
    const edition = await this.client.conferenceEdition.findUnique({
      where: { id: context.conferenceEditionId },
      select: { editionCode: true },
    });
    if (!edition) throw new AppError('Conference edition was not found.', 404, 'EDITION_NOT_FOUND');
    const prefix = buildRegistrationPrefix(edition.editionCode);
    const nextNumber = await this.findNextSequenceNumber(this.client, context.conferenceEditionId, prefix);
    return {
      prefix,
      previewRegistrationId: `${prefix}-${String(nextNumber).padStart(5, '0')}`,
    };
  }

  private async findNextSequenceNumber(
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
    const maxNum = rows[0]?.max_num ?? 0;
    return maxNum + 1;
  }

  private async generateUniqueRegistrationId(
    tx: Prisma.TransactionClient,
    conferenceEditionId: string,
  ): Promise<string> {
    await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${conferenceEditionId} || ':registration-id', 0)) IS NULL`;

    const edition = await tx.conferenceEdition.findUnique({
      where: { id: conferenceEditionId },
      select: { editionCode: true },
    });
    const prefix = buildRegistrationPrefix(edition?.editionCode ?? 'CONF');
    let nextNumber = await this.findNextSequenceNumber(tx, conferenceEditionId, prefix);

    for (let attempt = 0; attempt < 25; attempt += 1) {
      const candidate = `${prefix}-${String(nextNumber).padStart(5, '0')}`;
      const exists = await tx.conferenceMembership.findUnique({
        where: {
          registrationId_conferenceEditionId: {
            registrationId: candidate,
            conferenceEditionId,
          },
        },
        select: { id: true },
      });
      if (!exists) return candidate;
      nextNumber += 1;
    }

    throw new AppError('Could not allocate a unique registration ID.', 500, 'REGISTRATION_ID_GENERATION_FAILED');
  }

  private async resolveCategoryForWrite(
    tx: Prisma.TransactionClient,
    conferenceEditionId: string,
    input: { categoryId?: string | null | undefined; participantCategory?: string | undefined },
  ): Promise<{ categoryId: string | null; participantCategory: string }> {
    if (input.categoryId) {
      const category = await tx.participantCategory.findFirst({
        where: { id: input.categoryId, conferenceEditionId },
      });
      if (!category) {
        throw new AppError('Selected participant category does not exist in this conference edition.', 400, 'CATEGORY_NOT_FOUND');
      }
      if (!category.isActive) {
        throw new AppError('Selected participant category is inactive and cannot be assigned.', 400, 'CATEGORY_INACTIVE');
      }
      return { categoryId: category.id, participantCategory: category.name };
    }

    const categoryName = input.participantCategory?.trim();
    if (!categoryName) {
      throw new AppError('Participant category is required.', 400, 'VALIDATION_ERROR');
    }

    const matched = await tx.participantCategory.findFirst({
      where: {
        conferenceEditionId,
        OR: [
          { name: { equals: categoryName, mode: 'insensitive' } },
          { code: { equals: categoryName, mode: 'insensitive' } },
        ],
      },
    });
    if (matched) {
      if (!matched.isActive) {
        throw new AppError('Selected participant category is inactive and cannot be assigned.', 400, 'CATEGORY_INACTIVE');
      }
      return { categoryId: matched.id, participantCategory: matched.name };
    }

    return { categoryId: null, participantCategory: categoryName };
  }

  async create(context: AuthorizationContext, input: CreateParticipantInput): Promise<CreatedParticipant> {
    const hasPassword = typeof input.password === 'string' && input.password.length > 0;
    const preparedPasswordHash = hasPassword ? await hashPassword(input.password!) : null;

    let created: Omit<CreatedParticipant, 'invitationDeliveryStatus'>;
    try {
      created = await this.client.$transaction(async (tx) => {
        const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
        assertPermissions(
          authorization,
          hasPassword ? ['participant.create'] : ['participant.create', 'invitation.create'],
        );
        return this.createWithinTransaction(tx, authorization, input, preparedPasswordHash);
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (isUniqueConstraintError(error)) {
        const target = uniqueConstraintTarget(error);
        if (target.includes('normalizedemail') || target.includes('normalized_email')) throw accountLinkRequired();
        if (target.includes('registrationid') || target.includes('registration_id') || target.includes('registration_edition')) throw registrationConflict();
        throw new AppError('A participant with these details already exists.', 409, 'PARTICIPANT_CONFLICT');
      }
      throw error;
    }

    // Scenario 1: Password was explicitly provided -> NO invitation email!
    if (hasPassword) {
      return {
        ...created,
        invitationDeliveryStatus: 'NOT_REQUIRED',
      };
    }

    // Scenario 2: Password empty -> Issue invitation and send email
    let invitationDeliveryStatus: 'SENT' | 'FAILED' = 'SENT';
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
    preparedPasswordHash: string | null = null,
  ): Promise<Omit<CreatedParticipant, 'invitationDeliveryStatus'>> {
    const normalizedEmail = normalizeEmail(input.email);
    if (await tx.user.findUnique({ where: { normalizedEmail }, select: { id: true } })) throw accountLinkRequired();

    const registrationId = input.registrationId
      ? input.registrationId.trim().toUpperCase()
      : await this.generateUniqueRegistrationId(tx, authorization.conferenceEditionId);

    if (await tx.conferenceMembership.findUnique({
      where: { registrationId_conferenceEditionId: { registrationId, conferenceEditionId: authorization.conferenceEditionId } },
      select: { id: true },
    })) throw registrationConflict();

    const resolvedCategory = await this.resolveCategoryForWrite(tx, authorization.conferenceEditionId, {
      categoryId: input.categoryId,
      participantCategory: input.participantCategory,
    });

    const participantRole = await tx.conferenceRole.findFirst({
      where: { conferenceEditionId: authorization.conferenceEditionId, code: 'PARTICIPANT', isSystemRole: true },
      select: { id: true },
    });
    if (!participantRole) throw new AppError('Participant role is not configured for this conference.', 500, 'PARTICIPANT_ROLE_UNAVAILABLE');

    const hasPassword = preparedPasswordHash !== null;
    const now = new Date();
    const accountStatus = hasPassword ? 'ACTIVE' : 'PENDING';
    const membershipStatus = hasPassword ? (input.membershipStatus ?? 'ACTIVE') : 'PENDING';

    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        normalizedEmail,
        name: input.name,
        ...(input.phone === undefined ? {} : { phone: input.phone }),
        status: accountStatus,
        passwordHash: preparedPasswordHash,
        emailVerifiedAt: hasPassword ? now : null,
      },
      select: { id: true, name: true, email: true },
    });

    const membership = await tx.conferenceMembership.create({
      data: {
        userId: user.id,
        conferenceEditionId: authorization.conferenceEditionId,
        registrationId,
        membershipType: input.registrationType ?? 'PARTICIPANT',
        status: membershipStatus,
        joinedAt: hasPassword ? now : null,
      },
      select: { id: true, registrationId: true },
    });

    const passType: ParticipantPassType = input.passType ?? 'BOTH';

    await tx.participantProfile.create({
      data: {
        membershipId: membership.id,
        participantCategory: resolvedCategory.participantCategory,
        categoryId: resolvedCategory.categoryId,
        passType,
        ...(input.affiliation === undefined ? {} : { affiliation: input.affiliation }),
        ...(input.designation === undefined ? {} : { designation: input.designation }),
        ...(input.department === undefined ? {} : { department: input.department }),
        ...(input.country === undefined ? {} : { country: input.country }),
        ...(input.city === undefined ? {} : { city: input.city }),
        ...(input.gender === undefined ? {} : { gender: input.gender }),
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
        metadata: {
          registrationId: membership.registrationId,
          participantCategory: resolvedCategory.participantCategory,
          categoryId: resolvedCategory.categoryId,
          passType,
          creationMethod: hasPassword ? 'PASSWORD_CREATED' : 'INVITATION_SENT',
        },
      },
    });

    return {
      participantId: user.id,
      membershipId: membership.id,
      registrationId: membership.registrationId,
      name: user.name,
      email: user.email,
      participantCategory: resolvedCategory.participantCategory,
      categoryId: resolvedCategory.categoryId,
      passType,
      membershipStatus,
      accountStatus,
      creationMethod: hasPassword ? 'PASSWORD_CREATED' : 'INVITATION_SENT',
    };
  }

  private async buildDirectoryQueryState(
    context: AuthorizationContext,
    filters: ParticipantExportFilters,
  ): Promise<{
    where: Prisma.ConferenceMembershipWhereInput;
    rankedMembershipIds: string[] | null;
    emptySearchResult: boolean;
  }> {
    const clauses: Prisma.ConferenceMembershipWhereInput[] = [];
    if (filters.category !== undefined) {
      clauses.push({
        participantProfile: {
          is: {
            OR: [
              { participantCategory: filters.category },
              ...(this.isUuid(filters.category) ? [{ categoryId: filters.category }] : []),
            ],
          },
        },
      });
    }
    if (filters.passType !== undefined) {
      clauses.push({
        participantProfile: {
          is: { passType: filters.passType },
        },
      });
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

    const searchQuery = filters.search?.trim().replace(/\s+/g, ' ');
    let rankedMembershipIds: string[] | null = null;

    if (searchQuery && searchQuery.length > 0) {
      const prefixPattern = `${this.escapeLikePattern(searchQuery)}%`;
      const containsPattern = `%${this.escapeLikePattern(searchQuery)}%`;
      const fuzzyThreshold = searchQuery.length <= 4 ? 0.2 : 0.25;

      const matched = await this.client.$queryRaw<Array<{ id: string }>>`
        SELECT cm."id"
        FROM "ConferenceMembership" cm
        INNER JOIN "User" u ON u."id" = cm."userId"
        INNER JOIN "ParticipantProfile" pp ON pp."membershipId" = cm."id"
        WHERE cm."conferenceEditionId" = ${context.conferenceEditionId}::uuid
          AND (
            cm."registrationId" ILIKE ${containsPattern} ESCAPE '\'
            OR u."name" ILIKE ${containsPattern} ESCAPE '\'
            OR u."normalizedEmail" ILIKE ${containsPattern} ESCAPE '\'
            OR COALESCE(u."phone", '') ILIKE ${containsPattern} ESCAPE '\'
            OR COALESCE(pp."affiliation", '') ILIKE ${containsPattern} ESCAPE '\'
            OR similarity(u."name", ${searchQuery}) >= ${fuzzyThreshold}
            OR similarity(cm."registrationId", ${searchQuery}) >= ${fuzzyThreshold}
            OR similarity(COALESCE(pp."affiliation", ''), ${searchQuery}) >= ${fuzzyThreshold}
          )
        ORDER BY
          CASE
            WHEN LOWER(cm."registrationId") = LOWER(${searchQuery}) THEN 1
            WHEN LOWER(u."normalizedEmail") = LOWER(${searchQuery}) THEN 1
            WHEN cm."registrationId" ILIKE ${prefixPattern} ESCAPE '\' THEN 2
            WHEN u."name" ILIKE ${prefixPattern} ESCAPE '\' THEN 2
            WHEN u."normalizedEmail" ILIKE ${prefixPattern} ESCAPE '\' THEN 2
            WHEN cm."registrationId" ILIKE ${containsPattern} ESCAPE '\'
              OR u."name" ILIKE ${containsPattern} ESCAPE '\'
              OR u."normalizedEmail" ILIKE ${containsPattern} ESCAPE '\'
              OR COALESCE(u."phone", '') ILIKE ${containsPattern} ESCAPE '\'
              OR COALESCE(pp."affiliation", '') ILIKE ${containsPattern} ESCAPE '\' THEN 3
            ELSE 4
          END ASC,
          GREATEST(
            similarity(cm."registrationId", ${searchQuery}),
            similarity(u."name", ${searchQuery}),
            similarity(COALESCE(pp."affiliation", ''), ${searchQuery})
          ) DESC,
          cm."createdAt" DESC
      `;

      rankedMembershipIds = matched.map((row) => row.id);
      if (rankedMembershipIds.length === 0) {
        return {
          where: { conferenceEditionId: context.conferenceEditionId, participantProfile: { isNot: null } },
          rankedMembershipIds: [],
          emptySearchResult: true,
        };
      }
      clauses.push({ id: { in: rankedMembershipIds } });
    }

    const where: Prisma.ConferenceMembershipWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      participantProfile: { isNot: null },
      ...(filters.membershipStatus === undefined ? {} : { status: filters.membershipStatus }),
      ...(clauses.length === 0 ? {} : { AND: clauses }),
    };

    return { where, rankedMembershipIds, emptySearchResult: false };
  }

  private get directorySelectFields() {
    return {
      id: true,
      registrationId: true,
      membershipType: true,
      status: true,
      createdAt: true,
      invitations: {
        orderBy: { createdAt: 'desc' as const },
        take: 1,
        select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true },
      },
      user: {
        select: { id: true, name: true, email: true, phone: true, status: true, emailVerifiedAt: true },
      },
      participantProfile: {
        select: {
          affiliation: true,
          designation: true,
          department: true,
          country: true,
          city: true,
          gender: true,
          participantCategory: true,
          categoryId: true,
          passType: true,
          category: { select: { color: true, name: true } },
        },
      },
    };
  }

  async list(context: AuthorizationContext, filters: ParticipantDirectoryFilters): Promise<ParticipantDirectoryPage> {
    const { where, rankedMembershipIds, emptySearchResult } = await this.buildDirectoryQueryState(context, filters);
    if (emptySearchResult) {
      return {
        participants: [],
        pagination: { page: filters.page, limit: filters.limit, total: 0, totalPages: 0 },
      };
    }

    const skip = (filters.page - 1) * filters.limit;
    const selectFields = this.directorySelectFields;

    if (rankedMembershipIds) {
      // Filter matching IDs with other active Prisma filters, then preserve ranked order
      const matchingFiltered = await this.client.conferenceMembership.findMany({
        where,
        select: { id: true },
      });
      const allowedSet = new Set(matchingFiltered.map((r) => r.id));
      const orderedIds = rankedMembershipIds.filter((id) => allowedSet.has(id));
      const total = orderedIds.length;
      const pageIds = orderedIds.slice(skip, skip + filters.limit);

      if (pageIds.length === 0) {
        return {
          participants: [],
          pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) },
        };
      }

      const rows = await this.client.conferenceMembership.findMany({
        where: { id: { in: pageIds } },
        select: selectFields,
      });
      const rowMap = new Map(rows.map((r) => [r.id, r]));
      const orderedRows = pageIds.map((id) => rowMap.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
      const invitationDeliveries = await this.fetchInvitationDeliveries(orderedRows.map((r) => r.invitations[0]?.id).filter((id): id is string => Boolean(id)));

      return {
        participants: orderedRows.map((row) => this.directoryRecord(row, invitationDeliveries)),
        pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) },
      };
    }

    const direction = filters.sortOrder;
    const orderBy: Prisma.ConferenceMembershipOrderByWithRelationInput[] = filters.sortBy === 'name'
      ? [{ user: { name: direction } }, { id: 'asc' }]
      : filters.sortBy === 'registrationId'
        ? [{ registrationId: direction }, { id: 'asc' }]
        : [{ createdAt: direction }, { id: 'asc' }];

    const [total, rows] = await Promise.all([
      this.client.conferenceMembership.count({ where }),
      this.client.conferenceMembership.findMany({
        where,
        orderBy,
        skip,
        take: filters.limit,
        select: selectFields,
      }),
    ]);

    const invitationDeliveries = await this.fetchInvitationDeliveries(
      rows.map((r) => r.invitations[0]?.id).filter((id): id is string => Boolean(id)),
    );

    return {
      participants: rows.map((row) => this.directoryRecord(row, invitationDeliveries)),
      pagination: { page: filters.page, limit: filters.limit, total, totalPages: Math.ceil(total / filters.limit) },
    };
  }

  private async listAllMatchingForExport(
    context: AuthorizationContext,
    filters: ParticipantExportFilters,
    maxRows = 10000,
  ): Promise<ParticipantDirectoryRecord[]> {
    const { where, rankedMembershipIds, emptySearchResult } = await this.buildDirectoryQueryState(context, filters);
    if (emptySearchResult) {
      return [];
    }

    const selectFields = this.directorySelectFields;

    if (rankedMembershipIds) {
      const matchingFiltered = await this.client.conferenceMembership.findMany({
        where,
        select: { id: true },
      });
      const allowedSet = new Set(matchingFiltered.map((r) => r.id));
      const orderedIds = rankedMembershipIds.filter((id) => allowedSet.has(id)).slice(0, maxRows);
      if (orderedIds.length === 0) return [];

      const rows = await this.client.conferenceMembership.findMany({
        where: { id: { in: orderedIds } },
        select: selectFields,
      });
      const rowMap = new Map(rows.map((r) => [r.id, r]));
      const orderedRows = orderedIds.map((id) => rowMap.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
      const invitationDeliveries = await this.fetchInvitationDeliveries(
        orderedRows.map((r) => r.invitations[0]?.id).filter((id): id is string => Boolean(id)),
      );
      return orderedRows.map((row) => this.directoryRecord(row, invitationDeliveries));
    }

    const direction = filters.sortOrder;
    const orderBy: Prisma.ConferenceMembershipOrderByWithRelationInput[] = filters.sortBy === 'name'
      ? [{ user: { name: direction } }, { id: 'asc' }]
      : filters.sortBy === 'registrationId'
        ? [{ registrationId: direction }, { id: 'asc' }]
        : [{ createdAt: direction }, { id: 'asc' }];

    const rows = await this.client.conferenceMembership.findMany({
      where,
      orderBy,
      take: maxRows,
      select: selectFields,
    });

    const invitationDeliveries = await this.fetchInvitationDeliveries(
      rows.map((r) => r.invitations[0]?.id).filter((id): id is string => Boolean(id)),
    );
    return rows.map((row) => this.directoryRecord(row, invitationDeliveries));
  }

  private escapeCsvCell(value: unknown): string {
    let str = value == null ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  private sanitizeExportFilenameSegment(value: string): string {
    const cleaned = value.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    return cleaned.length > 0 ? cleaned : 'conference';
  }

  private truncateTextToWidth(text: string, font: PDFFont, fontSize: number, maxWidth: number): string {
    if (!text) return '';
    if (font.widthOfTextAtSize(text, fontSize) <= maxWidth) return text;
    const ellipsis = '...';
    const ellipsisWidth = font.widthOfTextAtSize(ellipsis, fontSize);
    if (maxWidth <= ellipsisWidth) return '';
    let end = text.length;
    while (end > 0 && font.widthOfTextAtSize(text.slice(0, end), fontSize) + ellipsisWidth > maxWidth) {
      end -= 1;
    }
    return `${text.slice(0, end)}${ellipsis}`;
  }

  async exportParticipantsCsv(
    context: AuthorizationContext,
    filters: ParticipantExportFilters,
  ): Promise<{ csv: string; filename: string; count: number }> {
    const [edition, participants] = await Promise.all([
      this.client.conferenceEdition.findUnique({
        where: { id: context.conferenceEditionId },
        select: { editionCode: true, name: true },
      }),
      this.listAllMatchingForExport(context, filters),
    ]);

    const headers = [
      'Registration ID',
      'Name',
      'Email',
      'Phone',
      'Category',
      'Affiliation',
      'Designation',
      'Department',
      'City',
      'Country',
      'Gender',
      'Registration Type',
      'Pass Type',
      'Membership Status',
      'Account Status',
      'Activation Status',
      'Invitation Status',
      'Registered At',
    ];

    const lines = [headers.map((h) => this.escapeCsvCell(h)).join(',')];
    for (const p of participants) {
      lines.push(
        [
          p.registrationId,
          p.name,
          p.email,
          p.phone ?? '',
          p.participantCategory ?? '',
          p.affiliation ?? '',
          p.designation ?? '',
          p.department ?? '',
          p.city ?? '',
          p.country ?? '',
          p.gender ?? '',
          p.registrationType,
          formatPassTypeLabel(p.passType),
          p.membershipStatus,
          p.accountStatus,
          p.activationStatus,
          p.invitationStatus ?? '',
          p.createdAt.toISOString(),
        ]
          .map((cell) => this.escapeCsvCell(cell))
          .join(','),
      );
    }

    const editionSlug = this.sanitizeExportFilenameSegment(edition?.editionCode ?? 'conference');
    const dateSlug = new Date().toISOString().slice(0, 10);
    return {
      csv: `\uFEFF${lines.join('\r\n')}`,
      filename: `participants-${editionSlug}-${dateSlug}.csv`,
      count: participants.length,
    };
  }

  async exportParticipantsPdf(
    context: AuthorizationContext,
    filters: ParticipantExportFilters,
  ): Promise<{ pdf: Buffer; filename: string; count: number }> {
    const [edition, participants] = await Promise.all([
      this.client.conferenceEdition.findUnique({
        where: { id: context.conferenceEditionId },
        select: { editionCode: true, name: true },
      }),
      this.listAllMatchingForExport(context, filters),
    ]);

    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle(`Participants - ${edition?.name ?? 'Conference'}`);
    pdfDoc.setCreator('Conference Management Platform');

    let regularFont: PDFFont;
    let boldFont: PDFFont;
    try {
      pdfDoc.registerFontkit(fontkit);
      const [regularBytes, boldBytes] = await Promise.all([
        loadCertificateFontBytes('DEJAVU_SANS', 400),
        loadCertificateFontBytes('DEJAVU_SANS', 700),
      ]);
      regularFont = await pdfDoc.embedFont(regularBytes, { subset: true });
      boldFont = await pdfDoc.embedFont(boldBytes, { subset: true });
    } catch {
      regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
      boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    }

    const pageWidth = 841.89; // A4 landscape
    const pageHeight = 595.28;
    const marginX = 28;
    const topMargin = 32;
    const bottomMargin = 32;
    const tableWidth = pageWidth - marginX * 2; // ~785.89pt
    const headerRowHeight = 22;
    const bodyRowHeight = 19;

    const columns: Array<{ label: string; width: number; value: (p: ParticipantDirectoryRecord, idx: number) => string }> = [
      { label: '#', width: 28, value: (_p, idx) => String(idx + 1) },
      { label: 'Reg ID', width: 82, value: (p) => p.registrationId },
      { label: 'Name', width: 132, value: (p) => p.name },
      { label: 'Email', width: 162, value: (p) => p.email },
      { label: 'Phone', width: 82, value: (p) => p.phone ?? '-' },
      { label: 'Category', width: 80, value: (p) => p.participantCategory ?? '-' },
      { label: 'Affiliation', width: 122, value: (p) => p.affiliation ?? '-' },
      { label: 'Status', width: 97.89, value: (p) => `${p.membershipStatus} / ${p.activationStatus}` },
    ];

    const exportedAtLabel = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    const conferenceTitle = edition ? `${edition.name} (${edition.editionCode})` : 'Conference Edition';

    const filterSummaryParts: string[] = [];
    if (filters.search?.trim()) filterSummaryParts.push(`Search: "${filters.search.trim()}"`);
    if (filters.category?.trim()) filterSummaryParts.push(`Category: ${filters.category.trim()}`);
    if (filters.passType) filterSummaryParts.push(`Pass Type: ${formatPassTypeLabel(filters.passType)}`);
    if (filters.membershipStatus) filterSummaryParts.push(`Membership: ${filters.membershipStatus}`);
    if (filters.accountStatus) filterSummaryParts.push(`Account: ${filters.accountStatus}`);
    if (filters.activationStatus) filterSummaryParts.push(`Activation: ${filters.activationStatus}`);
    const filterSummary = filterSummaryParts.length > 0 ? `Filters: ${filterSummaryParts.join(' | ')}` : 'Filters: None (All matching records)';

    const drawPageChrome = (page: ReturnType<PDFDocument['addPage']>, isFirstPage: boolean): number => {
      let y = pageHeight - topMargin;

      if (isFirstPage) {
        page.drawText('Participant Directory Export', {
          x: marginX,
          y: y - 14,
          size: 16,
          font: boldFont,
          color: rgb(0.08, 0.14, 0.25),
        });
        page.drawText(conferenceTitle, {
          x: marginX,
          y: y - 30,
          size: 10,
          font: boldFont,
          color: rgb(0.25, 0.32, 0.44),
        });
        const metaText = `Exported: ${exportedAtLabel}   |   Total Participants: ${participants.length}`;
        page.drawText(metaText, {
          x: marginX,
          y: y - 44,
          size: 8.5,
          font: regularFont,
          color: rgb(0.35, 0.4, 0.48),
        });
        page.drawText(this.truncateTextToWidth(filterSummary, regularFont, 8, tableWidth), {
          x: marginX,
          y: y - 56,
          size: 8,
          font: regularFont,
          color: rgb(0.42, 0.46, 0.54),
        });
        y -= 70;
      } else {
        page.drawText(`${conferenceTitle} — Participant Directory (cont.)`, {
          x: marginX,
          y: y - 10,
          size: 9.5,
          font: boldFont,
          color: rgb(0.25, 0.32, 0.44),
        });
        y -= 22;
      }

      // Table header bar
      page.drawRectangle({
        x: marginX,
        y: y - headerRowHeight,
        width: tableWidth,
        height: headerRowHeight,
        color: rgb(0.11, 0.19, 0.33),
      });

      let colX = marginX;
      for (const col of columns) {
        page.drawText(col.label, {
          x: colX + 5,
          y: y - 14.5,
          size: 8,
          font: boldFont,
          color: rgb(1, 1, 1),
        });
        colX += col.width;
      }

      return y - headerRowHeight;
    };

    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let cursorY = drawPageChrome(page, true);

    if (participants.length === 0) {
      page.drawText('No participants matched the selected filters.', {
        x: marginX + 8,
        y: cursorY - 22,
        size: 9.5,
        font: regularFont,
        color: rgb(0.4, 0.45, 0.52),
      });
    } else {
      for (let idx = 0; idx < participants.length; idx += 1) {
        if (cursorY - bodyRowHeight < bottomMargin + 18) {
          page = pdfDoc.addPage([pageWidth, pageHeight]);
          cursorY = drawPageChrome(page, false);
        }

        const participant = participants[idx]!;
        if (idx % 2 === 1) {
          page.drawRectangle({
            x: marginX,
            y: cursorY - bodyRowHeight,
            width: tableWidth,
            height: bodyRowHeight,
            color: rgb(0.96, 0.97, 0.99),
          });
        }

        page.drawLine({
          start: { x: marginX, y: cursorY - bodyRowHeight },
          end: { x: marginX + tableWidth, y: cursorY - bodyRowHeight },
          thickness: 0.4,
          color: rgb(0.86, 0.89, 0.93),
        });

        let colX = marginX;
        for (const col of columns) {
          const rawValue = col.value(participant, idx).replace(/[\r\n]+/g, ' ');
          const text = this.truncateTextToWidth(rawValue, regularFont, 7.5, col.width - 8);
          page.drawText(text, {
            x: colX + 4,
            y: cursorY - 12.5,
            size: 7.5,
            font: regularFont,
            color: rgb(0.14, 0.17, 0.22),
          });
          colX += col.width;
        }

        cursorY -= bodyRowHeight;
      }
    }

    const pages = pdfDoc.getPages();
    for (let i = 0; i < pages.length; i += 1) {
      const footerPage = pages[i]!;
      const pageLabel = `Page ${i + 1} of ${pages.length}`;
      const labelWidth = regularFont.widthOfTextAtSize(pageLabel, 8);
      footerPage.drawText(pageLabel, {
        x: pageWidth - marginX - labelWidth,
        y: 16,
        size: 8,
        font: regularFont,
        color: rgb(0.45, 0.5, 0.58),
      });
    }

    const pdfBytes = await pdfDoc.save();
    const editionSlug = this.sanitizeExportFilenameSegment(edition?.editionCode ?? 'conference');
    const dateSlug = new Date().toISOString().slice(0, 10);
    return {
      pdf: Buffer.from(pdfBytes),
      filename: `participants-${editionSlug}-${dateSlug}.pdf`,
      count: participants.length,
    };
  }

  private async fetchInvitationDeliveries(invitationIds: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (invitationIds.length === 0) return map;

    const logs = await this.client.auditLog.findMany({
      where: {
        entityType: 'Invitation',
        entityId: { in: invitationIds },
        action: { in: ['invitation.delivery_succeeded', 'invitation.delivery_failed'] },
      },
      orderBy: { createdAt: 'desc' },
      select: { entityId: true, action: true },
    });
    for (const log of logs) {
      if (log.entityId && !map.has(log.entityId)) {
        map.set(log.entityId, log.action);
      }
    }
    return map;
  }

  async detail(context: AuthorizationContext, membershipId: string): Promise<ParticipantDetailRecord> {
    const row = await this.client.conferenceMembership.findFirst({
      where: { id: membershipId, conferenceEditionId: context.conferenceEditionId, participantProfile: { isNot: null } },
      select: {
        id: true,
        registrationId: true,
        membershipType: true,
        status: true,
        joinedAt: true,
        createdAt: true,
        invitations: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true, createdAt: true },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatarUrl: true,
            status: true,
            emailVerifiedAt: true,
            lastLoginAt: true,
          },
        },
        participantProfile: {
          select: {
            affiliation: true,
            designation: true,
            department: true,
            country: true,
            city: true,
            gender: true,
            participantCategory: true,
            categoryId: true,
            passType: true,
            category: { select: { color: true, name: true } },
          },
        },
        eventAttendances: {
          orderBy: { checkInAt: 'desc' },
          take: 1,
          select: { checkInAt: true },
        },
        _count: {
          select: { sessionAttendances: true },
        },
      },
    });
    if (!row) throw new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND');

    const invitation = row.invitations[0];
    const deliveryMap = invitation ? await this.fetchInvitationDeliveries([invitation.id]) : new Map<string, string>();
    const deliveryAction = invitation ? deliveryMap.get(invitation.id) : undefined;
    const invitationStatus = this.computeInvitationStatus(invitation, deliveryAction);

    return {
      ...this.directoryRecord(row, deliveryMap),
      avatarUrl: row.user.avatarUrl,
      joinedAt: row.joinedAt,
      lastLoginAt: row.user.lastLoginAt,
      invitation: {
        status: invitationStatus,
        expiresAt: invitation?.expiresAt ?? null,
        sentAt: invitation?.createdAt ?? null,
        lastDeliveryStatus: !invitation ? null
          : deliveryAction === 'invitation.delivery_failed' ? 'FAILED'
            : deliveryAction === 'invitation.delivery_succeeded' ? 'SENT' : 'PENDING',
      },
      attendance: {
        eventCheckedIn: row.eventAttendances.length > 0,
        eventCheckedInAt: row.eventAttendances[0]?.checkInAt ?? null,
        sessionsAttendedCount: row._count.sessionAttendances,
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

    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.update']);

      const membership = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: authorization.conferenceEditionId, participantProfile: { isNot: null } },
        select: {
          id: true,
          userId: true,
          status: true,
          membershipType: true,
          membershipRoles: { select: { conferenceRole: { select: { code: true } } } },
        },
      });
      if (!membership) throw new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND');

      if (parsed.data.membershipStatus !== undefined && parsed.data.membershipStatus !== membership.status) {
        const isProtectedAdmin = membership.membershipType === 'ADMINISTRATOR'
          || membership.membershipRoles.some(({ conferenceRole }) => conferenceRole.code === 'ADMINISTRATOR');
        if (isProtectedAdmin && (parsed.data.membershipStatus === 'CANCELLED' || parsed.data.membershipStatus === 'SUSPENDED')) {
          throw new AppError('Administrator memberships cannot be suspended or cancelled via participant edit.', 409, 'PROTECTED_MEMBERSHIP');
        }
      }

      const profileData: Prisma.ParticipantProfileUpdateInput = {
        ...(parsed.data.affiliation === undefined ? {} : { affiliation: parsed.data.affiliation }),
        ...(parsed.data.designation === undefined ? {} : { designation: parsed.data.designation }),
        ...(parsed.data.department === undefined ? {} : { department: parsed.data.department }),
        ...(parsed.data.country === undefined ? {} : { country: parsed.data.country }),
        ...(parsed.data.city === undefined ? {} : { city: parsed.data.city }),
        ...(parsed.data.gender === undefined ? {} : { gender: parsed.data.gender }),
        ...(parsed.data.passType === undefined ? {} : { passType: parsed.data.passType }),
      };

      if (parsed.data.categoryId !== undefined || parsed.data.participantCategory !== undefined) {
        const resolved = await this.resolveCategoryForWrite(tx, authorization.conferenceEditionId, {
          categoryId: parsed.data.categoryId,
          participantCategory: parsed.data.participantCategory,
        });
        profileData.participantCategory = resolved.participantCategory;
        if (resolved.categoryId) {
          profileData.category = { connect: { id: resolved.categoryId } };
        } else {
          profileData.category = { disconnect: true };
        }
      }

      if (Object.keys(profileData).length > 0) {
        await tx.participantProfile.update({ where: { membershipId }, data: profileData });
      }

      const userData: Prisma.UserUpdateInput = {
        ...(parsed.data.name === undefined ? {} : { name: parsed.data.name }),
        ...(parsed.data.phone === undefined ? {} : { phone: parsed.data.phone }),
      };
      if (Object.keys(userData).length > 0) {
        await tx.user.update({ where: { id: membership.userId }, data: userData });
      }

      const membershipData: Prisma.ConferenceMembershipUpdateInput = {
        ...(parsed.data.registrationType === undefined ? {} : { membershipType: parsed.data.registrationType }),
        ...(parsed.data.membershipStatus === undefined ? {} : { status: parsed.data.membershipStatus }),
      };
      if (Object.keys(membershipData).length > 0) {
        await tx.conferenceMembership.update({ where: { id: membership.id }, data: membershipData });
      }

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant.profile_updated',
          entityType: 'ConferenceMembership',
          entityId: membership.id,
          metadata: { fields: Object.keys(parsed.data).sort() },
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

  async revokeAccount(context: AuthorizationContext, membershipId: string, reason: string): Promise<ParticipantDetailRecord> {
    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.revoke']);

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
        throw new AppError('Administrator accounts are protected from participant revocation.', 409, 'PROTECTED_MEMBERSHIP');
      }
      if (membership.status === 'SUSPENDED' && membership.user.status === 'SUSPENDED') {
        throw new AppError('This participant account is already revoked.', 409, 'INVALID_MEMBERSHIP_TRANSITION');
      }

      const now = new Date();
      // 1. Revoke all pending invitations
      const pendingInvitations = await tx.invitation.findMany({
        where: { conferenceMembershipId: membership.id, acceptedAt: null, revokedAt: null },
        select: { id: true },
      });
      if (pendingInvitations.length > 0) {
        await tx.invitation.updateMany({
          where: { id: { in: pendingInvitations.map(({ id }) => id) }, acceptedAt: null, revokedAt: null },
          data: { revokedAt: now },
        });
      }

      // 2. Revoke all active UserSessions (tokens / refresh tokens)
      const sessionRevokeResult = await tx.userSession.updateMany({
        where: { userId: membership.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      // 3. Mark membership SUSPENDED (distinct from CANCELLED; preserves registration & attendance records)
      await tx.conferenceMembership.update({
        where: { id: membership.id },
        data: { status: 'SUSPENDED' },
      });

      // 4. Suspend user account if they have no other ACTIVE memberships in other conferences
      const otherActiveMemberships = await tx.conferenceMembership.count({
        where: {
          userId: membership.userId,
          id: { not: membership.id },
          status: 'ACTIVE',
        },
      });
      if (otherActiveMemberships === 0) {
        await tx.user.update({
          where: { id: membership.userId },
          data: { status: 'SUSPENDED' },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: membership.conferenceEdition.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant.account_revoked',
          entityType: 'ConferenceMembership',
          entityId: membership.id,
          metadata: {
            reason,
            priorMembershipStatus: membership.status,
            priorUserStatus: membership.user.status,
            revokedSessionCount: sessionRevokeResult.count,
            revokedAt: now.toISOString(),
            userId: membership.userId,
          },
        },
      });
    });

    return this.detail(context, membershipId);
  }

  async reactivateAccount(context: AuthorizationContext, membershipId: string, reason?: string): Promise<ParticipantDetailRecord> {
    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      assertPermissions(authorization, ['participant.revoke']);

      const membership = await tx.conferenceMembership.findFirst({
        where: { id: membershipId, conferenceEditionId: authorization.conferenceEditionId, participantProfile: { isNot: null } },
        select: {
          id: true,
          status: true,
          userId: true,
          user: { select: { status: true, emailVerifiedAt: true, passwordHash: true } },
          conferenceEdition: { select: { organizationId: true } },
        },
      });
      if (!membership) throw new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND');
      if (membership.status === 'ACTIVE' && membership.user.status === 'ACTIVE') {
        throw new AppError('This participant account is already active.', 409, 'INVALID_MEMBERSHIP_TRANSITION');
      }

      const isVerified = membership.user.emailVerifiedAt !== null && membership.user.passwordHash !== null;
      const nextMembershipStatus = isVerified ? 'ACTIVE' : 'PENDING';
      const nextUserStatus = isVerified ? 'ACTIVE' : 'PENDING';

      await tx.conferenceMembership.update({
        where: { id: membership.id },
        data: { status: nextMembershipStatus },
      });

      if (membership.user.status === 'SUSPENDED') {
        await tx.user.update({
          where: { id: membership.userId },
          data: { status: nextUserStatus },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: membership.conferenceEdition.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'participant.account_reactivated',
          entityType: 'ConferenceMembership',
          entityId: membership.id,
          metadata: {
            reason: reason ?? 'Reactivated by administrator',
            priorMembershipStatus: membership.status,
            nextMembershipStatus,
            userId: membership.userId,
          },
        },
      });
    });

    return this.detail(context, membershipId);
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
      await tx.userSession.updateMany({
        where: { userId: membership.userId, revokedAt: null },
        data: { revokedAt: now },
      });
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
      if (row.input.registrationId) {
        if (seenRegistrationIds.has(row.input.registrationId)) row.duplicateCode = 'DUPLICATE_REGISTRATION_ID_IN_FILE';
        else seenRegistrationIds.add(row.input.registrationId);
      }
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
          ...(row.input?.registrationId ? { registrationId: row.input.registrationId } : {}),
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
          const failure = this.importFailure(error, row.rowNumber, row.input?.registrationId ?? '');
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

  private computeInvitationStatus(
    invitation: { id: string; expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null } | undefined,
    deliveryAction: string | undefined,
  ): ParticipantInvitationDetails['status'] {
    if (!invitation) return null;
    if (invitation.acceptedAt) return 'ACCEPTED';
    if (deliveryAction === 'invitation.delivery_failed') return 'FAILED';
    if (invitation.revokedAt) return 'REVOKED';
    if (invitation.expiresAt <= new Date()) return 'EXPIRED';
    return deliveryAction === 'invitation.delivery_succeeded' ? 'SENT' : 'PENDING';
  }

  private directoryRecord(
    row: {
      id: string;
      registrationId: string;
      membershipType: string;
      status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
      createdAt: Date;
      invitations?: Array<{ id: string; expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null }>;
      user: { id: string; name: string; email: string; phone: string | null; status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED'; emailVerifiedAt: Date | null };
      participantProfile: {
        affiliation: string | null;
        designation: string | null;
        department: string | null;
        country: string | null;
        city: string | null;
        gender: string | null;
        participantCategory: string | null;
        categoryId: string | null;
        passType: ParticipantPassType;
        category: { color: string | null; name: string } | null;
      } | null;
    },
    deliveryMap: Map<string, string>,
  ): ParticipantDirectoryRecord {
    const invitation = row.invitations?.[0];
    const deliveryAction = invitation ? deliveryMap.get(invitation.id) : undefined;
    return {
      participantId: row.user.id,
      membershipId: row.id,
      registrationId: row.registrationId,
      name: row.user.name,
      email: row.user.email,
      phone: row.user.phone,
      affiliation: row.participantProfile?.affiliation ?? null,
      designation: row.participantProfile?.designation ?? null,
      department: row.participantProfile?.department ?? null,
      country: row.participantProfile?.country ?? null,
      city: row.participantProfile?.city ?? null,
      gender: row.participantProfile?.gender ?? null,
      participantCategory: row.participantProfile?.category?.name ?? row.participantProfile?.participantCategory ?? null,
      categoryId: row.participantProfile?.categoryId ?? null,
      categoryColor: row.participantProfile?.category?.color ?? null,
      passType: row.participantProfile?.passType ?? 'BOTH',
      registrationType: row.membershipType,
      membershipStatus: row.status,
      accountStatus: row.user.status,
      activationStatus: row.user.emailVerifiedAt ? 'ACTIVATED' : 'PENDING',
      invitationStatus: this.computeInvitationStatus(invitation, deliveryAction),
      createdAt: row.createdAt,
    };
  }

  private escapeLikePattern(value: string): string {
    return value.replace(/[\\%_]/g, (character) => `\\${character}`);
  }

  private isUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }
}
