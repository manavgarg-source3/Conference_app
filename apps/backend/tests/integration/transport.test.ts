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
if (!databaseUrl?.startsWith('postgresql://') || !databaseUrl.includes('/conference_platform_test')) throw new Error('Transport integration tests require conference_platform_test.');
const db: PrismaClient = createPrismaClient(databaseUrl);
const suffix = randomUUID();
let editionId = '';
let foreignEditionId = '';
let foreignLocationId = '';
let otherOrganizationId = '';
let otherSeriesId = '';
let otherEditionId = '';
let otherOrganizationToken = '';
let adminToken = '';
let participantToken = '';
let volunteerToken = '';
let requestId = '';
const requestIds: string[] = [];
let tripId = '';
const tripIds: string[] = [];
let allocationId = '';
const ownedUserIds: string[] = [];
const ownedMembershipIds: string[] = [];
const customPermissionIds: string[] = [];
const app = () => createApp({ isReady: async () => true }, { client: db });

async function actor(roleCode: 'ADMINISTRATOR' | 'PARTICIPANT' | 'VOLUNTEER' | 'TRANSPORT_OPERATOR', scopeEditionId = editionId) {
  const identity = randomUUID();
  const email = `${roleCode.toLowerCase()}-${identity}@transport.invalid`;
  const user = await db.user.create({ data: { email, normalizedEmail: email, name: roleCode, status: 'ACTIVE', emailVerifiedAt: new Date() } });
  const membership = await db.conferenceMembership.create({ data: { userId: user.id, conferenceEditionId: scopeEditionId, registrationId: `TR-${roleCode}-${identity.slice(0, 8)}`, status: 'ACTIVE' } });
  const role = await db.conferenceRole.findUniqueOrThrow({ where: { conferenceEditionId_code: { conferenceEditionId: scopeEditionId, code: roleCode } } });
  await db.membershipRole.create({ data: { membershipId: membership.id, conferenceRoleId: role.id, conferenceEditionId: scopeEditionId } });
  ownedUserIds.push(user.id); ownedMembershipIds.push(membership.id);
  const session = await new SessionService(db).createSession(user.id);
  return { membershipId: membership.id, token: await accessTokenService.sign({ userId: user.id, sessionId: session.sessionId }) };
}

beforeAll(async () => {
  await db.$connect();
  editionId = (await seedPlatformData(db)).editionId;
  const mainEdition = await db.conferenceEdition.findUniqueOrThrow({ where: { id: editionId }, select: { organizationId: true, conferenceSeriesId: true, year: true, timezone: true } });
  const foreignEdition = await db.conferenceEdition.create({ data: { organizationId: mainEdition.organizationId, conferenceSeriesId: mainEdition.conferenceSeriesId, name: `Transport isolation ${suffix}`, editionCode: `TR-${suffix.slice(0, 8)}`, year: mainEdition.year + 1, startDate: new Date('2028-01-12T00:00:00.000Z'), endDate: new Date('2028-01-13T00:00:00.000Z'), timezone: mainEdition.timezone, status: 'DRAFT' } });
  foreignEditionId = foreignEdition.id;
  const foreignLocation = await db.transportLocation.create({ data: { conferenceEditionId: foreignEditionId, locationType: 'OTHER', name: `Foreign transport stop ${suffix}` } });
  foreignLocationId = foreignLocation.id;
  const otherOrganization = await db.organization.create({ data: { name: `Transport isolation ${suffix}`, slug: `transport-isolation-${suffix}`, status: 'ACTIVE' } });
  otherOrganizationId = otherOrganization.id;
  const otherSeries = await db.conferenceSeries.create({ data: { organizationId: otherOrganizationId, name: `Transport isolation ${suffix}`, slug: `transport-isolation-${suffix}` } });
  otherSeriesId = otherSeries.id;
  const otherEdition = await db.conferenceEdition.create({ data: { organizationId: otherOrganizationId, conferenceSeriesId: otherSeriesId, name: `Transport isolation ${suffix}`, editionCode: `ORG-${suffix.slice(0, 8)}`, year: 2028, startDate: new Date('2028-01-12T00:00:00.000Z'), endDate: new Date('2028-01-13T00:00:00.000Z'), timezone: 'UTC', status: 'DRAFT' } });
  otherEditionId = otherEdition.id;
  const transportRead = await db.permission.findUniqueOrThrow({ where: { code: 'transport.read' } });
  const otherRole = await db.conferenceRole.create({ data: { conferenceEditionId: otherEditionId, code: 'TRANSPORT_OPERATOR', name: 'Transport Operator' } });
  await db.rolePermission.create({ data: { conferenceEditionId: otherEditionId, conferenceRoleId: otherRole.id, permissionId: transportRead.id } });
  const admin = await actor('ADMINISTRATOR'); adminToken = admin.token;
  const participant = await actor('PARTICIPANT'); participantToken = participant.token;
  volunteerToken = (await actor('VOLUNTEER')).token;
  const otherOrganizationActor = await actor('TRANSPORT_OPERATOR', otherEditionId);
  otherOrganizationToken = otherOrganizationActor.token;
});

