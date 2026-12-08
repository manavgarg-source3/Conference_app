import { z } from 'zod';

const text = (max: number) => z.string().trim().max(max).nullable().optional();
const latitude = z.number().finite().min(-90).max(90).nullable().optional();
const longitude = z.number().finite().min(-180).max(180).nullable().optional();
const httpUrl = z.string().url().max(2048).refine((value) => { try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password; } catch { return false; } });
const coordinatePair = (value: { latitude?: number | null | undefined; longitude?: number | null | undefined }) => (value.latitude == null) === (value.longitude == null);
const datetime = z.iso.datetime({ offset: true });

export const transportLocationTypes = ['AIRPORT', 'RAILWAY_STATION', 'BUS_TERMINAL', 'HOTEL', 'VENUE', 'OTHER'] as const;
export const vehicleTypes = ['SEDAN', 'SUV', 'VAN', 'MINIBUS', 'BUS', 'ACCESSIBLE_VEHICLE', 'OTHER'] as const;
export const requestStatuses = ['REQUESTED', 'APPROVED', 'ALLOCATED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED'] as const;
export const tripStatuses = ['SCHEDULED', 'BOARDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DELAYED'] as const;
export const allocationStatuses = ['ALLOCATED', 'CONFIRMED', 'BOARDED', 'NO_SHOW', 'CANCELLED'] as const;

const locationObject = z.object({ locationType: z.enum(transportLocationTypes), name: z.string().trim().min(1).max(200), address: text(2000), city: z.string().trim().max(120).nullable().optional(), latitude, longitude, mapUrl: httpUrl.nullable().optional(), pickupInstructions: text(4000), contactName: z.string().trim().max(200).nullable().optional(), contactPhone: z.string().trim().max(40).nullable().optional(), venueId: z.uuid().nullable().optional(), isActive: z.boolean().default(true) });
export const createTransportLocationSchema = locationObject.refine(coordinatePair, { path: ['latitude'], message: 'Coordinates must be supplied together' }).refine((v) => v.locationType === 'VENUE' ? Boolean(v.venueId) : !v.venueId, { path: ['venueId'], message: 'Venue type must reference a venue; other types cannot' });
export const updateTransportLocationSchema = locationObject.omit({ isActive: true }).partial().extend({ isActive: z.boolean().optional() }).refine(coordinatePair, { path: ['latitude'], message: 'Coordinates must be supplied together' });

const stop = z.object({ locationId: z.uuid(), sequence: z.number().int().min(1).max(100), arrivalMinuteOfDay: z.number().int().min(0).max(1439).nullable().optional(), departureMinuteOfDay: z.number().int().min(0).max(1439).nullable().optional(), allowPickup: z.boolean().default(true), allowDropoff: z.boolean().default(true) });
const routeBase = z.object({ name: z.string().trim().min(1).max(200), routeCode: z.string().trim().min(1).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/), description: text(4000), originLocationId: z.uuid(), destinationLocationId: z.uuid(), routePolyline: text(100_000), isActive: z.boolean().default(true), stops: z.array(stop).min(2).max(100) });
const validStops = (v: { originLocationId: string; destinationLocationId: string; stops: Array<{ sequence: number; locationId: string }> }) => v.originLocationId !== v.destinationLocationId && v.stops.every((s, i) => s.sequence === i + 1) && v.stops[0]?.locationId === v.originLocationId && v.stops.at(-1)?.locationId === v.destinationLocationId;
export const createTransportRouteSchema = routeBase.refine(validStops, { path: ['stops'], message: 'Stops must be sequential and start/end at the route locations' });
export const updateTransportRouteSchema = routeBase.omit({ isActive: true }).partial().extend({ isActive: z.boolean().optional() });
export type UpdateTransportRoute = z.infer<typeof updateTransportRouteSchema>;

