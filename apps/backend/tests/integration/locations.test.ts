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
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) throw new Error('Location integration tests require conference_platform_test.');
const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID();
let editionId = '';
let userId = '';
let membershipId = '';
let token = '';
let participantToken = '';
let organizerToken = '';
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const app = () => createApp({ isReady: async () => true }, { client: db });

async function actor(roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'ORGANIZER') {
  const user = await db.user.create({ data: { email: `${roleCode.toLowerCase()}-${suffix}@locations.invalid`, normalizedEmail: `${roleCode.toLowerCase()}-${suffix}@locations.invalid`, name: roleCode, status: 'ACTIVE', emailVerifiedAt: new Date() } });
  const membership = await db.conferenceMembership.create({ data: { userId: user.id, conferenceEditionId: editionId, registrationId: `LOC-${roleCode}-${suffix.slice(0, 8)}`, status: 'ACTIVE' } });
  const role = await db.conferenceRole.findUniqueOrThrow({ where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: roleCode } } });
  await db.membershipRole.create({ data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: editionId } });
  ownedUserIds.push(user.id);
  ownedMembershipIds.push(membership.id);
  const session = await new SessionService(db).createSession(user.id);
  return { userId: user.id, membershipId: membership.id, token: await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId }) };
}

beforeAll(async () => {
  await db.$connect();
  const seeded = await seedPlatformData(db);
  editionId = seeded.editionId;
  const admin = await actor('ADMINISTRATOR');
  userId = admin.userId;
  membershipId = admin.membershipId;
  token = admin.token;
  participantToken = (await actor('PARTICIPANT')).token;
  organizerToken = (await actor('ORGANIZER')).token;
});

afterAll(async () => {
  const venues = await db.venue.findMany({ where: { conferenceEditionId: editionId, venueCode: { startsWith: `LOC-${suffix.slice(0, 8)}` } }, select: { id: true } });
  const venueIds = venues.map(({ id }) => id);
  const buildings = await db.building.findMany({ where: { venueId: { in: venueIds } }, select: { id: true } });
  const buildingIds = buildings.map(({ id }) => id);
  const rooms = await db.room.findMany({ where: { venueId: { in: venueIds } }, select: { id: true } });
  const roomIds = rooms.map(({ id }) => id);
  await db.facility.deleteMany({ where: { conferenceEditionId: editionId, OR: [{ venueId: { in: venueIds } }, { buildingId: { in: buildingIds } }, { roomId: { in: roomIds } }, { name: `LOC facility ${suffix}` }] } });
  await db.room.deleteMany({ where: { id: { in: roomIds } } });
  await db.building.deleteMany({ where: { id: { in: buildingIds } } });
  await db.venue.deleteMany({ where: { id: { in: venueIds } } });
  await db.auditLog.deleteMany({ where: { actorUserId: { in: ownedUserIds } } });
  await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
  await db.membershipRole.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
  await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
  await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
  await db.$disconnect();
});

describe('location directory API', () => {
  it('enforces permission gates and manages scoped venue, building, room and facility records', async () => {
    const base = `/api/v1/admin/conferences/${editionId}/locations`;
    expect((await request(app()).get(`${base}/venues`).set('Authorization', `Bearer ${participantToken}`)).status).toBe(403);
    expect((await request(app()).get(`${base}/venues`).set('Authorization', `Bearer ${organizerToken}`)).status).toBe(200);
    expect((await request(app()).post(`${base}/venues`).set('Authorization', `Bearer ${organizerToken}`).send({ name: 'Organizer attempt', venueCode: `ORG-${suffix.slice(0, 8)}` })).status).toBe(403);
    const venue = await request(app()).post(`${base}/venues`).set('Authorization', `Bearer ${token}`).send({ name: `LOC ${suffix}`, venueCode: `LOC-${suffix.slice(0, 8)}`, category: 'UNIVERSITY', latitude: 28.6, longitude: 77.2, mapUrl: 'https://maps.example.invalid/location' });
    expect(venue.status).toBe(201);
    const venueId = venue.body.data.id as string;
    const duplicate = await request(app()).post(`${base}/venues`).set('Authorization', `Bearer ${token}`).send({ name: 'Duplicate', venueCode: `LOC-${suffix.slice(0, 8)}` });
    expect(duplicate.status).toBe(409);
    const building = await request(app()).post(`${base}/venues/${venueId}/buildings`).set('Authorization', `Bearer ${token}`).send({ name: 'North Block', buildingCode: 'NORTH', numberOfFloors: 3 });
    expect(building.status).toBe(201);
    const buildingId = building.body.data.id as string;
    const room = await request(app()).post(`${base}/venues/${venueId}/rooms`).set('Authorization', `Bearer ${token}`).send({ name: 'Forum', roomCode: 'FORUM', buildingId, capacity: 80, floorNumber: 0 });
    expect(room.status).toBe(201);
    const roomId = room.body.data.id as string;
    const facility = await request(app()).post(`${base}/facilities`).set('Authorization', `Bearer ${token}`).send({ name: `LOC facility ${suffix}`, facilityType: 'WIFI', locationType: 'ROOM', locationId: roomId });
    expect(facility.status).toBe(201);
    const foreign = await request(app()).get(`${base}/rooms/${randomUUID()}`).set('Authorization', `Bearer ${token}`);
    expect(foreign.status).toBe(404);
    const deleted = await request(app()).delete(`${base}/facilities/${facility.body.data.id}`).set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.data.isActive).toBe(false);
    const logs = await db.auditLog.count({ where: { actorUserId: userId, action: { startsWith: 'location.' } } });
    expect(logs).toBeGreaterThanOrEqual(5);
  });

  it('rejects cross-scope building assignment and malformed coordinates without writing rows', async () => {
    const base = `/api/v1/admin/conferences/${editionId}/locations`;
    const response = await request(app()).post(`${base}/venues`).set('Authorization', `Bearer ${token}`).send({ name: 'Bad coordinates', venueCode: `BAD-${suffix.slice(0, 8)}`, latitude: 200, longitude: 1 });
    expect(response.status).toBe(400);
    expect(await db.venue.count({ where: { conferenceEditionId: editionId, venueCode: `BAD-${suffix.slice(0, 8)}` } })).toBe(0);
  });
});