afterAll(async () => {
  if (editionId) {
    if (requestIds.length) await db.transportAllocation.deleteMany({ where: { conferenceEditionId: editionId, requestId: { in: requestIds } } });
    if (tripIds.length) await db.transportTrip.deleteMany({ where: { id: { in: tripIds }, conferenceEditionId: editionId } });
    if (requestIds.length) await db.transportRequest.deleteMany({ where: { id: { in: requestIds }, conferenceEditionId: editionId } });
    await db.transportRouteStop.deleteMany({ where: { conferenceEditionId: editionId, route: { routeCode: `TR-${suffix.slice(0, 8)}` } } });
    await db.transportRoute.deleteMany({ where: { conferenceEditionId: editionId, routeCode: `TR-${suffix.slice(0, 8)}` } });
    await db.transportVehicle.deleteMany({ where: { conferenceEditionId: editionId, registrationNumber: `TR-${suffix.slice(0, 8)}` } });
    await db.transportDriver.deleteMany({ where: { conferenceEditionId: editionId, name: `Transport ${suffix}` } });
    await db.transportDriver.deleteMany({ where: { conferenceEditionId: editionId, name: `Transport capacity ${suffix}` } });
    await db.transportDriver.deleteMany({ where: { conferenceEditionId: editionId, name: `Transport schedule ${suffix}` } });
    await db.transportLocation.deleteMany({ where: { conferenceEditionId: editionId, name: { startsWith: `Transport ${suffix}` } } });
    await db.transportVehicle.deleteMany({ where: { conferenceEditionId: editionId, registrationNumber: { startsWith: `TC-${suffix.slice(0, 7)}` } } });
  }
  if (foreignLocationId) await db.transportLocation.deleteMany({ where: { id: foreignLocationId, conferenceEditionId: foreignEditionId } });
  if (foreignEditionId) await db.conferenceEdition.deleteMany({ where: { id: foreignEditionId } });
  await db.auditLog.deleteMany({ where: { actorUserId: { in: ownedUserIds } } });
  await db.userSession.deleteMany({ where: { userId: { in: ownedUserIds } } });
  await db.membershipRole.deleteMany({ where: { membershipId: { in: ownedMembershipIds } } });
  await db.conferenceMembership.deleteMany({ where: { id: { in: ownedMembershipIds } } });
  await db.user.deleteMany({ where: { id: { in: ownedUserIds } } });
  if (customPermissionIds.length) {
    await db.rolePermission.deleteMany({ where: { permissionId: { in: customPermissionIds } } });
    await db.permission.deleteMany({ where: { id: { in: customPermissionIds } } });
  }
  if (otherEditionId) await db.conferenceRole.deleteMany({ where: { conferenceEditionId: otherEditionId } });
  if (otherEditionId) await db.conferenceEdition.deleteMany({ where: { id: otherEditionId, organizationId: otherOrganizationId } });
  if (otherSeriesId) await db.conferenceSeries.deleteMany({ where: { id: otherSeriesId, organizationId: otherOrganizationId } });
  if (otherOrganizationId) await db.organization.deleteMany({ where: { id: otherOrganizationId } });
  await db.$disconnect();
});

