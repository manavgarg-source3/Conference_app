import { createHash, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { Prisma } from '../../generated/prisma/client.js';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthorizationContext } from '../authorization/authorization.service.js';
import {
  assertPassTypeAllowsGate,
  assertPassTypeAllowsSession,
  isValidPassType,
  type AttendanceGateType,
  type ParticipantPassType,
} from '../participants/pass-type.js';

const attendanceKey = new TextEncoder().encode(env.ATTENDANCE_TOKEN_SECRET);
const notFound = () => new AppError('Attendance record was not found.', 404, 'NOT_FOUND');
const conflict = (message: string) => new AppError(message, 409, 'ATTENDANCE_CONFLICT');

function editionDateStart(value: string, timezone: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  const target = Date.UTC(year!, month! - 1, day!);
  let instant = target;
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(formatter.formatToParts(new Date(instant)).map(({ type, value: part }) => [type, part]));
    const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
    instant += target - represented;
  }
  return new Date(instant);
}

function reportBoundary(value: string | undefined, timezone: string, end = false): Date | undefined {
  if (!value) return undefined;
  if (value.includes('T')) return new Date(value);
  const day = new Date(`${value}T00:00:00.000Z`);
  if (end) day.setUTCDate(day.getUTCDate() + 1);
  const boundary = editionDateStart(day.toISOString().slice(0, 10), timezone);
  return end ? new Date(boundary.getTime() - 1) : boundary;
}

export class AttendanceService {
  constructor(private readonly db: PrismaClient) {}

  async issueToken(userId: string, editionId: string) {
    const membership = await this.db.conferenceMembership.findFirst({
      where: { userId, conferenceEditionId: editionId, status: 'ACTIVE', participantProfile: { isNot: null } },
      select: { id: true, participantProfile: { select: { passType: true } } },
    });
    if (!membership) throw notFound();
    const passType: ParticipantPassType = membership.participantProfile?.passType ?? 'BOTH';
    const token = await new SignJWT({ mid: membership.id, eid: editionId, pt: passType })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuer('conference-platform-attendance')
      .setAudience('attendance-scan').setJti(randomUUID()).setIssuedAt().setExpirationTime('2m').sign(attendanceKey);
    return { token, expiresIn: 120, passType };
  }

  async getParticipantAttendance(userId: string, editionId: string) {
    const membership = await this.db.conferenceMembership.findFirst({
      where: { userId, conferenceEditionId: editionId, status: { not: 'CANCELLED' } },
      include: {
        participantProfile: true,
        membershipRoles: {
          include: {
            conferenceRole: true,
          },
        },
        conferenceEdition: {
          select: {
            id: true,
            name: true,
            editionCode: true,
            startDate: true,
            endDate: true,
            timezone: true,
          },
        },
      },
    });

    if (!membership) throw notFound();

    const [eventAttendance, sessionAttendances, totalSessions] = await Promise.all([
      this.db.eventAttendance.findFirst({
        where: { membershipId: membership.id, conferenceEditionId: editionId },
        orderBy: { checkInAt: 'desc' },
      }),
      this.db.sessionAttendance.findMany({
        where: { membershipId: membership.id, conferenceEditionId: editionId },
        include: {
          session: {
            select: {
              id: true,
              title: true,
              sessionDate: true,
              startTime: true,
              endTime: true,
              room: {
                select: {
                  id: true,
                  name: true,
                  roomCode: true,
                },
              },
            },
          },
        },
        orderBy: [{ checkInAt: 'desc' }, { createdAt: 'desc' }],
      }),
      this.db.session.count({
        where: { conferenceEditionId: editionId, status: 'PUBLISHED' },
      }),
    ]);

    const sessionsAttended = sessionAttendances.filter(
      (sa) => sa.status === 'PRESENT' || sa.status === 'LATE'
    ).length;

    const isEventCheckedIn = Boolean(eventAttendance);
    const isEligible = isEventCheckedIn;

    return {
      membership: {
        id: membership.id,
        registrationId: membership.registrationId,
        membershipType: membership.membershipType,
        status: membership.status,
        roles: membership.membershipRoles.map((mr) => ({
          code: mr.conferenceRole.code,
          name: mr.conferenceRole.name,
        })),
      },
      participantProfile: membership.participantProfile
        ? {
            affiliation: membership.participantProfile.affiliation,
            designation: membership.participantProfile.designation,
            department: membership.participantProfile.department,
            country: membership.participantProfile.country,
            participantCategory: membership.participantProfile.participantCategory,
            passType: membership.participantProfile.passType,
          }
        : null,
      eventAttendance: eventAttendance
        ? {
            id: eventAttendance.id,
            checkInAt: eventAttendance.checkInAt.toISOString(),
            checkOutAt: eventAttendance.checkOutAt ? eventAttendance.checkOutAt.toISOString() : null,
            checkInMethod: eventAttendance.checkInMethod,
            status: eventAttendance.status,
          }
        : null,
      sessionAttendances: sessionAttendances.map((sa) => ({
        id: sa.id,
        sessionId: sa.sessionId,
        sessionTitle: sa.session.title,
        sessionDate: sa.session.sessionDate,
        startTime: sa.session.startTime ? sa.session.startTime.toISOString() : null,
        endTime: sa.session.endTime ? sa.session.endTime.toISOString() : null,
        roomName: sa.session.room?.name ?? null,
        status: sa.status,
        checkInAt: sa.checkInAt ? sa.checkInAt.toISOString() : null,
      })),
      certificateEligibility: {
        isEligible,
        eventCheckedIn: isEventCheckedIn,
        sessionsAttended,
        totalSessions,
        statusMessage: isEligible
          ? 'Certificate criteria met: Conclave check-in verified'
          : 'Pending event check-in at registration desk',
      },
    };
  }

