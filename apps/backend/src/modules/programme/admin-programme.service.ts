import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient, SessionStatus, SessionType, SpeakerSessionRole } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { logger } from '../../common/logger/logger.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';
import { assertPermissions, type AuthorizationContext } from '../authorization/authorization.service.js';
import type {
  ParsedApplySessionDelay,
  ParsedAssignSpeaker,
  ParsedCreateSession,
  ParsedCreateTrack,
  ParsedSchedulePublish,
  ParsedScheduleQuery,
  ParsedSessionDirectoryQuery,
  ParsedTransitionSessionStatus,
  ParsedUnpublishSession,
  ParsedUpdateSession,
  ParsedUpdateSpeakerAssignment,
  ParsedUpdateTrack,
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

function toFiniteCoord(value: unknown): number | null {
  if (value == null) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function formatRoomLocationContext(room: {
  id: string;
  name: string;
  roomCode: string;
  latitude: unknown;
  longitude: unknown;
  indoorX: unknown;
  indoorY: unknown;
  venue: {
    id: string;
    name: string;
    address: string | null;
    city: string | null;
    latitude: unknown;
    longitude: unknown;
    mapZoom: number | null;
  };
  building: {
    id: string;
    name: string;
    buildingCode: string;
    latitude: unknown;
    longitude: unknown;
    floorPlanUrl: string | null;
  } | null;
  floor: {
    id: string;
    name: string;
    floorNumber: number;
    floorPlanUrl: string | null;
  } | null;
}) {
  return {
    id: room.id,
    name: room.name,
    roomCode: room.roomCode,
    venueName: room.venue.name,
    latitude: toFiniteCoord(room.latitude),
    longitude: toFiniteCoord(room.longitude),
    indoorX: toFiniteCoord(room.indoorX),
    indoorY: toFiniteCoord(room.indoorY),
    venue: {
      id: room.venue.id,
      name: room.venue.name,
      address: room.venue.address,
      city: room.venue.city,
      latitude: toFiniteCoord(room.venue.latitude),
      longitude: toFiniteCoord(room.venue.longitude),
      mapZoom: room.venue.mapZoom ?? null,
    },
    building: room.building
      ? {
          id: room.building.id,
          name: room.building.name,
          buildingCode: room.building.buildingCode,
          latitude: toFiniteCoord(room.building.latitude),
          longitude: toFiniteCoord(room.building.longitude),
          floorPlanUrl: room.building.floorPlanUrl,
        }
      : null,
    floor: room.floor
      ? {
          id: room.floor.id,
          name: room.floor.name,
          floorNumber: room.floor.floorNumber,
          floorPlanUrl: room.floor.floorPlanUrl,
        }
      : null,
  };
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
    const agendaOnly = this.isAgendaOnly(context);
    const sessionWhere: Prisma.SessionWhereInput = {
      conferenceEditionId,
      ...(trackScope ? { trackId: { in: trackScope } } : {}),
      ...(agendaOnly ? { status: 'PUBLISHED' } : {}),
    };
    const now = new Date();

    const [
      totalSessions,
      draftSessions,
      scheduledSessions,
      publishedSessions,
      cancelledSessions,
      completedSessions,
      scheduledPublishCount,
      failedPublishCount,
      upcomingSessionsCount,
      tracksCount,
      venuesCount,
      roomsCount,
      nextScheduledPublish,
      tracks,
      sessionStatsRows,
    ] = await Promise.all([
      this.client.session.count({ where: sessionWhere }),
      this.client.session.count({ where: { ...sessionWhere, status: 'DRAFT' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'SCHEDULED' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'PUBLISHED' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'CANCELLED' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'COMPLETED' } }),
      agendaOnly ? Promise.resolve(0) : this.client.session.count({ where: { ...sessionWhere, publishJobStatus: 'PENDING' } }),
      agendaOnly ? Promise.resolve(0) : this.client.session.count({ where: { ...sessionWhere, publishJobStatus: 'FAILED' } }),
      this.client.session.count({ where: { ...sessionWhere, status: 'PUBLISHED', startTime: { gte: now } } }),
      this.client.programmeTrack.count({ where: { conferenceEditionId, ...(trackScope ? { id: { in: trackScope } } : {}) } }),
      this.client.venue.count({ where: { conferenceEditionId, ...(trackScope || agendaOnly ? { rooms: { some: { sessions: { some: sessionWhere } } } } : {}) } }),
      this.client.room.count({ where: { conferenceEditionId, ...(trackScope || agendaOnly ? { sessions: { some: sessionWhere } } : {}) } }),
      agendaOnly
        ? Promise.resolve(null)
        : this.client.session.findFirst({
            where: { ...sessionWhere, publishJobStatus: 'PENDING', scheduledPublishAt: { not: null } },
            orderBy: { scheduledPublishAt: 'asc' },
            select: { id: true, title: true, scheduledPublishAt: true, timezone: true },
          }),
      this.client.programmeTrack.findMany({
        where: { conferenceEditionId, ...(trackScope ? { id: { in: trackScope } } : {}) },
        select: { id: true, name: true },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      }),
      this.client.session.findMany({
        where: sessionWhere,
        select: {
          trackId: true,
          status: true,
          publishJobStatus: true,
          sessionDate: true,
          startTime: true,
          endTime: true,
          roomId: true,
          sessionType: true,
          _count: { select: { speakers: true } },
        },
      }),
    ]);

    const trackMap = new Map(tracks.map((t) => [t.id, t.name]));
    const byTrackMap = new Map<string, { trackId: string | null; trackName: string; total: number; published: number; draft: number; scheduledPublish: number }>();
    const byDayMap = new Map<string, { date: string; total: number; published: number }>();
    let missingSetupCount = 0;

    for (const row of sessionStatsRows) {
      const tKey = row.trackId ?? '__unassigned__';
      const existingTrack = byTrackMap.get(tKey) ?? {
        trackId: row.trackId,
        trackName: row.trackId ? (trackMap.get(row.trackId) ?? 'Unknown Track') : 'Unassigned Track',
        total: 0,
        published: 0,
        draft: 0,
        scheduledPublish: 0,
      };
      existingTrack.total += 1;
      if (row.status === 'PUBLISHED') existingTrack.published += 1;
      if (row.status === 'DRAFT') existingTrack.draft += 1;
      if (!agendaOnly && row.publishJobStatus === 'PENDING') existingTrack.scheduledPublish += 1;
      byTrackMap.set(tKey, existingTrack);

      const dateKey = row.sessionDate ? row.sessionDate.toISOString().slice(0, 10) : 'Unscheduled';
      const existingDay = byDayMap.get(dateKey) ?? { date: dateKey, total: 0, published: 0 };
      existingDay.total += 1;
      if (row.status === 'PUBLISHED') existingDay.published += 1;
      byDayMap.set(dateKey, existingDay);

      if (!agendaOnly && (row.status === 'DRAFT' || row.status === 'SCHEDULED')) {
        const needsRoomAndSpeaker = row.sessionType !== 'BREAK' && row.sessionType !== 'OTHER';
        if (!row.startTime || !row.endTime || (needsRoomAndSpeaker && (!row.roomId || row._count.speakers === 0))) {
          missingSetupCount += 1;
        }
      }
    }

    const byTrack = Array.from(byTrackMap.values());
    const byDay = Array.from(byDayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    if (agendaOnly) {
      return {
        timezone: edition.timezone,
        totalSessions: publishedSessions,
        draftSessions: 0,
        scheduledSessions: 0,
        publishedSessions,
        cancelledSessions: 0,
        completedSessions: 0,
        scheduledPublishCount: 0,
        failedPublishCount: 0,
        upcomingSessionsCount,
        needsAttentionCount: 0,
        nextScheduledPublish: null,
        tracksCount,
        venuesCount,
        roomsCount,
        byTrack,
        byDay,
      };
    }

    return {
      timezone: edition.timezone,
      totalSessions,
      draftSessions,
      scheduledSessions,
      publishedSessions,
      cancelledSessions,
      completedSessions,
      scheduledPublishCount,
      failedPublishCount,
      upcomingSessionsCount,
      needsAttentionCount: failedPublishCount + missingSetupCount,
      nextScheduledPublish: nextScheduledPublish && nextScheduledPublish.scheduledPublishAt
        ? {
            id: nextScheduledPublish.id,
            title: nextScheduledPublish.title,
            scheduledPublishAt: nextScheduledPublish.scheduledPublishAt.toISOString(),
            timezone: nextScheduledPublish.timezone,
          }
        : null,
      tracksCount,
      venuesCount,
      roomsCount,
      byTrack,
      byDay,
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
  async listVenues(context: AuthorizationContext, options?: { activeOnly?: boolean }) {
    this.assertProgrammeRead(context);
    const { conferenceEditionId } = context;
    const trackScope = await this.getTrackScope(context);
    const activeOnly = options?.activeOnly === true;
    const scopedSessions: Prisma.SessionWhereInput = {
      ...(trackScope ? { trackId: { in: trackScope } } : {}),
      ...(this.isAgendaOnly(context) ? { status: 'PUBLISHED' } : {}),
    };

    const roomWhere: Prisma.RoomWhereInput = {
      ...(trackScope || this.isAgendaOnly(context) ? { sessions: { some: scopedSessions } } : {}),
      ...(activeOnly
        ? {
            isActive: true,
            OR: [{ buildingId: null }, { building: { is: { isActive: true } } }],
          }
        : {}),
    };

    return this.client.venue.findMany({
      where: {
        conferenceEditionId,
        ...(activeOnly ? { isActive: true } : {}),
        ...(trackScope || this.isAgendaOnly(context) ? { rooms: { some: { sessions: { some: scopedSessions } } } } : {}),
      },
      orderBy: { name: 'asc' },
      include: {
        rooms: {
          where: roomWhere,
          orderBy: { name: 'asc' },
          include: {
            building: { select: { id: true, name: true, buildingCode: true, isActive: true } },
            floor: { select: { id: true, name: true, floorNumber: true, isActive: true } },
            _count: {
              select: { sessions: true },
            },
          },
        },
      },
    });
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
        ...(query.venueId ? [{ room: { is: { venueId: query.venueId } } }] : []),
        ...(query.roomId ? [{ roomId: query.roomId }] : []),
        ...(this.isAgendaOnly(context) ? [{ status: 'PUBLISHED' as const }] : []),
        ...(query.status ? [{ status: query.status }] : []),
        ...(!this.isAgendaOnly(context) && query.publishJobStatus ? [{ publishJobStatus: query.publishJobStatus }] : []),
      ],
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
              latitude: true,
              longitude: true,
              indoorX: true,
              indoorY: true,
              venue: { select: { id: true, name: true, address: true, city: true, latitude: true, longitude: true, mapZoom: true } },
              building: { select: { id: true, name: true, buildingCode: true, latitude: true, longitude: true, floorPlanUrl: true } },
              floor: { select: { id: true, name: true, floorNumber: true, floorPlanUrl: true } },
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
        scheduledPublishAt: s.scheduledPublishAt ? s.scheduledPublishAt.toISOString() : null,
        publishedAt: s.publishedAt ? s.publishedAt.toISOString() : null,
        publishJobStatus: s.publishJobStatus,
        publishAttempts: s.publishAttempts,
        lastPublishAttemptAt: s.lastPublishAttemptAt ? s.lastPublishAttemptAt.toISOString() : null,
        publishError: s.publishError,
        displayOrder: s.displayOrder,
        track: s.track,
        room: s.room ? formatRoomLocationContext(s.room) : null,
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
            building: true,
            floor: true,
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
      scheduledPublishAt: s.scheduledPublishAt ? s.scheduledPublishAt.toISOString() : null,
      publishedAt: s.publishedAt ? s.publishedAt.toISOString() : null,
      publishJobStatus: s.publishJobStatus,
      scheduledByUserId: s.scheduledByUserId,
      publishAttempts: s.publishAttempts,
      lastPublishAttemptAt: s.lastPublishAttemptAt ? s.lastPublishAttemptAt.toISOString() : null,
      publishError: s.publishError,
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
      assertPermissions(context, ['programme.session.publish', 'programme.manage'], 'ANY');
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

    if (input.startTime !== undefined || input.sessionDate !== undefined) {
      await this.cancelPendingSessionReminders(
        sessionId,
        conferenceEditionId,
        'Session schedule updated'
      );
    }

    return updated;
  }

  private async cancelPendingSessionReminders(
    sessionId: string,
    conferenceEditionId: string,
    reason: string
  ): Promise<void> {
    await this.client.notificationOutbox.updateMany({
      where: {
        type: 'SESSION_REMINDER',
        conferenceEditionId,
        status: { in: ['PENDING', 'FAILED'] },
        data: {
          path: ['sessionId'],
          equals: sessionId,
        },
      },
      data: {
        status: 'CANCELLED',
        processedAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        lastError: reason,
      },
    });
  }

  private async validatePublishReadiness(
    conferenceEditionId: string,
    session: {
      id: string;
      sessionType: SessionType;
      roomId: string | null;
      startTime: Date | null;
      endTime: Date | null;
      speakers: Array<{ id: string }>;
    },
    tx?: Prisma.TransactionClient,
  ) {
    if (!session.startTime || !session.endTime) {
      throw new AppError('Session must have start and end times before publishing.', 400, 'SCHEDULE_TIMES_REQUIRED');
    }
    if (!session.roomId && session.sessionType !== 'BREAK' && session.sessionType !== 'OTHER') {
      throw new AppError('A room must be assigned before publishing a session.', 400, 'ROOM_REQUIRED_FOR_PUBLICATION');
    }
    if (session.speakers.length === 0 && session.sessionType !== 'BREAK' && session.sessionType !== 'OTHER') {
      throw new AppError('At least one speaker must be assigned before publishing a session.', 400, 'SPEAKER_REQUIRED_FOR_PUBLICATION');
    }
    const conflict = await this.detectConflicts(
      conferenceEditionId,
      {
        sessionId: session.id,
        roomId: session.roomId,
        startTime: session.startTime,
        endTime: session.endTime,
      },
      tx,
    );
    if (conflict) {
      throw new AppError(conflict.message, 409, 'SCHEDULE_CONFLICT', { cause: conflict });
    }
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

    if (input.status === 'SCHEDULED' && (!session.startTime || !session.endTime)) {
      throw new AppError('Session must have start and end times before scheduling.', 400, 'SCHEDULE_TIMES_REQUIRED');
    }

    if (input.status === 'PUBLISHED') {
      await this.validatePublishReadiness(conferenceEditionId, session);
    }

    let previousStatus = session.status;
    let hadPendingSchedule = session.publishJobStatus === 'PENDING';
    const updated = await this.runScheduleTransaction(conferenceEditionId, async (tx) => {
      const current = await tx.session.findFirst({ where: { id: sessionId, conferenceEditionId }, include: { speakers: true } });
      if (!current) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
      previousStatus = current.status;
      hadPendingSchedule = current.publishJobStatus === 'PENDING';
      const currentAllowed = VALID_SESSION_TRANSITIONS[current.status];
      if (!currentAllowed.includes(input.status)) {
        throw new AppError(`Cannot transition session from ${current.status} to ${input.status}. Allowed transitions: ${currentAllowed.join(', ') || 'none'}`, 400, 'INVALID_STATUS_TRANSITION');
      }
      if (input.status === 'SCHEDULED' && (!current.startTime || !current.endTime)) {
        throw new AppError('Session must have start and end times before scheduling or publishing.', 400, 'SCHEDULE_TIMES_REQUIRED');
      }
      if (input.status === 'PUBLISHED') {
        await this.validatePublishReadiness(conferenceEditionId, current, tx);
      } else if (input.status === 'SCHEDULED' && current.startTime && current.endTime) {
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

      const publishClearData =
        input.status === 'PUBLISHED'
          ? {
              publishedAt: current.publishedAt ?? new Date(),
              scheduledPublishAt: null,
              publishJobStatus: 'NONE' as const,
              publishError: null,
            }
          : input.status === 'CANCELLED'
            ? {
                scheduledPublishAt: null,
                publishJobStatus: 'NONE' as const,
                publishError: null,
              }
            : {};

      return tx.session.update({
        where: { id: sessionId },
        data: { status: input.status, ...publishClearData },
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
          clearedPendingSchedule: hadPendingSchedule && (input.status === 'PUBLISHED' || input.status === 'CANCELLED'),
        },
      },
    });

    if (input.status !== 'PUBLISHED') {
      await this.cancelPendingSessionReminders(
        sessionId,
        conferenceEditionId,
        `Session status changed to ${input.status}`
      );
    }

    if (input.status === 'PUBLISHED' || input.status === 'CANCELLED') {
      publishConferenceEvent(
        'programme',
        conferenceEditionId,
        input.status === 'PUBLISHED' ? 'session.published' : 'session.cancelled',
        sessionId,
      );
    }

    return updated;
  }

  async schedulePublish(
    context: AuthorizationContext,
    sessionId: string,
    input: ParsedSchedulePublish,
  ) {
    assertPermissions(context, ['programme.session.publish', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const scheduledAt = new Date(input.scheduledPublishAt);
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
      throw new AppError('Scheduled publish time must be in the future.', 400, 'INVALID_SCHEDULE_PUBLISH_TIME');
    }

    const session = await this.client.session.findFirst({
      where: { id: sessionId, conferenceEditionId },
      include: { speakers: true },
    });
    if (!session) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    await this.assertSessionTrackScope(context, session.trackId);

    if (session.status === 'PUBLISHED') {
      throw new AppError('Session is already published.', 400, 'SESSION_ALREADY_PUBLISHED');
    }
    if (session.status === 'CANCELLED' || session.status === 'COMPLETED') {
      throw new AppError(`Cannot schedule publication for a ${session.status.toLowerCase()} session.`, 400, 'INVALID_STATUS_TRANSITION');
    }

    validateOffsetMatchesTimezone(input.scheduledPublishAt, session.timezone);

    const updated = await this.runScheduleTransaction(conferenceEditionId, async (tx) => {
      const current = await tx.session.findFirst({
        where: { id: sessionId, conferenceEditionId },
        include: { speakers: true },
      });
      if (!current) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
      if (current.status === 'PUBLISHED') {
        throw new AppError('Session is already published.', 400, 'SESSION_ALREADY_PUBLISHED');
      }
      if (current.status === 'CANCELLED' || current.status === 'COMPLETED') {
        throw new AppError(`Cannot schedule publication for a ${current.status.toLowerCase()} session.`, 400, 'INVALID_STATUS_TRANSITION');
      }

      await this.validatePublishReadiness(conferenceEditionId, current, tx);

      return tx.session.update({
        where: { id: sessionId },
        data: {
          scheduledPublishAt: scheduledAt,
          publishJobStatus: 'PENDING',
          scheduledByUserId: context.userId,
          publishAttempts: 0,
          lastPublishAttemptAt: null,
          publishError: null,
        },
      });
    });

    const isReschedule = session.publishJobStatus === 'PENDING' && session.scheduledPublishAt !== null;
    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: isReschedule ? 'programme.session.publish_rescheduled' : 'programme.session.publish_scheduled',
        entityType: 'Session',
        entityId: sessionId,
        metadata: {
          previousScheduledPublishAt: session.scheduledPublishAt?.toISOString() ?? null,
          scheduledPublishAt: scheduledAt.toISOString(),
          timezone: session.timezone,
        },
      },
    });

    return updated;
  }

  async cancelScheduledPublish(context: AuthorizationContext, sessionId: string) {
    assertPermissions(context, ['programme.session.publish', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const session = await this.client.session.findFirst({
      where: { id: sessionId, conferenceEditionId },
    });
    if (!session) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    await this.assertSessionTrackScope(context, session.trackId);

    if (session.publishJobStatus === 'NONE' && !session.scheduledPublishAt) {
      throw new AppError('This session does not have a scheduled publication.', 400, 'NO_SCHEDULED_PUBLISH');
    }

    const updated = await this.client.session.update({
      where: { id: sessionId },
      data: {
        scheduledPublishAt: null,
        publishJobStatus: 'NONE',
        scheduledByUserId: null,
        publishError: null,
      },
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.session.publish_schedule_cancelled',
        entityType: 'Session',
        entityId: sessionId,
        metadata: {
          cancelledScheduledPublishAt: session.scheduledPublishAt?.toISOString() ?? null,
          previousPublishJobStatus: session.publishJobStatus,
        },
      },
    });

    return updated;
  }

  async publishNow(context: AuthorizationContext, sessionId: string) {
    return this.transitionStatus(context, sessionId, { status: 'PUBLISHED' });
  }

  async unpublishSession(
    context: AuthorizationContext,
    sessionId: string,
    input?: ParsedUnpublishSession,
  ) {
    assertPermissions(context, ['programme.session.publish', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;

    const session = await this.client.session.findFirst({
      where: { id: sessionId, conferenceEditionId },
    });
    if (!session) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    await this.assertSessionTrackScope(context, session.trackId);

    if (session.status !== 'PUBLISHED') {
      throw new AppError('Only published sessions can be unpublished.', 400, 'SESSION_NOT_PUBLISHED');
    }

    const updated = await this.client.session.update({
      where: { id: sessionId },
      data: {
        status: 'DRAFT',
        scheduledPublishAt: null,
        publishJobStatus: 'NONE',
        publishError: null,
      },
    });

    await this.client.auditLog.create({
      data: {
        organizationId: context.organizationId,
        conferenceEditionId,
        actorUserId: context.userId,
        action: 'programme.session.unpublished',
        entityType: 'Session',
        entityId: sessionId,
        metadata: {
          previousStatus: session.status,
          newStatus: 'DRAFT',
          reason: input?.reason,
        },
      },
    });

    await this.cancelPendingSessionReminders(
      sessionId,
      conferenceEditionId,
      'Session unpublished'
    );

    publishConferenceEvent(
      'programme',
      conferenceEditionId,
      'session.unpublished',
      sessionId,
    );

    return updated;
  }

  async getSessionPublishingHistory(context: AuthorizationContext, sessionId: string) {
    this.assertProgrammeRead(context);
    if (this.isAgendaOnly(context)) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    const { conferenceEditionId } = context;

    const session = await this.client.session.findFirst({
      where: { id: sessionId, conferenceEditionId },
      select: { id: true, trackId: true },
    });
    if (!session) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    await this.assertSessionTrackScope(context, session.trackId);

    const logs = await this.client.auditLog.findMany({
      where: {
        conferenceEditionId,
        entityType: 'Session',
        entityId: sessionId,
        action: {
          in: [
            'programme.session.created',
            'programme.session.status_transition',
            'programme.session.publish_scheduled',
            'programme.session.publish_rescheduled',
            'programme.session.publish_schedule_cancelled',
            'programme.session.auto_published',
            'programme.session.publish_failed',
            'programme.session.unpublished',
          ],
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        actorUser: { select: { id: true, name: true, email: true } },
      },
    });

    return logs.map((log) => ({
      id: log.id,
      action: log.action,
      metadata: log.metadata,
      createdAt: log.createdAt.toISOString(),
      actor: log.actorUser
        ? { id: log.actorUser.id, name: log.actorUser.name, email: log.actorUser.email }
        : null,
    }));
  }

  async publishDueScheduledSessions(limit = 25): Promise<number> {
    const due = await this.client.$queryRaw<Array<{ id: string; conferenceEditionId: string }>>`
      SELECT "id", "conferenceEditionId"
      FROM "Session"
      WHERE "publishJobStatus" = 'PENDING'
        AND "scheduledPublishAt" IS NOT NULL
        AND "scheduledPublishAt" <= NOW()
      ORDER BY "scheduledPublishAt" ASC
      LIMIT ${limit}
    `;

    let publishedCount = 0;
    for (const item of due) {
      try {
        const result = await this.runScheduleTransaction(item.conferenceEditionId, async (tx) => {
          const locked = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id"
            FROM "Session"
            WHERE "id" = ${item.id}::uuid
              AND "conferenceEditionId" = ${item.conferenceEditionId}::uuid
              AND "publishJobStatus" = 'PENDING'
            FOR UPDATE SKIP LOCKED
          `;
          if (!locked.length) return null;

          const current = await tx.session.findFirst({
            where: { id: item.id, conferenceEditionId: item.conferenceEditionId },
            include: {
              speakers: true,
              conferenceEdition: { select: { organizationId: true } },
            },
          });
          if (!current || current.publishJobStatus !== 'PENDING') return null;

          if (current.status === 'PUBLISHED') {
            await tx.session.update({
              where: { id: current.id },
              data: { publishJobStatus: 'NONE', scheduledPublishAt: null, publishError: null },
            });
            return null;
          }

          if (current.status === 'CANCELLED' || current.status === 'COMPLETED') {
            await tx.session.update({
              where: { id: current.id },
              data: {
                publishJobStatus: 'FAILED',
                publishAttempts: current.publishAttempts + 1,
                lastPublishAttemptAt: new Date(),
                publishError: `Cannot auto-publish a ${current.status.toLowerCase()} session.`,
              },
            });
            return null;
          }

          const now = new Date();
          try {
            await this.validatePublishReadiness(item.conferenceEditionId, current, tx);
          } catch (validationError) {
            const message = validationError instanceof Error ? validationError.message : 'Session failed pre-publish validation.';
            await tx.session.update({
              where: { id: current.id },
              data: {
                publishJobStatus: 'FAILED',
                publishAttempts: current.publishAttempts + 1,
                lastPublishAttemptAt: now,
                publishError: message,
              },
            });
            await tx.auditLog.create({
              data: {
                organizationId: current.conferenceEdition.organizationId,
                conferenceEditionId: item.conferenceEditionId,
                actorUserId: current.scheduledByUserId,
                action: 'programme.session.publish_failed',
                entityType: 'Session',
                entityId: current.id,
                metadata: {
                  reason: message,
                  scheduledPublishAt: current.scheduledPublishAt?.toISOString() ?? null,
                  attempt: current.publishAttempts + 1,
                },
              },
            });
            return null;
          }

          const updated = await tx.session.update({
            where: { id: current.id },
            data: {
              status: 'PUBLISHED',
              publishedAt: now,
              scheduledPublishAt: null,
              publishJobStatus: 'NONE',
              publishAttempts: current.publishAttempts + 1,
              lastPublishAttemptAt: now,
              publishError: null,
            },
          });

          await tx.auditLog.create({
            data: {
              organizationId: current.conferenceEdition.organizationId,
              conferenceEditionId: item.conferenceEditionId,
              actorUserId: current.scheduledByUserId,
              action: 'programme.session.auto_published',
              entityType: 'Session',
              entityId: current.id,
              metadata: {
                previousStatus: current.status,
                newStatus: 'PUBLISHED',
                scheduledPublishAt: current.scheduledPublishAt?.toISOString() ?? null,
                publishedAt: now.toISOString(),
                attempt: current.publishAttempts + 1,
              },
            },
          });

          return updated;
        });

        if (result?.status === 'PUBLISHED') {
          publishedCount += 1;
          publishConferenceEvent(
            'programme',
            item.conferenceEditionId,
            'session.published',
            item.id,
          );
        }
      } catch (error) {
        logger.error({ sessionId: item.id, err: error }, 'Scheduled session publication failed; next poll will retry');
      }
    }

    return publishedCount;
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
        // Agenda readers should see cancellations for sessions that were
        // published and later cancelled, while drafts remain private.
        ...(this.isAgendaOnly(context) ? [{ status: { in: ['PUBLISHED', 'CANCELLED'] as SessionStatus[] } }] : [query.status ? { status: query.status } : { status: { in: ['SCHEDULED', 'PUBLISHED', 'CANCELLED'] as SessionStatus[] } }]),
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
          include: {
            venue: true,
            building: true,
            floor: true,
          },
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
      room: s.room ? formatRoomLocationContext(s.room) : null,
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
            room: {
              include: {
                venue: true,
                building: true,
                floor: true,
              },
            },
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

  /**
   * Shifts startTime and endTime of matching non-cancelled, non-completed sessions
   * forward by `delayMinutes`, cancels stale pending SESSION_REMINDER outbox rows,
   * records an AuditLog, and broadcasts a realtime programme update.
   */
  async applySessionDelay(
    context: AuthorizationContext,
    input: ParsedApplySessionDelay,
    now: Date = new Date()
  ): Promise<{
    affectedCount: number;
    delayMinutes: number;
    scope: ParsedApplySessionDelay['scope'];
    updatedSessions: Array<{ id: string; title: string; startTime: string; endTime: string }>;
  }> {
    assertPermissions(context, ['programme.session.update', 'programme.manage'], 'ANY');
    const { conferenceEditionId } = context;
    const delayMs = input.delayMinutes * 60 * 1000;

    const result = await this.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`programme_delay:${conferenceEditionId}`}))`;

      const edition = await tx.conferenceEdition.findUnique({
        where: { id: conferenceEditionId },
        select: { id: true, timezone: true },
      });
      if (!edition) {
        throw new AppError('Conference edition not found.', 404, 'EDITION_NOT_FOUND');
      }

      let trackScopeIds: string[] | undefined;
      if (context.roleCodes.includes('TRACK_CHAIR') && !context.permissionCodes.includes('programme.manage')) {
        const chairTracks = await tx.programmeTrackChair.findMany({
          where: { membershipId: context.membershipId, conferenceEditionId },
          select: { trackId: true },
        });
        trackScopeIds = chairTracks.map((t) => t.trackId);
      }

      const where: Prisma.SessionWhereInput = {
        conferenceEditionId,
        status: { in: ['DRAFT', 'SCHEDULED', 'PUBLISHED'] },
        startTime: { not: null },
        endTime: { not: null },
        ...(trackScopeIds ? { trackId: { in: trackScopeIds } } : {}),
      };

      if (input.scope === 'UPCOMING_FROM_NOW') {
        where.startTime = { gte: now };
        if (input.sessionDate) {
          where.sessionDate = new Date(`${input.sessionDate}T00:00:00.000Z`);
        }
      } else if (input.scope === 'FROM_SESSION' && input.fromSessionId) {
        const refSession = await tx.session.findFirst({
          where: { id: input.fromSessionId, conferenceEditionId },
          select: { id: true, startTime: true, trackId: true },
        });
        if (!refSession || !refSession.startTime) {
          throw new AppError('Reference session not found or has no start time.', 404, 'SESSION_NOT_FOUND');
        }
        await this.assertSessionTrackScope(context, refSession.trackId);
        where.startTime = { gte: refSession.startTime };
      } else if (input.scope === 'ALL_ON_DATE' && input.sessionDate) {
        where.sessionDate = new Date(`${input.sessionDate}T00:00:00.000Z`);
      }

      const sessions = await tx.session.findMany({
        where,
        select: {
          id: true,
          title: true,
          startTime: true,
          endTime: true,
          timezone: true,
        },
        orderBy: [{ startTime: 'asc' }],
      });

      const updatedSessions: Array<{ id: string; title: string; startTime: string; endTime: string }> = [];

      for (const session of sessions) {
        if (!session.startTime || !session.endTime) continue;

        const newStart = new Date(session.startTime.getTime() + delayMs);
        const newEnd = new Date(session.endTime.getTime() + delayMs);
        const tz = session.timezone || edition.timezone || 'UTC';
        let newDateOnly: Date | undefined;
        try {
          const localYmd = new Intl.DateTimeFormat('en-CA', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(newStart);
          if (/^\d{4}-\d{2}-\d{2}$/.test(localYmd)) {
            newDateOnly = new Date(`${localYmd}T00:00:00.000Z`);
          }
        } catch {
          // Keep existing sessionDate if timezone formatting fails
        }

        await tx.session.update({
          where: { id: session.id },
          data: {
            startTime: newStart,
            endTime: newEnd,
            ...(newDateOnly ? { sessionDate: newDateOnly } : {}),
          },
        });

        // Cancel pending SESSION_REMINDER outbox rows for this delayed session
        await tx.notificationOutbox.updateMany({
          where: {
            type: 'SESSION_REMINDER',
            conferenceEditionId,
            status: { in: ['PENDING', 'FAILED'] },
            data: { path: ['sessionId'], equals: session.id },
          },
          data: {
            status: 'CANCELLED',
            processedAt: now,
            lockedAt: null,
            lockedBy: null,
            lastError: `Session delayed by ${input.delayMinutes} minutes`,
          },
        });

        updatedSessions.push({
          id: session.id,
          title: session.title,
          startTime: newStart.toISOString(),
          endTime: newEnd.toISOString(),
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: context.organizationId,
          conferenceEditionId,
          actorUserId: context.userId,
          action: 'programme.session.bulk_delay',
          entityType: 'ConferenceEdition',
          entityId: conferenceEditionId,
          metadata: {
            delayMinutes: input.delayMinutes,
            scope: input.scope,
            fromSessionId: input.fromSessionId ?? null,
            sessionDate: input.sessionDate ?? null,
            reason: input.reason ?? null,
            affectedCount: updatedSessions.length,
            sessionIds: updatedSessions.map((s) => s.id),
          },
        },
      });

      return updatedSessions;
    });

    if (result.length > 0) {
      publishConferenceEvent('programme', conferenceEditionId, 'programme.updated');
    }

    return {
      affectedCount: result.length,
      delayMinutes: input.delayMinutes,
      scope: input.scope,
      updatedSessions: result,
    };
  }
}