describe('transport management API', () => {
  it('enforces transport roles and runs a participant request through allocation and manifest', async () => {
    const base = `/api/v1/admin/conferences/${editionId}/transport`;
    expect((await request(app()).get(`${base}/drivers`).set('Authorization', `Bearer ${volunteerToken}`)).status).toBe(403);
    expect((await request(app()).get(`${base}/dashboard`).set('Authorization', `Bearer ${participantToken}`)).status).toBe(403);
    expect((await request(app()).post(`${base}/locations`).set('Authorization', `Bearer ${volunteerToken}`).send({ locationType: 'OTHER', name: 'Volunteer write attempt' })).status).toBe(403);
    expect((await request(app()).get(`/api/v1/admin/conferences/${foreignEditionId}/transport/trips`).set('Authorization', `Bearer ${adminToken}`)).status).toBe(403);
    expect((await request(app()).get(`/api/v1/admin/conferences/${editionId}/transport/trips`).set('Authorization', `Bearer ${otherOrganizationToken}`)).status).toBe(403);
    const operator = await actor('TRANSPORT_OPERATOR');
    expect((await request(app()).get(`${base}/drivers`).set('Authorization', `Bearer ${operator.token}`)).status).toBe(200);
    expect((await request(app()).post(`${base}/drivers`).set('Authorization', `Bearer ${operator.token}`).send({ name: 'Unauthorized driver write', phoneNumber: '+911234567890' })).status).toBe(403);
    const origin = await request(app()).post(`${base}/locations`).set('Authorization', `Bearer ${adminToken}`).send({ locationType: 'AIRPORT', name: `Transport ${suffix} airport`, city: 'Delhi', latitude: 28.6, longitude: 77.2 });
    const destination = await request(app()).post(`${base}/locations`).set('Authorization', `Bearer ${adminToken}`).send({ locationType: 'OTHER', name: `Transport ${suffix} venue` });
    expect(origin.status).toBe(201); expect(destination.status).toBe(201);
    const badCoordinates = await request(app()).post(`${base}/locations`).set('Authorization', `Bearer ${adminToken}`).send({ locationType: 'OTHER', name: 'Bad coordinate', latitude: 4 });
    expect(badCoordinates.status).toBe(400);
    const timezone = (await db.conferenceEdition.findUniqueOrThrow({ where: { id: editionId }, select: { timezone: true } })).timezone;
    const approximateFuture = new Date(Date.now() + 3 * 86_400_000);
    const futureParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(approximateFuture).map(({ type, value }) => [type, value]));
    const future = new Date(Date.UTC(Number(futureParts.year), Number(futureParts.month) - 1, Number(futureParts.day), -5, 0));
    const conferenceDate = `${futureParts.year}-${futureParts.month}-${futureParts.day}`;
    const pickupAt = future.toISOString();
    const createdRequest = await request(app()).post(`/api/v1/conferences/${editionId}/me/transport-requests`).set('Authorization', `Bearer ${participantToken}`).send({ pickupLocationId: origin.body.data.id, dropLocationId: destination.body.data.id, direction: 'PICKUP', requestedPickupAt: pickupAt, passengerCount: 2 });
    expect(createdRequest.status).toBe(201); expect(createdRequest.body.data.passengerCount).toBe(2); requestId = createdRequest.body.data.id; requestIds.push(requestId);
    const revisedRequest = await request(app()).patch(`/api/v1/conferences/${editionId}/me/transport-requests/${requestId}`).set('Authorization', `Bearer ${participantToken}`).send({ baggageCount: 2 });
    expect(revisedRequest.status).toBe(200); expect(revisedRequest.body.data.baggageCount).toBe(2); expect(revisedRequest.body.data.passengerCount).toBe(2);
    expect((await request(app()).get(`/api/v1/conferences/${editionId}/me/transport-requests`).set('Authorization', `Bearer ${participantToken}`)).body.data.items).toHaveLength(1);
    const deniedAdminList = await request(app()).get(`${base}/requests`).set('Authorization', `Bearer ${participantToken}`);
    expect(deniedAdminList.status).toBe(403);
    expect((await request(app()).patch(`${base}/requests/${requestId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'APPROVED' })).status).toBe(200);
    const vehicle = await request(app()).post(`${base}/vehicles`).set('Authorization', `Bearer ${adminToken}`).send({ registrationNumber: `TR-${suffix.slice(0, 8)}`, capacity: 2, vehicleType: 'VAN' });
    const driver = await request(app()).post(`${base}/drivers`).set('Authorization', `Bearer ${adminToken}`).send({ name: `Transport ${suffix}`, phoneNumber: '+911234567890', licenseVerified: true });
    expect(vehicle.status).toBe(201); expect(driver.status).toBe(201);
    const route = await request(app()).post(`${base}/routes`).set('Authorization', `Bearer ${adminToken}`).send({ name: `Transport route ${suffix}`, routeCode: `TR-${suffix.slice(0, 8)}`, originLocationId: origin.body.data.id, destinationLocationId: destination.body.data.id, stops: [{ locationId: origin.body.data.id, sequence: 1 }, { locationId: destination.body.data.id, sequence: 2 }] });
    expect(route.status).toBe(201);
    const trip = await request(app()).post(`${base}/trips`).set('Authorization', `Bearer ${adminToken}`).send({ routeId: route.body.data.id, vehicleId: vehicle.body.data.id, driverId: driver.body.data.id, scheduledDepartureAt: pickupAt, scheduledArrivalAt: new Date(future.getTime() + 60 * 60_000).toISOString() });
    expect(trip.status).toBe(201); tripId = trip.body.data.id; tripIds.push(tripId);
    const localDateTrips = await request(app()).get(`${base}/trips?date=${conferenceDate}`).set('Authorization', `Bearer ${adminToken}`);
    expect(localDateTrips.body.data.items.some((item: { id: string }) => item.id === tripId)).toBe(true);
    const volunteerTrips = await request(app()).get(`${base}/trips`).set('Authorization', `Bearer ${volunteerToken}`);
    expect(volunteerTrips.status).toBe(200);
    expect(volunteerTrips.body.data.items.find((item: { id: string }) => item.id === tripId)).toMatchObject({ vehicle: { registrationNumber: 'Restricted' }, driver: { name: 'Restricted' } });
    const overlap = await request(app()).post(`${base}/trips`).set('Authorization', `Bearer ${adminToken}`).send({ originLocationId: origin.body.data.id, destinationLocationId: destination.body.data.id, vehicleId: vehicle.body.data.id, driverId: driver.body.data.id, scheduledDepartureAt: new Date(future.getTime() + 30 * 60_000).toISOString(), scheduledArrivalAt: new Date(future.getTime() + 90 * 60_000).toISOString() });
    expect(overlap.status).toBe(409);
    const boundaryTrip = await request(app()).post(`${base}/trips`).set('Authorization', `Bearer ${adminToken}`).send({ routeId: route.body.data.id, vehicleId: vehicle.body.data.id, driverId: driver.body.data.id, scheduledDepartureAt: new Date(future.getTime() + 60 * 60_000).toISOString(), scheduledArrivalAt: new Date(future.getTime() + 120 * 60_000).toISOString() });
    expect(boundaryTrip.status).toBe(201); tripIds.push(boundaryTrip.body.data.id);
    const assignments = await Promise.all([1, 2].map(() => request(app()).post(`${base}/allocations`).set('Authorization', `Bearer ${adminToken}`).send({ requestId, tripId, pickupStopId: route.body.data.stops[0].id, dropStopId: route.body.data.stops[1].id })));
    expect(assignments.map((r) => r.status).sort()).toEqual([201, 409]);
    allocationId = assignments.find((r) => r.status === 201)!.body.data.id;
    const manifest = await request(app()).get(`${base}/trips/${tripId}/manifest`).set('Authorization', `Bearer ${adminToken}`);
    expect(manifest.status).toBe(200); expect(manifest.body.data.allocations[0].request.passengerCount).toBe(2);
    const secondParticipant = await actor('PARTICIPANT');
    const secondRequest = await request(app()).post(`${base}/requests`).set('Authorization', `Bearer ${adminToken}`).send({ membershipId: secondParticipant.membershipId, pickupLocationId: origin.body.data.id, dropLocationId: destination.body.data.id, direction: 'PICKUP', requestedPickupAt: pickupAt, passengerCount: 1 });
    expect(secondRequest.status).toBe(201); requestIds.push(secondRequest.body.data.id);
    await request(app()).patch(`${base}/requests/${secondRequest.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'APPROVED' });
    const overCapacity = await request(app()).post(`${base}/allocations`).set('Authorization', `Bearer ${adminToken}`).send({ requestId: secondRequest.body.data.id, tripId, pickupStopId: route.body.data.stops[0].id, dropStopId: route.body.data.stops[1].id });
    expect(overCapacity.status).toBe(409);
    expect((await request(app()).patch(`${base}/allocations/${allocationId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'BOARDED' })).status).toBe(409);
    expect((await request(app()).patch(`${base}/trips/${tripId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'BOARDING' })).status).toBe(200);
    expect((await request(app()).patch(`${base}/allocations/${allocationId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'BOARDED' })).status).toBe(200);
    expect((await request(app()).patch(`${base}/trips/${tripId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'CANCELLED', operationalNotes: 'Shuttle replacement' })).status).toBe(200);
    expect((await request(app()).patch(`${base}/trips/${tripId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'CANCELLED' })).status).toBe(409);
    expect((await request(app()).patch(`${base}/allocations/${allocationId}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'BOARDED' })).status).toBe(409);
    expect(await db.auditLog.count({ where: { entityType: 'TransportAllocation', entityId: allocationId, action: 'transport.allocation.status' } })).toBeGreaterThan(1);
    expect((await db.transportRequest.findUniqueOrThrow({ where: { id: requestId }, select: { status: true } })).status).toBe('APPROVED');
    const reassignedTrip = await request(app()).post(`${base}/trips`).set('Authorization', `Bearer ${adminToken}`).send({ routeId: route.body.data.id, vehicleId: vehicle.body.data.id, driverId: driver.body.data.id, scheduledDepartureAt: pickupAt, scheduledArrivalAt: new Date(future.getTime() + 60 * 60_000).toISOString() });
    expect(reassignedTrip.status).toBe(201); tripIds.push(reassignedTrip.body.data.id);
    const reassignment = await request(app()).post(`${base}/allocations`).set('Authorization', `Bearer ${adminToken}`).send({ requestId, tripId: reassignedTrip.body.data.id, pickupStopId: route.body.data.stops[0].id, dropStopId: route.body.data.stops[1].id });
    expect(reassignment.status).toBe(201);
    expect((await request(app()).patch(`${base}/allocations/${reassignment.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'NO_SHOW' })).status).toBe(409);
    await request(app()).patch(`${base}/trips/${reassignedTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'BOARDING' });
    await request(app()).patch(`${base}/trips/${reassignedTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'IN_PROGRESS' });
    expect((await request(app()).patch(`${base}/allocations/${reassignment.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'NO_SHOW' })).status).toBe(200);
    const report = await request(app()).get(`${base}/reports`).set('Authorization', `Bearer ${adminToken}`);
    expect(report.body.data.report.allocationCounts.NO_SHOW).toBe(1);
    expect(report.body.data.report.passengerDetails).toEqual(expect.arrayContaining([expect.objectContaining({ pickupLocation: `Transport ${suffix} airport`, dropLocation: `Transport ${suffix} venue`, status: 'NO_SHOW' })]));

    // Exercise separate PostgreSQL transactions racing for the final seat.
    const capacityVehicle = await request(app()).post(`${base}/vehicles`).set('Authorization', `Bearer ${adminToken}`).send({ registrationNumber: `TC-${suffix.slice(0, 7)}-1`, capacity: 1, vehicleType: 'SEDAN' });
    const capacityDriver = await request(app()).post(`${base}/drivers`).set('Authorization', `Bearer ${adminToken}`).send({ name: `Transport capacity ${suffix}`, phoneNumber: '+911234567891' });
    const capacityTrip = await request(app()).post(`${base}/trips`).set('Authorization', `Bearer ${adminToken}`).send({ routeId: route.body.data.id, vehicleId: capacityVehicle.body.data.id, driverId: capacityDriver.body.data.id, scheduledDepartureAt: pickupAt, scheduledArrivalAt: new Date(future.getTime() + 60 * 60_000).toISOString() });
    expect(capacityTrip.status).toBe(201); tripIds.push(capacityTrip.body.data.id);
    const thirdParticipant = await actor('PARTICIPANT');
    const thirdRequest = await request(app()).post(`${base}/requests`).set('Authorization', `Bearer ${adminToken}`).send({ membershipId: thirdParticipant.membershipId, pickupLocationId: origin.body.data.id, dropLocationId: destination.body.data.id, direction: 'PICKUP', requestedPickupAt: pickupAt, passengerCount: 1 });
    expect(thirdRequest.status).toBe(201); requestIds.push(thirdRequest.body.data.id);
    await request(app()).patch(`${base}/requests/${thirdRequest.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'APPROVED' });
    const finalSeatAssignments = await Promise.all([secondRequest.body.data.id, thirdRequest.body.data.id].map((id) => request(app()).post(`${base}/allocations`).set('Authorization', `Bearer ${adminToken}`).send({ requestId: id, tripId: capacityTrip.body.data.id, pickupStopId: route.body.data.stops[0].id, dropStopId: route.body.data.stops[1].id })));
    expect(finalSeatAssignments.map((response) => response.status).sort()).toEqual([201, 409]);
    const seatedResponse = finalSeatAssignments.find((response) => response.status === 201)!;
    const seatedRequestId = seatedResponse === finalSeatAssignments[0] ? secondRequest.body.data.id : thirdRequest.body.data.id;
    const seatedAllocationId = seatedResponse.body.data.id as string;
    const rejectedRequestId = finalSeatAssignments.findIndex((response) => response.status === 409) === 0 ? secondRequest.body.data.id : thirdRequest.body.data.id;
    const rejectedRequest = await db.transportRequest.findUniqueOrThrow({ where: { id: rejectedRequestId }, select: { id: true, membershipId: true } });
    await expect(db.transportAllocation.create({ data: { conferenceEditionId: editionId, requestId: rejectedRequest.id, tripId: capacityTrip.body.data.id, membershipId: rejectedRequest.membershipId, pickupStopId: route.body.data.stops[0].id, dropStopId: route.body.data.stops[1].id } })).rejects.toThrow(/capacity/i);
    await request(app()).patch(`${base}/trips/${capacityTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'BOARDING' });
    await request(app()).patch(`${base}/trips/${capacityTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'IN_PROGRESS' });
    expect((await request(app()).patch(`${base}/trips/${capacityTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'COMPLETED' })).status).toBe(200);
    expect((await db.transportAllocation.findUniqueOrThrow({ where: { id: seatedAllocationId }, select: { status: true } })).status).toBe('NO_SHOW');
    expect((await db.transportRequest.findUniqueOrThrow({ where: { id: seatedRequestId }, select: { status: true } })).status).toBe('COMPLETED');

    // Two separate trips on different vehicles/routes still cannot book the same driver concurrently.
    const scheduleDriver = await request(app()).post(`${base}/drivers`).set('Authorization', `Bearer ${adminToken}`).send({ name: `Transport schedule ${suffix}`, phoneNumber: '+911234567892' });
    const scheduleVehicleA = await request(app()).post(`${base}/vehicles`).set('Authorization', `Bearer ${adminToken}`).send({ registrationNumber: `TC-${suffix.slice(0, 7)}-2`, capacity: 2 });
    const scheduleVehicleB = await request(app()).post(`${base}/vehicles`).set('Authorization', `Bearer ${adminToken}`).send({ registrationNumber: `TC-${suffix.slice(0, 7)}-3`, capacity: 2 });
    const scheduleStart = new Date(future.getTime() + 6 * 60 * 60_000);
    const competingTrips = await Promise.all([scheduleVehicleA, scheduleVehicleB].map((vehicle) => request(app()).post(`${base}/trips`).set('Authorization', `Bearer ${adminToken}`).send({ routeId: route.body.data.id, vehicleId: vehicle.body.data.id, driverId: scheduleDriver.body.data.id, scheduledDepartureAt: scheduleStart.toISOString(), scheduledArrivalAt: new Date(scheduleStart.getTime() + 60 * 60_000).toISOString() })));
    expect(competingTrips.map((response) => response.status).sort()).toEqual([201, 409]);
    for (const competingTrip of competingTrips) if (competingTrip.status === 201) {
      tripIds.push(competingTrip.body.data.id);
      await request(app()).patch(`${base}/trips/${competingTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'DELAYED' });
      await request(app()).patch(`${base}/trips/${competingTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'IN_PROGRESS' });
      expect((await request(app()).patch(`${base}/trips/${competingTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'COMPLETED' })).status).toBe(200);
      expect((await request(app()).patch(`${base}/trips/${competingTrip.body.data.id}/status`).set('Authorization', `Bearer ${adminToken}`).send({ status: 'CANCELLED' })).status).toBe(409);
    }
    expect(await db.auditLog.count({ where: { actorUserId: { in: ownedUserIds }, action: { startsWith: 'transport.' } } })).toBeGreaterThan(0);
  });

  it('prevents participant access to another membership and cross-edition location use', async () => {
    const other = await actor('PARTICIPANT');
    const unauthorizedEdit = await request(app()).patch(`/api/v1/conferences/${editionId}/me/transport-requests/${requestId}`).set('Authorization', `Bearer ${other.token}`).send({ passengerCount: 4 });
    expect(unauthorizedEdit.status).toBe(404);
    const created = await request(app()).post(`/api/v1/conferences/${editionId}/me/transport-requests`).set('Authorization', `Bearer ${participantToken}`).send({ pickupLocationId: foreignLocationId, dropLocationId: randomUUID(), direction: 'PICKUP', requestedPickupAt: new Date(Date.now() + 86_400_000).toISOString(), passengerCount: 1 });
    expect(created.status).toBe(404);
    expect((await request(app()).get(`/api/v1/conferences/${editionId}/me/transport-requests`).set('Authorization', `Bearer ${other.token}`)).body.data.items).toEqual([]);
    const revoked = await actor('PARTICIPANT');
    await db.conferenceMembership.update({ where: { id: revoked.membershipId }, data: { status: 'CANCELLED' } });
    expect((await request(app()).post(`/api/v1/conferences/${editionId}/me/transport-requests`).set('Authorization', `Bearer ${revoked.token}`).send({})).status).toBe(403);
  });

  it('keeps seed reruns additive and preserves existing local administrator credentials', async () => {
    const custom = await db.permission.create({ data: { code: `transport.test${suffix.replaceAll('-', '')}`, description: 'Test-only customized grant.' } });
    customPermissionIds.push(custom.id);
    const administratorRole = await db.conferenceRole.findUniqueOrThrow({ where: { conferenceEditionId_code: { conferenceEditionId: editionId, code: 'ADMINISTRATOR' } } });
    await db.rolePermission.create({ data: { conferenceEditionId: editionId, conferenceRoleId: administratorRole.id, permissionId: custom.id } });
    const user = await db.user.create({ data: { email: 'admin@conference.local', normalizedEmail: 'admin@conference.local', name: 'Existing Local Administrator', passwordHash: 'credential-preservation-sentinel', status: 'ACTIVE' } });
    ownedUserIds.push(user.id);

    await seedPlatformData(db, { createDevelopmentAdmin: true });
    await db.user.update({ where: { id: user.id }, data: { passwordHash: 'credential-preservation-sentinel', name: 'Existing Local Administrator' } });
    await seedPlatformData(db, { createDevelopmentAdmin: true });

    const adminMembership = await db.conferenceMembership.findUniqueOrThrow({ where: { userId_conferenceEditionId: { userId: user.id, conferenceEditionId: editionId } }, select: { id: true } });
    ownedMembershipIds.push(adminMembership.id);
    const preserved = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true, name: true } });
    expect(preserved).toEqual({ passwordHash: 'credential-preservation-sentinel', name: 'Existing Local Administrator' });
    expect(await db.rolePermission.count({ where: { conferenceRoleId: administratorRole.id, permissionId: custom.id, conferenceEditionId: editionId } })).toBe(1);
  });
});