  private async membership(ctx: AuthorizationContext, registrationId: string) {
    const member = await this.db.conferenceMembership.findFirst({
      where: { conferenceEditionId: ctx.conferenceEditionId, registrationId, status: 'ACTIVE', participantProfile: { isNot: null } },
      select: {
        id: true,
        registrationId: true,
        user: { select: { name: true } },
        participantProfile: { select: { passType: true } },
      },
    });
    if (!member) throw notFound();
    return {
      id: member.id,
      registrationId: member.registrationId,
      passType: member.participantProfile?.passType ?? ('BOTH' as ParticipantPassType),
      user: member.user,
    };
  }

  private async audit(db: PrismaClient | Prisma.TransactionClient, ctx: AuthorizationContext, action: string, entityType: string, entityId: string, metadata: object) {
    await db.auditLog.create({ data: { organizationId: ctx.organizationId, conferenceEditionId: ctx.conferenceEditionId,
      actorUserId: ctx.userId, action, entityType, entityId, metadata } });
  }

  private async recordCheckIn(db: Prisma.TransactionClient, ctx: AuthorizationContext, member: { id: string; registrationId: string; passType: ParticipantPassType; user: { name: string } }, method: 'MANUAL' | 'QR_SCAN') {
    const prior = await db.eventAttendance.findFirst({ where: { membershipId: member.id, conferenceEditionId: ctx.conferenceEditionId, checkOutAt: null } });
    if (prior) return { attendance: prior, duplicate: true, participant: member };
    const attendance = await db.eventAttendance.create({ data: { membershipId: member.id, conferenceEditionId: ctx.conferenceEditionId,
      checkInMethod: method, checkInOperatorMembershipId: ctx.membershipId } });
    await this.audit(db, ctx, 'attendance.event.checkin', 'EventAttendance', attendance.id, { method, passType: member.passType });
    return { attendance, duplicate: false, participant: member };
  }

