import type { Prisma, PrismaClient, SpeakerStatus } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { normalizeEmail } from '../../common/utils/email.js';
import { hashPassword } from '../auth/password.service.js';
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
const memberAlreadyExists = () => new AppError('This user is already a member of this conference.', 409, 'MEMBER_ALREADY_EXISTS');
const externalSpeakerConflict = () => new AppError('An external speaker record conflicts with an existing account or registration.', 409, 'EXTERNAL_SPEAKER_CONFLICT');
const isUniqueConstraintError = (error: unknown): error is { code: string; meta?: unknown } =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
const uniqueConstraintTarget = (error: { meta?: unknown }) => {
  if (!error.meta || typeof error.meta !== 'object') return '';
  const target = 'target' in error.meta ? (error.meta as { target?: unknown }).target : undefined;
  if (Array.isArray(target)) return target.join('_').toLowerCase();
  if (typeof target === 'string') return target.toLowerCase();
  return JSON.stringify(error.meta).toLowerCase();
};
const canViewInternalNotes = (context: AuthorizationContext) =>
  hasPermissions(context, ['speaker.update', 'speaker.status.manage', 'speaker.manage'], 'ANY');

function buildSpeakerIdPrefix(editionCode: string): string {
  const cleaned = editionCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return `${cleaned.slice(0, 8) || 'CONF'}-SPK`;
}

export type SpeakerInvitationStatus = 'PENDING' | 'SENT' | 'FAILED' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED' | null;

export interface SpeakerRecord {
  id: string;
  membershipId: string;
  conferenceEditionId: string;
  displayName: string | null;
  name: string;
  email: string;
  phone: string | null;
  registrationId: string;
  membershipStatus: string;
  accountStatus: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
  activationStatus: 'ACTIVATED' | 'PENDING';
  invitationStatus: SpeakerInvitationStatus;
  assignedSessionsCount: number;
  bio: string | null;
  designation: string | null;
  affiliation: string | null;
  department: string | null;
  country: string | null;
  city: string | null;
  expertise: string[];
  experience: string | null;
  speakerType: string | null;
  linkedinUrl: string | null;
  websiteUrl: string | null;
  photoUrl: string | null;
  status: SpeakerStatus;
  internalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpeakerAssignedSession {
  id: string;
  title: string;
  sessionType: string;
  status: string;
  startsAt: Date | null;
  endsAt: Date | null;
  role: string;
}

export interface SpeakerAuditEntry {
  id: string;
  action: string;
  actorName: string | null;
  createdAt: Date;
  metadata: Record<string, unknown> | null;
}

export interface SpeakerDetailRecord extends SpeakerRecord {
  joinedAt: Date | null;
  lastLoginAt: Date | null;
  invitation: {
    status: SpeakerInvitationStatus;
    sentAt: Date | null;
    expiresAt: Date | null;
    lastDeliveryStatus: 'SENT' | 'FAILED' | 'PENDING' | null;
  };
  assignedSessions: SpeakerAssignedSession[];
  auditHistory: SpeakerAuditEntry[];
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
  accountStatus: 'PENDING' | 'ACTIVE';
  membershipStatus: 'PENDING' | 'ACTIVE';
  creationMethod: 'PASSWORD_CREATED' | 'INVITATION_SENT';
  invitationDeliveryStatus: 'SENT' | 'FAILED' | 'NOT_REQUIRED';
}

export interface SpeakerOverviewAnalytics {
  kpis: {
    totalSpeakers: number;
    activeSpeakers: number;
    pendingInvitations: number;
    acceptedInvitations: number;
    expiredOrFailedInvitations: number;
    speakersWithSessions: number;
    speakersWithoutSessions: number;
    revokedAccounts: number;
  };
  distribution: {
    byStatus: Array<{ status: string; count: number }>;
    byType: Array<{ speakerType: string; count: number }>;
    byOrganization: Array<{ organization: string; count: number }>;
  };
  sessions: {
    totalSessionAssignments: number;
    upcomingSessionsCount: number;
    multiSessionSpeakersCount: number;
  };
  needsAttention: {
    pendingInvitationsCount: number;
    expiredOrFailedInvitationsCount: number;
    missingProfilesCount: number;
    unassignedSpeakersCount: number;
    revokedAccountsCount: number;
  };
  recentActivity: SpeakerAuditEntry[];
}

export class AdminSpeakerService {
  constructor(
    private readonly client: PrismaClient,
    private readonly invitations: InvitationService,
  ) {}

