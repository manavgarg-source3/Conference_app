import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('Participant announcement tests require the dedicated conference_platform_test database.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID();
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];

let organizationId = '';
let seriesId = '';
let editionId = '';
let otherEditionId = '';
let participantToken = '';
let participantMembershipId = '';
let otherParticipantToken = '';
let adminToken = '';
let urgentAnnouncementId = '';
let normalAnnouncementId = '';

function app() {
  return createApp({ isReady: async () => true }, { client: db });
}

async function createParticipant(name: string, targetEditionId: string) {
  const email = `${name.toLowerCase().replaceAll(' ', '.')}-${randomUUID().slice(0, 7)}@example.test`;
  const user = await db.user.create({
    data: {
      email,
      normalizedEmail: email,
      name,
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  const membership = await db.conferenceMembership.create({
    data: {
      userId: user.id,
      conferenceEditionId: targetEditionId,
      registrationId: `PART-${randomUUID().replaceAll('-', '').slice(0, 10)}`,
      membershipType: 'PARTICIPANT',
      status: 'ACTIVE',
    },
  });

  const attendeeRole = await db.conferenceRole.findUniqueOrThrow({
    where: {
      conferenceEditionId_code: {
        conferenceEditionId: targetEditionId,
        code: 'ATTENDEE',
      },
    },
  });

  await db.membershipRole.create({
    data: {
      membershipId: membership.id,
      conferenceRoleId: attendeeRole.id,
      conferenceEditionId: targetEditionId,
    },
  });

  const session = await new SessionService(db).createSession(user.id);
  const token = await accessTokenService.sign({
    userId: user.id,
    sessionId: session.sessionId,
  });

  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  return { userId: user.id, membershipId: membership.id, token };
}

beforeAll(async () => {
  await seedPlatformData(db);

  const org = await db.organization.create({
    data: {
      name: `Participant Announce Org ${suffix}`,
      slug: `part-announce-${suffix.slice(0, 10)}`,
      status: 'ACTIVE',
    },
  });
  organizationId = org.id;

  const series = await db.conferenceSeries.create({
    data: {
      organizationId,
      name: 'Participant Announce Series',
      slug: `part-announce-series-${suffix.slice(0, 10)}`,
    },
  });
  seriesId = series.id;

  const edition = await db.conferenceEdition.create({
    data: {
      organizationId,
      conferenceSeriesId: seriesId,
      name: 'Participant Announce Edition A',
      editionCode: `PA-${suffix.slice(0, 8)}`,
      year: 2027,
      startDate: new Date('2027-02-15T09:00:00Z'),
      endDate: new Date('2027-02-17T18:00:00Z'),
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
    },
  });
  editionId = edition.id;

  const otherEdition = await db.conferenceEdition.create({
    data: {
      organizationId,
      conferenceSeriesId: seriesId,
      name: 'Participant Announce Edition B',
      editionCode: `PB-${suffix.slice(0, 8)}`,
      year: 2027,
      startDate: new Date('2027-03-01T09:00:00Z'),
      endDate: new Date('2027-03-03T18:00:00Z'),
      timezone: 'UTC',
      status: 'ACTIVE',
    },
  });
  otherEditionId = otherEdition.id;

  // Set up roles and permissions for both editions
  const permissions = await db.permission.findMany();
  for (const edId of [editionId, otherEditionId]) {
    const adminRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: edId,
        code: 'ADMINISTRATOR',
        name: 'Administrator',
        isSystemRole: true,
      },
    });
    for (const p of permissions) {
      await db.rolePermission.create({
        data: {
          conferenceRoleId: adminRole.id,
          permissionId: p.id,
          conferenceEditionId: edId,
        },
      });
    }

    const attendeeRole = await db.conferenceRole.create({
      data: {
        conferenceEditionId: edId,
        code: 'ATTENDEE',
        name: 'Attendee',
        isSystemRole: true,
      },
    });
    const readPermission = permissions.find((p) => p.code === 'announcement.read');
    if (readPermission) {
      await db.rolePermission.create({
        data: {
          conferenceRoleId: attendeeRole.id,
          permissionId: readPermission.id,
          conferenceEditionId: edId,
        },
      });
    }
  }

  // Create Admin
  const adminUser = await db.user.create({
    data: {
      email: `admin-${suffix.slice(0, 7)}@example.test`,
      normalizedEmail: `admin-${suffix.slice(0, 7)}@example.test`,
      name: 'Announcement Admin',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
    },
  });
  const adminMembership = await db.conferenceMembership.create({
    data: {
      userId: adminUser.id,
      conferenceEditionId: editionId,
      registrationId: `ADM-${randomUUID().replaceAll('-', '').slice(0, 10)}`,
      membershipType: 'ORGANIZER',
      status: 'ACTIVE',
    },
  });
  const adminRoleA = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
  });
  await db.membershipRole.create({
    data: {
      membershipId: adminMembership.id,
      conferenceRoleId: adminRoleA.id,
      conferenceEditionId: editionId,
    },
  });
  const adminSession = await new SessionService(db).createSession(adminUser.id);
  adminToken = await accessTokenService.sign({
    userId: adminUser.id,
    sessionId: adminSession.sessionId,
  });
  ownedUserIds.push(adminUser.id);
  ownedMembershipIds.push(adminMembership.id);

  // Create Participant in Edition A
  const p1 = await createParticipant('Participant One', editionId);
  participantToken = p1.token;
  participantMembershipId = p1.membershipId;

  // Create Participant in Edition B
  const p2 = await createParticipant('Participant Two', otherEditionId);
  otherParticipantToken = p2.token;

  // Publish an URGENT announcement targeted to ALL_MEMBERS
  const urgentRes = await request(app())
    .post(`/api/v1/admin/conferences/${editionId}/announcements/publish`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Urgent Schedule Relocation',
      summary: 'Main Hall A has been moved to Hall C due to maintenance.',
      body: 'Please proceed to Hall C for the opening keynote. All registration desks remain at Main Gate.',
      priority: 'URGENT',
      audiences: ['ALL_MEMBERS'],
      trackIds: [],
    })
    .expect(201);
  urgentAnnouncementId = urgentRes.body.data.id;

  // Publish a NORMAL announcement targeted to PARTICIPANTS
  const normalRes = await request(app())
    .post(`/api/v1/admin/conferences/${editionId}/announcements/publish`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Welcome to the Conference',
      summary: 'Review your personal schedule and badge.',
      body: 'Welcome to IIIC 2027. Digital credentials and schedule bookmarks are available in your mobile app.',
      priority: 'NORMAL',
      audiences: ['PARTICIPANTS'],
      trackIds: [],
    })
    .expect(201);
  normalAnnouncementId = normalRes.body.data.id;

  // Create a DRAFT announcement (should not be visible to participants)
  await request(app())
    .post(`/api/v1/admin/conferences/${editionId}/announcements`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      title: 'Unpublished Draft Notice',
      body: 'Internal draft not yet approved.',
      priority: 'NORMAL',
      audiences: ['ALL_MEMBERS'],
      trackIds: [],
    })
    .expect(201);
});

