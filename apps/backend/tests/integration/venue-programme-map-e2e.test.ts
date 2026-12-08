import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import { AdminProgrammeService } from '../../src/modules/programme/admin-programme.service.js';
import { LocationService } from '../../src/modules/locations/location.service.js';
import { seedPlatformData } from '../../prisma/seed.js';

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) {
  throw new Error('E2E venue-programme tests require conference_platform_test.');
}

const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID().slice(0, 8);
const programmeService = new AdminProgrammeService(db);
const locationService = new LocationService(db);

let organizationId = '';
let seriesId = '';
let editionId = '';
let adminToken = '';
let participantToken = '';
let speakerProfileId = '';
const createdUserIds: string[] = [];

function app() {
  return createApp(
    { isReady: async () => true },
    { client: db, adminProgrammeService: programmeService, locationService },
  );
}

async function createActor(roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'SPEAKER', label: string) {
  const email = `e2e-${label}-${suffix}@example.com`;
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
      registrationId: `E2E-${label}-${suffix}`,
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

describe('End-to-End Venue -> Programme -> Participant Schedule Map Flow', () => {
  beforeAll(async () => {
    await seedPlatformData(db);
    const org = await db.organization.create({
      data: { name: `E2E Org ${suffix}`, slug: `e2e-org-${suffix}`, status: 'ACTIVE' },
    });
    organizationId = org.id;
    const series = await db.conferenceSeries.create({
      data: { organizationId, name: `E2E Series ${suffix}`, slug: `e2e-series-${suffix}` },
    });
    seriesId = series.id;
    const edition = await db.conferenceEdition.create({
      data: {
        organizationId,
        conferenceSeriesId: series.id,
        name: `E2E Edition ${suffix}`,
        editionCode: `E2E-${suffix}`,
        year: 2026,
        startDate: new Date('2026-12-10T00:00:00Z'),
        endDate: new Date('2026-12-12T23:59:59Z'),
        timezone: 'UTC',
        status: 'ACTIVE',
      },
    });
    editionId = edition.id;

    const perms = await db.permission.findMany({
      where: {
        code: {
          in: [
            'venue.read',
            'venue.manage',
            'building.read',
            'building.manage',
            'room.read',
            'room.manage',
            'facility.read',
            'facility.manage',
            'programme.read',
            'programme.manage',
            'programme.session.create',
            'programme.session.update',
            'programme.session.publish',
            'programme.speaker.assign',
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
        displayName: 'Prof. Ada Lovelace',
        status: 'CONFIRMED',
      },
    });
    speakerProfileId = spProfile.id;
  });

  afterAll(async () => {
    if (editionId) {
      await db.auditLog.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.sessionSpeaker.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.session.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.speakerProfile.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.room.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.floor.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.building.deleteMany({ where: { conferenceEditionId: editionId } });
      await db.venue.deleteMany({ where: { conferenceEditionId: editionId } });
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

  it('persists distinct venue coordinates, resolves Room->Floor->Building->Venue in participant schedule, and updates on room reassignment', async () => {
    // 1. Create Venue A with non-identical coordinates (Bengaluru: 12.971598, 77.594566)
    const venueARes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Bengaluru Tech Convention Center',
        venueCode: `BLR-${suffix}`,
        category: 'CONFERENCE_CENTER',
        address: 'MG Road, Bengaluru',
        city: 'Bengaluru',
        country: 'India',
        latitude: 12.971598,
        longitude: 77.594566,
        mapZoom: 17,
        isActive: true,
      })
      .expect(201);

    const venueAId = venueARes.body.data.id as string;
    expect(Number(venueARes.body.data.latitude)).toBeCloseTo(12.971598, 6);
    expect(Number(venueARes.body.data.longitude)).toBeCloseTo(77.594566, 6);

    // Create Building + Floor + Room under Venue A
    const buildingARes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueAId}/buildings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'North Wing', buildingCode: 'NW', isActive: true })
      .expect(201);
    const buildingAId = buildingARes.body.data.id as string;

    const floorARes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/buildings/${buildingAId}/floors`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ floorNumber: 2, name: 'Level 2' })
      .expect(201);
    const floorAId = floorARes.body.data.id as string;

    const roomARes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueAId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Auditorium Alpha',
        roomCode: 'AUD-A',
        buildingId: buildingAId,
        floorId: floorAId,
        floorNumber: 2,
        isActive: true,
      })
      .expect(201);
    const roomAId = roomARes.body.data.id as string;

    // 2. Create Session assigned to Room A, assign speaker, and publish
    const sessionRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Geospatial Systems Keynote',
        sessionType: 'KEYNOTE',
        roomId: roomAId,
        sessionDate: '2026-12-10',
        startTime: '2026-12-10T09:00:00Z',
        endTime: '2026-12-10T10:00:00Z',
        timezone: 'UTC',
        status: 'DRAFT',
      })
      .expect(201);
    const sessionId = sessionRes.body.data.id as string;

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/speakers`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ speakerProfileId, role: 'KEYNOTE_SPEAKER' })
      .expect(201);

    await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}/publish-now`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    // 3. Participant Schedule API MUST return nested room -> floor -> building -> venue with exact coordinates!
    const sched1 = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/schedule?groupBy=date`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    const session1 = sched1.body.data.groups[0].sessions.find((s: { id: string }) => s.id === sessionId);
    expect(session1).toBeDefined();
    expect(session1.room.name).toBe('Auditorium Alpha');
    expect(session1.room.building.name).toBe('North Wing');
    expect(session1.room.floor.name).toBe('Level 2');
    expect(session1.room.venue.id).toBe(venueAId);
    expect(session1.room.venue.address).toBe('MG Road, Bengaluru');
    expect(session1.room.venue.latitude).toBeCloseTo(12.971598, 6);
    expect(session1.room.venue.longitude).toBeCloseTo(77.594566, 6);

    // 4. Create Venue B with different coordinates (Tokyo: 35.676192, 139.650311) & Room B, reassign session
    const venueBRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Tokyo Annex',
        venueCode: `TYO-${suffix}`,
        category: 'HOTEL',
        address: 'Shinjuku, Tokyo',
        city: 'Tokyo',
        country: 'Japan',
        latitude: 35.676192,
        longitude: 139.650311,
        isActive: true,
      })
      .expect(201);
    const venueBId = venueBRes.body.data.id as string;

    const roomBRes = await request(app())
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueBId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Sakura Hall', roomCode: 'SAK-1', isActive: true })
      .expect(201);
    const roomBId = roomBRes.body.data.id as string;

    await request(app())
      .patch(`/api/v1/admin/conferences/${editionId}/programme/sessions/${sessionId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roomId: roomBId })
      .expect(200);

    const sched2 = await request(app())
      .get(`/api/v1/admin/conferences/${editionId}/programme/schedule?groupBy=date`)
      .set('Authorization', `Bearer ${participantToken}`)
      .expect(200);

    const session2 = sched2.body.data.groups[0].sessions.find((s: { id: string }) => s.id === sessionId);
    expect(session2.room.venue.id).toBe(venueBId);
    expect(session2.room.venue.latitude).toBeCloseTo(35.676192, 6);
    expect(session2.room.venue.longitude).toBeCloseTo(139.650311, 6);
  });
});
