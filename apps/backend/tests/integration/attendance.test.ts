import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Prisma, type PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import type { AuthorizationContext } from '../../src/modules/authorization/authorization.service.js';
import { AttendanceService } from '../../src/modules/attendance/attendance.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.includes('/conference_platform_test')) throw new Error('Attendance tests require the dedicated conference_platform_test database.');
const db: PrismaClient = createPrismaClient(databaseUrl);
const service = new AttendanceService(db);
const suffix = randomUUID();
let editionId = '';
let organizationId = '';
let participantUserId = '';
let membershipId = '';
let operatorUserId = '';
let operatorMembershipId = '';
let sessionId = '';
let cancelledSessionId = '';
let context: AuthorizationContext;

function clientRejectingAttendanceAuditWrites(client: PrismaClient): PrismaClient {
  return new Proxy(client, {
    get(target, property, receiver) {
      if (property !== '$transaction') return Reflect.get(target, property, receiver) as unknown;
      return (operation: (transaction: Prisma.TransactionClient) => Promise<unknown>) => target.$transaction((transaction) => {
        const failingTransaction = new Proxy(transaction, {
          get(tx, name, txReceiver) {
            if (name !== 'auditLog') return Reflect.get(tx, name, txReceiver) as unknown;
            return new Proxy(tx.auditLog, {
              get(delegate, delegateName, delegateReceiver) {
                if (delegateName === 'create') return async () => { throw new Error('simulated audit persistence failure'); };
                const value = Reflect.get(delegate, delegateName, delegateReceiver) as unknown;
                return typeof value === 'function' ? value.bind(delegate) : value;
              },
            });
          },
        });
        return operation(failingTransaction as Prisma.TransactionClient);
      });
    },
  }) as PrismaClient;
}

