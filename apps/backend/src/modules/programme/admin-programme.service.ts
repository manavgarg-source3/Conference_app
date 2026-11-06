import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient, SessionStatus, SessionType, SpeakerSessionRole } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { assertPermissions, type AuthorizationContext } from '../authorization/authorization.service.js';
import type {
  ParsedAssignSpeaker,
  ParsedCreateRoom,
  ParsedCreateSession,
  ParsedCreateTrack,
  ParsedCreateVenue,
  ParsedScheduleQuery,
  ParsedSessionDirectoryQuery,
  ParsedTransitionSessionStatus,
  ParsedUpdateRoom,
  ParsedUpdateSession,
  ParsedUpdateSpeakerAssignment,
  ParsedUpdateTrack,
  ParsedUpdateVenue,
} from './programme-validation.js';

export const VALID_SESSION_TRANSITIONS: Record<SessionStatus, readonly SessionStatus[]> = {
  DRAFT: ['SCHEDULED', 'PUBLISHED', 'CANCELLED'],
  SCHEDULED: ['DRAFT', 'PUBLISHED', 'CANCELLED'],
  PUBLISHED: ['SCHEDULED', 'CANCELLED', 'COMPLETED'],
  CANCELLED: ['DRAFT'],
  COMPLETED: [],
};

export interface ScheduleConflict {
  type: 'ROOM_CONFLICT' | 'SPEAKER_CONFLICT';
  message: string;
  conflictingSessionId: string;
  conflictingSessionTitle: string;
  speakerProfileId?: string;
  startTime: Date;
  endTime: Date;
}

function localDateAt(date: Date, timezone: string): string {
  try {
    const values = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date).map(({ type, value }) => [type, value]));
    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    throw new AppError('Conference timezone is not a valid IANA timezone.', 500, 'INVALID_CONFERENCE_TIMEZONE');
  }
}

function validateOffsetMatchesTimezone(value: string | null | undefined, timezone: string) {
  if (!value || value.endsWith('Z')) return;
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.\d+)?([+-]\d{2}:\d{2})$/.exec(value);
  if (!match) throw new AppError('Session times must be ISO timestamps with an explicit offset.', 400, 'INVALID_TIME_OFFSET');
  const actualWallTime = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(new Date(value)).replace(' ', 'T');
  if (actualWallTime !== match[1]) {
    throw new AppError(`The supplied UTC offset does not match conference timezone ${timezone}.`, 400, 'TIMEZONE_OFFSET_MISMATCH');
  }
}

function validateSessionLocalDate(sessionDate: Date | null, startTime: Date | null, timezone: string) {
  if (!startTime) return sessionDate;
  const localDate = localDateAt(startTime, timezone);
  if (sessionDate && sessionDate.toISOString().slice(0, 10) !== localDate) {
    throw new AppError(`Session date must match its local date in ${timezone} (${localDate}).`, 400, 'SESSION_DATE_TIMEZONE_MISMATCH');
  }
  return sessionDate ?? new Date(`${localDate}T00:00:00.000Z`);
}

export class AdminProgrammeService {
  constructor(private readonly client: PrismaClient) {}

  private isAgendaOnly(context: AuthorizationContext) {
    return context.permissionCodes.includes('agenda.read')
      && !context.permissionCodes.includes('programme.read')
      && !context.permissionCodes.includes('programme.manage');
  }

  private assertProgrammeRead(context: AuthorizationContext) {
    assertPermissions(context, ['programme.read', 'programme.manage', 'agenda.read'], 'ANY');
  }

  private async getTrackScope(context: AuthorizationContext): Promise<string[] | null> {
    if (!context.roleCodes.includes('TRACK_CHAIR') || context.permissionCodes.includes('programme.manage')) return null;
    const assignments = await this.client.programmeTrackChair.findMany({
      where: { membershipId: context.membershipId, conferenceEditionId: context.conferenceEditionId },
      select: { trackId: true },
    });
    return assignments.map(({ trackId }) => trackId);
  }

