import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { createApp } from '../../src/app.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';

const databaseUrl = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:manav%40123@localhost:5432/conference_platform_test?schema=public';

describe('OpenStreetMap, Floor Planning & Geofencing (Phase 1-10)', () => {
  const db = createPrismaClient(databaseUrl);
  const app = createApp({ isReady: async () => true }, { client: db });
  let editionId: string;
  let adminToken: string;
  let participantToken: string;
  let venueId: string;
  let buildingId: string;

  beforeAll(async () => {
    await db.$connect();
    const seed = await seedPlatformData(db);
    editionId = seed.editionId;
    const sessionService = new SessionService(db);

    // 1. Admin actor
    const adminUser = await db.user.create({
      data: {
        email: `osm_admin_${Date.now()}@example.com`,
        normalizedEmail: `osm_admin_${Date.now()}@example.com`,
        name: 'OSM Admin',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
    const adminMembership = await db.conferenceMembership.create({
      data: {
        userId: adminUser.id,
        conferenceEditionId: editionId,
        registrationId: `ADM-OSM-${Date.now().toString().slice(-4)}`,
        status: 'ACTIVE',
      },
    });
    const adminRole = await db.conferenceRole.findUniqueOrThrow({
      where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } },
    });
    await db.membershipRole.create({
      data: { membershipId: adminMembership.id, conferenceRoleId: adminRole.id, conferenceEditionId: editionId },
    });
    const adminSession = await sessionService.createSession(adminUser.id);
    adminToken = await accessTokenService.sign({
      userId: adminUser.id,
      sessionId: adminSession.sessionId,
    });

    // 2. Participant actor
    const participantUser = await db.user.create({
      data: {
        email: `osm_participant_${Date.now()}@example.com`,
        normalizedEmail: `osm_participant_${Date.now()}@example.com`,
        name: 'OSM Attendee',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    const participantMembership = await db.conferenceMembership.create({
      data: {
        userId: participantUser.id,
        conferenceEditionId: editionId,
        registrationId: `REG-OSM-${Date.now().toString().slice(-4)}`,
        status: 'ACTIVE',
        participantProfile: {
          create: {
            affiliation: 'Geo Tech Corp',
            designation: 'GIS Analyst',
          },
        },
      },
    });
    const participantRole = await db.conferenceRole.findUniqueOrThrow({
      where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'PARTICIPANT' } },
    });
    await db.membershipRole.create({
      data: { membershipId: participantMembership.id, conferenceRoleId: participantRole.id, conferenceEditionId: editionId },
    });
    const participantSession = await sessionService.createSession(participantUser.id);
    participantToken = await accessTokenService.sign({
      userId: participantUser.id,
      sessionId: participantSession.sessionId,
    });
  });

  afterAll(async () => {
    await db.$disconnect();
  });

  it('creates and edits a Venue with OSM coordinates and map zoom', async () => {
    const unique = Math.random().toString(36).substring(2, 8);
    const res = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Convention Center ${unique}`,
        venueCode: `CCW-${unique}`,
        category: 'CONFERENCE_CENTER',
        address: '100 Innovation Boulevard',
        city: 'Metropolis',
        latitude: 28.6139,
        longitude: 77.209,
        mapZoom: 16,
        entranceLatitude: 28.6142,
        entranceLongitude: 77.2095,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    venueId = res.body.data.id;
    expect(Number(res.body.data.latitude)).toBeCloseTo(28.6139, 4);
    expect(Number(res.body.data.longitude)).toBeCloseTo(77.209, 4);
    expect(res.body.data.mapZoom).toBe(16);
  });

  it('creates a Building and adds Floor plans', async () => {
    const unique = Math.random().toString(36).substring(2, 8);
    // 1. Create Building
    const buildingRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueId}/buildings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `Main Auditorium Wing ${unique}`,
        buildingCode: `BLD-${unique}`,
        latitude: 28.614,
        longitude: 77.2092,
        mapZoom: 18,
        floorPlanUrl: 'https://example.com/assets/floorplans/building-a-overview.png',
        numberOfFloors: 3,
      });

    expect(buildingRes.status).toBe(201);
    buildingId = buildingRes.body.data.id;

    // 2. Add Floor 1
    const floorRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/locations/buildings/${buildingId}/floors`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        floorNumber: 1,
        name: 'First Floor Expo & Auditoriums',
        floorPlanUrl: 'https://example.com/assets/floorplans/floor-1.png',
        floorPlanWidth: 1920,
        floorPlanHeight: 1080,
      });

    expect(floorRes.status).toBe(201);
    expect(floorRes.body.data.floorNumber).toBe(1);
    const floorId = floorRes.body.data.id;

    // 3. Create Room on this Floor with indoor coordinates
    const roomRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/locations/venues/${venueId}/rooms`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Grand Ballroom A',
        roomCode: `GB-A-${Date.now().toString().slice(-4)}`,
        buildingId,
        floorId,
        floorNumber: 1,
        indoorX: 35.5,
        indoorY: 42.0,
        latitude: 28.6141,
        longitude: 77.2093,
        capacity: 500,
        roomType: 'AUDITORIUM',
      });

    expect(roomRes.status).toBe(201);
    expect(Number(roomRes.body.data.indoorX)).toBeCloseTo(35.5, 1);
    expect(Number(roomRes.body.data.indoorY)).toBeCloseTo(42.0, 1);
  });

  it('exposes building and floor metadata in the participant hierarchy', async () => {
    const res = await request(app)
      .get(`/api/v1/conferences/${editionId}/locations/hierarchy`)
      .set('Authorization', `Bearer ${participantToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const venue = res.body.data.find((v: any) => v.id === venueId);
    expect(venue).toBeDefined();
    expect(venue.buildings.length).toBeGreaterThan(0);
    const bld = venue.buildings.find((b: any) => b.id === buildingId);
    expect(bld).toBeDefined();
    expect(bld.floors.length).toBeGreaterThan(0);
    expect(bld.rooms.length).toBeGreaterThan(0);
    expect(bld.rooms[0].floor).toBeDefined();
  });

  it('configures Geofence and verifies server-side distance calculation', async () => {
    // Check-in point at (28.6139, 77.2090) with 100 meter radius
    const fenceRes = await request(app)
      .post(`/api/v1/admin/conferences/${editionId}/attendance/geofences`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Main Gate Check-In Geofence',
        latitude: 28.6139,
        longitude: 77.209,
        radiusMeters: 100,
      });

    expect(fenceRes.status).toBe(201);
    expect(fenceRes.body.success).toBe(true);

    // 1. Participant tries check-in from 10km away -> REJECTED
    const distantRes = await request(app)
      .post(`/api/v1/conferences/${editionId}/attendance/geofence-checkin`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        latitude: 28.5355, // ~10km away
        longitude: 77.391,
        accuracyMeters: 10,
      });

    expect(distantRes.status).toBe(400);
    expect(distantRes.body.error.code).toBe('OUTSIDE_GEOFENCE');

    // 2. Participant check-in with poor GPS accuracy (>150m) -> REJECTED
    const inaccurateRes = await request(app)
      .post(`/api/v1/conferences/${editionId}/attendance/geofence-checkin`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        latitude: 28.61391,
        longitude: 77.20901,
        accuracyMeters: 250, // Bad GPS
      });

    expect(inaccurateRes.status).toBe(400);
    expect(inaccurateRes.body.error.code).toBe('INACCURATE_GPS');

    // 3. Participant within 15 meters with good accuracy -> ACCEPTED
    const validRes = await request(app)
      .post(`/api/v1/conferences/${editionId}/attendance/geofence-checkin`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        latitude: 28.61392,
        longitude: 77.20902,
        accuracyMeters: 8,
      });

    expect(validRes.status).toBe(201);
    expect(validRes.body.success).toBe(true);
    expect(validRes.body.data.type).toBe('EVENT');
    expect(validRes.body.data.distanceMeters).toBeLessThanOrEqual(100);

    // 4. Repeated check-in -> REJECTED (duplicate prevention)
    const duplicateRes = await request(app)
      .post(`/api/v1/conferences/${editionId}/attendance/geofence-checkin`)
      .set('Authorization', `Bearer ${participantToken}`)
      .send({
        latitude: 28.61392,
        longitude: 77.20902,
        accuracyMeters: 8,
      });

    expect(duplicateRes.status).toBe(409);
    expect(duplicateRes.body.error.code).toBe('ALREADY_CHECKED_IN');
  });
});