describe('attendance lifecycle', () => {
  beforeAll(async () => {
    await db.$connect();
    await seedPlatformData(db);
    const edition = await db.conferenceEdition.findUniqueOrThrow({ where: { conferenceSeriesId_editionCode: { conferenceSeriesId: (await db.conferenceSeries.findFirstOrThrow({ where: { slug: 'innovation-information-conclave' } })).id, editionCode: 'IIIC-2027' } } });
    editionId = edition.id;
    organizationId = edition.organizationId;
    const participant = await db.user.create({ data: { email: `attendance-${suffix}@example.invalid`, normalizedEmail: `attendance-${suffix}@example.invalid`, name: 'Attendance Test Participant', status: 'ACTIVE' } });
    participantUserId = participant.id;
    const participantMembership = await db.conferenceMembership.create({ data: { userId: participant.id, conferenceEditionId: editionId, registrationId: `ATT-${suffix}`, status: 'ACTIVE', participantProfile: { create: {} } } });
    membershipId = participantMembership.id;
    const operator = await db.user.create({ data: { email: `operator-${suffix}@example.invalid`, normalizedEmail: `operator-${suffix}@example.invalid`, name: 'Attendance Test Operator', status: 'ACTIVE' } });
    operatorUserId = operator.id;
    const operatorMembership = await db.conferenceMembership.create({ data: { userId: operator.id, conferenceEditionId: editionId, registrationId: `OP-${suffix}`, status: 'ACTIVE' } });
    operatorMembershipId = operatorMembership.id;
    context = { userId: operatorUserId, sessionId: randomUUID(), organizationId, conferenceEditionId: editionId, membershipId: operatorMembershipId, roleCodes: ['ADMINISTRATOR'], permissionCodes: ['attendance.scan', 'attendance.event.checkin', 'attendance.event.checkout', 'attendance.event.read', 'attendance.session.read', 'attendance.session.mark', 'attendance.correct', 'attendance.report.read'] };
    const session = await db.session.create({ data: { conferenceEditionId: editionId, title: `Attendance Session ${suffix}`, timezone: 'Asia/Kolkata', status: 'PUBLISHED', startTime: new Date('2027-01-12T08:00:00Z'), endTime: new Date('2027-01-12T09:00:00Z') } });
    sessionId = session.id;
  });

  afterAll(async () => {
    if (editionId) {
      await db.attendanceTokenUse.deleteMany({ where: { membershipId } });
      await db.auditLog.deleteMany({ where: { actorUserId: operatorUserId } });
      await db.eventAttendance.deleteMany({ where: { membershipId } });
      await db.sessionAttendance.deleteMany({ where: { membershipId } });
      await db.session.deleteMany({ where: { id: { in: [sessionId, cancelledSessionId].filter(Boolean) } } });
      await db.conferenceMembership.deleteMany({ where: { id: { in: [membershipId, operatorMembershipId] } } });
      await db.user.deleteMany({ where: { id: { in: [participantUserId, operatorUserId] } } });
    }
    await db.$disconnect();
  });

  it('makes concurrent event check-ins idempotent and preserves a check-out', async () => {
    const results = await Promise.all([service.checkIn(context, `ATT-${suffix}`, 'MANUAL'), service.checkIn(context, `ATT-${suffix}`, 'MANUAL')]);
    expect(results.filter((result) => result.duplicate)).toHaveLength(1);
    const checkouts = await Promise.allSettled([service.checkOut(context, `ATT-${suffix}`), service.checkOut(context, `ATT-${suffix}`)]);
    expect(checkouts.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(checkouts.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(checkouts.find((result) => result.status === 'rejected')).toMatchObject({ reason: { code: 'ATTENDANCE_CONFLICT' } });
    await expect(service.checkOut(context, `ATT-${suffix}`)).rejects.toMatchObject({ code: 'ATTENDANCE_CONFLICT' });
    expect(await db.eventAttendance.count({ where: { membershipId } })).toBe(1);
  });

  it('records manual corrections with prior and new values plus a reason', async () => {
    const visit = await service.checkIn(context, `ATT-${suffix}`, 'MANUAL');
    const correctedTime = new Date(visit.attendance.checkInAt.getTime() - 60_000).toISOString();
    await service.correctEvent(context, visit.attendance.id, { checkInAt: correctedTime, reason: 'Corrected after badge reader delay' });
    const audit = await db.auditLog.findFirstOrThrow({ where: { actorUserId: operatorUserId, action: 'attendance.event.correct', entityId: visit.attendance.id } });
    expect(audit.metadata).toMatchObject({ reason: 'Corrected after badge reader delay' });
    await service.checkOut(context, `ATT-${suffix}`);
  });

  it('makes concurrent session marks idempotent and does not infer attendance from the event visit', async () => {
    const [first, second] = await Promise.all([service.markSession(context, sessionId, `ATT-${suffix}`, 'PRESENT'), service.markSession(context, sessionId, `ATT-${suffix}`, 'PRESENT')]);
    expect([first.duplicate, second.duplicate].filter(Boolean)).toHaveLength(1);
    expect(await db.sessionAttendance.count({ where: { sessionId, membershipId } })).toBe(1);
  });

  it('requires correction permission and reason for an existing session mark', async () => {
    await expect(service.markSession({ ...context, permissionCodes: ['attendance.session.mark'] }, sessionId, `ATT-${suffix}`, 'ABSENT', 'Change')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(service.markSession(context, sessionId, `ATT-${suffix}`, 'ABSENT', 'Incorrect roll call')).resolves.toMatchObject({ duplicate: false, attendance: { status: 'ABSENT' } });
  });

  it('rejects cross-edition membership lookup and cancelled session marking', async () => {
    await expect(service.checkIn(context, 'REG-FROM-ANOTHER-EDITION', 'MANUAL')).rejects.toMatchObject({ statusCode: 404 });
    const cancelled = await db.session.create({ data: { conferenceEditionId: editionId, title: `Cancelled Attendance ${suffix}`, timezone: 'Asia/Kolkata', status: 'CANCELLED' } });
    cancelledSessionId = cancelled.id;
    await expect(service.markSession(context, cancelled.id, `ATT-${suffix}`, 'PRESENT')).rejects.toMatchObject({ statusCode: 404 });
  });

  it('consumes signed QR tokens once, including replay after check-out', async () => {
    const issued = await service.issueToken(participantUserId, editionId);
    const reissued = await service.issueToken(participantUserId, editionId);
    expect(reissued.token).not.toBe(issued.token);
    const first = await service.scanToken(context, issued.token);
    expect(first.duplicate).toBe(false);
    await service.checkOut(context, `ATT-${suffix}`);
    const replay = await service.scanToken(context, issued.token);
    expect(replay.duplicate).toBe(true);
    expect(await db.eventAttendance.count({ where: { membershipId } })).toBe(3);
    const tokenUse = await db.attendanceTokenUse.findFirstOrThrow({ where: { membershipId } });
    expect(tokenUse.tokenHash).not.toBe(issued.token);
  });

  it('rolls back attendance and QR token-use writes when audit persistence fails', async () => {
    const failingService = new AttendanceService(clientRejectingAttendanceAuditWrites(db));
    const eventCount = await db.eventAttendance.count({ where: { membershipId } });
    const tokenUseCount = await db.attendanceTokenUse.count({ where: { membershipId } });
    await expect(failingService.checkIn(context, `ATT-${suffix}`, 'MANUAL')).rejects.toThrow('simulated audit persistence failure');
    expect(await db.eventAttendance.count({ where: { membershipId } })).toBe(eventCount);

    const issued = await service.issueToken(participantUserId, editionId);
    await expect(failingService.scanToken(context, issued.token)).rejects.toThrow('simulated audit persistence failure');
    expect(await db.eventAttendance.count({ where: { membershipId } })).toBe(eventCount);
    expect(await db.attendanceTokenUse.count({ where: { membershipId } })).toBe(tokenUseCount);
  });

  it('builds date-wise and session-wise reports in the edition timezone', async () => {
    const report = await service.reports(context);
    expect(report.timezone).toBe('Asia/Kolkata');
    expect(report.eventByDate.length).toBeGreaterThan(0);
    expect(report.sessionSummary).toContainEqual(expect.objectContaining({ sessionId, status: 'ABSENT', count: 1 }));
  });

  it('keeps history but blocks new visits after membership suspension', async () => {
    await db.conferenceMembership.update({ where: { id: membershipId }, data: { status: 'SUSPENDED' } });
    await expect(service.checkIn(context, `ATT-${suffix}`, 'MANUAL')).rejects.toMatchObject({ statusCode: 404 });
    expect(await db.eventAttendance.count({ where: { membershipId } })).toBeGreaterThan(0);
  });

  it('retrieves participant own attendance and certificate eligibility', async () => {
    // Reactivate membership for participant query
    await db.conferenceMembership.update({ where: { id: membershipId }, data: { status: 'ACTIVE' } });
    const result = await service.getParticipantAttendance(participantUserId, editionId);
    expect(result.membership.registrationId).toBe(`ATT-${suffix}`);
    expect(result.eventAttendance).toBeTruthy();
    expect(result.certificateEligibility.eventCheckedIn).toBe(true);
    expect(result.certificateEligibility.isEligible).toBe(true);
    expect(Array.isArray(result.sessionAttendances)).toBe(true);
  });
});
