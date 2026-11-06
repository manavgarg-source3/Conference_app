import { describe, expect, it } from 'vitest';
import { createVenueSchema, createBuildingSchema, createRoomSchema, createFacilitySchema, directoryQuerySchema } from '../../src/modules/locations/location-validation.js';

describe('location request contracts', () => {
  it('requires paired, in-range coordinates and safe external map URLs', () => {
    expect(createVenueSchema.safeParse({ name: 'Hall', venueCode: 'HALL-1', latitude: 28.6 }).success).toBe(false);
    expect(createVenueSchema.safeParse({ name: 'Hall', venueCode: 'HALL-1', latitude: 91, longitude: 0 }).success).toBe(false);
    expect(createVenueSchema.safeParse({ name: 'Hall', venueCode: 'HALL-1', mapUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(createVenueSchema.safeParse({ name: 'Hall', venueCode: 'HALL-1', latitude: 28.6, longitude: 77.2, mapUrl: 'https://maps.example.test/hall' }).success).toBe(true);
  });

  it('rejects invalid capacity, floor counts and malformed scoped facilities', () => {
    expect(createBuildingSchema.safeParse({ name: 'A', buildingCode: 'A', numberOfFloors: 0 }).success).toBe(false);
    expect(createRoomSchema.safeParse({ name: 'R', roomCode: 'R', capacity: 0 }).success).toBe(false);
    expect(createRoomSchema.safeParse({ name: 'R', roomCode: 'R', floorNumber: -1 }).success).toBe(true);
    expect(createFacilitySchema.safeParse({ name: 'Wi-Fi', locationType: 'ROOM' }).success).toBe(false);
    expect(createFacilitySchema.safeParse({ name: 'Wi-Fi', locationType: 'EDITION', locationId: 'not-null' }).success).toBe(false);
  });

  it('bounds directory pagination and parses active filters', () => {
    expect(directoryQuerySchema.parse({ page: '2', limit: '50', isActive: 'false' })).toMatchObject({ page: 2, limit: 50, isActive: false });
    expect(directoryQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
  });
});