const requestBase = z.object({ pickupLocationId: z.uuid(), dropLocationId: z.uuid(), direction: z.enum(['PICKUP', 'DROP_OFF', 'ROUND_TRIP']), requestedPickupAt: datetime, requestedDropAt: datetime.nullable().optional(), passengerCount: z.number().int().min(1).max(50).default(1), baggageCount: z.number().int().min(0).max(50).nullable().optional(), specialRequirements: z.string().trim().max(2000).nullable().optional() });
const validRequest = (v: { pickupLocationId: string; dropLocationId: string; requestedPickupAt: string; requestedDropAt?: string | null | undefined }) => v.pickupLocationId !== v.dropLocationId && (!v.requestedDropAt || v.requestedDropAt >= v.requestedPickupAt);
export const createRequestSchema = requestBase.refine(validRequest, { path: ['dropLocationId'], message: 'Use distinct locations and ensure drop time follows pickup time' });
export const adminRequestSchema = requestBase.extend({ membershipId: z.uuid() }).refine(validRequest, { path: ['dropLocationId'], message: 'Use distinct locations and ensure drop time follows pickup time' });
export const updateRequestSchema = requestBase.omit({ passengerCount: true }).partial().extend({ passengerCount: z.number().int().min(1).max(50).optional() }).refine((v) => !(v.pickupLocationId && v.dropLocationId && v.pickupLocationId === v.dropLocationId) && (!v.requestedPickupAt || !v.requestedDropAt || v.requestedDropAt >= v.requestedPickupAt), { path: ['dropLocationId'], message: 'Use distinct locations and ensure drop time follows pickup time' });
export const requestDecisionSchema = z.object({ status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED']), administrativeNotes: z.string().trim().max(2000).nullable().optional() });

export const createVehicleSchema = z.object({ registrationNumber: z.string().trim().min(1).max(32).transform((v) => v.toUpperCase()), vehicleType: z.enum(vehicleTypes).default('OTHER'), capacity: z.number().int().min(1).max(100), operatorName: z.string().trim().max(200).nullable().optional(), accessibilityInfo: text(2000), operationalNotes: text(2000), isActive: z.boolean().default(true) });
export const updateVehicleSchema = createVehicleSchema.omit({ vehicleType: true, isActive: true }).partial().extend({ vehicleType: z.enum(vehicleTypes).optional(), isActive: z.boolean().optional() });
export const createDriverSchema = z.object({ name: z.string().trim().min(1).max(200), phoneNumber: z.string().trim().min(5).max(40), licenseVerified: z.boolean().default(false), employer: z.string().trim().max(200).nullable().optional(), administrativeNotes: text(2000), isActive: z.boolean().default(true) });
export const updateDriverSchema = createDriverSchema.omit({ licenseVerified: true, isActive: true }).partial().extend({ licenseVerified: z.boolean().optional(), isActive: z.boolean().optional() });
export const createTripSchema = z.object({ routeId: z.uuid().nullable().optional(), originLocationId: z.uuid().nullable().optional(), destinationLocationId: z.uuid().nullable().optional(), vehicleId: z.uuid(), driverId: z.uuid(), scheduledDepartureAt: datetime, scheduledArrivalAt: datetime, operationalNotes: text(2000) }).refine((v) => new Date(v.scheduledArrivalAt) > new Date(v.scheduledDepartureAt), { path: ['scheduledArrivalAt'], message: 'Arrival must follow departure' }).refine((v) => v.routeId ? !v.originLocationId && !v.destinationLocationId : Boolean(v.originLocationId && v.destinationLocationId && v.originLocationId !== v.destinationLocationId), { path: ['routeId'], message: 'Choose a route or distinct direct endpoints' });
export const updateTripStatusSchema = z.object({ status: z.enum(tripStatuses), operationalNotes: z.string().trim().max(2000).nullable().optional() });
export const createAllocationSchema = z.object({ requestId: z.uuid(), tripId: z.uuid(), pickupStopId: z.uuid().nullable().optional(), dropStopId: z.uuid().nullable().optional() });
export const updateAllocationSchema = z.object({ status: z.enum(allocationStatuses) });
export const directorySchema = z.object({ q: z.string().trim().max(120).optional(), page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(25), status: z.string().max(32).optional(), date: z.iso.date().optional(), isActive: z.enum(['true', 'false']).transform((v) => v === 'true').optional() });

export type CreateTransportLocation = z.infer<typeof createTransportLocationSchema>;
export type UpdateTransportLocation = z.infer<typeof updateTransportLocationSchema>;
export type CreateTransportRequest = z.infer<typeof createRequestSchema>;
export type UpdateTransportRequest = z.infer<typeof updateRequestSchema>;
export type CreateTransportRoute = z.infer<typeof createTransportRouteSchema>;
export type CreateTransportTrip = z.infer<typeof createTripSchema>;
export type CreateTransportAllocation = z.infer<typeof createAllocationSchema>;
export type DirectoryQuery = z.infer<typeof directorySchema>;
