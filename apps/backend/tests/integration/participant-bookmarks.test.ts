import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { BookmarkService } from '../../src/modules/programme/bookmark.service.js';
import { AdminProgrammeService } from '../../src/modules/programme/admin-programme.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Participant bookmark tests require conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const bookmarkService = new BookmarkService(db);
const programmeService = new AdminProgrammeService(db);

const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const ownedSessionIds: string[] = [];
const ownedTrackIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';

let otherOrganizationId = '';
let otherSeriesId = '';
let otherEditionId = '';

let participantA_Token = '';
let participantA_MembershipId = '';
let participantB_Token = '';
let participantB_MembershipId = '';

let publishedSessionId = '';
let draftSessionId = '';
let cancelledSessionId = '';
let otherEditionSessionId = '';

function app() {
  return createApp(
    { isReady: async () => true },
    { client: db, adminProgrammeService: programmeService, bookmarkService },
  );
}

async function createParticipant(targetEditionId: string) {
  const email = `participant-${randomUUID().slice(0, 8)}@conf.org`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email.toLowerCase(),
      name: `Attendee ${randomUUID().slice(0, 4)}`,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: targetEditionId,
      registrationId: `PART-${randomUUID().replaceAll('-', '').slice(0, 10)}`,
      status: 'ACTIVE',
    },
  });
  const role = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: targetEditionId, code: 'PARTICIPANT' } },
  });
  await db.membershipRole.create({
    data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: targetEditionId },
  });
  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId });

  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  return { userId: user.id, membershipId: membership.id, token };
}

