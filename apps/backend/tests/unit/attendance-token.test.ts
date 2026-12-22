import { SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { env } from '../../src/config/env.js';
import type { AuthorizationContext } from '../../src/modules/authorization/authorization.service.js';
import { AttendanceService } from '../../src/modules/attendance/attendance.service.js';

const editionId = '11111111-1111-4111-8111-111111111111';
const memberId = '22222222-2222-4222-8222-222222222222';
const ctx: AuthorizationContext = { userId: 'actor', sessionId: 'session', organizationId: 'org', conferenceEditionId: editionId, membershipId: 'operator-membership', roleCodes: ['VOLUNTEER'], permissionCodes: ['attendance.scan'] };
const key = new TextEncoder().encode(env.ATTENDANCE_TOKEN_SECRET);

async function token(eid = editionId, expiry: string | number = '2m', pt?: string) {
  return new SignJWT({ mid: memberId, eid, ...(pt ? { pt } : {}) }).setProtectedHeader({ alg: 'HS256' }).setIssuer('conference-platform-attendance')
    .setJti(randomUUID()).setAudience('attendance-scan').setIssuedAt().setExpirationTime(expiry).sign(key);
}

async function tokenWithAudience(audience: string) {
  return new SignJWT({ mid: memberId, eid: editionId }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer('conference-platform-attendance').setJti(randomUUID()).setAudience(audience).setIssuedAt().setExpirationTime('2m').sign(key);
}

function serviceFixture(passType: 'CONFERENCE_ONLY' | 'WORKSHOP_ONLY' | 'BOTH' = 'BOTH') {
  let activeRecord: Record<string, unknown> | null = null;
  let usedToken: Record<string, unknown> | null = null;
  const db = {
    $transaction: vi.fn(async <T>(operation: (tx: any) => Promise<T>) => operation(db)),
    conferenceMembership: {
      findFirst: vi.fn(async () => ({
        id: memberId,
        registrationId: 'REG-1',
        user: { name: 'Participant' },
        participantProfile: { passType },
      })),
    },
    eventAttendance: {
      findFirst: vi.fn(async () => activeRecord),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        activeRecord = { id: 'attendance-id', ...data };
        return activeRecord;
      }),
    },
    attendanceTokenUse: {
      findUnique: vi.fn(async () => usedToken),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => { usedToken = { ...data, attendance: activeRecord }; return usedToken; }),
    },
    auditLog: { create: vi.fn(async () => ({})) },
  } as unknown as PrismaClient;
  return { service: new AttendanceService(db), db: db as unknown as { eventAttendance: { create: ReturnType<typeof vi.fn> } } };
}

describe('attendance QR tokens', () => {
  it('accepts an in-scope token and treats repeated scans as idempotent', async () => {
    const { service, db } = serviceFixture();
    const raw = await token();
    expect((await service.scanToken(ctx, raw)).duplicate).toBe(false);
    expect((await service.scanToken(ctx, raw)).duplicate).toBe(true);
    expect(db.eventAttendance.create).toHaveBeenCalledTimes(1);
  });

  it('rejects tokens for a different conference', async () => {
    const { service } = serviceFixture();
    await expect(service.scanToken(ctx, await token('33333333-3333-4333-8333-333333333333'))).rejects.toMatchObject({ code: 'INVALID_ATTENDANCE_TOKEN' });
  });

  it('rejects expired tokens', async () => {
    const { service } = serviceFixture();
    const expired = await token(editionId, Math.floor(Date.now() / 1000) - 1);
    await expect(service.scanToken(ctx, expired)).rejects.toMatchObject({ code: 'INVALID_ATTENDANCE_TOKEN' });
  });

  it('rejects tokens with the wrong audience', async () => {
    const { service } = serviceFixture();
    await expect(service.scanToken(ctx, await tokenWithAudience('conference-api'))).rejects.toMatchObject({ code: 'INVALID_ATTENDANCE_TOKEN' });
  });

  it('accepts only the configured HS256 signing algorithm', async () => {
    const { service } = serviceFixture();
    const wrongAlgorithm = await new SignJWT({ mid: memberId, eid: editionId }).setProtectedHeader({ alg: 'HS512', typ: 'JWT' })
      .setIssuer('conference-platform-attendance').setJti(randomUUID()).setAudience('attendance-scan').setIssuedAt().setExpirationTime('2m').sign(key);
    await expect(service.scanToken(ctx, wrongAlgorithm)).rejects.toMatchObject({ code: 'INVALID_ATTENDANCE_TOKEN' });
  });

  it('rejects tokens with invalid pass type claim and enforces gateType restrictions', async () => {
    const { service: workshopOnlyService } = serviceFixture('WORKSHOP_ONLY');
    await expect(workshopOnlyService.scanToken(ctx, await token(editionId, '2m', 'INVALID_PASS'))).rejects.toMatchObject({ code: 'INVALID_ATTENDANCE_TOKEN' });
    await expect(workshopOnlyService.scanToken(ctx, await token(editionId, '2m', 'WORKSHOP_ONLY'), 'CONFERENCE')).rejects.toMatchObject({ code: 'PASS_TYPE_NOT_ELIGIBLE', statusCode: 403 });
    await expect(workshopOnlyService.scanToken(ctx, await token(editionId, '2m', 'WORKSHOP_ONLY'), 'WORKSHOP')).resolves.toMatchObject({ duplicate: false, participant: { passType: 'WORKSHOP_ONLY' } });
  });
});
