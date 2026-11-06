import { describe, expect, it } from 'vitest';
import { createAllocationSchema, createRequestSchema, createTransportLocationSchema, createTransportRouteSchema, createTripSchema, updateDriverSchema, updateRequestSchema, updateTransportLocationSchema, updateTransportRouteSchema, updateVehicleSchema } from '../../src/modules/transport/transport-validation.js';

const ids = { pickup: '8b5f605b-5b9e-40b1-9f48-c5037f399367', drop: 'b1db9c29-4628-4ac6-8de2-0a2e972e3eea', vehicle: '3023e2a7-450d-4a9b-a733-67f297b3a0e3', driver: '60479410-1871-4628-90f9-33a59d688471' };
describe('transport validation', () => {
  it('requires coordinate pairs and a venue reference only for VENUE locations', () => {
    expect(createTransportLocationSchema.safeParse({ locationType: 'OTHER', name: 'Airport', latitude: 4 }).success).toBe(false);
    expect(createTransportLocationSchema.safeParse({ locationType: 'VENUE', name: 'Venue' }).success).toBe(false);
    expect(createTransportLocationSchema.safeParse({ locationType: 'OTHER', name: 'Stop', latitude: 4, longitude: 5 }).success).toBe(true);
  });
  it('keeps partial location patches valid without bypassing coordinate pairing', () => {
    expect(updateTransportLocationSchema.safeParse({ name: 'Updated name' }).success).toBe(true);
    expect(updateTransportLocationSchema.safeParse({ latitude: 5 }).success).toBe(false);
    expect(updateTransportLocationSchema.parse({ name: 'Updated name' })).not.toHaveProperty('isActive');
    expect(updateTransportRouteSchema.parse({ name: 'Updated route' })).not.toHaveProperty('isActive');
    expect(updateVehicleSchema.parse({ capacity: 3 })).not.toHaveProperty('isActive');
    expect(updateDriverSchema.parse({ name: 'Updated driver' })).not.toHaveProperty('licenseVerified');
    expect(updateRequestSchema.parse({ baggageCount: 2 })).not.toHaveProperty('passengerCount');
  });
  it('rejects same pickup/drop and invalid ordered stops', () => {
    const when = new Date(Date.now() + 86_400_000).toISOString();
    expect(createRequestSchema.safeParse({ pickupLocationId: ids.pickup, dropLocationId: ids.pickup, direction: 'PICKUP', requestedPickupAt: when }).success).toBe(false);
    expect(createTransportRouteSchema.safeParse({ name: 'Route', routeCode: 'R-1', originLocationId: ids.pickup, destinationLocationId: ids.drop, stops: [{ locationId: ids.pickup, sequence: 2 }, { locationId: ids.drop, sequence: 1 }] }).success).toBe(false);
  });
  it('requires either a route or complete distinct direct journey endpoints', () => {
    const base = { vehicleId: ids.vehicle, driverId: ids.driver, scheduledDepartureAt: new Date(Date.now() + 86_400_000).toISOString(), scheduledArrivalAt: new Date(Date.now() + 90_000_000).toISOString() };
    expect(createTripSchema.safeParse({ ...base, originLocationId: ids.pickup, destinationLocationId: ids.drop }).success).toBe(true);
    expect(createTripSchema.safeParse({ ...base, originLocationId: ids.pickup }).success).toBe(false);
    expect(createAllocationSchema.safeParse({ requestId: ids.pickup, tripId: ids.drop }).success).toBe(true);
  });
});
