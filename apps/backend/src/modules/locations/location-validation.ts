import { z } from 'zod';

const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const latitude = z.number().finite().min(-90).max(90).nullable().optional();
const longitude = z.number().finite().min(-180).max(180).nullable().optional();
const mapZoom = z.number().int().min(1).max(22).nullable().optional();
const safeUrl = z.string().trim().url().max(2048).refine((value) => {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
  } catch {
    return false;
  }
}, 'URL must use HTTP or HTTPS and cannot contain credentials');

function coordinatesArePaired(value: { latitude?: number | null | undefined; longitude?: number | null | undefined }) {
  return (value.latitude == null) === (value.longitude == null);
}

function entranceCoordinatesArePaired(value: { entranceLatitude?: number | null | undefined; entranceLongitude?: number | null | undefined }) {
  return (value.entranceLatitude == null) === (value.entranceLongitude == null);
}

export const venueCategoryValues = ['CONFERENCE_CENTER', 'UNIVERSITY', 'HOTEL', 'AUDITORIUM', 'VIRTUAL', 'OTHER'] as const;
export const roomTypeValues = ['AUDITORIUM', 'CONFERENCE_HALL', 'SEMINAR_ROOM', 'CLASSROOM', 'LABORATORY', 'EXHIBITION_SPACE', 'OTHER'] as const;
export const facilityTypeValues = ['WIFI', 'PARKING', 'ACCESSIBILITY', 'RESTROOM', 'MEDICAL_ASSISTANCE', 'REGISTRATION_DESK', 'CAFETERIA', 'DRINKING_WATER', 'PRAYER_ROOM', 'QUIET_ROOM', 'EMERGENCY_EXIT', 'FIRST_AID', 'OTHER'] as const;

const venueObjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  venueCode: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  category: z.enum(venueCategoryValues).default('OTHER'),
  address: optionalText(2000),
  city: optionalText(120),
  state: optionalText(120),
  country: optionalText(120),
  postalCode: optionalText(32),
  latitude,
  longitude,
  mapZoom,
  boundaryGeoJson: z.unknown().nullable().optional(),
  entranceLatitude: latitude,
  entranceLongitude: longitude,
  mapUrl: safeUrl.nullable().optional(),
  contactName: optionalText(200),
  contactPhone: z.string().trim().max(40).nullable().optional(),
  accessibilityInfo: optionalText(4000),
  parkingInfo: optionalText(4000),
  description: optionalText(4000),
  isActive: z.boolean().default(true),
});

export const createVenueSchema = venueObjectSchema
  .refine(coordinatesArePaired, { message: 'Latitude and longitude must be provided together', path: ['latitude'] })
  .refine(entranceCoordinatesArePaired, { message: 'Entrance latitude and longitude must be provided together', path: ['entranceLatitude'] });

export const updateVenueSchema = venueObjectSchema
  .partial()
  .refine(coordinatesArePaired, { message: 'Latitude and longitude must be provided together', path: ['latitude'] })
  .refine(entranceCoordinatesArePaired, { message: 'Entrance latitude and longitude must be provided together', path: ['entranceLatitude'] });

const buildingObjectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  buildingCode: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  description: optionalText(4000),
  locationNotes: optionalText(4000),
  latitude,
  longitude,
  mapZoom,
  floorPlanUrl: safeUrl.nullable().optional(),
  numberOfFloors: z.number().int().min(1).max(300).nullable().optional(),
  accessibilityInfo: optionalText(4000),
  isActive: z.boolean().default(true),
});

export const createBuildingSchema = buildingObjectSchema.refine(coordinatesArePaired, { message: 'Latitude and longitude must be provided together', path: ['latitude'] });

export const updateBuildingSchema = buildingObjectSchema.partial().refine(coordinatesArePaired, {
  message: 'Latitude and longitude must be provided together', path: ['latitude'],
});

export const createFloorSchema = z.object({
  floorNumber: z.number().int().min(-10).max(300),
  name: z.string().trim().min(1).max(120),
  floorPlanUrl: safeUrl.nullable().optional(),
  floorPlanWidth: z.number().int().positive().nullable().optional(),
  floorPlanHeight: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateFloorSchema = createFloorSchema.partial();

export const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(200),
  roomCode: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/),
  buildingId: z.uuid().nullable().optional(),
  floorId: z.uuid().nullable().optional(),
  floorNumber: z.number().int().min(-5).max(300).nullable().optional(),
  indoorX: z.number().min(0).max(100).nullable().optional(),
  indoorY: z.number().min(0).max(100).nullable().optional(),
  latitude,
  longitude,
  capacity: z.number().int().positive().max(1_000_000).nullable().optional(),
  roomType: z.enum(roomTypeValues).default('OTHER'),
  description: optionalText(4000),
  seatingArrangement: z.string().trim().max(120).nullable().optional(),
  avEquipment: z.array(z.string().trim().min(1).max(120)).max(40).default([]),
  accessibilityInfo: optionalText(4000),
  directions: optionalText(4000),
  isActive: z.boolean().default(true),
});

export const updateRoomSchema = createRoomSchema.partial();

const facilityObjectSchema = z.object({
  facilityType: z.enum(facilityTypeValues).default('OTHER'),
  name: z.string().trim().min(1).max(160),
  description: optionalText(2000),
  details: optionalText(4000),
  directions: optionalText(2000),
  locationType: z.enum(['EDITION', 'VENUE', 'BUILDING', 'ROOM']).default('EDITION'),
  locationId: z.uuid().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const createFacilitySchema = facilityObjectSchema.refine((value) => value.locationType === 'EDITION' ? !value.locationId : Boolean(value.locationId), {
  message: 'Choose a location ID for venue, building, and room facilities; edition-wide facilities have no location ID',
  path: ['locationId'],
});

export const updateFacilitySchema = facilityObjectSchema.partial().refine((value) => {
  if (value.locationType === 'EDITION') return !value.locationId;
  if (value.locationType !== undefined) return Boolean(value.locationId);
  return true;
}, { message: 'Location type and ID must be supplied together', path: ['locationId'] });

export const directoryQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  isActive: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  venueId: z.uuid().optional(),
  buildingId: z.uuid().optional(),
  roomId: z.uuid().optional(),
});

export type CreateVenue = z.infer<typeof createVenueSchema>;
export type UpdateVenue = z.infer<typeof updateVenueSchema>;
export type CreateBuilding = z.infer<typeof createBuildingSchema>;
export type UpdateBuilding = z.infer<typeof updateBuildingSchema>;
export type CreateFloor = z.infer<typeof createFloorSchema>;
export type UpdateFloor = z.infer<typeof updateFloorSchema>;
export type CreateRoom = z.infer<typeof createRoomSchema>;
export type UpdateRoom = z.infer<typeof updateRoomSchema>;
export type CreateFacility = z.infer<typeof createFacilitySchema>;
export type UpdateFacility = z.infer<typeof updateFacilitySchema>;
export type DirectoryQuery = z.infer<typeof directoryQuerySchema>;
