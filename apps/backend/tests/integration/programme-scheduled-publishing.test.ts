import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { AdminProgrammeService } from '../../src/modules/programme/admin-programme.service.js';
import { ProgrammeScheduler } from '../../src/modules/programme/programme-scheduler.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Programme scheduled publishing tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID().slice(0, 8);
const programmeService = new AdminProgrammeService(db);
const scheduler = new ProgrammeScheduler(db);

let organizationId = '';
let seriesId = '';
let editionId = '';
let adminToken = '';
let participantToken = '';
let trackId = '';
let roomId = '';
let speakerProfileId = '';

const createdUserIds: string[] = [];

function app() {
  return createApp({ isReady: async () => true }, { client: db, adminProgrammeService: programmeService });
}

async function createActor(roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'SPEAKER', label: string) {
  const email = `${label}-${suffix}@example.com`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `${label} User`,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  createdUserIds.push(user.id);
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: editionId,
      registrationId: `REG-${label}-${suffix}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: roleCode } },
  });
  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: editionId },
  });
  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });
  return { user, membership, token };
}

describe('Programme Scheduled Publishing & Overview Analytics', () => {
  beforeAll(async () => {
    await seedPlatformData(db);
    const org = await db.organization.create({
      data: { name: `SchedPub Org ${suffix}`, slug: `schedpub-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;
    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `SchedPub Series ${suffix}`, slug: `schedpub-series-${suffix}` },
    });
    seriesId = series.id;
    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: series.id,
        name: `SchedPub Edition ${suffix}`,
        editionCode: `ED-${suffix}`,
        year: 2026,
        startDate: new Date('2026-12-01T00:00:00Z'),
        endDate: new Date('2026-12-03T23:59:59Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;

    // Seed default roles for this edition by copying from platform roles or creating minimal roles
    const perms = await db.permission.findMany({
      where: {
        code: {
          in: [
            'programme.read',
            'programme.manage',
            'programme.session.create',
            'programme.session.update',
            'programme.session.publish',
            'programme.speaker.assign',
            'programme.track.manage',
            'programme.venue.manage',
            'agenda.read',
          ],
        },
      },
    });
    const permByCode = new Map(perms.map((p) => [p.code, p.id]));

    const adminRole = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'ADMINISTRATOR', name: 'Administrator', isSystemRole: true },
    });
    const participantRole = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'PARTICIPANT', name: 'Participant', isSystemRole: true },
    });
    const speakerRole = await db.conferenceRole.create({
      data: { conferenceEditionId: editionId, code: 'SPEAKER', name: 'Speaker', isSystemRole: true },
    });

    await db.rolePermission.createMany({
      data: Array.from(permByCode.values()).map((permissionId) => ({
        conferenceRoleId: adminRole.id,
        conferenceEditionId: editionId,
        permissionId,
      })),
    });
    const agendaPermId = permByCode.get('agenda.read');
    if (agendaPermId) {
      await db.rolePermission.create({
        data: { conferenceRoleId: participantRole.id, conferenceEditionId: editionId, permissionId: agendaPermId },
      });
    }

    const admin = await createActor('ADMINISTRATOR', 'admin');
    adminToken = admin.token;
    const participant = await createActor('PARTICIPANT', 'participant');
    participantToken = participant.token;
    const speaker = await createActor('SPEAKER', 'speaker');

    const spProfile = await db.speakerProfile.create({
      data: {
        conferenceEditionId: editionId,
        membershipId: speaker.membership.id,
        displayName: 'Dr. Jane Doe',
        status: 'CONFIRMED',
      },
    });
    speakerProfileId = spProfile.id;

    const track = await db.programmeTrack.create({
      data: { conferenceEditionId: editionId, name: 'AI & Systems', displayOrder: 1, isActive: true },
    });
    trackId = track.id;

    const venue = await db.venue.create({
      data: { conferenceEditionId: editionId, name: 'Main Convention Hall', isActive: true },
    });
    const room = await db.room.create({
      data: { conferenceEditionId: editionId, venueId: venue.id, name: 'Hall A', roomCode: 'HALL-A', isActive: true },
    });
    roomId = room.id;
  });

  afterAll(async () => {
    if (editionId) {
      await db.auditLog.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.sessionSpeaker.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.session.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.speakerProfile.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.room.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.venue.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.programmeTrack.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.membershipRole.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.rolePermission.deleteMany({ where: { conferenceRole: { conferenceEditionId: editionId } } });
      await db.conferenceRole.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.conferenceEdition.deleteMany({ where: { id: editionId } });
    }
    if (seriesId) await db.conferenceSeries.deleteMany({ where: { id: seriesId } });
    if (organizationId) await db.organization.deleteMany({ where: { id: organizationId } });
    if (createdUserIds.length) {
      await db.userSession.deleteMany({ where: { userId: { in: createdUserIds } } });
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await db.$disconnect();
  });

  it('supports full scheduled publish lifecycle, worker auto-publish, concurrency, and participant visibility', async () => {
    // 1. Create a draft session (without speaker first)
    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Future Keynote Session',
        shortDescription: 'Will be scheduled for publish',
        sessionType: 'KEYNOTE',
        trackId,
        roomId,
        sessionDate: '2026-12-01',
        startTime: '2026-12-01T09:00:00Z',
        endTime: '2026-12-01T10:00:00Z',
        timezone: 'UTC',
        status: 'DRAFT',
      })
      .expect(201);

    const sessionId = createRes.body.data.id as string;

    // Draft must be invisible to Participant API
    const pListDraft = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);
    expect(pListDraft.body.data.sessions).toHaveLength(0);

    await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(404);

    // 2. Reject past publish time
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    const pastRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scheduledPublishAt: pastIso })
      .expect(400);
    expect(pastRes.body.error.code).toBe('INVALID_SCHEDULE_PUBLISH_TIME');

    // 3. Reject scheduling without speaker
    const futureIso = new Date(Date.now() + 3_600_000).toISOString();
    const noSpeakerRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scheduledPublishAt: futureIso })
      .expect(400);
    expect(noSpeakerRes.body.error.code).toBe('SPEAKER_REQUIRED_FOR_PUBLICATION');

    // Assign speaker
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ speakerProfileId, role: 'KEYNOTE_SPEAKER' })
      .expect(201);

    // 4. Schedule future publication
    const schedRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scheduledPublishAt: futureIso })
      .expect(200);
    expect(schedRes.body.data.publishJobStatus).toBe('PENDING');
    expect(schedRes.body.data.status).toBe('DRAFT');

    // Overview reflects scheduledPublishCount = 1
    const ov1 = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/overview`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(ov1.body.data.scheduledPublishCount).toBe(1);
    expect(ov1.body.data.nextScheduledPublish?.id).toBe(sessionId);

    // Participant still CANNOT see scheduled-for-publish session
    const pScheduleBefore = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/schedule?groupBy=date`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);
    expect(pScheduleBefore.body.data.groups).toHaveLength(0);

    // 5. Reschedule & Cancel schedule
    const futureIso2 = new Date(Date.now() + 7_200_000).toISOString();
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scheduledPublishAt: futureIso2 })
      .expect(200);

    const cancelRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/cancel-schedule`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(cancelRes.body.data.publishJobStatus).toBe('NONE');
    expect(cancelRes.body.data.scheduledPublishAt).toBeNull();

    // 6. Re-schedule, backdate scheduledPublishAt, and test concurrent worker execution
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scheduledPublishAt: futureIso })
      .expect(200);

    await db.session.update({
      where: { id: sessionId },
      data: { scheduledPublishAt: new Date(Date.now() - 5_000) },
    });

    const [count1, count2] = await Promise.all([
      programmeService.publishDueScheduledSessions(25),
      programmeService.publishDueScheduledSessions(25),
    ]);
    expect(count1 + count2).toBe(1);

    const afterAuto = await db.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(afterAuto.status).toBe('PUBLISHED');
    expect(afterAuto.publishJobStatus).toBe('NONE');
    expect(afterAuto.scheduledPublishAt).toBeNull();
    expect(afterAuto.publishedAt).not.toBeNull();

    // Participant API now sees the session!
    const pScheduleAfter = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/schedule?groupBy=date`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);
    expect(pScheduleAfter.body.data.groups).toHaveLength(1);
    expect(pScheduleAfter.body.data.groups[0].sessions[0].id).toBe(sessionId);

    // 7. Unpublish reverts to DRAFT and hides from Participant API
    const unpubRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/unpublish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Speaker time change' })
      .expect(200);
    expect(unpubRes.body.data.status).toBe('DRAFT');

    const pAfterUnpub = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);
    expect(pAfterUnpub.body.data.sessions).toHaveLength(0);

    // 8. Publishing history includes schedule, reschedule, cancel, auto_published, unpublished
    const histRes = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/publishing-history`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const actions = histRes.body.data.history.map((h: { action: string }) => h.action);
    expect(actions).toContain('programme.session.publish_scheduled');
    expect(actions).toContain('programme.session.publish_rescheduled');
    expect(actions).toContain('programme.session.publish_schedule_cancelled');
    expect(actions).toContain('programme.session.auto_published');
    expect(actions).toContain('programme.session.unpublished');

    // 9. Participant cannot call schedule/publish-now/unpublish/history
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({ scheduledPublishAt: futureIso })
      .expect(403);
    await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/publishing-history`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(403);

    // 10. Manual publish-now clears pending schedule
    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scheduledPublishAt: futureIso })
      .expect(200);
    const pubNowRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/publish-now`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(pubNowRes.body.data.status).toBe('PUBLISHED');
    expect(pubNowRes.body.data.publishJobStatus).toBe('NONE');
    expect(pubNowRes.body.data.scheduledPublishAt).toBeNull();
  });

  it('records failure status and error when a scheduled session becomes invalid before due time', async () => {
    const createRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Failure Test Session',
        sessionType: 'PRESENTATION',
        trackId,
        roomId,
        sessionDate: '2026-12-02',
        startTime: '2026-12-02T11:00:00Z',
        endTime: '2026-12-02T12:00:00Z',
        timezone: 'UTC',
        status: 'DRAFT',
      })
      .expect(201);

    const sessionId = createRes.body.data.id as string;

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ speakerProfileId, role: 'PRESENTER' })
      .expect(201);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/schedule-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scheduledPublishAt: new Date(Date.now() + 3_600_000).toISOString() })
      .expect(200);

    // Remove speaker and make due
    await request(app())
      .delete(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/speakers/${speakerProfileId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await db.session.update({
      where: { id: sessionId },
      data: { scheduledPublishAt: new Date(Date.now() - 5_000) },
    });

    const count = await scheduler.poll();
    expect(count).toBe(0);

    const failedSession = await db.session.findUniqueOrThrow({ where: { id: sessionId } });
    expect(failedSession.status).toBe('DRAFT');
    expect(failedSession.publishJobStatus).toBe('FAILED');
    expect(failedSession.publishError).toContain('speaker');
    expect(failedSession.publishAttempts).toBe(1);

    const ov = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/overview`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(ov.body.data.failedPublishCount).toBeGreaterThanOrEqual(1);
  });
});