afterAll(async () => {
  if (editionId) {
    await db.announcementRecipient.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.announcementAudience.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.announcement.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.auditLog.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.rolePermission.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.membershipRole.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.conferenceMembership.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.conferenceRole.deleteMany({
      where: { conferenceEditionId: { in: [editionId, otherEditionId] } },
    });
    await db.conferenceEdition.deleteMany({
      where: { id: { in: [editionId, otherEditionId] } },
    });
    await db.conferenceSeries.deleteMany({
      where: { id: seriesId },
    });
    await db.organization.deleteMany({
      where: { id: organizationId },
    });
  }
  if (ownedUserIds.length) {
    await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
    await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
  }
  await db.$disconnect();
});

describe('Step 9.4 Participant Announcements & Read Receipts', () => {
  it('rejects unauthenticated requests with 401', async () => {
    await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements`)
      .expect(401);

    await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements/unread-count`)
      .expect(401);
  });

  it('rejects access from participants of another conference edition with 403', async () => {
    // Participant of Edition B trying to view Edition A announcements
    await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements`)
      .set('Authorization', `Bearer ${otherParticipantToken}`)
      .expect(403);

    await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements/unread-count`)
      .set('Authorization', `Bearer ${otherParticipantToken}`)
      .expect(403);
  });

  it('returns initial unread count of 2 for participant in Edition A', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements/unread-count`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toBe(2);
  });

  it('lists published announcements for participant, excluding drafts', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.announcements).toHaveLength(2);

    const titles = res.body.data.announcements.map((a: { title: string }) => a.title);
    expect(titles).toContain('Urgent Schedule Relocation');
    expect(titles).toContain('Welcome to the Conference');
    expect(titles).not.toContain('Unpublished Draft Notice');

    // Both should initially have readAt: null
    for (const a of res.body.data.announcements) {
      expect(a.readAt).toBeNull();
    }
  });

  it('fetches single announcement detail for participant', async () => {
    const res = await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements/${urgentAnnouncementId}`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe(urgentAnnouncementId);
    expect(res.body.data.title).toBe('Urgent Schedule Relocation');
    expect(res.body.data.priority).toBe('URGENT');
    expect(res.body.data.readAt).toBeNull();
  });

  it('marks an announcement as read idempotently and updates unread count', async () => {
    // 1st mark read: changed === true
    const readRes1 = await request(app())
      .post(`/api/v1/conferences/${editionId}/announcements/${urgentAnnouncementId}/read`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({})
      .expect(200);

    expect(readRes1.body.success).toBe(true);
    expect(readRes1.body.data.changed).toBe(true);
    expect(readRes1.body.data.readAt).toBeTruthy();

    // 2nd mark read: changed === false (idempotent)
    const readRes2 = await request(app())
      .post(`/api/v1/conferences/${editionId}/announcements/${urgentAnnouncementId}/read`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({})
      .expect(200);

    expect(readRes2.body.success).toBe(true);
    expect(readRes2.body.data.changed).toBe(false);

    // Verify unread count decremented from 2 to 1
    const countRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements/unread-count`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    expect(countRes.body.data).toBe(1);

    // Verify detail reflects readAt timestamp
    const detailRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements/${urgentAnnouncementId}`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    expect(detailRes.body.data.readAt).toBeTruthy();
  });

  it('filters by read and unread status correctly', async () => {
    // Unread filter: should return only the normal announcement
    const unreadRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements?read=unread`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    expect(unreadRes.body.data.announcements).toHaveLength(1);
    expect(unreadRes.body.data.announcements[0].id).toBe(normalAnnouncementId);

    // Read filter: should return only the urgent announcement
    const readRes = await request(app())
      .get(`/api/v1/conferences/${editionId}/announcements?read=read`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    expect(readRes.body.data.announcements).toHaveLength(1);
    expect(readRes.body.data.announcements[0].id).toBe(urgentAnnouncementId);
  });
});