  async checkIn(ctx: AuthorizationContext, registrationId: string, method: 'MANUAL' = 'MANUAL') {
    const member = await this.membership(ctx, registrationId);
    try {
      return await this.db.$transaction((tx) => this.recordCheckIn(tx, ctx, member, method));
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        const attendance = await this.db.eventAttendance.findFirst({ where: { membershipId: member.id, conferenceEditionId: ctx.conferenceEditionId, checkOutAt: null } });
        if (attendance) return { attendance, duplicate: true, participant: member };
      }
      throw error;
    }
  }

  async scanToken(ctx: AuthorizationContext, token: string, gateType: AttendanceGateType = 'ALL') {
    let payload;
    try {
      ({ payload } = await jwtVerify(token, attendanceKey, { issuer: 'conference-platform-attendance', audience: 'attendance-scan', algorithms: ['HS256'] }));
    } catch {
      throw new AppError('Attendance QR token is invalid, expired, or for another conference.', 400, 'INVALID_ATTENDANCE_TOKEN');
    }
    if (
      payload.eid !== ctx.conferenceEditionId ||
      typeof payload.mid !== 'string' ||
      typeof payload.exp !== 'number' ||
      typeof payload.jti !== 'string' ||
      !payload.jti ||
      (payload.pt !== undefined && !isValidPassType(payload.pt))
    ) {
      throw new AppError('Attendance QR token is invalid, expired, or for another conference.', 400, 'INVALID_ATTENDANCE_TOKEN');
    }
    const member = await this.db.conferenceMembership.findFirst({
      where: { id: payload.mid, conferenceEditionId: ctx.conferenceEditionId, status: 'ACTIVE', participantProfile: { isNot: null } },
      select: { id: true, registrationId: true, participantProfile: { select: { passType: true } } },
    });
    if (!member) throw new AppError('Attendance QR token is invalid, expired, or for another conference.', 400, 'INVALID_ATTENDANCE_TOKEN');
    const authoritativePassType: ParticipantPassType = member.participantProfile?.passType ?? 'BOTH';
    assertPassTypeAllowsGate(authoritativePassType, gateType);
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const tokenExpiresAt = new Date(payload.exp * 1000);
    try {
      return await this.db.$transaction(async (tx) => {
        const previousUse = await tx.attendanceTokenUse.findUnique({ where: { tokenHash }, include: { attendance: true } });
        if (previousUse) return { attendance: previousUse.attendance, duplicate: true, participant: await this.membership(ctx, member.registrationId) };
        const participantRow = await tx.conferenceMembership.findFirst({
          where: { id: member.id, conferenceEditionId: ctx.conferenceEditionId, status: 'ACTIVE', participantProfile: { isNot: null } },
          select: { id: true, registrationId: true, user: { select: { name: true } }, participantProfile: { select: { passType: true } } },
        });
        if (!participantRow) throw new AppError('Attendance QR token is invalid, expired, or for another conference.', 400, 'INVALID_ATTENDANCE_TOKEN');
        const participant = {
          id: participantRow.id,
          registrationId: participantRow.registrationId,
          passType: participantRow.participantProfile?.passType ?? authoritativePassType,
          user: participantRow.user,
        };
        assertPassTypeAllowsGate(participant.passType, gateType);
        const result = await this.recordCheckIn(tx, ctx, participant, 'QR_SCAN');
        await tx.attendanceTokenUse.create({ data: { tokenHash, conferenceEditionId: ctx.conferenceEditionId,
          membershipId: member.id, attendanceId: result.attendance.id, expiresAt: tokenExpiresAt } });
        return result;
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        const racedUse = await this.db.attendanceTokenUse.findUnique({ where: { tokenHash }, include: { attendance: true } });
        if (racedUse) return { attendance: racedUse.attendance, duplicate: true, participant: await this.membership(ctx, member.registrationId) };
        const openVisit = await this.db.eventAttendance.findFirst({ where: { membershipId: member.id, conferenceEditionId: ctx.conferenceEditionId, checkOutAt: null } });
        if (openVisit) {
          try {
            await this.db.attendanceTokenUse.create({ data: { tokenHash, conferenceEditionId: ctx.conferenceEditionId, membershipId: member.id, attendanceId: openVisit.id, expiresAt: tokenExpiresAt } });
            return { attendance: openVisit, duplicate: true, participant: await this.membership(ctx, member.registrationId) };
          } catch (tokenUseError) {
            if (tokenUseError && typeof tokenUseError === 'object' && 'code' in tokenUseError && tokenUseError.code === 'P2002') {
              const racedTokenUse = await this.db.attendanceTokenUse.findUnique({ where: { tokenHash }, include: { attendance: true } });
              if (racedTokenUse) return { attendance: racedTokenUse.attendance, duplicate: true, participant: await this.membership(ctx, member.registrationId) };
            }
            throw tokenUseError;
          }
        }
      }
      throw error;
    }
  }

  async checkOut(ctx: AuthorizationContext, registrationId: string, method: 'MANUAL' = 'MANUAL') {
    const member = await this.membership(ctx, registrationId);
    return this.db.$transaction(async (tx) => {
      const active = await tx.eventAttendance.findFirst({ where: { membershipId: member.id, conferenceEditionId: ctx.conferenceEditionId, checkOutAt: null }, orderBy: { checkInAt: 'desc' } });
      if (!active) throw conflict('No active event check-in exists for this participant.');
      const updated = await tx.eventAttendance.updateMany({ where: { id: active.id, checkOutAt: null }, data: { checkOutAt: new Date(), checkOutMethod: method, checkOutOperatorMembershipId: ctx.membershipId, status: 'CHECKED_OUT' } });
      if (!updated.count) throw conflict('This participant was already checked out by another operator.');
      const attendance = await tx.eventAttendance.findUniqueOrThrow({ where: { id: active.id } });
      await this.audit(tx, ctx, 'attendance.event.checkout', 'EventAttendance', attendance.id, { method });
      return { attendance, participant: member };
    });
  }

  async listEvent(ctx: AuthorizationContext, page: number, limit: number, q?: string, status?: string) {
    const where = { conferenceEditionId: ctx.conferenceEditionId, ...(status === 'CHECKED_IN' ? { checkOutAt: null } : status === 'CHECKED_OUT' ? { checkOutAt: { not: null } } : {}),
      ...(q ? { membership: { registrationId: { contains: q, mode: 'insensitive' as const } } } : {}) };
    const [items, total] = await Promise.all([this.db.eventAttendance.findMany({ where, orderBy: { checkInAt: 'desc' }, skip: (page - 1) * limit, take: limit,
      include: { membership: { select: { registrationId: true, user: { select: { name: true } }, participantProfile: { select: { passType: true } } } } } }), this.db.eventAttendance.count({ where })]);
    return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async eventDetail(ctx: AuthorizationContext, id: string) {
    const attendance = await this.db.eventAttendance.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId },
      include: { membership: { select: { registrationId: true, user: { select: { name: true } }, participantProfile: { select: { passType: true } } } } } });
    if (!attendance) throw notFound();
    return attendance;
  }

  async history(ctx: AuthorizationContext, registrationId: string) {
    const member = await this.membership(ctx, registrationId);
    return this.db.eventAttendance.findMany({ where: { membershipId: member.id, conferenceEditionId: ctx.conferenceEditionId }, orderBy: { checkInAt: 'desc' } });
  }

  async correctEvent(ctx: AuthorizationContext, id: string, input: { checkInAt?: string; checkOutAt?: string | null; reason: string }) {
    return this.db.$transaction(async (tx) => {
      const current = await tx.eventAttendance.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId } });
      if (!current) throw notFound();
      const checkInAt = input.checkInAt ? new Date(input.checkInAt) : current.checkInAt;
      const checkOutAt = input.checkOutAt === undefined ? current.checkOutAt : input.checkOutAt === null ? null : new Date(input.checkOutAt);
      if (Number.isNaN(checkInAt.getTime()) || (checkOutAt && Number.isNaN(checkOutAt.getTime())) || (checkOutAt && checkOutAt < checkInAt)) {
        throw new AppError('Attendance timestamps are invalid.', 400, 'INVALID_ATTENDANCE_TIME');
      }
      const result = await tx.eventAttendance.updateMany({ where: { id, conferenceEditionId: ctx.conferenceEditionId, updatedAt: current.updatedAt }, data: { checkInAt, checkOutAt, status: checkOutAt ? 'CHECKED_OUT' : 'CHECKED_IN' } });
      if (!result.count) throw conflict('This attendance record changed while the correction was being saved. Reload and try again.');
      const updated = await tx.eventAttendance.findUniqueOrThrow({ where: { id } });
      await this.audit(tx, ctx, 'attendance.event.correct', 'EventAttendance', id, { reason: input.reason, before: { checkInAt: current.checkInAt.toISOString(), checkOutAt: current.checkOutAt?.toISOString() ?? null }, after: { checkInAt: checkInAt.toISOString(), checkOutAt: checkOutAt?.toISOString() ?? null } });
      return updated;
    });
  }

  async listSessions(ctx: AuthorizationContext) {
    return this.db.session.findMany({ where: { conferenceEditionId: ctx.conferenceEditionId, status: { in: ['PUBLISHED', 'COMPLETED'] } },
      orderBy: [{ sessionDate: 'asc' }, { startTime: 'asc' }], select: { id: true, title: true, sessionType: true, status: true, sessionDate: true, startTime: true, endTime: true, timezone: true } });
  }

  async sessionDirectory(ctx: AuthorizationContext, sessionId: string, q?: string) {
    const session = await this.db.session.findFirst({ where: { id: sessionId, conferenceEditionId: ctx.conferenceEditionId, status: { in: ['PUBLISHED', 'COMPLETED'] } }, select: { id: true, title: true, sessionType: true, status: true } });
    if (!session) throw notFound();
    const memberships = await this.db.conferenceMembership.findMany({ where: { conferenceEditionId: ctx.conferenceEditionId, status: 'ACTIVE', participantProfile: { isNot: null }, ...(q ? { OR: [{ registrationId: { contains: q, mode: 'insensitive' } }, { user: { name: { contains: q, mode: 'insensitive' } } }] } : {}) },
      select: { id: true, registrationId: true, user: { select: { name: true } }, participantProfile: { select: { passType: true } }, sessionAttendances: { where: { sessionId }, select: { id: true, status: true, checkInAt: true, checkOutAt: true, checkInMethod: true } } }, take: 100, orderBy: { registrationId: 'asc' } });
    return { session, participants: memberships.map((m) => ({ membershipId: m.id, registrationId: m.registrationId, name: m.user.name, passType: m.participantProfile?.passType ?? ('BOTH' as ParticipantPassType), attendance: m.sessionAttendances[0] ?? null })) };
  }

  async scanSessionToken(ctx: AuthorizationContext, sessionId: string, token: string) {
    let payload;
    try {
      ({ payload } = await jwtVerify(token, attendanceKey, {
        issuer: 'conference-platform-attendance',
        audience: 'attendance-scan',
        algorithms: ['HS256'],
      }));
    } catch {
      throw new AppError(
        'Attendance QR token is invalid, expired, or for another conference.',
        400,
        'INVALID_ATTENDANCE_TOKEN',
      );
    }
    if (
      payload.eid !== ctx.conferenceEditionId ||
      typeof payload.mid !== 'string' ||
      typeof payload.exp !== 'number' ||
      typeof payload.jti !== 'string' ||
      !payload.jti ||
      (payload.pt !== undefined && !isValidPassType(payload.pt))
    ) {
      throw new AppError(
        'Attendance QR token is invalid, expired, or for another conference.',
        400,
        'INVALID_ATTENDANCE_TOKEN',
      );
    }

    const session = await this.db.session.findFirst({
      where: { id: sessionId, conferenceEditionId: ctx.conferenceEditionId, status: 'PUBLISHED' },
      select: { id: true, title: true, sessionType: true },
    });
    if (!session) throw notFound();

    const participantRow = await this.db.conferenceMembership.findFirst({
      where: {
        id: payload.mid,
        conferenceEditionId: ctx.conferenceEditionId,
        status: 'ACTIVE',
        participantProfile: { isNot: null },
      },
      select: {
        id: true,
        registrationId: true,
        user: { select: { name: true } },
        participantProfile: { select: { passType: true } },
      },
    });
    if (!participantRow) {
      throw new AppError(
        'Attendance QR token is invalid, expired, or for another conference.',
        400,
        'INVALID_ATTENDANCE_TOKEN',
      );
    }

    const passType: ParticipantPassType = participantRow.participantProfile?.passType ?? 'BOTH';
    assertPassTypeAllowsSession(passType, session.sessionType);

    const participant = {
      id: participantRow.id,
      registrationId: participantRow.registrationId,
      passType,
      user: participantRow.user,
    };

    try {
      return await this.db.$transaction(async (tx) => {
        const existing = await tx.sessionAttendance.findUnique({
          where: { sessionId_membershipId: { sessionId, membershipId: participant.id } },
        });
        if (existing) {
          return { attendance: existing, duplicate: true, participant, session };
        }
        const attendance = await tx.sessionAttendance.create({
          data: {
            sessionId,
            conferenceEditionId: ctx.conferenceEditionId,
            membershipId: participant.id,
            status: 'PRESENT',
            operatorMembershipId: ctx.membershipId,
            checkInMethod: 'QR_SCAN',
            checkInAt: new Date(),
          },
        });
        await this.audit(tx, ctx, 'attendance.session.mark', 'SessionAttendance', attendance.id, {
          before: null,
          after: 'PRESENT',
          method: 'QR_SCAN',
          passType,
          sessionType: session.sessionType,
        });
        return { attendance, duplicate: false, participant, session };
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        const raced = await this.db.sessionAttendance.findUnique({
          where: { sessionId_membershipId: { sessionId, membershipId: participant.id } },
        });
        if (raced) return { attendance: raced, duplicate: true, participant, session };
      }
      throw error;
    }
  }

  async markSession(ctx: AuthorizationContext, sessionId: string, registrationId: string, status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED', reason?: string) {
    const session = await this.db.session.findFirst({ where: { id: sessionId, conferenceEditionId: ctx.conferenceEditionId, status: 'PUBLISHED' }, select: { id: true, sessionType: true } });
    if (!session) throw notFound();
    const member = await this.membership(ctx, registrationId);
    if (status === 'PRESENT' || status === 'LATE') {
      assertPassTypeAllowsSession(member.passType, session.sessionType);
    }
    try {
      return await this.db.$transaction(async (tx) => {
        const existing = await tx.sessionAttendance.findUnique({ where: { sessionId_membershipId: { sessionId, membershipId: member.id } } });
        if (existing && !reason) return { attendance: existing, duplicate: true, participant: member };
        if (existing && !ctx.permissionCodes.includes('attendance.correct')) {
          throw new AppError('Attendance corrections require attendance.correct permission and a reason.', 403, 'FORBIDDEN');
        }
        let attendance;
        if (existing) {
          const updated = await tx.sessionAttendance.updateMany({ where: { id: existing.id, updatedAt: existing.updatedAt }, data: { status, operatorMembershipId: ctx.membershipId, checkInMethod: 'MANUAL', checkInAt: status === 'PRESENT' || status === 'LATE' ? existing.checkInAt ?? new Date() : existing.checkInAt } });
          if (!updated.count) throw conflict('This session attendance changed while the correction was being saved. Reload and try again.');
          attendance = await tx.sessionAttendance.findUniqueOrThrow({ where: { id: existing.id } });
        } else {
          attendance = await tx.sessionAttendance.create({ data: { sessionId, conferenceEditionId: ctx.conferenceEditionId, membershipId: member.id, status,
            operatorMembershipId: ctx.membershipId, checkInMethod: 'MANUAL', ...(status === 'PRESENT' || status === 'LATE' ? { checkInAt: new Date() } : {}) } });
        }
        await this.audit(tx, ctx, existing ? 'attendance.session.correct' : 'attendance.session.mark', 'SessionAttendance', attendance.id, { before: existing?.status ?? null, after: status, reason: reason ?? null });
        return { attendance, duplicate: false, participant: member };
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        const raced = await this.db.sessionAttendance.findUnique({ where: { sessionId_membershipId: { sessionId, membershipId: member.id } } });
        if (raced) return { attendance: raced, duplicate: true, participant: member };
      }
      throw error;
    }
  }

  async overview(ctx: AuthorizationContext) {
    const [eligible, checkedIn, checkedOut, sessions] = await Promise.all([
      this.db.conferenceMembership.count({ where: { conferenceEditionId: ctx.conferenceEditionId, status: 'ACTIVE', participantProfile: { isNot: null } } }),
      this.db.eventAttendance.count({ where: { conferenceEditionId: ctx.conferenceEditionId, checkOutAt: null } }),
      this.db.eventAttendance.count({ where: { conferenceEditionId: ctx.conferenceEditionId, checkOutAt: { not: null } } }),
      this.db.sessionAttendance.groupBy({ by: ['status'], where: { conferenceEditionId: ctx.conferenceEditionId }, _count: { _all: true } }),
    ]);
    return { eligible, checkedIn, checkedOut, notCheckedIn: Math.max(0, eligible - checkedIn - checkedOut), attendancePercentage: eligible ? Math.round(((checkedIn + checkedOut) / eligible) * 100) : 0,
      sessionSummary: Object.fromEntries(sessions.map((s) => [s.status, s._count._all])) };
  }

  async reports(ctx: AuthorizationContext, from?: string, to?: string, sessionId?: string) {
    const edition = await this.db.conferenceEdition.findUnique({ where: { id: ctx.conferenceEditionId }, select: { timezone: true } });
    if (!edition) throw notFound();
    const fromTime = reportBoundary(from, edition.timezone);
    const toTime = reportBoundary(to, edition.timezone, true);
    const eventDateRange = Prisma.sql`${fromTime ? Prisma.sql`AND "checkInAt" >= ${fromTime}` : Prisma.empty} ${toTime ? Prisma.sql`AND "checkInAt" <= ${toTime}` : Prisma.empty}`;
    const eventByDate = await this.db.$queryRaw<Array<{ day: Date; count: number }>>(Prisma.sql`
      SELECT date_trunc('day', "checkInAt" AT TIME ZONE ${edition.timezone})::date AS day, COUNT(*)::int AS count
      FROM "EventAttendance"
      WHERE "conferenceEditionId" = ${ctx.conferenceEditionId} ${eventDateRange}
      GROUP BY day ORDER BY day DESC`);
    const sessionDateRange = Prisma.sql`${fromTime ? Prisma.sql`AND COALESCE(sa."checkInAt", sa."createdAt") >= ${fromTime}` : Prisma.empty} ${toTime ? Prisma.sql`AND COALESCE(sa."checkInAt", sa."createdAt") <= ${toTime}` : Prisma.empty} ${sessionId ? Prisma.sql`AND sa."sessionId" = ${sessionId}` : Prisma.empty}`;
    const sessionSummary = await this.db.$queryRaw<Array<{ sessionId: string; title: string; status: string; count: number }>>(Prisma.sql`
      SELECT sa."sessionId", s."title", sa."status"::text AS status, COUNT(*)::int AS count
      FROM "SessionAttendance" sa
      INNER JOIN "Session" s ON s."id" = sa."sessionId" AND s."conferenceEditionId" = sa."conferenceEditionId"
      WHERE sa."conferenceEditionId" = ${ctx.conferenceEditionId} ${sessionDateRange}
      GROUP BY sa."sessionId", s."title", sa."status" ORDER BY s."title", sa."status"`);
    return { timezone: edition.timezone, eventByDate, sessionSummary };
  }

  // ---------------------------------------------------------------------------
  // GEOFENCING METHODS
  // ---------------------------------------------------------------------------

  async listGeofences(ctx: AuthorizationContext) {
    return this.db.attendanceGeofence.findMany({
      where: { conferenceEditionId: ctx.conferenceEditionId },
      orderBy: { createdAt: 'desc' },
      include: {
        session: { select: { id: true, title: true } },
      },
    });
  }

  async createGeofence(
    ctx: AuthorizationContext,
    input: {
      name: string;
      latitude: number;
      longitude: number;
      radiusMeters?: number | undefined;
      sessionId?: string | null | undefined;
      isActive?: boolean | undefined;
    },
  ) {
    if (input.sessionId) {
      const session = await this.db.session.findFirst({
        where: { id: input.sessionId, conferenceEditionId: ctx.conferenceEditionId },
      });
      if (!session) throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
    }

    const geofence = await this.db.attendanceGeofence.create({
      data: {
        conferenceEditionId: ctx.conferenceEditionId,
        sessionId: input.sessionId ?? null,
        name: input.name,
        latitude: input.latitude,
        longitude: input.longitude,
        radiusMeters: input.radiusMeters ?? 100,
        isActive: input.isActive ?? true,
      },
    });

    await this.audit(this.db, ctx, 'attendance.geofence.create', 'AttendanceGeofence', geofence.id, {
      name: geofence.name,
      radiusMeters: geofence.radiusMeters,
      sessionId: geofence.sessionId,
    });

    return geofence;
  }

  async deleteGeofence(ctx: AuthorizationContext, id: string) {
    const geofence = await this.db.attendanceGeofence.findFirst({
      where: { id, conferenceEditionId: ctx.conferenceEditionId },
    });
    if (!geofence) throw notFound();

    await this.db.attendanceGeofence.delete({ where: { id } });
    await this.audit(this.db, ctx, 'attendance.geofence.delete', 'AttendanceGeofence', id, {
      name: geofence.name,
    });
    return { success: true };
  }

  async geofenceCheckIn(
    userId: string,
    editionId: string,
    input: {
      latitude: number;
      longitude: number;
      accuracyMeters?: number | undefined;
      sessionId?: string | undefined;
    },
  ) {
    const membership = await this.db.conferenceMembership.findFirst({
      where: { userId, conferenceEditionId: editionId, status: 'ACTIVE' },
      select: { id: true, registrationId: true, participantProfile: { select: { passType: true } } },
    });
    if (!membership) {
      throw new AppError('Active conference membership required.', 403, 'MEMBERSHIP_REQUIRED');
    }

    if (input.accuracyMeters != null && input.accuracyMeters > 150) {
      throw new AppError(
        `GPS accuracy (${Math.round(input.accuracyMeters)}m) is too low for physical presence verification. Please move to an open area or seek staff assistance.`,
        400,
        'INACCURATE_GPS',
      );
    }

    const geofences = await this.db.attendanceGeofence.findMany({
      where: {
        conferenceEditionId: editionId,
        isActive: true,
        ...(input.sessionId ? { sessionId: input.sessionId } : {}),
      },
    });

    if (geofences.length === 0) {
      const generalGeofences = await this.db.attendanceGeofence.findMany({
        where: { conferenceEditionId: editionId, isActive: true, sessionId: null },
      });
      if (generalGeofences.length === 0) {
        throw new AppError('No active check-in geofences configured for this conference.', 404, 'NO_GEOFENCE_CONFIGURED');
      }
      geofences.push(...generalGeofences);
    }

    let closestDistance = Infinity;
    let matchedGeofence: typeof geofences[0] | null = null;

    for (const fence of geofences) {
      const dist = calculateHaversineDistanceMeters(
        input.latitude,
        input.longitude,
        Number(fence.latitude),
        Number(fence.longitude),
      );
      if (dist < closestDistance) {
        closestDistance = dist;
      }
      if (dist <= fence.radiusMeters) {
        matchedGeofence = fence;
        break;
      }
    }

    if (!matchedGeofence) {
      throw new AppError(
        `Outside check-in perimeter. Distance is ${Math.round(closestDistance)}m from the check-in point (allowed radius is ${geofences[0]?.radiusMeters ?? 100}m).`,
        400,
        'OUTSIDE_GEOFENCE',
      );
    }

    if (input.sessionId) {
      const targetSession = await this.db.session.findFirst({
        where: { id: input.sessionId, conferenceEditionId: editionId, status: 'PUBLISHED' },
        select: { id: true, sessionType: true },
      });
      if (!targetSession) {
        throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
      }
      const passType: ParticipantPassType = membership.participantProfile?.passType ?? 'BOTH';
      assertPassTypeAllowsSession(passType, targetSession.sessionType);

      const existing = await this.db.sessionAttendance.findUnique({
        where: {
          sessionId_membershipId: {
            sessionId: input.sessionId,
            membershipId: membership.id,
          },
        },
      });
      if (existing) {
        throw new AppError('Already checked in for this session.', 409, 'ALREADY_CHECKED_IN');
      }
      const attendance = await this.db.sessionAttendance.create({
        data: {
          conferenceEditionId: editionId,
          sessionId: input.sessionId,
          membershipId: membership.id,
          status: 'PRESENT',
          checkInAt: new Date(),
          checkInMethod: 'GEOFENCE',
        },
      });
      return {
        type: 'SESSION' as const,
        sessionId: input.sessionId,
        geofenceName: matchedGeofence.name,
        distanceMeters: Math.round(closestDistance),
        attendanceId: attendance.id,
        checkInAt: attendance.checkInAt,
      };
    }

    const latest = await this.db.eventAttendance.findFirst({
      where: { conferenceEditionId: editionId, membershipId: membership.id },
      orderBy: { checkInAt: 'desc' },
    });
    if (latest && latest.status === 'CHECKED_IN') {
      throw new AppError('Participant is already checked in to the conference.', 409, 'ALREADY_CHECKED_IN');
    }

    const attendance = await this.db.eventAttendance.create({
      data: {
        conferenceEditionId: editionId,
        membershipId: membership.id,
        checkInMethod: 'GEOFENCE',
        status: 'CHECKED_IN',
      },
    });

    return {
      type: 'EVENT' as const,
      geofenceName: matchedGeofence.name,
      distanceMeters: Math.round(closestDistance),
      attendanceId: attendance.id,
      checkInAt: attendance.checkInAt,
    };
  }
}

function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