beforeAll(async () => {
  await seedPlatformData(db);

  // Setup conference 1
  const org = await db.organization.create({
    data: {
      name: `Bookmark Test Org ${randomUUID().slice(0, 6)}`,
      slug: `bookmark-org-${randomUUID().slice(0, 6)}`,
    },
  });
  organizationId = org.id;

  const series = await db.conferenceSeries.create({
    data: {
      organizationId,
      name: 'Bookmark Conclave',
      slug: `bm-conclave-${randomUUID().slice(0, 6)}`,
    },
  });
  seriesId = series.id;

  const edition = await db.conferenceEdition.create({
    data: {
      organizationId,
      conferenceSeriesId: seriesId,
      name: 'Bookmark Edition 2027',
      editionCode: `BM27-${randomUUID().slice(0, 4)}`,
      year: 2027,
      startDate: new Date('2027-02-15T00:00:00.000Z'),
      endDate: new Date('2027-02-17T00:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
    },
  });
  editionId = edition.id;

  // Setup conference 2 (for cross-conference isolation)
  const otherOrg = await db.organization.create({
    data: {
      name: `Other Org ${randomUUID().slice(0, 6)}`,
      slug: `other-org-${randomUUID().slice(0, 6)}`,
    },
  });
  otherOrganizationId = otherOrg.id;

  const otherSeries = await db.conferenceSeries.create({
    data: {
      organizationId: otherOrganizationId,
      name: 'Other Conclave',
      slug: `other-conclave-${randomUUID().slice(0, 6)}`,
    },
  });
  otherSeriesId = otherSeries.id;

  const otherEdition = await db.conferenceEdition.create({
    data: {
      organizationId: otherOrganizationId,
      conferenceSeriesId: otherSeriesId,
      name: 'Other Edition 2027',
      editionCode: `OT27-${randomUUID().slice(0, 4)}`,
      year: 2027,
      startDate: new Date('2027-03-01T00:00:00.000Z'),
      endDate: new Date('2027-03-03T00:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
    },
  });
  otherEditionId = otherEdition.id;

  // Create roles for editions
  const roles = [
    { code: 'ADMINISTRATOR', name: 'Admin', isSystemRole: true },
    { code: 'PARTICIPANT', name: 'Participant', isSystemRole: true },
  ];
  for (const r of roles) {
    for (const ed of [editionId, otherEditionId]) {
      const createdRole = await db.conferenceRole.create({
        data: { conferenceEditionId: ed, code: r.code, name: r.name, isSystemRole: r.isSystemRole },
      });
      const permCodes = r.code === 'ADMINISTRATOR'
        ? ['programme.manage', 'programme.read', 'agenda.read']
        : ['agenda.read'];
      const perms = await db.permission.findMany({ where: { code: { in: permCodes } } });
      await db.rolePermission.createMany({
        data: perms.map((p) => ({ conferenceRoleId: createdRole.id, permissionId: p.id, conferenceEditionId: ed })),
      });
    }
  }

  // Create participants
  const partA = await createParticipant(editionId);
  participantA_Token = partA.token;
  participantA_MembershipId = partA.membershipId;

  const partB = await createParticipant(editionId);
  participantB_Token = partB.token;
  participantB_MembershipId = partB.membershipId;

  // Create track
  const track = await db.programmeTrack.create({
    data: {
      conferenceEditionId: editionId,
      name: 'Keynote Track',
      displayOrder: 1,
    },
  });
  ownedTrackIds.push(track.id);

  // Create published session in edition 1
  const pubSession = await db.session.create({
    data: {
      conferenceEditionId: editionId,
      trackId: track.id,
      title: 'Opening Keynote on AI',
      sessionType: 'KEYNOTE',
      sessionDate: new Date('2027-02-15T00:00:00.000Z'),
      startTime: new Date('2027-02-15T09:30:00.000Z'),
      endTime: new Date('2027-02-15T10:30:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'PUBLISHED',
    },
  });
  publishedSessionId = pubSession.id;
  ownedSessionIds.push(pubSession.id);

  const cancelledSession = await db.session.create({
    data: {
      conferenceEditionId: editionId,
      trackId: track.id,
      title: 'Cancelled Panel',
      sessionType: 'PANEL',
      sessionDate: new Date('2027-02-15T00:00:00.000Z'),
      startTime: new Date('2027-02-15T11:00:00.000Z'),
      endTime: new Date('2027-02-15T12:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'CANCELLED',
    },
  });
  cancelledSessionId = cancelledSession.id;
  ownedSessionIds.push(cancelledSession.id);

  // Create draft session in edition 1
  const draftSession = await db.session.create({
    data: {
      conferenceEditionId: editionId,
      trackId: track.id,
      title: 'Draft Unconfirmed Session',
      sessionType: 'WORKSHOP',
      timezone: 'Asia/Kolkata',
      status: 'DRAFT',
    },
  });
  draftSessionId = draftSession.id;
  ownedSessionIds.push(draftSession.id);

  // Create session in other edition
  const otherSession = await db.session.create({
    data: {
      conferenceEditionId: otherEditionId,
      title: 'Session in Other Conference',
      sessionType: 'PRESENTATION',
      sessionDate: new Date('2027-03-01T00:00:00.000Z'),
      startTime: new Date('2027-03-01T10:00:00.000Z'),
      endTime: new Date('2027-03-01T11:00:00.000Z'),
      timezone: 'Asia/Kolkata',
      status: 'PUBLISHED',
    },
  });
  otherEditionSessionId = otherSession.id;
  ownedSessionIds.push(otherSession.id);
});

afterAll(async () => {
  await db.sessionBookmark.deleteMany({
    where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
  });
  await db.session.deleteMany({
    where: { id: { in: ownedSessionIds } },
  });
  await db.programmeTrack.deleteMany({
    where: { id: { in: ownedTrackIds } },
  });
  await db.membershipRole.deleteMany({
    where: { membershipId: { in: ownedMembershipIds } },
  });
  await db.conferenceMembership.deleteMany({
    where: { id: { in: ownedMembershipIds } },
  });
  await db.rolePermission.deleteMany({
    where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
  });
  await db.conferenceRole.deleteMany({
    where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
  });
  await db.conferenceEdition.deleteMany({
    where: { id: { in: [editionId, otherEditionId] } },
  });
  await db.conferenceSeries.deleteMany({
    where: { id: { in: [seriesId, otherSeriesId] } },
  });
  await db.organization.deleteMany({
    where: { id: { in: [organizationId, otherOrganizationId] } },
  });
  await db.userSession.deleteMany({
    where: { userId: { in: ownedUserIds } },
  });
  await db.user.deleteMany({
    where: { id: { in: ownedUserIds } },
  });
  await db.$disconnect();
});

describe('Participant Session Bookmarks & Schedule Integration', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const response = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/bookmarks`);

    expect(response.status).toBe(401);
  });

  it('rejects participants trying to access a conference they do not belong to with 403', async () => {
    const response = await request(app())
      .get(`/api/v1/conferences/${otherEditionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(response.status).toBe(403);
  });

  it('returns empty bookmarks array initially for participant A', async () => {
    const response = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.bookmarks).toEqual([]);
  });

  it('successfully bookmarks a published session for participant A', async () => {
    const response = await request(app())
      .post(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`)
      .send({ sessionId: publishedSessionId });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toEqual({
      sessionId: publishedSessionId,
      bookmarked: true,
    });
  });

  it('lists the bookmarked session for participant A', async () => {
    const response = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.bookmarks).toHaveLength(1);
    expect(response.body.data.bookmarks[0].sessionId).toBe(publishedSessionId);
    expect(response.body.data.bookmarks[0].bookmarkedAt).toBeDefined();
  });

  it('enforces multi-tenant user isolation: participant B has no bookmarks', async () => {
    const response = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantB_Token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.bookmarks).toEqual([]);
  });

  it('idempotently handles duplicate bookmark requests without error or duplicates', async () => {
    const response = await request(app())
      .post(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`)
      .send({ sessionId: publishedSessionId });

    expect(response.status).toBe(200);
    expect(response.body.data.bookmarked).toBe(true);

    const listResponse = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(listResponse.body.data.bookmarks).toHaveLength(1);
  });

  it('rejects bookmarking draft or unpublished sessions with 400', async () => {
    const response = await request(app())
      .post(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`)
      .send({ sessionId: draftSessionId });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('SESSION_NOT_PUBLISHED');
  });

  it('rejects bookmarking sessions from another conference edition with 404', async () => {
    const response = await request(app())
      .post(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`)
      .send({ sessionId: otherEditionSessionId });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('SESSION_NOT_FOUND');
  });

  it('rejects bookmarking a non-existent session ID with 404', async () => {
    const response = await request(app())
      .post(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`)
      .send({ sessionId: randomUUID() });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('SESSION_NOT_FOUND');
  });

  it('idempotently removes a bookmark via DELETE', async () => {
    const deleteResponse = await request(app())
      .delete(`/api/v1/conferences/${editionId}/programme/bookmarks/${publishedSessionId}`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.body.data).toEqual({
      sessionId: publishedSessionId,
      bookmarked: false,
    });

    const listResponse = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/bookmarks`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(listResponse.body.data.bookmarks).toEqual([]);

    // Second DELETE is also idempotent
    const repeatDelete = await request(app())
      .delete(`/api/v1/conferences/${editionId}/programme/bookmarks/${publishedSessionId}`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(repeatDelete.status).toBe(200);
    expect(repeatDelete.body.data.bookmarked).toBe(false);
  });

  it('allows participant to read conference schedule via /api/v1/conferences/:id/programme/schedule', async () => {
    const response = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/schedule`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.groupBy).toBe('date');
    expect(response.body.data.groups).toBeDefined();
    // Published sessions and cancellation notices are visible; drafts are not.
    const allSessions = response.body.data.groups.flatMap((g: { sessions: unknown[] }) => g.sessions);
    expect(allSessions.some((s: { id: string }) => s.id === publishedSessionId)).toBe(true);
    expect(allSessions.some((s: { id: string; status: string }) => s.id === cancelledSessionId && s.status === 'CANCELLED')).toBe(true);
    expect(allSessions.some((s: { id: string }) => s.id === draftSessionId)).toBe(false);
  });

  it('allows participant to read conference tracks via /api/v1/conferences/:id/programme/tracks', async () => {
    const response = await request(app())
      .get(`/api/v1/conferences/${editionId}/programme/tracks`)
      .set('Authorization', `Bearer ${participantA_Token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.tracks).toHaveLength(1);
    expect(response.body.data.tracks[0].name).toBe('Keynote Track');
  });
});
