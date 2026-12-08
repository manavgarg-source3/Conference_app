import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { assertPermissions, type AuthorizationContext } from '../authorization/authorization.service.js';
import type { CreateBuilding, CreateFacility, CreateFloor, CreateRoom, CreateVenue, DirectoryQuery, UpdateBuilding, UpdateFacility, UpdateFloor, UpdateRoom, UpdateVenue } from './location-validation.js';

type LocationDb = PrismaClient | Prisma.TransactionClient;
type LocationKind = 'venue' | 'building' | 'room' | 'facility';
const missing = (kind: LocationKind) => new AppError(`${kind[0]!.toUpperCase()}${kind.slice(1)} was not found.`, 404, `${kind.toUpperCase()}_NOT_FOUND`);

function conflictFor(error: unknown, code: string, message: string): never {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
    throw new AppError(message, 409, code, { cause: error });
  }
  throw error;
}

function pagination(page: number, limit: number, total: number) {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

export class LocationService {
  constructor(private readonly db: PrismaClient) {}

  private assertRead(context: AuthorizationContext, kind: LocationKind) {
    assertPermissions(context, [`${kind}.read`]);
  }

  private assertManage(context: AuthorizationContext, kind: LocationKind) {
    assertPermissions(context, [`${kind}.manage`]);
  }

  private async audit(tx: Prisma.TransactionClient, context: AuthorizationContext, action: string, entityType: string, entityId: string, metadata: Prisma.InputJsonObject) {
    await tx.auditLog.create({ data: { organizationId: context.organizationId, conferenceEditionId: context.conferenceEditionId,
      actorUserId: context.userId, action: `location.${action}`, entityType, entityId, metadata } });
  }

  async listVenues(context: AuthorizationContext, query: DirectoryQuery) {
    this.assertRead(context, 'venue');
    const where: Prisma.VenueWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.q ? { OR: [
        { name: { contains: query.q, mode: 'insensitive' } }, { venueCode: { contains: query.q, mode: 'insensitive' } },
        { address: { contains: query.q, mode: 'insensitive' } }, { city: { contains: query.q, mode: 'insensitive' } },
      ] } : {}),
    };
    const [items, total] = await Promise.all([
      this.db.venue.findMany({ where, orderBy: [{ name: 'asc' }, { id: 'asc' }], skip: (query.page - 1) * query.limit, take: query.limit,
        include: { _count: { select: { buildings: true, rooms: true } } } }),
      this.db.venue.count({ where }),
    ]);
    return { items, pagination: pagination(query.page, query.limit, total) };
  }

  async getVenue(context: AuthorizationContext, id: string) {
    this.assertRead(context, 'venue');
    const venue = await this.db.venue.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId }, include: {
      buildings: { orderBy: { name: 'asc' }, include: { rooms: { orderBy: { floorNumber: 'asc' } , include: { _count: { select: { sessions: true } } } } } },
      rooms: { where: { buildingId: null }, orderBy: { floorNumber: 'asc' }, include: { _count: { select: { sessions: true } } } },
      facilities: { where: { isActive: true }, orderBy: { name: 'asc' } }, _count: { select: { buildings: true, rooms: true } },
    } });
    if (!venue) throw missing('venue');
    return venue;
  }

  async createVenue(context: AuthorizationContext, input: CreateVenue) {
    this.assertManage(context, 'venue');
    try {
      return await this.db.$transaction(async (tx) => {
        const venue = await tx.venue.create({ data: { conferenceEditionId: context.conferenceEditionId, ...input } as Prisma.VenueUncheckedCreateInput });
        await this.audit(tx, context, 'venue.create', 'Venue', venue.id, { name: venue.name, venueCode: venue.venueCode ?? '' });
        return venue;
      });
    } catch (error) { conflictFor(error, 'VENUE_CODE_CONFLICT', 'A venue with this code or name already exists in this conference.'); }
  }

  async updateVenue(context: AuthorizationContext, id: string, input: UpdateVenue) {
    this.assertManage(context, 'venue');
    try {
      return await this.db.$transaction(async (tx) => {
        const current = await tx.venue.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId } });
        if (!current) throw missing('venue');
        const venue = await tx.venue.update({ where: { id }, data: input as Prisma.VenueUncheckedUpdateInput });
        await this.audit(tx, context, 'venue.update', 'Venue', id, { changes: input as Prisma.InputJsonObject });
        return venue;
      });
    } catch (error) { conflictFor(error, 'VENUE_CODE_CONFLICT', 'A venue with this code or name already exists in this conference.'); }
  }

  async listBuildings(context: AuthorizationContext, query: DirectoryQuery) {
    this.assertRead(context, 'building');
    const where: Prisma.BuildingWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      ...(query.venueId ? { venueId: query.venueId } : {}),
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.q ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { buildingCode: { contains: query.q, mode: 'insensitive' } }, { venue: { name: { contains: query.q, mode: 'insensitive' } } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.db.building.findMany({ where, orderBy: [{ venue: { name: 'asc' } }, { name: 'asc' }], skip: (query.page - 1) * query.limit, take: query.limit,
        include: { venue: { select: { id: true, name: true, venueCode: true } }, _count: { select: { rooms: true } } } }),
      this.db.building.count({ where }),
    ]);
    return { items, pagination: pagination(query.page, query.limit, total) };
  }

  async getBuilding(context: AuthorizationContext, id: string) {
    this.assertRead(context, 'building');
    const building = await this.db.building.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId }, include: {
      venue: { select: { id: true, name: true, venueCode: true } },
      rooms: { orderBy: { floorNumber: 'asc' }, include: { _count: { select: { sessions: true } } } },
      facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
    } });
    if (!building) throw missing('building');
    return building;
  }

  async createBuilding(context: AuthorizationContext, venueId: string, input: CreateBuilding) {
    this.assertManage(context, 'building');
    try {
      return await this.db.$transaction(async (tx) => {
        const venue = await tx.venue.findFirst({ where: { id: venueId, conferenceEditionId: context.conferenceEditionId, isActive: true }, select: { id: true } });
        if (!venue) throw missing('venue');
        const building = await tx.building.create({ data: { conferenceEditionId: context.conferenceEditionId, venueId, ...input } as Prisma.BuildingUncheckedCreateInput });
        await this.audit(tx, context, 'building.create', 'Building', building.id, { venueId, name: building.name, buildingCode: building.buildingCode });
        return building;
      });
    } catch (error) { conflictFor(error, 'BUILDING_CODE_CONFLICT', 'This building code already exists at the selected venue.'); }
  }

  async updateBuilding(context: AuthorizationContext, id: string, input: UpdateBuilding) {
    this.assertManage(context, 'building');
    try {
      return await this.db.$transaction(async (tx) => {
        const current = await tx.building.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId } });
        if (!current) throw missing('building');
        const building = await tx.building.update({ where: { id }, data: input as Prisma.BuildingUncheckedUpdateInput });
        await this.audit(tx, context, 'building.update', 'Building', id, { changes: input as Prisma.InputJsonObject });
        return building;
      });
    } catch (error) { conflictFor(error, 'BUILDING_CODE_CONFLICT', 'This building code already exists at the selected venue.'); }
  }

  async listRooms(context: AuthorizationContext, query: DirectoryQuery) {
    this.assertRead(context, 'room');
    const where: Prisma.RoomWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      ...(query.venueId ? { venueId: query.venueId } : {}), ...(query.buildingId ? { buildingId: query.buildingId } : {}),
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.q ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { roomCode: { contains: query.q, mode: 'insensitive' } }, { venue: { name: { contains: query.q, mode: 'insensitive' } } }, { building: { is: { name: { contains: query.q, mode: 'insensitive' } } } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.db.room.findMany({ where, orderBy: [{ venue: { name: 'asc' } }, { floorNumber: 'asc' }, { name: 'asc' }], skip: (query.page - 1) * query.limit, take: query.limit,
        include: { venue: { select: { id: true, name: true, venueCode: true } }, building: { select: { id: true, name: true, buildingCode: true } }, _count: { select: { sessions: true } } } }),
      this.db.room.count({ where }),
    ]);
    return { items, pagination: pagination(query.page, query.limit, total) };
  }

  async getRoom(context: AuthorizationContext, id: string) {
    this.assertRead(context, 'room');
    const room = await this.db.room.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId }, include: {
      venue: { select: { id: true, name: true, venueCode: true, mapUrl: true, address: true } },
      building: { select: { id: true, name: true, buildingCode: true, numberOfFloors: true } },
      sessions: { select: { id: true, title: true, status: true, sessionDate: true, startTime: true, endTime: true, timezone: true }, orderBy: { startTime: 'asc' } },
      facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
    } });
    if (!room) throw missing('room');
    return room;
  }

  private async assertRoomParents(db: LocationDb, editionId: string, venueId: string, buildingId: string | null | undefined, requireActive: boolean) {
    const venue = await db.venue.findFirst({ where: { id: venueId, conferenceEditionId: editionId, ...(requireActive ? { isActive: true } : {}) }, select: { id: true } });
    if (!venue) throw missing('venue');
    if (buildingId) {
      const building = await db.building.findFirst({ where: { id: buildingId, venueId, conferenceEditionId: editionId, ...(requireActive ? { isActive: true } : {}) }, select: { id: true } });
      if (!building) throw new AppError('Choose a building that belongs to this active venue and conference.', 400, 'INVALID_BUILDING_SCOPE');
    }
  }

  async createRoom(context: AuthorizationContext, venueId: string, input: CreateRoom) {
    this.assertManage(context, 'room');
    try {
      return await this.db.$transaction(async (tx) => {
        await this.assertRoomParents(tx, context.conferenceEditionId, venueId, input.buildingId, true);
        const room = await tx.room.create({ data: { conferenceEditionId: context.conferenceEditionId, venueId,
          buildingId: input.buildingId ?? null, buildingVenueId: input.buildingId ? venueId : null,
          buildingEditionId: input.buildingId ? context.conferenceEditionId : null,
          floorId: input.floorId ?? null,
          name: input.name, roomCode: input.roomCode, capacity: input.capacity ?? null, floorNumber: input.floorNumber ?? null,
          indoorX: input.indoorX ?? null, indoorY: input.indoorY ?? null,
          latitude: input.latitude ?? null, longitude: input.longitude ?? null,
          roomType: input.roomType, description: input.description ?? null, seatingArrangement: input.seatingArrangement ?? null,
          avEquipment: input.avEquipment, accessibilityInfo: input.accessibilityInfo ?? null, directions: input.directions ?? null, isActive: input.isActive } });
        await this.audit(tx, context, 'room.create', 'Room', room.id, { venueId, buildingId: room.buildingId, roomCode: room.roomCode });
        return room;
      });
    } catch (error) { conflictFor(error, 'ROOM_CODE_CONFLICT', 'This room code already exists at the selected venue.'); }
  }

  async updateRoom(context: AuthorizationContext, id: string, input: UpdateRoom) {
    this.assertManage(context, 'room');
    try {
      return await this.db.$transaction(async (tx) => {
        const current = await tx.room.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId } });
        if (!current) throw missing('room');
        const buildingId = input.buildingId === undefined ? current.buildingId : input.buildingId;
        await this.assertRoomParents(tx, context.conferenceEditionId, current.venueId, buildingId, input.isActive !== false);
        const room = await tx.room.update({ where: { id }, data: {
          ...(input.name !== undefined ? { name: input.name } : {}), ...(input.roomCode !== undefined ? { roomCode: input.roomCode } : {}),
          ...(input.capacity !== undefined ? { capacity: input.capacity } : {}), ...(input.floorNumber !== undefined ? { floorNumber: input.floorNumber } : {}),
          ...(input.indoorX !== undefined ? { indoorX: input.indoorX } : {}), ...(input.indoorY !== undefined ? { indoorY: input.indoorY } : {}),
          ...(input.latitude !== undefined ? { latitude: input.latitude } : {}), ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
          ...(input.floorId !== undefined ? { floorId: input.floorId } : {}),
          ...(input.roomType !== undefined ? { roomType: input.roomType } : {}), ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.seatingArrangement !== undefined ? { seatingArrangement: input.seatingArrangement } : {}), ...(input.avEquipment !== undefined ? { avEquipment: input.avEquipment } : {}),
          ...(input.accessibilityInfo !== undefined ? { accessibilityInfo: input.accessibilityInfo } : {}), ...(input.directions !== undefined ? { directions: input.directions } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.buildingId !== undefined ? { buildingId: input.buildingId, buildingVenueId: input.buildingId ? current.venueId : null, buildingEditionId: input.buildingId ? context.conferenceEditionId : null } : {}),
        } });
        await this.audit(tx, context, 'room.update', 'Room', id, { changes: input as Prisma.InputJsonObject });
        return room;
      });
    } catch (error) { conflictFor(error, 'ROOM_CODE_CONFLICT', 'This room code already exists at the selected venue.'); }
  }

  async listFloors(context: AuthorizationContext, buildingId: string) {
    this.assertRead(context, 'building');
    return this.db.floor.findMany({
      where: { buildingId, conferenceEditionId: context.conferenceEditionId },
      orderBy: { floorNumber: 'asc' },
      include: { rooms: { where: { isActive: true }, orderBy: { name: 'asc' } } },
    });
  }

  async createFloor(context: AuthorizationContext, buildingId: string, input: CreateFloor) {
    this.assertManage(context, 'building');
    try {
      return await this.db.$transaction(async (tx) => {
        const building = await tx.building.findFirst({
          where: { id: buildingId, conferenceEditionId: context.conferenceEditionId, isActive: true },
          select: { id: true },
        });
        if (!building) throw missing('building');
        const floor = await tx.floor.create({
          data: {
            conferenceEditionId: context.conferenceEditionId,
            buildingId,
            floorNumber: input.floorNumber,
            name: input.name,
            floorPlanUrl: input.floorPlanUrl ?? null,
            floorPlanWidth: input.floorPlanWidth ?? null,
            floorPlanHeight: input.floorPlanHeight ?? null,
            isActive: input.isActive ?? true,
          },
        });
        await this.audit(tx, context, 'floor.create', 'Floor', floor.id, { buildingId, floorNumber: floor.floorNumber, name: floor.name });
        return floor;
      });
    } catch (error) {
      conflictFor(error, 'FLOOR_NUMBER_CONFLICT', 'A floor with this number already exists in this building.');
    }
  }

  async getFloor(context: AuthorizationContext, id: string) {
    this.assertRead(context, 'building');
    const floor = await this.db.floor.findFirst({
      where: { id, conferenceEditionId: context.conferenceEditionId },
      include: { rooms: { where: { isActive: true }, orderBy: { name: 'asc' } } },
    });
    if (!floor) throw missing('building');
    return floor;
  }

  async updateFloor(context: AuthorizationContext, id: string, input: UpdateFloor) {
    this.assertManage(context, 'building');
    try {
      return await this.db.$transaction(async (tx) => {
        const current = await tx.floor.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId } });
        if (!current) throw missing('building');
        const floor = await tx.floor.update({
          where: { id },
          data: {
            ...(input.floorNumber !== undefined ? { floorNumber: input.floorNumber } : {}),
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.floorPlanUrl !== undefined ? { floorPlanUrl: input.floorPlanUrl } : {}),
            ...(input.floorPlanWidth !== undefined ? { floorPlanWidth: input.floorPlanWidth } : {}),
            ...(input.floorPlanHeight !== undefined ? { floorPlanHeight: input.floorPlanHeight } : {}),
            ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          },
        });
        await this.audit(tx, context, 'floor.update', 'Floor', id, { changes: input as Prisma.InputJsonObject });
        return floor;
      });
    } catch (error) {
      conflictFor(error, 'FLOOR_NUMBER_CONFLICT', 'A floor with this number already exists in this building.');
    }
  }

  async deleteFloor(context: AuthorizationContext, id: string) {
    this.assertManage(context, 'building');
    return this.db.$transaction(async (tx) => {
      const current = await tx.floor.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId } });
      if (!current) throw missing('building');
      await tx.floor.delete({ where: { id } });
      await this.audit(tx, context, 'floor.delete', 'Floor', id, { name: current.name });
      return { success: true };
    });
  }

  private async facilityScope(tx: Prisma.TransactionClient, context: AuthorizationContext, locationType: NonNullable<CreateFacility['locationType']>, locationId: string | null | undefined) {
    if (locationType === 'EDITION') return { venueId: null, venueEditionId: null, buildingId: null, buildingEditionId: null, roomId: null, roomEditionId: null };
    if (!locationId) throw new AppError('Location ID is required for this facility scope.', 400, 'LOCATION_REQUIRED');
    if (locationType === 'VENUE') {
      const exists = await tx.venue.findFirst({ where: { id: locationId, conferenceEditionId: context.conferenceEditionId }, select: { id: true } });
      if (!exists) throw missing('venue');
      return { venueId: locationId, venueEditionId: context.conferenceEditionId, buildingId: null, buildingEditionId: null, roomId: null, roomEditionId: null };
    }
    if (locationType === 'BUILDING') {
      const exists = await tx.building.findFirst({ where: { id: locationId, conferenceEditionId: context.conferenceEditionId }, select: { id: true } });
      if (!exists) throw missing('building');
      return { venueId: null, venueEditionId: null, buildingId: locationId, buildingEditionId: context.conferenceEditionId, roomId: null, roomEditionId: null };
    }
    const exists = await tx.room.findFirst({ where: { id: locationId, conferenceEditionId: context.conferenceEditionId }, select: { id: true } });
    if (!exists) throw missing('room');
    return { venueId: null, venueEditionId: null, buildingId: null, buildingEditionId: null, roomId: locationId, roomEditionId: context.conferenceEditionId };
  }

  private facilityLocation(facility: { venueId: string | null; buildingId: string | null; roomId: string | null }) {
    if (facility.venueId) return { locationType: 'VENUE' as const, locationId: facility.venueId };
    if (facility.buildingId) return { locationType: 'BUILDING' as const, locationId: facility.buildingId };
    if (facility.roomId) return { locationType: 'ROOM' as const, locationId: facility.roomId };
    return { locationType: 'EDITION' as const, locationId: null };
  }

  async listFacilities(context: AuthorizationContext, query: DirectoryQuery) {
    this.assertRead(context, 'facility');
    const where: Prisma.FacilityWhereInput = {
      conferenceEditionId: context.conferenceEditionId,
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.venueId ? { venueId: query.venueId } : {}), ...(query.buildingId ? { buildingId: query.buildingId } : {}), ...(query.roomId ? { roomId: query.roomId } : {}),
      ...(query.q ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { description: { contains: query.q, mode: 'insensitive' } }, { details: { contains: query.q, mode: 'insensitive' } }] } : {}),
    };
    const [items, total] = await Promise.all([
      this.db.facility.findMany({ where, orderBy: [{ facilityType: 'asc' }, { name: 'asc' }], skip: (query.page - 1) * query.limit, take: query.limit,
        include: { venue: { select: { id: true, name: true } }, building: { select: { id: true, name: true } }, room: { select: { id: true, name: true, roomCode: true } } } }),
      this.db.facility.count({ where }),
    ]);
    return { items: items.map((item) => ({ ...item, ...this.facilityLocation(item) })), pagination: pagination(query.page, query.limit, total) };
  }

  async getFacility(context: AuthorizationContext, id: string) {
    this.assertRead(context, 'facility');
    const item = await this.db.facility.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId }, include: {
      venue: { select: { id: true, name: true } }, building: { select: { id: true, name: true } }, room: { select: { id: true, name: true, roomCode: true } },
    } });
    if (!item) throw missing('facility');
    return { ...item, ...this.facilityLocation(item) };
  }

  async createFacility(context: AuthorizationContext, input: CreateFacility) {
    this.assertManage(context, 'facility');
    return this.db.$transaction(async (tx) => {
      const location = await this.facilityScope(tx, context, input.locationType, input.locationId);
      const facility = await tx.facility.create({ data: { conferenceEditionId: context.conferenceEditionId,
        facilityType: input.facilityType, name: input.name, description: input.description ?? null, details: input.details ?? null,
        directions: input.directions ?? null, isActive: input.isActive, ...location } });
      await this.audit(tx, context, 'facility.create', 'Facility', facility.id, { name: facility.name, facilityType: facility.facilityType, ...input.locationType === 'EDITION' ? {} : { locationType: input.locationType, locationId: input.locationId! } });
      return { ...facility, locationType: input.locationType, locationId: input.locationId ?? null };
    });
  }

  async updateFacility(context: AuthorizationContext, id: string, input: UpdateFacility) {
    this.assertManage(context, 'facility');
    return this.db.$transaction(async (tx) => {
      const current = await tx.facility.findFirst({ where: { id, conferenceEditionId: context.conferenceEditionId } });
      if (!current) throw missing('facility');
      let location: Awaited<ReturnType<LocationService['facilityScope']>> | undefined;
      if (input.locationType !== undefined || input.locationId !== undefined) {
        const existing = this.facilityLocation(current);
        const locationType = input.locationType ?? existing.locationType;
        const locationId = input.locationId === undefined ? existing.locationId : input.locationId;
        location = await this.facilityScope(tx, context, locationType, locationId);
      }
      const facility = await tx.facility.update({ where: { id }, data: {
        ...(input.facilityType !== undefined ? { facilityType: input.facilityType } : {}), ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}), ...(input.details !== undefined ? { details: input.details } : {}),
        ...(input.directions !== undefined ? { directions: input.directions } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}), ...(location ?? {}),
      } });
      await this.audit(tx, context, 'facility.update', 'Facility', id, { changes: input as Prisma.InputJsonObject });
      return { ...facility, ...this.facilityLocation(facility) };
    });
  }

  async deactivateFacility(context: AuthorizationContext, id: string) {
    this.assertManage(context, 'facility');
    return this.updateFacility(context, id, { isActive: false });
  }

  async hierarchy(context: AuthorizationContext) {
    this.assertRead(context, 'venue');
    return this.db.venue.findMany({ where: { conferenceEditionId: context.conferenceEditionId }, orderBy: { name: 'asc' }, include: {
      buildings: {
        orderBy: { name: 'asc' },
        include: {
          floors: {
            orderBy: { floorNumber: 'asc' },
          },
          rooms: {
            orderBy: [{ floorNumber: 'asc' }, { name: 'asc' }],
            include: {
              floor: true,
              facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
              _count: { select: { sessions: true } },
            },
          },
          facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
        },
      },
      rooms: {
        where: { buildingId: null }, orderBy: [{ floorNumber: 'asc' }, { name: 'asc' }],
        include: {
          floor: true,
          facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
          _count: { select: { sessions: true } },
        },
      },
      facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
    } });
  }

  async getParticipantHierarchy(editionId: string) {
    return this.db.venue.findMany({
      where: { conferenceEditionId: editionId, isActive: true },
      orderBy: { name: 'asc' },
      include: {
        buildings: {
          where: { isActive: true },
          orderBy: { name: 'asc' },
          include: {
            floors: {
              where: { isActive: true },
              orderBy: { floorNumber: 'asc' },
            },
            rooms: {
              where: { isActive: true },
              orderBy: [{ floorNumber: 'asc' }, { name: 'asc' }],
              include: {
                floor: true,
                facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
                _count: { select: { sessions: true } },
              },
            },
            facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
          },
        },
        rooms: {
          where: { buildingId: null, isActive: true },
          orderBy: [{ floorNumber: 'asc' }, { name: 'asc' }],
          include: {
            floor: true,
            facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
            _count: { select: { sessions: true } },
          },
        },
        facilities: { where: { isActive: true }, orderBy: { name: 'asc' } },
      },
    });
  }
}