  async previewNextSpeakerId(context: AuthorizationContext): Promise<{ prefix: string; previewSpeakerId: string }> {
    assertPermissions(context, ['speaker.create', 'speaker.manage'], 'ANY');
    const edition = await this.client.conferenceEdition.findUnique({
      where: { id: context.conferenceEditionId },
      select: { editionCode: true },
    });
    if (!edition) throw new AppError('Conference edition was not found.', 404, 'EDITION_NOT_FOUND');
    const prefix = buildSpeakerIdPrefix(edition.editionCode);
    const nextNumber = await this.findNextSequenceNumber(this.client, context.conferenceEditionId, prefix);
    return {
      prefix,
      previewSpeakerId: `${prefix}-${String(nextNumber).padStart(5, '0')}`,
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
    return (rows[0]?.max_num ?? 0) + 1;
  }

  private async generateUniqueSpeakerId(
    tx: Prisma.TransactionClient,
    conferenceEditionId: string,
  ): Promise<string> {
    await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${conferenceEditionId} || ':speaker-id', 0)) IS NULL`;

    const edition = await tx.conferenceEdition.findUnique({
      where: { id: conferenceEditionId },
      select: { editionCode: true },
    });
    const prefix = buildSpeakerIdPrefix(edition?.editionCode ?? 'CONF');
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

    throw new AppError('Could not allocate a unique speaker ID.', 500, 'SPEAKER_ID_GENERATION_FAILED');
  }

  private computeInvitationStatus(
    invitation: { id: string; expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null } | undefined,
    deliveryAction: string | undefined,
  ): SpeakerInvitationStatus {
    if (!invitation) return null;
    if (invitation.acceptedAt) return 'ACCEPTED';
    if (deliveryAction === 'invitation.delivery_failed') return 'FAILED';
    if (invitation.revokedAt) return 'REVOKED';
    if (invitation.expiresAt <= new Date()) return 'EXPIRED';
    return deliveryAction === 'invitation.delivery_succeeded' ? 'SENT' : 'PENDING';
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

  private mapSpeakerRecord(
    record: {
      id: string;
      membershipId: string;
      conferenceEditionId: string;
      displayName: string | null;
      bio: string | null;
      designation: string | null;
      affiliation: string | null;
      department: string | null;
      country: string | null;
      city: string | null;
      expertise: string[];
      experience: string | null;
      speakerType: string | null;
      linkedinUrl: string | null;
      websiteUrl: string | null;
      photoUrl: string | null;
      status: SpeakerStatus;
      internalNotes: string | null;
      createdAt: Date;
      updatedAt: Date;
      membership: {
        registrationId: string;
        status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
        user: {
          id: string;
          name: string;
          email: string;
          phone: string | null;
          status: 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
          emailVerifiedAt: Date | null;
        };
        invitations?: Array<{ id: string; expiresAt: Date; acceptedAt: Date | null; revokedAt: Date | null }>;
      };
      _count?: { sessionSpeakers: number };
    },
    mayViewNotes: boolean,
    deliveryMap: Map<string, string>,
  ): SpeakerRecord {
    const invitation = record.membership.invitations?.[0];
    const deliveryAction = invitation ? deliveryMap.get(invitation.id) : undefined;
    return {
      id: record.id,
      membershipId: record.membershipId,
      conferenceEditionId: record.conferenceEditionId,
      displayName: record.displayName,
      name: record.membership.user.name,
      email: record.membership.user.email,
      phone: record.membership.user.phone,
      registrationId: record.membership.registrationId,
      membershipStatus: record.membership.status,
      accountStatus: record.membership.user.status,
      activationStatus: record.membership.user.emailVerifiedAt ? 'ACTIVATED' : 'PENDING',
      invitationStatus: this.computeInvitationStatus(invitation, deliveryAction),
      assignedSessionsCount: record._count?.sessionSpeakers ?? 0,
      bio: record.bio,
      designation: record.designation,
      affiliation: record.affiliation,
      department: record.department,
      country: record.country,
      city: record.city,
      expertise: record.expertise,
      experience: record.experience,
      speakerType: record.speakerType,
      linkedinUrl: record.linkedinUrl,
      websiteUrl: record.websiteUrl,
      photoUrl: record.photoUrl,
      status: record.status,
      internalNotes: mayViewNotes ? record.internalNotes : null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  private escapeLikePattern(value: string): string {
    return value.replace(/[\\%_]/g, (character) => `\\${character}`);
  }

  async list(context: AuthorizationContext, query: ParsedSpeakerDirectoryQuery): Promise<SpeakerDirectoryPage> {
    assertPermissions(context, ['speaker.read', 'speaker.manage'], 'ANY');
    const mayViewNotes = canViewInternalNotes(context);

    const searchQuery = query.search?.trim().replace(/\s+/g, ' ');
    let rankedSpeakerIds: string[] | null = null;

    if (searchQuery && searchQuery.length > 0) {
      const prefixPattern = `${this.escapeLikePattern(searchQuery)}%`;
      const containsPattern = `%${this.escapeLikePattern(searchQuery)}%`;
      const fuzzyThreshold = searchQuery.length <= 4 ? 0.2 : 0.25;

      const matched = await this.client.$queryRaw<Array<{ id: string }>>`
        SELECT sp."id"
        FROM "SpeakerProfile" sp
        INNER JOIN "ConferenceMembership" cm ON cm."id" = sp."membershipId"
        INNER JOIN "User" u ON u."id" = cm."userId"
        WHERE sp."conferenceEditionId" = ${context.conferenceEditionId}::uuid
          AND (
            cm."registrationId" ILIKE ${containsPattern} ESCAPE '\'
            OR COALESCE(sp."displayName", '') ILIKE ${containsPattern} ESCAPE '\'
            OR u."name" ILIKE ${containsPattern} ESCAPE '\'
            OR u."normalizedEmail" ILIKE ${containsPattern} ESCAPE '\'
            OR COALESCE(sp."affiliation", '') ILIKE ${containsPattern} ESCAPE '\'
            OR COALESCE(sp."designation", '') ILIKE ${containsPattern} ESCAPE '\'
            OR ${searchQuery} = ANY(sp."expertise")
            OR similarity(u."name", ${searchQuery}) >= ${fuzzyThreshold}
            OR similarity(COALESCE(sp."displayName", ''), ${searchQuery}) >= ${fuzzyThreshold}
            OR similarity(cm."registrationId", ${searchQuery}) >= ${fuzzyThreshold}
            OR similarity(COALESCE(sp."affiliation", ''), ${searchQuery}) >= ${fuzzyThreshold}
          )
        ORDER BY
          CASE
            WHEN LOWER(cm."registrationId") = LOWER(${searchQuery}) THEN 1
            WHEN LOWER(u."normalizedEmail") = LOWER(${searchQuery}) THEN 1
            WHEN cm."registrationId" ILIKE ${prefixPattern} ESCAPE '\' THEN 2
            WHEN u."name" ILIKE ${prefixPattern} ESCAPE '\' OR COALESCE(sp."displayName", '') ILIKE ${prefixPattern} ESCAPE '\' THEN 2
            WHEN cm."registrationId" ILIKE ${containsPattern} ESCAPE '\'
              OR u."name" ILIKE ${containsPattern} ESCAPE '\'
              OR COALESCE(sp."displayName", '') ILIKE ${containsPattern} ESCAPE '\'
              OR u."normalizedEmail" ILIKE ${containsPattern} ESCAPE '\'
              OR COALESCE(sp."affiliation", '') ILIKE ${containsPattern} ESCAPE '\'
              OR COALESCE(sp."designation", '') ILIKE ${containsPattern} ESCAPE '\' THEN 3
            ELSE 4
          END ASC,
          GREATEST(
            similarity(cm."registrationId", ${searchQuery}),
            similarity(u."name", ${searchQuery}),
            similarity(COALESCE(sp."displayName", ''), ${searchQuery}),
            similarity(COALESCE(sp."affiliation", ''), ${searchQuery})
          ) DESC,
          sp."createdAt" DESC
      `;

      rankedSpeakerIds = matched.map((r) => r.id);
      if (rankedSpeakerIds.length === 0) {
        return {
          speakers: [],
          pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 1 },
        };
      }
    }

    const andClauses: Prisma.SpeakerProfileWhereInput[] = [];
    if (query.speakerType) {
      andClauses.push({ speakerType: { equals: query.speakerType, mode: 'insensitive' } });
    }
    if (query.accountStatus) {
      andClauses.push({ membership: { user: { status: query.accountStatus } } });
    }
    if (query.sessionFilter === 'ASSIGNED') {
      andClauses.push({ sessionSpeakers: { some: {} } });
    } else if (query.sessionFilter === 'UNASSIGNED') {
      andClauses.push({ sessionSpeakers: { none: {} } });
    }
    if (query.missingProfile === 'true') {
      andClauses.push({
        OR: [
          { bio: null },
          { bio: '' },
          { affiliation: null },
          { affiliation: '' },
        ],
      });
    }
    if (rankedSpeakerIds) {
      andClauses.push({ id: { in: rankedSpeakerIds } });
    }

    const where: Prisma.SpeakerProfileWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.country ? { country: { equals: query.country, mode: 'insensitive' } } : {}),
      ...(andClauses.length > 0 ? { AND: andClauses } : {}),
    };

    const includeFields = {
      membership: {
        select: {
          registrationId: true,
          status: true,
          user: {
            select: { id: true, name: true, email: true, phone: true, status: true, emailVerifiedAt: true },
          },
          invitations: {
            orderBy: { createdAt: 'desc' as const },
            take: 1,
            select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true },
          },
        },
      },
      _count: { select: { sessionSpeakers: true } },
    };

    const skip = (query.page - 1) * query.limit;

    // If invitationStatus filter is specified, filter in-memory after fetching edition rows (clean and accurate against AuditLog delivery status)
    if (query.invitationStatus) {
      const allFiltered = await this.client.speakerProfile.findMany({
        where,
        orderBy: { createdAt: query.sortOrder },
        include: includeFields,
      });
      const deliveryMap = await this.fetchInvitationDeliveries(
        allFiltered.map((r) => r.membership.invitations[0]?.id).filter((id): id is string => Boolean(id)),
      );
      const mapped = allFiltered
        .map((r) => this.mapSpeakerRecord(r, mayViewNotes, deliveryMap))
        .filter((s) => s.invitationStatus === query.invitationStatus);

      const total = mapped.length;
      return {
        speakers: mapped.slice(skip, skip + query.limit),
        pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) || 1 },
      };
    }

    if (rankedSpeakerIds) {
      const matchingFiltered = await this.client.speakerProfile.findMany({
        where,
        select: { id: true },
      });
      const allowedSet = new Set(matchingFiltered.map((r) => r.id));
      const orderedIds = rankedSpeakerIds.filter((id) => allowedSet.has(id));
      const total = orderedIds.length;
      const pageIds = orderedIds.slice(skip, skip + query.limit);
      if (pageIds.length === 0) {
        return {
          speakers: [],
          pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) || 1 },
        };
      }
      const records = await this.client.speakerProfile.findMany({
        where: { id: { in: pageIds } },
        include: includeFields,
      });
      const recordMap = new Map(records.map((r) => [r.id, r]));
      const orderedRecords = pageIds.map((id) => recordMap.get(id)).filter((r): r is NonNullable<typeof r> => Boolean(r));
      const deliveryMap = await this.fetchInvitationDeliveries(
        orderedRecords.map((r) => r.membership.invitations[0]?.id).filter((id): id is string => Boolean(id)),
      );
      return {
        speakers: orderedRecords.map((r) => this.mapSpeakerRecord(r, mayViewNotes, deliveryMap)),
        pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) || 1 },
      };
    }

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
        skip,
        take: query.limit,
        include: includeFields,
      }),
    ]);

    const deliveryMap = await this.fetchInvitationDeliveries(
      records.map((r) => r.membership.invitations[0]?.id).filter((id): id is string => Boolean(id)),
    );

    return {
      speakers: records.map((record) => this.mapSpeakerRecord(record, mayViewNotes, deliveryMap)),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  }

  async detail(context: AuthorizationContext, speakerId: string): Promise<SpeakerDetailRecord> {
    assertPermissions(context, ['speaker.read', 'speaker.manage'], 'ANY');
    const mayViewNotes = canViewInternalNotes(context);

    const record = await this.client.speakerProfile.findFirst({
      where: {
        id: speakerId,
        conferenceEditionId: context.conferenceEditionId,
      },
      include: {
        membership: {
          select: {
            registrationId: true,
            status: true,
            joinedAt: true,
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                phone: true,
                status: true,
                emailVerifiedAt: true,
                lastLoginAt: true,
              },
            },
            invitations: {
              orderBy: { createdAt: 'desc' },
              take: 1,
              select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true, createdAt: true },
            },
          },
        },
        sessionSpeakers: {
          include: {
            session: {
              select: {
                id: true,
                title: true,
                sessionType: true,
                status: true,
                startTime: true,
                endTime: true,
              },
            },
          },
          orderBy: { session: { startTime: 'asc' } },
        },
        _count: { select: { sessionSpeakers: true } },
      },
    });

    if (!record) {
      throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
    }

    const invitation = record.membership.invitations[0];
    const deliveryMap = invitation ? await this.fetchInvitationDeliveries([invitation.id]) : new Map<string, string>();
    const deliveryAction = invitation ? deliveryMap.get(invitation.id) : undefined;
    const invitationStatus = this.computeInvitationStatus(invitation, deliveryAction);

    const auditLogs = await this.client.auditLog.findMany({
      where: {
        conferenceEditionId: context.conferenceEditionId,
        OR: [
          { entityType: 'SpeakerProfile', entityId: record.id },
          { entityType: 'ConferenceMembership', entityId: record.membershipId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        actorUser: { select: { name: true } },
      },
    });

    return {
      ...this.mapSpeakerRecord(record, mayViewNotes, deliveryMap),
      joinedAt: record.membership.joinedAt,
      lastLoginAt: record.membership.user.lastLoginAt,
      invitation: {
        status: invitationStatus,
        sentAt: invitation?.createdAt ?? null,
        expiresAt: invitation?.expiresAt ?? null,
        lastDeliveryStatus: !invitation ? null
          : deliveryAction === 'invitation.delivery_failed' ? 'FAILED'
            : deliveryAction === 'invitation.delivery_succeeded' ? 'SENT' : 'PENDING',
      },
      assignedSessions: record.sessionSpeakers.map((ss) => ({
        id: ss.session.id,
        title: ss.session.title,
        sessionType: ss.session.sessionType,
        status: ss.session.status,
        startsAt: ss.session.startTime,
        endsAt: ss.session.endTime,
        role: ss.role,
      })),
      auditHistory: auditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        actorName: log.actorUser?.name ?? null,
        createdAt: log.createdAt,
        metadata: (log.metadata as Record<string, unknown> | null) ?? null,
      })),
    };
  }

  async overview(context: AuthorizationContext): Promise<SpeakerOverviewAnalytics> {
    assertPermissions(context, ['speaker.read', 'speaker.manage'], 'ANY');
    const editionId = context.conferenceEditionId;
    const now = new Date();

    const [speakers, recentLogs] = await Promise.all([
      this.client.speakerProfile.findMany({
        where: { conferenceEditionId: editionId },
        include: {
          membership: {
            select: {
              status: true,
              user: { select: { status: true } },
              invitations: {
                orderBy: { createdAt: 'desc' },
                take: 1,
                select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true },
              },
            },
          },
          sessionSpeakers: {
            select: {
              session: { select: { startTime: true } },
            },
          },
        },
      }),
      this.client.auditLog.findMany({
        where: {
          conferenceEditionId: editionId,
          entityType: 'SpeakerProfile',
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { actorUser: { select: { name: true } } },
      }),
    ]);

    const deliveryMap = await this.fetchInvitationDeliveries(
      speakers.map((s) => s.membership.invitations[0]?.id).filter((id): id is string => Boolean(id)),
    );

    let activeSpeakers = 0;
    let pendingInvitations = 0;
    let acceptedInvitations = 0;
    let expiredOrFailedInvitations = 0;
    let speakersWithSessions = 0;
    let speakersWithoutSessions = 0;
    let revokedAccounts = 0;
    let missingProfilesCount = 0;
    let totalSessionAssignments = 0;
    let upcomingSessionsCount = 0;
    let multiSessionSpeakersCount = 0;

    const statusCounts = new Map<string, number>();
    const typeCounts = new Map<string, number>();
    const orgCounts = new Map<string, number>();

    for (const sp of speakers) {
      statusCounts.set(sp.status, (statusCounts.get(sp.status) ?? 0) + 1);
      const st = sp.speakerType || 'Unspecified';
      typeCounts.set(st, (typeCounts.get(st) ?? 0) + 1);
      if (sp.affiliation && sp.affiliation.trim()) {
        const org = sp.affiliation.trim();
        orgCounts.set(org, (orgCounts.get(org) ?? 0) + 1);
      }

      if (sp.status === 'CONFIRMED') activeSpeakers += 1;
      if (sp.membership.status === 'SUSPENDED' || sp.membership.user.status === 'SUSPENDED') {
        revokedAccounts += 1;
      }
      if (!sp.bio || !sp.bio.trim() || !sp.affiliation || !sp.affiliation.trim()) {
        missingProfilesCount += 1;
      }

      const sessionCount = sp.sessionSpeakers.length;
      totalSessionAssignments += sessionCount;
      if (sessionCount > 0) speakersWithSessions += 1;
      else speakersWithoutSessions += 1;
      if (sessionCount > 1) multiSessionSpeakersCount += 1;
      for (const ss of sp.sessionSpeakers) {
        if (ss.session.startTime && ss.session.startTime > now) upcomingSessionsCount += 1;
      }

      const inv = sp.membership.invitations[0];
      const invStatus = this.computeInvitationStatus(inv, inv ? deliveryMap.get(inv.id) : undefined);
      if (invStatus === 'SENT' || invStatus === 'PENDING') pendingInvitations += 1;
      else if (invStatus === 'ACCEPTED') acceptedInvitations += 1;
      else if (invStatus === 'EXPIRED' || invStatus === 'FAILED') expiredOrFailedInvitations += 1;
    }

    return {
      kpis: {
        totalSpeakers: speakers.length,
        activeSpeakers,
        pendingInvitations,
        acceptedInvitations,
        expiredOrFailedInvitations,
        speakersWithSessions,
        speakersWithoutSessions,
        revokedAccounts,
      },
      distribution: {
        byStatus: Array.from(statusCounts.entries()).map(([status, count]) => ({ status, count })),
        byType: Array.from(typeCounts.entries()).map(([speakerType, count]) => ({ speakerType, count })),
        byOrganization: Array.from(orgCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([organization, count]) => ({ organization, count })),
      },
      sessions: {
        totalSessionAssignments,
        upcomingSessionsCount,
        multiSessionSpeakersCount,
      },
      needsAttention: {
        pendingInvitationsCount: pendingInvitations,
        expiredOrFailedInvitationsCount: expiredOrFailedInvitations,
        missingProfilesCount,
        unassignedSpeakersCount: speakersWithoutSessions,
        revokedAccountsCount: revokedAccounts,
      },
      recentActivity: recentLogs.map((log) => ({
        id: log.id,
        action: log.action,
        actorName: log.actorUser?.name ?? null,
        createdAt: log.createdAt,
        metadata: (log.metadata as Record<string, unknown> | null) ?? null,
      })),
    };
  }

  async eligibleMembers(context: AuthorizationContext, search?: string): Promise<EligibleMemberRecord[]> {
    assertPermissions(context, ['speaker.create', 'speaker.manage'], 'ANY');

    const members = await this.client.conferenceMembership.findMany({
      where: {
        conferenceEditionId: context.conferenceEditionId,
        status: { in: ['ACTIVE', 'PENDING'] },
        speakerProfile: null,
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
            user: { select: { id: true, name: true, email: true, phone: true, status: true, emailVerifiedAt: true } },
            speakerProfile: { select: { id: true } },
          },
        });

        if (!membership) {
          throw new AppError('Conference membership was not found in this conference.', 404, 'MEMBERSHIP_NOT_FOUND');
        }
        if (membership.speakerProfile) throw speakerConflict();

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
            city: input.city ?? null,
            expertise: input.expertise ?? [],
            experience: input.experience ?? null,
            speakerType: input.speakerType ?? null,
            linkedinUrl: input.linkedinUrl ?? null,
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

        return this.mapSpeakerRecord(
          {
            ...created,
            membership: {
              registrationId: membership.registrationId,
              status: membership.status,
              user: membership.user,
            },
          },
          canViewInternalNotes(authorization),
          new Map(),
        );
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) throw speakerConflict();
      throw error;
    }
  }

  async inviteExternal(context: AuthorizationContext, input: ParsedInviteExternalSpeaker): Promise<CreatedExternalSpeaker> {
    const normalizedEmail = normalizeEmail(input.email);
    const hasPassword = typeof input.password === 'string' && input.password.length > 0;
    const preparedPasswordHash = hasPassword ? await hashPassword(input.password!) : null;

    let created: {
      speakerId: string;
      membershipId: string;
      userId: string;
      registrationId: string;
      name: string;
      email: string;
      status: SpeakerStatus;
      accountStatus: 'PENDING' | 'ACTIVE';
      membershipStatus: 'PENDING' | 'ACTIVE';
    };

    try {
      created = await this.client.$transaction(async (tx) => {
        const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
        if (!hasPermissions(authorization, ['speaker.manage']) && !hasPermissions(authorization, ['speaker.create'])) {
          throw forbidden();
        }
        if (!hasPassword && !hasPermissions(authorization, ['invitation.create'])) {
          throw forbidden();
        }
        if (input.internalNotes !== undefined && !canViewInternalNotes(authorization)) throw forbidden();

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

        const globalUser = await tx.user.findUnique({
          where: { normalizedEmail },
          select: { id: true },
        });
        if (globalUser) {
          throw accountLinkRequired();
        }

        const registrationId = input.registrationId
          ? input.registrationId.trim().toUpperCase()
          : await this.generateUniqueSpeakerId(tx, authorization.conferenceEditionId);

        const existingReg = await tx.conferenceMembership.findUnique({
          where: { registrationId_conferenceEditionId: { registrationId, conferenceEditionId: authorization.conferenceEditionId } },
          select: { id: true },
        });
        if (existingReg) {
          throw new AppError('Registration ID conflict for external speaker.', 409, 'REGISTRATION_ID_CONFLICT');
        }

        const now = new Date();
        const accountStatus = hasPassword ? 'ACTIVE' : 'PENDING';
        const membershipStatus = hasPassword ? 'ACTIVE' : 'PENDING';
        const speakerStatus: SpeakerStatus = input.status ?? (hasPassword ? 'CONFIRMED' : 'INVITED');

        const user = await tx.user.create({
          data: {
            email: normalizedEmail,
            normalizedEmail,
            name: input.name,
            ...(input.phone ? { phone: input.phone } : {}),
            status: accountStatus,
            passwordHash: preparedPasswordHash,
            emailVerifiedAt: hasPassword ? now : null,
          },
        });

        const membership = await tx.conferenceMembership.create({
          data: {
            userId: user.id,
            conferenceEditionId: authorization.conferenceEditionId,
            registrationId,
            membershipType: 'SPEAKER',
            status: membershipStatus,
            joinedAt: hasPassword ? now : null,
          },
        });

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
            city: input.city ?? null,
            expertise: input.expertise ?? [],
            experience: input.experience ?? null,
            speakerType: input.speakerType ?? null,
            linkedinUrl: input.linkedinUrl ?? null,
            websiteUrl: input.websiteUrl ?? null,
            photoUrl: input.photoUrl ?? null,
            status: speakerStatus,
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
              creationMethod: hasPassword ? 'PASSWORD_CREATED' : 'INVITATION_SENT',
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
          accountStatus,
          membershipStatus,
        };
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (isUniqueConstraintError(error)) {
        const target = uniqueConstraintTarget(error);
        if (target.includes('normalizedemail') || target.includes('normalized_email')) throw accountLinkRequired();
        if (target.includes('registrationid') || target.includes('registration_id') || target.includes('registration_edition')) {
          throw new AppError('Registration ID conflict for external speaker.', 409, 'REGISTRATION_ID_CONFLICT');
        }
        throw externalSpeakerConflict();
      }
      throw error;
    }

    // Scenario 1: Password provided -> NO invitation email!
    if (hasPassword) {
      return {
        ...created,
        creationMethod: 'PASSWORD_CREATED',
        invitationDeliveryStatus: 'NOT_REQUIRED',
      };
    }

    // Scenario 2: Password empty -> Issue activation invitation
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
      creationMethod: 'INVITATION_SENT',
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
            select: {
              id: true,
              userId: true,
              registrationId: true,
              status: true,
              user: { select: { id: true, name: true, email: true, phone: true, status: true, emailVerifiedAt: true } },
              invitations: {
                orderBy: { createdAt: 'desc' },
                take: 1,
                select: { id: true, expiresAt: true, acceptedAt: true, revokedAt: true },
              },
            },
          },
          _count: { select: { sessionSpeakers: true } },
        },
      });

      if (!existing) {
        throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
      }

      if (input.name !== undefined || input.phone !== undefined) {
        await tx.user.update({
          where: { id: existing.membership.userId },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.phone !== undefined ? { phone: input.phone } : {}),
          },
        });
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
          ...(input.city !== undefined ? { city: input.city } : {}),
          ...(input.expertise !== undefined ? { expertise: input.expertise } : {}),
          ...(input.experience !== undefined ? { experience: input.experience } : {}),
          ...(input.speakerType !== undefined ? { speakerType: input.speakerType } : {}),
          ...(input.linkedinUrl !== undefined ? { linkedinUrl: input.linkedinUrl } : {}),
          ...(input.websiteUrl !== undefined ? { websiteUrl: input.websiteUrl } : {}),
          ...(input.photoUrl !== undefined ? { photoUrl: input.photoUrl } : {}),
          ...(input.status !== undefined ? { status: input.status } : {}),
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
            changedFields: Object.keys(input).sort(),
          },
        },
      });

      const refreshedUser = await tx.user.findUniqueOrThrow({
        where: { id: existing.membership.userId },
        select: { id: true, name: true, email: true, phone: true, status: true, emailVerifiedAt: true },
      });

      return this.mapSpeakerRecord(
        {
          ...updated,
          membership: {
            registrationId: existing.membership.registrationId,
            status: existing.membership.status,
            user: refreshedUser,
            invitations: existing.membership.invitations,
          },
          _count: existing._count,
        },
        true,
        new Map(),
      );
    });
  }

  async revokeAccount(context: AuthorizationContext, speakerId: string, reason: string): Promise<SpeakerDetailRecord> {
    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      if (!hasPermissions(authorization, ['speaker.status.manage'])
        && !hasPermissions(authorization, ['speaker.manage'])
        && !hasPermissions(authorization, ['participant.revoke'])) {
        throw forbidden();
      }

      const speaker = await tx.speakerProfile.findFirst({
        where: { id: speakerId, conferenceEditionId: authorization.conferenceEditionId },
        select: {
          id: true,
          membershipId: true,
          membership: {
            select: {
              id: true,
              status: true,
              membershipType: true,
              userId: true,
              membershipRoles: { select: { conferenceRole: { select: { code: true } } } },
              user: { select: { status: true } },
            },
          },
        },
      });
      if (!speaker) {
        throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
      }

      const membership = speaker.membership;
      if (membership.membershipType === 'ADMINISTRATOR'
        || membership.membershipRoles.some(({ conferenceRole }) => conferenceRole.code === 'ADMINISTRATOR')) {
        throw new AppError('Administrator accounts are protected from speaker account revocation.', 409, 'PROTECTED_MEMBERSHIP');
      }
      if (membership.status === 'SUSPENDED' && membership.user.status === 'SUSPENDED') {
        throw new AppError('This speaker account is already revoked.', 409, 'INVALID_MEMBERSHIP_TRANSITION');
      }

      const now = new Date();
      // 1. Revoke pending invitations
      await tx.invitation.updateMany({
        where: { conferenceMembershipId: membership.id, acceptedAt: null, revokedAt: null },
        data: { revokedAt: now },
      });

      // 2. Revoke all active UserSessions
      const sessionResult = await tx.userSession.updateMany({
        where: { userId: membership.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      // 3. Suspend membership (preserving speaker profile and session assignments!)
      await tx.conferenceMembership.update({
        where: { id: membership.id },
        data: { status: 'SUSPENDED' },
      });

      // 4. Suspend global user if no other ACTIVE memberships exist
      const otherActive = await tx.conferenceMembership.count({
        where: { userId: membership.userId, id: { not: membership.id }, status: 'ACTIVE' },
      });
      if (otherActive === 0) {
        await tx.user.update({
          where: { id: membership.userId },
          data: { status: 'SUSPENDED' },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'speaker.account_revoked',
          entityType: 'SpeakerProfile',
          entityId: speaker.id,
          metadata: {
            membershipId: membership.id,
            userId: membership.userId,
            reason,
            revokedSessionCount: sessionResult.count,
            revokedAt: now.toISOString(),
          },
        },
      });
    });

    return this.detail(context, speakerId);
  }

  async reactivateAccount(context: AuthorizationContext, speakerId: string, reason?: string): Promise<SpeakerDetailRecord> {
    await this.client.$transaction(async (tx) => {
      const authorization = await resolveAuthorizationContext(tx, context, context.conferenceEditionId);
      if (!hasPermissions(authorization, ['speaker.status.manage'])
        && !hasPermissions(authorization, ['speaker.manage'])
        && !hasPermissions(authorization, ['participant.revoke'])) {
        throw forbidden();
      }

      const speaker = await tx.speakerProfile.findFirst({
        where: { id: speakerId, conferenceEditionId: authorization.conferenceEditionId },
        select: {
          id: true,
          membershipId: true,
          membership: {
            select: {
              id: true,
              status: true,
              userId: true,
              user: { select: { status: true, emailVerifiedAt: true, passwordHash: true } },
            },
          },
        },
      });
      if (!speaker) {
        throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
      }

      const { membership } = speaker;
      if (membership.status === 'ACTIVE' && membership.user.status === 'ACTIVE') {
        throw new AppError('This speaker account is already active.', 409, 'INVALID_MEMBERSHIP_TRANSITION');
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
          organizationId: authorization.organizationId,
          conferenceEditionId: authorization.conferenceEditionId,
          actorUserId: authorization.userId,
          action: 'speaker.account_reactivated',
          entityType: 'SpeakerProfile',
          entityId: speaker.id,
          metadata: {
            membershipId: membership.id,
            userId: membership.userId,
            reason: reason ?? 'Reactivated by administrator',
            nextMembershipStatus,
          },
        },
      });
    });

    return this.detail(context, speakerId);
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
            select: {
              registrationId: true,
              status: true,
              user: { select: { id: true, name: true, email: true, phone: true, status: true, emailVerifiedAt: true } },
            },
          },
          _count: { select: { sessionSpeakers: true } },
        },
      });

      if (!existing) {
        throw new AppError('Speaker profile was not found in this conference.', 404, 'SPEAKER_NOT_FOUND');
      }

      if (existing.status === input.status) {
        return this.mapSpeakerRecord(existing, true, new Map());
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

      return this.mapSpeakerRecord(
        {
          ...updated,
          membership: existing.membership,
          _count: existing._count,
        },
        true,
        new Map(),
      );
    });
  }
}