  /** Serialize every schedule-affecting write within one conference edition.
   * READ COMMITTED gives the waiter a fresh snapshot after it acquires this lock.
   */
  private async lockEditionSchedule(tx: Prisma.TransactionClient, conferenceEditionId: string) {
    await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${conferenceEditionId} || ':programme-schedule', 0)) IS NULL`;
  }

  private async runScheduleTransaction<T>(
    conferenceEditionId: string,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.client.$transaction(async (tx) => {
          await this.lockEditionSchedule(tx, conferenceEditionId);
          return operation(tx);
        }, { isolationLevel: 'ReadCommitted' });
      } catch (error) {
        const candidate = error as { code?: string; meta?: { code?: string } };
        const retryable = candidate?.code === 'P2034' || candidate?.code === '40P01' || candidate?.meta?.code === '40P01';
        if (!retryable || attempt >= 2) {
          if (retryable) {
            throw new AppError('The programme is being updated by another request. Please retry shortly.', 503, 'SCHEDULE_BUSY', { cause: error });
          }
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
      }
    }
  }

  private async assertSessionTrackScope(context: AuthorizationContext, trackId: string | null) {
    if (!context.roleCodes.includes('TRACK_CHAIR') || context.permissionCodes.includes('programme.manage')) return;
    if (!trackId) throw new AppError('Track Chair access is limited to assigned programme tracks.', 403, 'TRACK_SCOPE_FORBIDDEN');
    const assigned = await this.client.programmeTrackChair.findFirst({
      where: { membershipId: context.membershipId, trackId, conferenceEditionId: context.conferenceEditionId },
      select: { membershipId: true },
    });
    if (!assigned) throw new AppError('You are not assigned to manage this programme track.', 403, 'TRACK_SCOPE_FORBIDDEN');
  }

  // ---------------------------------------------------------------------------
  // CONFLICT DETECTION ENGINE
  // ---------------------------------------------------------------------------
  async detectConflicts(
    conferenceEditionId: string,
    params: {
      sessionId?: string;
      roomId?: string | null;
      startTime?: Date | null;
      endTime?: Date | null;
      speakerProfileIds?: string[];
    },
    tx?: Prisma.TransactionClient,
  ): Promise<ScheduleConflict | null> {
    const db = tx ?? this.client;
    const { sessionId, roomId, startTime, endTime, speakerProfileIds } = params;

    if (!startTime || !endTime) return null;

    // 1. Room conflict: check if any active session in the same room overlaps
    // Standard interval overlap: startA < endB AND endA > startB
    if (roomId) {
      const roomConflict = await db.session.findFirst({
        where: {
          conferenceEditionId,
          roomId,
          ...(sessionId ? { id: { not: sessionId } } : {}),
          status: { not: 'CANCELLED' },
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
        select: {
          id: true,
          title: true,
          startTime: true,
          endTime: true,
        },
      });

      if (roomConflict && roomConflict.startTime && roomConflict.endTime) {
        return {
          type: 'ROOM_CONFLICT',
          message: `Room is already booked for "${roomConflict.title}" from ${roomConflict.startTime.toISOString()} to ${roomConflict.endTime.toISOString()}`,
          conflictingSessionId: roomConflict.id,
          conflictingSessionTitle: roomConflict.title,
          startTime: roomConflict.startTime,
          endTime: roomConflict.endTime,
        };
      }
    }

    // 2. Speaker conflict: check if any assigned speaker is in another overlapping session
    let speakerIdsToCheck = speakerProfileIds ?? [];
    if (!speakerProfileIds && sessionId) {
      const currentAssignments = await db.sessionSpeaker.findMany({
        where: { sessionId, conferenceEditionId },
        select: { speakerProfileId: true },
      });
      speakerIdsToCheck = currentAssignments.map((a) => a.speakerProfileId);
    }

    if (speakerIdsToCheck.length > 0) {
      const speakerConflict = await db.sessionSpeaker.findFirst({
        where: {
          conferenceEditionId,
          speakerProfileId: { in: speakerIdsToCheck },
          ...(sessionId ? { sessionId: { not: sessionId } } : {}),
          session: {
            status: { not: 'CANCELLED' },
            startTime: { lt: endTime },
            endTime: { gt: startTime },
          },
        },
        select: {
          speakerProfileId: true,
          session: {
            select: {
              id: true,
              title: true,
              startTime: true,
              endTime: true,
            },
          },
        },
      });

      if (speakerConflict && speakerConflict.session.startTime && speakerConflict.session.endTime) {
        return {
          type: 'SPEAKER_CONFLICT',
          message: `Speaker is already scheduled in session "${speakerConflict.session.title}" from ${speakerConflict.session.startTime.toISOString()} to ${speakerConflict.session.endTime.toISOString()}`,
          conflictingSessionId: speakerConflict.session.id,
          conflictingSessionTitle: speakerConflict.session.title,
          speakerProfileId: speakerConflict.speakerProfileId,
          startTime: speakerConflict.session.startTime,
          endTime: speakerConflict.session.endTime,
        };
      }
    }

    return null;
  }

  // ---------------------------------------------------------------------------
  // PROGRAMME OVERVIEW
  // ---------------------------------------------------------------------------
  async getOverview(context: AuthorizationContext) {
    this.assertProgrammeRead(context);
    const { conferenceEditionId } = context;
    const edition = await this.client.conferenceEdition.findUnique({ where: { id: conferenceEditionId }, select: { timezone: true } });
    if (!edition) throw new AppError('Conference edition not found.', 404, 'EDITION_NOT_FOUND');
    const trackScope = await this.getTrackScope(context);
    const sessionWhere: Prisma.SessionWhereInput = {
      conferenceEditionId,
      ...(trackScope ? { trackId: { in: trackScope } } : {}),
      ...(this.isAgendaOnly(context) ? { status: 'PUBLISHED' } : {}),
    };

    const [totalSessions, draftSessions, scheduledSessions, publishedSessions, cancelledSessions, tracksCount, venuesCount, roomsCount] = await Promise.all([
      this.client.session.count({ where: sessionWhere }),
      this.client.session.count({ where: { ...sessionWhere, status: 'DRAFT' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'SCHEDULED' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'PUBLISHED' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'CANCELLED' } }),
      this.client.programmeTrack.count({ where: { conferenceEditionId, ...(trackScope ? { id: { in: trackScope } } : {}) } }),
      this.client.venue.count({ where: { conferenceEditionId, ...(trackScope || this.isAgendaOnly(context) ? { rooms: { some: { sessions: { some: sessionWhere } } } } : {}) } }),
      this.client.room.count({ where: { conferenceEditionId, ...(trackScope || this.isAgendaOnly(context) ? { sessions: { some: sessionWhere } } : {}) } }),
    ]);

    if (this.isAgendaOnly(context)) {
      return { timezone: edition.timezone, totalSessions: publishedSessions, draftSessions: 0, scheduledSessions: 0, publishedSessions, cancelledSessions: 0, tracksCount, venuesCount, roomsCount };
    }

    return {
      timezone: edition.timezone,
      totalSessions,
      draftSessions,
      scheduledSessions,
      publishedSessions,
      cancelledSessions,
      tracksCount,
      venuesCount,
      roomsCount,
    };
  }

  // ---------------------------------------------------------------------------
  // TRACKS
  // ---------------------------------------------------------------------------
  async listTracks(context: AuthorizationContext) {
    this.assertProgrammeRead(context);
    const { conferenceEditionId } = context;
    const trackScope = await this.getTrackScope(context);

    const tracks = await this.client.programmeTrack.findMany({
      where: {
        conferenceEditionId,
        ...(trackScope ? { id: { in: trackScope } } : {}),
        ...(this.isAgendaOnly(context) ? { sessions: { some: { status: 'PUBLISHED' } } } : {}),
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: { sessions: true },
        },
      },
    });

    return tracks.map((t) => ({
      id: t.id,
      conferenceEditionId: t.conferenceEditionId,
      name: t.name,
      description: t.description,
      displayOrder: t.displayOrder,
      isActive: t.isActive,
      sessionCount: t._count.sessions,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    }));
  }

  async createTrack(context: AuthorizationContext, input: ParsedCreateTrack) {
    assertPermissions(context, ['programme.track.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const existing = await this.client.programmeTrack.findUnique({
      where: { conferenceEditionId_name: { conferenceEditionId, name: input.name } },
    });
    if (existing) {
      throw new AppError('A track with this name already exists in this conference.', 409, 'TRACK_ALREADY_EXISTS');
    }

    const track = await this.client.programmeTrack.create({
      data: {
        conferenceEditionId,
        name: input.name,
        description: input.description ?? null,
        displayOrder: input.displayOrder,
        isActive: input.isActive,
      },
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.track.create',
        entityType: 'ProgrammeTrack',
        entityId: track.id,
        metadata: { name: track.name },
      },
    });

    return track;
  }

  async updateTrack(context: AuthorizationContext, trackId: string, input: ParsedUpdateTrack) {
    assertPermissions(context, ['programme.track.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const existing = await this.client.programmeTrack.findFirst({
      where: { id: trackId, conferenceEditionId },
    });
    if (!existing) {
      throw new AppError('Track not found.', 404, 'TRACK_NOT_FOUND');
    }

    if (input.name && input.name !== existing.name) {
      const nameConflict = await this.client.programmeTrack.findUnique({
        where: { conferenceEditionId_name: { conferenceEditionId, name: input.name } },
      });
      if (nameConflict) {
        throw new AppError('A track with this name already exists in this conference.', 409, 'TRACK_ALREADY_EXISTS');
      }
    }

    const updated = await this.runScheduleTransaction(conferenceEditionId, (tx) => tx.programmeTrack.update({
      where: { id: trackId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    }));

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.track.update',
        entityType: 'ProgrammeTrack',
        entityId: trackId,
        metadata: { changes: input },
      },
    });

    return updated;
  }

  async assignTrackChair(context: AuthorizationContext, trackId: string, membershipId: string) {
    assertPermissions(context, ['programme.track.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;
    const [track, membership] = await Promise.all([
      this.client.programmeTrack.findFirst({ where: { id: trackId, conferenceEditionId } }),
      this.client.conferenceMembership.findFirst({
        where: {
          id: membershipId,
          conferenceEditionId,
          status: 'ACTIVE',
          user: { status: 'ACTIVE' },
          membershipRoles: { some: { conferenceEditionId, conferenceRole: { code: 'TRACK_CHAIR' } } },
        },
        select: { id: true },
      }),
    ]);
    if (!track) throw new AppError('Track not found.', 404, 'TRACK_NOT_FOUND');
    if (!membership) throw new AppError('An active membership with the TRACK_CHAIR role is required.', 400, 'TRACK_CHAIR_REQUIRED');
    const assignment = await this.client.programmeTrackChair.upsert({
      where: { membershipId_trackId: { membershipId, trackId } },
      update: {},
      create: { membershipId, trackId, conferenceEditionId },
    });
    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.track.chair.assign',
        entityType: 'ProgrammeTrackChair',
        entityId: `${membershipId}:${trackId}`,
        metadata: { membershipId, trackId },
      },
    });
    return assignment;
  }

  async removeTrackChair(context: AuthorizationContext, trackId: string, membershipId: string) {
    assertPermissions(context, ['programme.track.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;
    const assignment = await this.client.programmeTrackChair.findFirst({
      where: { membershipId, trackId, conferenceEditionId },
    });
    if (!assignment) throw new AppError('Track chair assignment not found.', 404, 'TRACK_CHAIR_ASSIGNMENT_NOT_FOUND');
    await this.client.programmeTrackChair.delete({
      where: { membershipId_trackId: { membershipId, trackId } },
    });
    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.track.chair.remove',
        entityType: 'ProgrammeTrackChair',
        entityId: `${membershipId}:${trackId}`,
        metadata: { membershipId, trackId },
      },
    });
    return { success: true };
  }

  // ---------------------------------------------------------------------------
  // VENUES & ROOMS
  // ---------------------------------------------------------------------------
  async listVenues(context: AuthorizationContext) {
    this.assertProgrammeRead(context);
    const { conferenceEditionId } = context;
    const trackScope = await this.getTrackScope(context);
    const scopedSessions: Prisma.SessionWhereInput = {
      ...(trackScope ? { trackId: { in: trackScope } } : {}),
      ...(this.isAgendaOnly(context) ? { status: 'PUBLISHED' } : {}),
    };

    return this.client.venue.findMany({
      where: {
        conferenceEditionId,
        ...(trackScope || this.isAgendaOnly(context) ? { rooms: { some: { sessions: { some: scopedSessions } } } } : {}),
      },
      orderBy: { name: 'asc' },
      include: {
        rooms: {
          ...(trackScope || this.isAgendaOnly(context) ? { where: { sessions: { some: scopedSessions } } } : {}),
          orderBy: { name: 'asc' },
          include: {
            _count: {
              select: { sessions: true },
            },
          },
        },
      },
    });
  }

  async createVenue(context: AuthorizationContext, input: ParsedCreateVenue) {
    assertPermissions(context, ['programme.venue.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const existing = await this.client.venue.findUnique({
      where: { conferenceEditionId_name: { conferenceEditionId, name: input.name } },
    });
    if (existing) {
      throw new AppError('A venue with this name already exists in this conference.', 409, 'VENUE_ALREADY_EXISTS');
    }

    const venue = await this.client.venue.create({
      data: {
        conferenceEditionId,
        name: input.name,
        address: input.address ?? null,
        description: input.description ?? null,
        isActive: input.isActive,
      },
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.venue.create',
        entityType: 'Venue',
        entityId: venue.id,
        metadata: { name: venue.name },
      },
    });

    return venue;
  }

  async updateVenue(context: AuthorizationContext, venueId: string, input: ParsedUpdateVenue) {
    assertPermissions(context, ['programme.venue.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const existing = await this.client.venue.findFirst({
      where: { id: venueId, conferenceEditionId },
    });
    if (!existing) {
      throw new AppError('Venue not found.', 404, 'VENUE_NOT_FOUND');
    }

    if (input.name && input.name !== existing.name) {
      const conflict = await this.client.venue.findUnique({
        where: { conferenceEditionId_name: { conferenceEditionId, name: input.name } },
      });
      if (conflict) {
        throw new AppError('A venue with this name already exists in this conference.', 409, 'VENUE_ALREADY_EXISTS');
      }
    }

    const updated = await this.runScheduleTransaction(conferenceEditionId, (tx) => tx.venue.update({
      where: { id: venueId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    }));

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.venue.update',
        entityType: 'Venue',
        entityId: venueId,
        metadata: { changes: input },
      },
    });

    return updated;
  }

  async createRoom(context: AuthorizationContext, venueId: string, input: ParsedCreateRoom) {
    assertPermissions(context, ['programme.venue.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const room = await this.runScheduleTransaction(conferenceEditionId, async (tx) => {
      const venue = await tx.venue.findFirst({ where: { id: venueId, conferenceEditionId, isActive: true } });
      if (!venue) throw new AppError('Venue not found.', 404, 'VENUE_NOT_FOUND');
      const roomCodeConflict = await tx.room.findUnique({
        where: { venueId_roomCode: { venueId, roomCode: input.roomCode } },
      });
      if (roomCodeConflict) {
        throw new AppError('A room with this room code already exists in this venue.', 409, 'ROOM_CODE_ALREADY_EXISTS');
      }
      return tx.room.create({
        data: {
          venueId,
          conferenceEditionId,
          name: input.name,
          roomCode: input.roomCode,
          capacity: input.capacity ?? null,
          description: input.description ?? null,
          isActive: input.isActive,
        },
      });
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.room.create',
        entityType: 'Room',
        entityId: room.id,
        metadata: { name: room.name, roomCode: room.roomCode, venueId },
      },
    });

    return room;
  }

  async updateRoom(context: AuthorizationContext, roomId: string, input: ParsedUpdateRoom) {
    assertPermissions(context, ['programme.venue.manage', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const existing = await this.client.room.findFirst({
      where: { id: roomId, conferenceEditionId },
    });
    if (!existing) {
      throw new AppError('Room not found.', 404, 'ROOM_NOT_FOUND');
    }

    if (input.roomCode && input.roomCode !== existing.roomCode) {
      const conflict = await this.client.room.findUnique({
        where: { venueId_roomCode: { venueId: existing.venueId, roomCode: input.roomCode } },
      });
      if (conflict) {
        throw new AppError('A room with this room code already exists in this venue.', 409, 'ROOM_CODE_ALREADY_EXISTS');
      }
    }

    const updated = await this.runScheduleTransaction(conferenceEditionId, (tx) => tx.room.update({
      where: { id: roomId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.roomCode !== undefined ? { roomCode: input.roomCode } : {}),
        ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    }));

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.room.update',
        entityType: 'Room',
        entityId: roomId,
        metadata: { changes: input },
      },
    });

    return updated;
  }

  // ---------------------------------------------------------------------------
  // SESSIONS
  // ---------------------------------------------------------------------------
  async listSessions(context: AuthorizationContext, query: ParsedSessionDirectoryQuery) {
    this.assertProgrammeRead(context);
    const { conferenceEditionId } = context;
    const trackScope = await this.getTrackScope(context);

    const where: Prisma.SessionWhereInput = {
      conferenceEditionId,
      AND: [
        ...(trackScope ? [{ trackId: { in: trackScope } }] : []),
        ...(query.trackId ? [{ trackId: query.trackId }] : []),
        ...(this.isAgendaOnly(context) ? [{ status: 'PUBLISHED' as const }] : []),
        ...(query.status ? [{ status: query.status }] : []),
      ],
      ...(query.roomId ? { roomId: query.roomId } : {}),
      ...(query.sessionType ? { sessionType: query.sessionType } : {}),
      ...(query.sessionDate ? { sessionDate: new Date(query.sessionDate) } : {}),
      ...(query.q ? {
        OR: [
          { title: { contains: query.q, mode: 'insensitive' } },
          { shortDescription: { contains: query.q, mode: 'insensitive' } },
          { description: { contains: query.q, mode: 'insensitive' } },
        ],
      } : {}),
    };

    const offset = (query.page - 1) * query.limit;

    const [total, sessions] = await Promise.all([
      this.client.session.count({ where }),
      this.client.session.findMany({
        where,
        skip: offset,
        take: query.limit,
        orderBy: [
          { sessionDate: { sort: 'asc', nulls: 'last' } },
          { startTime: { sort: 'asc', nulls: 'last' } },
          { displayOrder: 'asc' },
          { title: 'asc' },
        ],
        include: {
          track: { select: { id: true, name: true } },
          room: {
            select: {
              id: true,
              name: true,
              roomCode: true,
              venue: { select: { id: true, name: true } },
            },
          },
          speakers: {
            orderBy: { displayOrder: 'asc' },
            include: {
              speakerProfile: {
                select: {
                  id: true,
                  displayName: true,
                  affiliation: true,
                  designation: true,
                  photoUrl: true,
                  status: true,
                  membership: {
                    select: {
                      user: { select: { name: true, email: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      sessions: sessions.map((s) => ({
        id: s.id,
        conferenceEditionId: s.conferenceEditionId,
        title: s.title,
        shortDescription: s.shortDescription,
        description: s.description,
        sessionType: s.sessionType,
        sessionDate: s.sessionDate ? s.sessionDate.toISOString().slice(0, 10) : null,
        startTime: s.startTime ? s.startTime.toISOString() : null,
        endTime: s.endTime ? s.endTime.toISOString() : null,
        timezone: s.timezone,
        status: s.status,
        displayOrder: s.displayOrder,
        track: s.track,
        room: s.room ? {
          id: s.room.id,
          name: s.room.name,
          roomCode: s.room.roomCode,
          venueName: s.room.venue.name,
        } : null,
        speakers: s.speakers.map((sp) => ({
          assignmentId: sp.id,
          speakerProfileId: sp.speakerProfileId,
          role: sp.role,
          displayOrder: sp.displayOrder,
          isModerator: sp.isModerator,
          name: sp.speakerProfile.displayName || sp.speakerProfile.membership.user.name,
          affiliation: sp.speakerProfile.affiliation,
          designation: sp.speakerProfile.designation,
          photoUrl: sp.speakerProfile.photoUrl,
          speakerStatus: sp.speakerProfile.status,
        })),
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getSession(context: AuthorizationContext, sessionId: string) {
    this.assertProgrammeRead(context);
    const { conferenceEditionId } = context;

    const s = await this.client.session.findFirst({
      where: { id: sessionId, conferenceEditionId },
      include: {
        track: true,
        room: {
          include: {
            venue: true,
          },
        },
        speakers: {
          orderBy: { displayOrder: 'asc' },
          include: {
            speakerProfile: {
              include: {
                membership: {
                  include: {
                    user: { select: { id: true, name: true, email: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!s) {
      throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    }
    await this.assertSessionTrackScope(context, s.trackId);
    if (this.isAgendaOnly(context) && s.status !== 'PUBLISHED') {
      throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    }

    return {
      id: s.id,
      conferenceEditionId: s.conferenceEditionId,
      title: s.title,
      shortDescription: s.shortDescription,
      description: s.description,
      sessionType: s.sessionType,
      sessionDate: s.sessionDate ? s.sessionDate.toISOString().slice(0, 10) : null,
      startTime: s.startTime ? s.startTime.toISOString() : null,
      endTime: s.endTime ? s.endTime.toISOString() : null,
      timezone: s.timezone,
      status: s.status,
      displayOrder: s.displayOrder,
      track: s.track,
      room: s.room,
      speakers: s.speakers.map((sp) => ({
        assignmentId: sp.id,
        speakerProfileId: sp.speakerProfileId,
        role: sp.role,
        displayOrder: sp.displayOrder,
        isModerator: sp.isModerator,
        name: sp.speakerProfile.displayName || sp.speakerProfile.membership.user.name,
        affiliation: sp.speakerProfile.affiliation,
        designation: sp.speakerProfile.designation,
        photoUrl: sp.speakerProfile.photoUrl,
        speakerStatus: sp.speakerProfile.status,
        speaker: {
          id: sp.speakerProfile.id,
          name: sp.speakerProfile.displayName || sp.speakerProfile.membership.user.name,
          ...(context.permissionCodes.includes('programme.manage') ? { email: sp.speakerProfile.membership.user.email } : {}),
          affiliation: sp.speakerProfile.affiliation,
          designation: sp.speakerProfile.designation,
          bio: sp.speakerProfile.bio,
          photoUrl: sp.speakerProfile.photoUrl,
          status: sp.speakerProfile.status,
        },
      })),
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  async createSession(context: AuthorizationContext, input: ParsedCreateSession) {
    assertPermissions(context, ['programme.session.create', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const edition = await this.client.conferenceEdition.findUnique({
      where: { id: conferenceEditionId },
      select: { timezone: true },
    });
    if (!edition) throw new AppError('Conference edition not found', 404, 'EDITION_NOT_FOUND');

    if (input.timezone && input.timezone !== edition.timezone) {
      throw new AppError(`Session timezone must match conference timezone ${edition.timezone}.`, 400, 'SESSION_TIMEZONE_MISMATCH');
    }
    if (input.status === 'SCHEDULED' || input.status === 'PUBLISHED') {
      assertPermissions(context, ['programme.session.publish', 'programme.manage']);
    }
    if (input.status === 'PUBLISHED') throw new AppError('Create the session as a draft or scheduled session, assign its speakers, then publish it.', 400, 'PUBLISH_VIA_STATUS_TRANSITION');
    const timezone = edition.timezone;

    // Validate track scope
    if (input.trackId) {
      const track = await this.client.programmeTrack.findFirst({
        where: { id: input.trackId, conferenceEditionId, isActive: true },
      });
      if (!track) throw new AppError('Track not found in this conference.', 404, 'TRACK_NOT_FOUND');
    }

    // Validate room scope
    if (input.roomId) {
      const room = await this.client.room.findFirst({
        where: { id: input.roomId, conferenceEditionId, isActive: true, venue: { isActive: true }, OR: [{ buildingId: null }, { building: { is: { isActive: true } } }] },
      });
      if (!room) throw new AppError('Room not found in this conference.', 404, 'ROOM_NOT_FOUND');
    }

    const startTime = input.startTime ? new Date(input.startTime) : null;
    const endTime = input.endTime ? new Date(input.endTime) : null;
    let sessionDate = input.sessionDate ? new Date(input.sessionDate) : null;
    validateOffsetMatchesTimezone(input.startTime, timezone);
    validateOffsetMatchesTimezone(input.endTime, timezone);
    sessionDate = validateSessionLocalDate(sessionDate, startTime, timezone);

    const roomIdParam = input.roomId ?? null;

    if (input.status === 'SCHEDULED') {
      if (!startTime || !endTime) {
        throw new AppError('Scheduled sessions must have start and end times.', 400, 'SCHEDULE_TIMES_REQUIRED');
      }
    }

    const session = await this.runScheduleTransaction(conferenceEditionId, async (tx) => {
      if (input.trackId) {
        const track = await tx.programmeTrack.findFirst({ where: { id: input.trackId, conferenceEditionId, isActive: true } });
        if (!track) throw new AppError('Active track not found in this conference.', 404, 'TRACK_NOT_FOUND');
      }
      if (roomIdParam) {
        const room = await tx.room.findFirst({
          where: { id: roomIdParam, conferenceEditionId, isActive: true, venue: { isActive: true }, OR: [{ buildingId: null }, { building: { is: { isActive: true } } }] },
        });
        if (!room) throw new AppError('Active room not found in this conference.', 404, 'ROOM_NOT_FOUND');
      }
      if (startTime && endTime) {
        const conflict = await this.detectConflicts(conferenceEditionId, {
          roomId: roomIdParam,
          startTime,
          endTime,
        }, tx);
        if (conflict) {
          throw new AppError(conflict.message, 409, 'SCHEDULE_CONFLICT', { cause: conflict });
        }
      }

      return tx.session.create({
        data: {
          conferenceEditionId,
          title: input.title,
          shortDescription: input.shortDescription ?? null,
          description: input.description ?? null,
          sessionType: input.sessionType,
          trackId: input.trackId ?? null,
          roomId: roomIdParam,
          sessionDate,
          startTime,
          endTime,
          timezone,
          status: input.status,
          displayOrder: input.displayOrder,
        },
      });
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.session.create',
        entityType: 'Session',
        entityId: session.id,
        metadata: { title: session.title, status: session.status },
      },
    });

    return session;
  }

  async updateSession(context: AuthorizationContext, sessionId: string, input: ParsedUpdateSession) {
    assertPermissions(context, ['programme.session.update', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const existing = await this.client.session.findFirst({
      where: { id: sessionId, conferenceEditionId },
    });
    if (!existing) {
      throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    }
    await this.assertSessionTrackScope(context, existing.trackId);
    // Validate track scope
    if (input.trackId !== undefined && input.trackId !== null) {
      const track = await this.client.programmeTrack.findFirst({
        where: { id: input.trackId, conferenceEditionId, isActive: true },
      });
      if (!track) throw new AppError('Track not found in this conference.', 404, 'TRACK_NOT_FOUND');
    }

    // Validate room scope
    if (input.roomId !== undefined && input.roomId !== null) {
      const room = await this.client.room.findFirst({
        where: { id: input.roomId, conferenceEditionId, isActive: true, venue: { isActive: true }, OR: [{ buildingId: null }, { building: { is: { isActive: true } } }] },
      });
      if (!room) throw new AppError('Room not found in this conference.', 404, 'ROOM_NOT_FOUND');
    }

    const effectiveRoomId = input.roomId !== undefined ? (input.roomId ?? null) : existing.roomId;
    await this.assertSessionTrackScope(context, input.trackId !== undefined ? input.trackId : existing.trackId);
    const effectiveStartTime = input.startTime !== undefined
      ? (input.startTime ? new Date(input.startTime) : null)
      : existing.startTime;
    const effectiveEndTime = input.endTime !== undefined
      ? (input.endTime ? new Date(input.endTime) : null)
      : existing.endTime;

    let effectiveSessionDate = input.sessionDate !== undefined
      ? (input.sessionDate ? new Date(input.sessionDate) : null)
      : existing.sessionDate;

    if (!effectiveSessionDate && effectiveStartTime) {
      effectiveSessionDate = new Date(effectiveStartTime.toISOString().slice(0, 10));
    }

    if (effectiveStartTime && effectiveEndTime && effectiveEndTime.getTime() <= effectiveStartTime.getTime()) {
      throw new AppError('Session end time must be after start time.', 400, 'INVALID_TIME_RANGE');
    }
    const edition = await this.client.conferenceEdition.findUnique({ where: { id: conferenceEditionId }, select: { timezone: true } });
    if (!edition) throw new AppError('Conference edition not found.', 404, 'EDITION_NOT_FOUND');
    if (input.timezone && input.timezone !== edition.timezone) {
      throw new AppError(`Session timezone must match conference timezone ${edition.timezone}.`, 400, 'SESSION_TIMEZONE_MISMATCH');
    }
    validateOffsetMatchesTimezone(input.startTime, edition.timezone);
    validateOffsetMatchesTimezone(input.endTime, edition.timezone);
    effectiveSessionDate = validateSessionLocalDate(effectiveSessionDate, effectiveStartTime, edition.timezone);

    const targetStatus = existing.status;

    const updated = await this.runScheduleTransaction(conferenceEditionId, async (tx) => {
      if (input.trackId && input.trackId !== existing.trackId) {
        const track = await tx.programmeTrack.findFirst({ where: { id: input.trackId, conferenceEditionId, isActive: true } });
        if (!track) throw new AppError('Active track not found in this conference.', 404, 'TRACK_NOT_FOUND');
      }
      if (input.roomId && input.roomId !== existing.roomId) {
        const room = await tx.room.findFirst({
          where: { id: input.roomId, conferenceEditionId, isActive: true, venue: { isActive: true }, OR: [{ buildingId: null }, { building: { is: { isActive: true } } }] },
        });
        if (!room) throw new AppError('Active room not found in this conference.', 404, 'ROOM_NOT_FOUND');
      }
      // Check conflicts if session has time and room/speakers
      if (effectiveStartTime && effectiveEndTime && targetStatus !== 'CANCELLED') {
        const conflict = await this.detectConflicts(conferenceEditionId, {
          sessionId,
          roomId: effectiveRoomId,
          startTime: effectiveStartTime,
          endTime: effectiveEndTime,
        }, tx);
        if (conflict) {
          throw new AppError(conflict.message, 409, 'SCHEDULE_CONFLICT', { cause: conflict });
        }
      }

      return tx.session.update({
        where: { id: sessionId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.shortDescription !== undefined ? { shortDescription: input.shortDescription } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.sessionType !== undefined ? { sessionType: input.sessionType } : {}),
          ...(input.trackId !== undefined ? { trackId: input.trackId } : {}),
          ...(input.roomId !== undefined ? { roomId: input.roomId } : {}),
          sessionDate: effectiveSessionDate,
          startTime: effectiveStartTime,
          endTime: effectiveEndTime,
          timezone: edition.timezone,
          ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        },
      });
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.session.update',
        entityType: 'Session',
        entityId: sessionId,
        metadata: { changes: input },
      },
    });

    return updated;
  }

  async transitionStatus(
    context: AuthorizationContext,
    sessionId: string,
    input: ParsedTransitionSessionStatus,
  ) {
    if (input.status === 'PUBLISHED') assertPermissions(context, ['programme.session.publish', 'programme.manage'], 'ANY');
    else if (input.status === 'SCHEDULED') assertPermissions(context, ['programme.session.publish', 'programme.session.update', 'programme.manage'], 'ANY');
    else assertPermissions(context, ['programme.session.update', 'programme.manage']);
    const { conferenceEditionId } = context;

    const session = await this.client.session.findFirst({
      where: { id: sessionId, conferenceEditionId },
      include: {
        speakers: true,
      },
    });
    if (!session) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    await this.assertSessionTrackScope(context, session.trackId);

    const allowed = VALID_SESSION_TRANSITIONS[session.status];
    if (!allowed.includes(input.status)) {
      throw new AppError(
        `Cannot transition session from ${session.status} to ${input.status}. Allowed transitions: ${allowed.join(', ') || 'none'}`,
        400,
        'INVALID_STATUS_TRANSITION',
      );
    }

    // Specific validation for SCHEDULED
    if (input.status === 'SCHEDULED') {
      if (!session.startTime || !session.endTime) {
        throw new AppError('Session must have start and end times before scheduling.', 400, 'SCHEDULE_TIMES_REQUIRED');
      }
    }

    // Specific validation for PUBLISHED
    if (input.status === 'PUBLISHED') {
      if (!session.startTime || !session.endTime) {
        throw new AppError('Session must have start and end times before publishing.', 400, 'SCHEDULE_TIMES_REQUIRED');
      }
      if (!session.roomId && session.sessionType !== 'BREAK' && session.sessionType !== 'OTHER') {
        throw new AppError('A room must be assigned before publishing a session.', 400, 'ROOM_REQUIRED_FOR_PUBLICATION');
      }
      if (session.speakers.length === 0 && session.sessionType !== 'BREAK' && session.sessionType !== 'OTHER') {
        throw new AppError('At least one speaker must be assigned before publishing a session.', 400, 'SPEAKER_REQUIRED_FOR_PUBLICATION');
      }
    }

    let previousStatus = session.status;
    const updated = await this.runScheduleTransaction(conferenceEditionId, async (tx) => {
      const current = await tx.session.findFirst({ where: { id: sessionId, conferenceEditionId }, include: { speakers: true } });
      if (!current) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
      previousStatus = current.status;
      const currentAllowed = VALID_SESSION_TRANSITIONS[current.status];
      if (!currentAllowed.includes(input.status)) {
        throw new AppError(`Cannot transition session from ${current.status} to ${input.status}. Allowed transitions: ${currentAllowed.join(', ') || 'none'}`, 400, 'INVALID_STATUS_TRANSITION');
      }
      if ((input.status === 'SCHEDULED' || input.status === 'PUBLISHED') && (!current.startTime || !current.endTime)) {
        throw new AppError('Session must have start and end times before scheduling or publishing.', 400, 'SCHEDULE_TIMES_REQUIRED');
      }
      if (input.status === 'PUBLISHED' && !current.roomId && current.sessionType !== 'BREAK' && current.sessionType !== 'OTHER') {
        throw new AppError('A room must be assigned before publishing a session.', 400, 'ROOM_REQUIRED_FOR_PUBLICATION');
      }
      if (input.status === 'PUBLISHED' && current.speakers.length === 0 && current.sessionType !== 'BREAK' && current.sessionType !== 'OTHER') {
        throw new AppError('At least one speaker must be assigned before publishing a session.', 400, 'SPEAKER_REQUIRED_FOR_PUBLICATION');
      }
      if ((input.status === 'SCHEDULED' || input.status === 'PUBLISHED') && current.startTime && current.endTime) {
        const conflict = await this.detectConflicts(conferenceEditionId, {
          sessionId,
          roomId: current.roomId,
          startTime: current.startTime,
          endTime: current.endTime,
        }, tx);
        if (conflict) {
          throw new AppError(conflict.message, 409, 'SCHEDULE_CONFLICT', { cause: conflict });
        }
      }

      return tx.session.update({
        where: { id: sessionId },
        data: { status: input.status },
      });
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.session.status_transition',
        entityType: 'Session',
        entityId: sessionId,
        metadata: {
          previousStatus,
          newStatus: input.status,
          reason: input.reason,
        },
      },
    });

    return updated;
  }

  // ---------------------------------------------------------------------------
  // SPEAKER ASSIGNMENTS
  // ---------------------------------------------------------------------------
  async listEligibleSpeakers(context: AuthorizationContext, query?: { q?: string }) {
    assertPermissions(context, ['programme.speaker.assign', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const speakers = await this.client.speakerProfile.findMany({
      where: {
        conferenceEditionId,
        status: 'CONFIRMED',
        membership: { status: 'ACTIVE', user: { status: 'ACTIVE' } },
        ...(query?.q ? {
          OR: [
            { displayName: { contains: query.q, mode: 'insensitive' } },
            { affiliation: { contains: query.q, mode: 'insensitive' } },
            { membership: { user: { name: { contains: query.q, mode: 'insensitive' } } } },
            { membership: { user: { email: { contains: query.q, mode: 'insensitive' } } } },
          ],
        } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        membership: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
      },
    });

    return speakers.map((sp) => ({
      id: sp.id,
      name: sp.displayName || sp.membership.user.name,
      ...(context.permissionCodes.includes('programme.manage') ? { email: sp.membership.user.email } : {}),
      affiliation: sp.affiliation,
      designation: sp.designation,
      status: sp.status,
      photoUrl: sp.photoUrl,
    }));
  }

  async assignSpeaker(
    context: AuthorizationContext,
    sessionId: string,
    input: ParsedAssignSpeaker,
  ) {
    assertPermissions(context, ['programme.speaker.assign', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const assignment = await this.runScheduleTransaction(conferenceEditionId, async (tx) => {
      const session = await tx.session.findFirst({ where: { id: sessionId, conferenceEditionId } });
      if (!session) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
      await this.assertSessionTrackScope(context, session.trackId);
      const speaker = await tx.speakerProfile.findFirst({
        where: {
          id: input.speakerProfileId,
          conferenceEditionId,
          status: 'CONFIRMED',
          membership: { status: 'ACTIVE', user: { status: 'ACTIVE' } },
        },
      });
      if (!speaker) {
        const speakerInEdition = await tx.speakerProfile.findFirst({ where: { id: input.speakerProfileId, conferenceEditionId } });
        if (!speakerInEdition) throw new AppError('Speaker not found.', 404, 'SPEAKER_NOT_FOUND');
        throw new AppError('Only confirmed speakers with active memberships can be assigned.', 409, 'SPEAKER_NOT_ELIGIBLE');
      }
      const alreadyAssigned = await tx.sessionSpeaker.findUnique({
        where: { sessionId_speakerProfileId: { sessionId, speakerProfileId: input.speakerProfileId } },
      });
      if (alreadyAssigned) throw new AppError('Speaker is already assigned to this session.', 409, 'SPEAKER_ALREADY_ASSIGNED');
      if (session.startTime && session.endTime && session.status !== 'CANCELLED') {
        const conflict = await this.detectConflicts(conferenceEditionId, {
          sessionId,
          startTime: session.startTime,
          endTime: session.endTime,
          speakerProfileIds: [input.speakerProfileId],
        }, tx);
        if (conflict) {
          throw new AppError(conflict.message, 409, 'SCHEDULE_CONFLICT', { cause: conflict });
        }
      }

      return tx.sessionSpeaker.create({
        data: {
          sessionId,
          speakerProfileId: input.speakerProfileId,
          conferenceEditionId,
          role: input.role,
          displayOrder: input.displayOrder,
          isModerator: input.isModerator,
        },
      });
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.speaker.assign',
        entityType: 'SessionSpeaker',
        entityId: assignment.id,
        metadata: { sessionId, speakerProfileId: input.speakerProfileId, role: input.role },
      },
    });

    return assignment;
  }

  async updateSpeakerAssignment(
    context: AuthorizationContext,
    sessionId: string,
    speakerProfileId: string,
    input: ParsedUpdateSpeakerAssignment,
  ) {
    assertPermissions(context, ['programme.speaker.assign', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const assignment = await this.client.sessionSpeaker.findUnique({
      where: {
        sessionId_speakerProfileId: { sessionId, speakerProfileId },
      },
    });
    if (!assignment || assignment.conferenceEditionId !== conferenceEditionId) {
      throw new AppError('Speaker assignment not found for this session.', 404, 'ASSIGNMENT_NOT_FOUND');
    }
    const session = await this.client.session.findFirst({ where: { id: sessionId, conferenceEditionId }, select: { trackId: true } });
    await this.assertSessionTrackScope(context, session?.trackId ?? null);

    const updated = await this.runScheduleTransaction(conferenceEditionId, (tx) => tx.sessionSpeaker.update({
      where: { id: assignment.id },
      data: {
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
        ...(input.isModerator !== undefined ? { isModerator: input.isModerator } : {}),
      },
    }));

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.speaker.update_assignment',
        entityType: 'SessionSpeaker',
        entityId: assignment.id,
        metadata: { changes: input },
      },
    });

    return updated;
  }

  async removeSpeakerAssignment(
    context: AuthorizationContext,
    sessionId: string,
    speakerProfileId: string,
  ) {
    assertPermissions(context, ['programme.speaker.assign', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const assignment = await this.client.sessionSpeaker.findUnique({
      where: {
        sessionId_speakerProfileId: { sessionId, speakerProfileId },
      },
    });
    if (!assignment || assignment.conferenceEditionId !== conferenceEditionId) {
      throw new AppError('Speaker assignment not found for this session.', 404, 'ASSIGNMENT_NOT_FOUND');
    }
    const session = await this.client.session.findFirst({ where: { id: sessionId, conferenceEditionId }, select: { trackId: true } });
    await this.assertSessionTrackScope(context, session?.trackId ?? null);

    await this.runScheduleTransaction(conferenceEditionId, (tx) => tx.sessionSpeaker.delete({ where: { id: assignment.id } }));

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.speaker.remove_assignment',
        entityType: 'SessionSpeaker',
        entityId: assignment.id,
        metadata: { sessionId, speakerProfileId },
      },
    });

    return { success: true };
  }

  // ---------------------------------------------------------------------------
  // SCHEDULE VIEWS
  // ---------------------------------------------------------------------------
  async getSchedule(context: AuthorizationContext, query: ParsedScheduleQuery) {
    this.assertProgrammeRead(context);
    const { conferenceEditionId } = context;
    const trackScope = await this.getTrackScope(context);

    const where: Prisma.SessionWhereInput = {
      conferenceEditionId,
      AND: [
        ...(trackScope ? [{ trackId: { in: trackScope } }] : []),
        ...(query.trackId ? [{ trackId: query.trackId }] : []),
        ...(this.isAgendaOnly(context) ? [{ status: 'PUBLISHED' as const }] : [query.status ? { status: query.status } : { status: { in: ['SCHEDULED', 'PUBLISHED'] as SessionStatus[] } }]),
      ],
      ...(query.date ? { sessionDate: new Date(query.date) } : {}),
    };

    const sessions = await this.client.session.findMany({
      where,
      orderBy: [
        { sessionDate: { sort: 'asc', nulls: 'last' } },
        { startTime: { sort: 'asc', nulls: 'last' } },
        { displayOrder: 'asc' },
      ],
      include: {
        track: true,
        room: {
          include: { venue: true },
        },
        speakers: {
          orderBy: { displayOrder: 'asc' },
          include: {
            speakerProfile: {
              include: {
                membership: {
                  include: {
                    user: { select: { name: true, email: true } },
                  },
                },
              },
            },
          },
        },
      },
    });

    const formattedSessions = sessions.map((s) => ({
      id: s.id,
      title: s.title,
      shortDescription: s.shortDescription,
      sessionType: s.sessionType,
      sessionDate: s.sessionDate ? s.sessionDate.toISOString().slice(0, 10) : null,
      startTime: s.startTime ? s.startTime.toISOString() : null,
      endTime: s.endTime ? s.endTime.toISOString() : null,
      timezone: s.timezone,
      status: s.status,
      track: s.track ? { id: s.track.id, name: s.track.name } : null,
      room: s.room ? {
        id: s.room.id,
        name: s.room.name,
        roomCode: s.room.roomCode,
        venueName: s.room.venue.name,
      } : null,
      speakers: s.speakers.map((sp) => ({
        id: sp.speakerProfile.id,
        name: sp.speakerProfile.displayName || sp.speakerProfile.membership.user.name,
        role: sp.role,
        isModerator: sp.isModerator,
        affiliation: sp.speakerProfile.affiliation,
        photoUrl: sp.speakerProfile.photoUrl,
      })),
    }));

    if (query.groupBy === 'room') {
      const roomMap = new Map<string, typeof formattedSessions>();
      for (const s of formattedSessions) {
        const key = s.room ? `${s.room.venueName} - ${s.room.name}` : 'Unassigned Room';
        if (!roomMap.has(key)) roomMap.set(key, []);
        roomMap.get(key)!.push(s);
      }
      return {
        groupBy: 'room',
        groups: Array.from(roomMap.entries()).map(([label, items]) => ({ label, sessions: items })),
      };
    }

    if (query.groupBy === 'track') {
      const trackMap = new Map<string, typeof formattedSessions>();
      for (const s of formattedSessions) {
        const key = s.track ? s.track.name : 'General / No Track';
        if (!trackMap.has(key)) trackMap.set(key, []);
        trackMap.get(key)!.push(s);
      }
      return {
        groupBy: 'track',
        groups: Array.from(trackMap.entries()).map(([label, items]) => ({ label, sessions: items })),
      };
    }

    // Default: date grouping
    const dateMap = new Map<string, typeof formattedSessions>();
    for (const s of formattedSessions) {
      const key = s.sessionDate || 'Undated';
      if (!dateMap.has(key)) dateMap.set(key, []);
      dateMap.get(key)!.push(s);
    }
    return {
      groupBy: 'date',
      groups: Array.from(dateMap.entries()).map(([label, items]) => ({ label, sessions: items })),
    };
  }

  async getSpeakerSchedule(context: AuthorizationContext, speakerProfileId: string) {
    const canReadAll = context.permissionCodes.includes('programme.read') || context.permissionCodes.includes('programme.manage');
    const canReadOwn = context.permissionCodes.includes('programme.schedule.read.own');
    if (!canReadAll && !canReadOwn) throw new AppError('You are not authorized to read speaker schedules.', 403, 'FORBIDDEN');
    const { conferenceEditionId } = context;
    if (canReadOwn && !canReadAll) {
      const ownProfile = await this.client.speakerProfile.findFirst({
        where: { id: speakerProfileId, conferenceEditionId, membershipId: context.membershipId },
        select: { id: true },
      });
      if (!ownProfile) throw new AppError('Speaker schedule not found.', 404, 'SPEAKER_NOT_FOUND');
    }
    const trackScope = await this.getTrackScope(context);

    const assignments = await this.client.sessionSpeaker.findMany({
      where: {
        conferenceEditionId,
        speakerProfileId,
        session: {
          status: { not: 'CANCELLED' },
          ...(trackScope ? { trackId: { in: trackScope } } : {}),
        },
      },
      orderBy: [
        { session: { sessionDate: { sort: 'asc', nulls: 'last' } } },
        { session: { startTime: { sort: 'asc', nulls: 'last' } } },
      ],
      include: {
        session: {
          include: {
            track: true,
            room: { include: { venue: true } },
          },
        },
      },
    });

    return assignments.map((a) => ({
      sessionId: a.session.id,
      title: a.session.title,
      sessionType: a.session.sessionType,
      sessionDate: a.session.sessionDate ? a.session.sessionDate.toISOString().slice(0, 10) : null,
      startTime: a.session.startTime ? a.session.startTime.toISOString() : null,
      endTime: a.session.endTime ? a.session.endTime.toISOString() : null,
      timezone: a.session.timezone,
      status: a.session.status,
      role: a.role,
      isModerator: a.isModerator,
      track: a.session.track?.name,
      room: a.session.room ? `${a.session.room.venue.name} - ${a.session.room.name}` : null,
    }));
  }
}
