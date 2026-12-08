import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { assertPermissions, type AuthorizationContext } from '../authorization/authorization.service.js';
import type { CreateTransportAllocation, CreateTransportLocation, CreateTransportRequest, CreateTransportRoute, CreateTransportTrip, DirectoryQuery, UpdateTransportLocation, UpdateTransportRequest, UpdateTransportRoute } from './transport-validation.js';
import { conferenceDayRange } from './transport-time.js';

const notFound = () => new AppError('Transport record was not found in this conference.', 404, 'TRANSPORT_NOT_FOUND');
const forbidden = () => new AppError('You are not authorized for this transport operation.', 403, 'FORBIDDEN');
const conflict = (code: string, message: string) => new AppError(message, 409, code);
const activeAllocation = { not: 'CANCELLED' as const };
const tripActive: NonNullable<Prisma.TransportTripWhereInput['status']> = { in: ['SCHEDULED', 'BOARDING', 'IN_PROGRESS', 'DELAYED'] };

export class TransportService {
  constructor(private readonly db: PrismaClient) {}
  private require(ctx: AuthorizationContext, permission: string) { assertPermissions(ctx, [permission]); }
  private async audit(tx: Prisma.TransactionClient, ctx: AuthorizationContext, action: string, entity: string, id: string, metadata: Prisma.InputJsonObject = {}) {
    await tx.auditLog.create({ data: { organizationId: ctx.organizationId, conferenceEditionId: ctx.conferenceEditionId, actorUserId: ctx.userId, action: `transport.${action}`, entityType: entity, entityId: id, metadata } });
  }
  private page(page: number, limit: number, total: number) { return { page, limit, total, totalPages: Math.ceil(total / limit) }; }
  private query(query: DirectoryQuery) { return { skip: (query.page - 1) * query.limit, take: query.limit }; }
  private async dayRange(ctx: AuthorizationContext, date?: string) {
    if (!date) return undefined;
    const edition = await this.db.conferenceEdition.findUnique({ where: { id: ctx.conferenceEditionId }, select: { timezone: true } });
    return conferenceDayRange(date, edition?.timezone ?? 'UTC');
  }

  async dashboard(ctx: AuthorizationContext) {
    this.require(ctx, 'transport.read');
    const e = ctx.conferenceEditionId;
    const [requestGroups, tripGroups, allocationGroups, vehicles, occupied] = await Promise.all([
      this.db.transportRequest.groupBy({ by: ['status'], where: { conferenceEditionId: e }, _count: { _all: true } }),
      this.db.transportTrip.groupBy({ by: ['status'], where: { conferenceEditionId: e }, _count: { _all: true } }),
      this.db.transportAllocation.count({ where: { conferenceEditionId: e, status: { in: ['ALLOCATED', 'CONFIRMED', 'BOARDED'] } } }),
      this.db.transportVehicle.findMany({ where: { conferenceEditionId: e, isActive: true }, select: { id: true, capacity: true } }),
      this.db.transportAllocation.findMany({ where: { conferenceEditionId: e, status: { in: ['ALLOCATED', 'CONFIRMED', 'BOARDED'] }, trip: { status: tripActive } }, select: { trip: { select: { vehicleId: true } }, request: { select: { passengerCount: true } } } }),
    ]);
    const req = Object.fromEntries(requestGroups.map((g) => [g.status, g._count._all]));
    const trips = Object.fromEntries(tripGroups.map((g) => [g.status, g._count._all]));
    const totalSeats = vehicles.reduce((sum, v) => sum + v.capacity, 0);
    const occupiedSeats = occupied.reduce((sum, a) => sum + (a.request.passengerCount ?? 0), 0);
    return { requests: { total: Object.values(req).reduce((a, b) => a + b, 0), pending: req.REQUESTED ?? 0, approved: req.APPROVED ?? 0 }, allocatedPassengers: occupiedSeats, trips: { scheduled: trips.SCHEDULED ?? 0, active: (trips.BOARDING ?? 0) + (trips.IN_PROGRESS ?? 0) + (trips.DELAYED ?? 0), completed: trips.COMPLETED ?? 0, cancelled: trips.CANCELLED ?? 0 }, vehicleUtilization: totalSeats ? Math.round(occupiedSeats / totalSeats * 100) : 0, activeVehicles: vehicles.length };
  }

  async listLocations(ctx: AuthorizationContext, query: DirectoryQuery) {
    this.require(ctx, 'transport.read'); const where: Prisma.TransportLocationWhereInput = { conferenceEditionId: ctx.conferenceEditionId, ...(query.isActive === undefined ? {} : { isActive: query.isActive }), ...(query.q ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { city: { contains: query.q, mode: 'insensitive' } }] } : {}) };
    const [items, total] = await Promise.all([this.db.transportLocation.findMany({ where, include: { venue: { select: { id: true, name: true, address: true, city: true, mapUrl: true } } }, orderBy: [{ name: 'asc' }, { id: 'asc' }], ...this.query(query) }), this.db.transportLocation.count({ where })]);
    return { items, pagination: this.page(query.page, query.limit, total) };
  }
  async createLocation(ctx: AuthorizationContext, input: CreateTransportLocation) {
    this.require(ctx, 'transport.route.manage');
    if (input.locationType === 'VENUE') {
      const venue = await this.db.venue.findFirst({ where: { id: input.venueId!, conferenceEditionId: ctx.conferenceEditionId, isActive: true } });
      if (!venue) throw notFound();
    }
    return this.db.$transaction(async (tx) => {
      const item = await tx.transportLocation.create({ data: { conferenceEditionId: ctx.conferenceEditionId, ...input } as Prisma.TransportLocationUncheckedCreateInput });
      await this.audit(tx, ctx, 'location.create', 'TransportLocation', item.id, { locationType: item.locationType, name: item.name }); return item;
    });
  }
  async updateLocation(ctx: AuthorizationContext, id: string, input: UpdateTransportLocation) {
    this.require(ctx, 'transport.route.manage');
    return this.db.$transaction(async (tx) => {
      const old = await tx.transportLocation.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId } }); if (!old) throw notFound();
      const type = input.locationType ?? old.locationType; const venueId = input.venueId === undefined ? old.venueId : input.venueId;
      if (type === 'VENUE') { if (!venueId || !await tx.venue.findFirst({ where: { id: venueId, conferenceEditionId: ctx.conferenceEditionId } })) throw notFound(); }
      else if (venueId) throw new AppError('Only venue locations may reference a venue.', 400, 'INVALID_VENUE_REFERENCE');
      const data: Prisma.TransportLocationUncheckedUpdateInput = {
        ...(input.name !== undefined ? { name: input.name } : {}), ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}), ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
        ...(input.longitude !== undefined ? { longitude: input.longitude } : {}), ...(input.mapUrl !== undefined ? { mapUrl: input.mapUrl } : {}),
        ...(input.pickupInstructions !== undefined ? { pickupInstructions: input.pickupInstructions } : {}),
        ...(input.contactName !== undefined ? { contactName: input.contactName } : {}), ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}), venueId, locationType: type,
      };
      const item = await tx.transportLocation.update({ where: { id }, data });
      await this.audit(tx, ctx, 'location.update', 'TransportLocation', id, { changes: input as Prisma.InputJsonObject }); return item;
    });
  }

  async listRequests(ctx: AuthorizationContext, query: DirectoryQuery, own = false) {
    if (own) this.require(ctx, 'transport.request.create'); else this.require(ctx, 'transport.request.manage');
    const day = await this.dayRange(ctx, query.date);
    const where: Prisma.TransportRequestWhereInput = { conferenceEditionId: ctx.conferenceEditionId, ...(own ? { membershipId: ctx.membershipId } : {}), ...(query.status ? { status: query.status as never } : {}), ...(day ? { requestedPickupAt: day } : {}), ...(query.q ? { OR: [{ membership: { registrationId: { contains: query.q, mode: 'insensitive' } } }, { membership: { user: { name: { contains: query.q, mode: 'insensitive' } } } }] } : {}) };
    const [items, total] = await Promise.all([this.db.transportRequest.findMany({ where, include: { pickupLocation: { select: { id: true, name: true, locationType: true } }, dropLocation: { select: { id: true, name: true, locationType: true } }, membership: { select: { registrationId: true, user: { select: { name: true } } }, }, allocations: { where: { status: activeAllocation }, select: { id: true, status: true, trip: { select: { id: true, scheduledDepartureAt: true, status: true } } } } }, orderBy: [{ requestedPickupAt: 'asc' }, { id: 'asc' }], ...this.query(query) }), this.db.transportRequest.count({ where })]);
    return { items, pagination: this.page(query.page, query.limit, total) };
  }
  private async validateLocations(tx: Prisma.TransactionClient, editionId: string, pickupId: string, dropId: string) {
    if (pickupId === dropId) throw new AppError('Pickup and drop locations must differ.', 400, 'INVALID_REQUEST_LOCATIONS');
    const found = await tx.transportLocation.count({ where: { conferenceEditionId: editionId, isActive: true, id: { in: [pickupId, dropId] } } }); if (found !== 2) throw notFound();
  }
  async createRequest(ctx: AuthorizationContext, input: CreateTransportRequest & { membershipId?: string }, own = false) {
    if (own) this.require(ctx, 'transport.request.create'); else this.require(ctx, 'transport.request.manage');
    const membershipId = own ? ctx.membershipId : input.membershipId;
    if (!membershipId) throw new AppError('A participant membership is required.', 400, 'MEMBERSHIP_REQUIRED');
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ConferenceMembership" WHERE id = ${membershipId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid AND status = 'ACTIVE' FOR SHARE`;
      const member = await tx.conferenceMembership.findFirst({ where: { id: membershipId, conferenceEditionId: ctx.conferenceEditionId, status: 'ACTIVE', membershipType: 'PARTICIPANT' }, select: { id: true } }); if (!member) throw notFound();
      if (own && new Date(input.requestedPickupAt) <= new Date()) throw new AppError('Transport requests must be for a future pickup time.', 400, 'PICKUP_TIME_IN_PAST');
      await this.validateLocations(tx, ctx.conferenceEditionId, input.pickupLocationId, input.dropLocationId);
      const request = await tx.transportRequest.create({ data: { conferenceEditionId: ctx.conferenceEditionId, membershipId, pickupLocationId: input.pickupLocationId, dropLocationId: input.dropLocationId, direction: input.direction, requestedPickupAt: new Date(input.requestedPickupAt), requestedDropAt: input.requestedDropAt ? new Date(input.requestedDropAt) : null, passengerCount: input.passengerCount, baggageCount: input.baggageCount ?? null, specialRequirements: input.specialRequirements ?? null } });
      await this.audit(tx, ctx, 'request.create', 'TransportRequest', request.id, { membershipId, passengerCount: request.passengerCount }); return request;
    });
  }
  async updateRequest(ctx: AuthorizationContext, id: string, input: UpdateTransportRequest, own = false) {
    this.require(ctx, own ? 'transport.request.create' : 'transport.request.manage');
    return this.db.$transaction(async (tx) => {
      if (own) await tx.$queryRaw`SELECT id FROM "ConferenceMembership" WHERE id = ${ctx.membershipId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid AND status = 'ACTIVE' FOR SHARE`;
      if (own) await tx.$queryRaw`SELECT id FROM "TransportRequest" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid AND "membershipId" = ${ctx.membershipId}::uuid FOR UPDATE`;
      else await tx.$queryRaw`SELECT id FROM "TransportRequest" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
      const old = await tx.transportRequest.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId, ...(own ? { membershipId: ctx.membershipId } : {}) } });
      if (!old) throw notFound();
      if (own ? old.status !== 'REQUESTED' : !['REQUESTED', 'APPROVED'].includes(old.status)) throw conflict('REQUEST_NOT_EDITABLE', 'Only unallocated requested transports can be edited.');
      const pickupLocationId = input.pickupLocationId ?? old.pickupLocationId;
      const dropLocationId = input.dropLocationId ?? old.dropLocationId;
      await this.validateLocations(tx, ctx.conferenceEditionId, pickupLocationId, dropLocationId);
      const requestedPickupAt = input.requestedPickupAt ? new Date(input.requestedPickupAt) : old.requestedPickupAt;
      if (own && requestedPickupAt <= new Date()) throw new AppError('Transport requests must be for a future pickup time.', 400, 'PICKUP_TIME_IN_PAST');
      const requestedDropAt = input.requestedDropAt === undefined ? old.requestedDropAt : input.requestedDropAt ? new Date(input.requestedDropAt) : null;
      if (requestedDropAt && requestedDropAt < requestedPickupAt) throw new AppError('Drop time must follow pickup time.', 400, 'INVALID_REQUEST_TIME');
      const updated = await tx.transportRequest.update({ where: { id }, data: { pickupLocationId, dropLocationId, requestedPickupAt, requestedDropAt, ...(input.direction !== undefined ? { direction: input.direction } : {}), ...(input.passengerCount !== undefined ? { passengerCount: input.passengerCount } : {}), ...(input.baggageCount !== undefined ? { baggageCount: input.baggageCount } : {}), ...(input.specialRequirements !== undefined ? { specialRequirements: input.specialRequirements } : {}) } });
      await this.audit(tx, ctx, 'request.update', 'TransportRequest', id, { changes: input as Prisma.InputJsonObject });
      return updated;
    });
  }
  async decideRequest(ctx: AuthorizationContext, id: string, status: 'APPROVED' | 'REJECTED' | 'CANCELLED', administrativeNotes?: string | null) {
    this.require(ctx, 'transport.request.manage');
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "TransportRequest" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
      const old = await tx.transportRequest.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId } }); if (!old) throw notFound();
      const allowed = old.status === 'REQUESTED' ? ['APPROVED', 'REJECTED', 'CANCELLED'] : old.status === 'APPROVED' ? ['CANCELLED'] : old.status === 'ALLOCATED' || old.status === 'CONFIRMED' ? ['CANCELLED'] : [];
      if (!allowed.includes(status)) throw conflict('INVALID_REQUEST_TRANSITION', `Cannot move ${old.status} to ${status}.`);
      const request = await tx.transportRequest.update({ where: { id }, data: { status, ...(administrativeNotes !== undefined ? { administrativeNotes } : {}) } });
      if (status === 'CANCELLED') {
        const allocations = await tx.transportAllocation.findMany({ where: { requestId: id, conferenceEditionId: ctx.conferenceEditionId, status: { not: 'CANCELLED' } }, select: { id: true, status: true } });
        await tx.transportAllocation.updateMany({ where: { id: { in: allocations.map((allocation) => allocation.id) } }, data: { status: 'CANCELLED' } });
        for (const allocation of allocations) await this.audit(tx, ctx, 'allocation.status', 'TransportAllocation', allocation.id, { from: allocation.status, to: 'CANCELLED', reason: 'REQUEST_CANCELLED' });
      }
      await this.audit(tx, ctx, 'request.status', 'TransportRequest', id, { from: old.status, to: status }); return request;
    });
  }
  async cancelOwnRequest(ctx: AuthorizationContext, id: string) {
    this.require(ctx, 'transport.request.create');
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ConferenceMembership" WHERE id = ${ctx.membershipId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid AND status = 'ACTIVE' FOR SHARE`;
      await tx.$queryRaw`SELECT id FROM "TransportRequest" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid AND "membershipId" = ${ctx.membershipId}::uuid FOR UPDATE`;
      const old = await tx.transportRequest.findFirst({ where: { id, membershipId: ctx.membershipId, conferenceEditionId: ctx.conferenceEditionId } }); if (!old) throw notFound();
      if (!['REQUESTED', 'APPROVED'].includes(old.status)) throw conflict('INVALID_REQUEST_TRANSITION', 'Only requested or approved requests may be cancelled by the participant.');
      const item = await tx.transportRequest.update({ where: { id }, data: { status: 'CANCELLED' } }); await this.audit(tx, ctx, 'request.cancel', 'TransportRequest', id, { from: old.status }); return item;
    });
  }

  async listRoutes(ctx: AuthorizationContext, query: DirectoryQuery) {
    this.require(ctx, 'transport.read'); const where: Prisma.TransportRouteWhereInput = { conferenceEditionId: ctx.conferenceEditionId, ...(query.isActive === undefined ? {} : { isActive: query.isActive }), ...(query.q ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { routeCode: { contains: query.q, mode: 'insensitive' } }] } : {}) };
    const [items, total] = await Promise.all([this.db.transportRoute.findMany({ where, include: { originLocation: true, destinationLocation: true, stops: { orderBy: { sequence: 'asc' }, include: { location: true } }, _count: { select: { trips: true } } }, orderBy: [{ name: 'asc' }, { id: 'asc' }], ...this.query(query) }), this.db.transportRoute.count({ where })]); return { items, pagination: this.page(query.page, query.limit, total) };
  }

  async getParticipantRoutes(editionId: string) {
    return this.db.transportRoute.findMany({
      where: { conferenceEditionId: editionId, isActive: true },
      include: {
        originLocation: true,
        destinationLocation: true,
        stops: {
          orderBy: { sequence: 'asc' },
          include: { location: true },
        },
      },
      orderBy: [{ name: 'asc' }, { routeCode: 'asc' }],
    });
  }
  async createRoute(ctx: AuthorizationContext, input: CreateTransportRoute) {
    this.require(ctx, 'transport.route.manage');
    try { return await this.db.$transaction(async (tx) => {
      const locs = await tx.transportLocation.count({ where: { conferenceEditionId: ctx.conferenceEditionId, isActive: true, id: { in: input.stops.map((s) => s.locationId) } } }); if (locs !== input.stops.length) throw notFound();
      const route = await tx.transportRoute.create({ data: { conferenceEditionId: ctx.conferenceEditionId, name: input.name, routeCode: input.routeCode, description: input.description ?? null, originLocationId: input.originLocationId, destinationLocationId: input.destinationLocationId, routePolyline: input.routePolyline ?? null, isActive: input.isActive, stops: { create: input.stops.map((s) => ({ location: { connect: { id_conferenceEditionId: { id: s.locationId, conferenceEditionId: ctx.conferenceEditionId } } }, sequence: s.sequence, arrivalMinuteOfDay: s.arrivalMinuteOfDay ?? null, departureMinuteOfDay: s.departureMinuteOfDay ?? null, allowPickup: s.allowPickup, allowDropoff: s.allowDropoff })) } }, include: { stops: { orderBy: { sequence: 'asc' } } } });
      await this.audit(tx, ctx, 'route.create', 'TransportRoute', route.id, { routeCode: route.routeCode, stops: route.stops.length }); return route;
    }); } catch (error) { if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') throw conflict('ROUTE_CODE_CONFLICT', 'Route code already exists in this conference.'); throw error; }
  }
  async updateRoute(ctx: AuthorizationContext, id: string, input: UpdateTransportRoute) {
    this.require(ctx, 'transport.route.manage');
    return this.db.$transaction(async (tx) => {
      const current = await tx.transportRoute.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId }, include: { stops: { orderBy: { sequence: 'asc' } }, _count: { select: { trips: true } } } }); if (!current) throw notFound();
      const stops = input.stops;
      if (current._count.trips && (stops || input.originLocationId || input.destinationLocationId)) throw conflict('ROUTE_IN_USE', 'Route stops and endpoints cannot change after a trip has used this route.');
      const originId = input.originLocationId ?? current.originLocationId;
      const destinationId = input.destinationLocationId ?? current.destinationLocationId;
      const effectiveStops = stops ?? current.stops;
      if (originId === destinationId || effectiveStops.length < 2 || effectiveStops.some((stop, index) => stop.sequence !== index + 1) || effectiveStops[0]?.locationId !== originId || effectiveStops.at(-1)?.locationId !== destinationId) throw new AppError('Route stops must be sequential and match the route endpoints.', 400, 'INVALID_ROUTE_STOPS');
      if (stops) { const count = await tx.transportLocation.count({ where: { conferenceEditionId: ctx.conferenceEditionId, isActive: true, id: { in: stops.map((s) => s.locationId) } } }); if (count !== stops.length) throw notFound(); }
      const route = await tx.transportRoute.update({ where: { id }, data: { ...(input.name !== undefined ? { name: input.name } : {}), ...(input.routeCode !== undefined ? { routeCode: input.routeCode } : {}), ...(input.description !== undefined ? { description: input.description } : {}), ...(input.originLocationId !== undefined ? { originLocationId: input.originLocationId } : {}), ...(input.destinationLocationId !== undefined ? { destinationLocationId: input.destinationLocationId } : {}), ...(input.routePolyline !== undefined ? { routePolyline: input.routePolyline } : {}), ...(input.isActive !== undefined ? { isActive: input.isActive } : {}), ...(stops ? { stops: { deleteMany: {}, create: stops.map((s) => ({ location: { connect: { id_conferenceEditionId: { id: s.locationId, conferenceEditionId: ctx.conferenceEditionId } } }, sequence: s.sequence, arrivalMinuteOfDay: s.arrivalMinuteOfDay ?? null, departureMinuteOfDay: s.departureMinuteOfDay ?? null, allowPickup: s.allowPickup, allowDropoff: s.allowDropoff })) } } : {}) }, include: { stops: { orderBy: { sequence: 'asc' } } } });
      await this.audit(tx, ctx, 'route.update', 'TransportRoute', id, { changes: { ...input, stops: input.stops?.length } as Prisma.InputJsonObject }); return route;
    });
  }

  async listVehicles(ctx: AuthorizationContext, query: DirectoryQuery) {
    this.require(ctx, 'transport.read'); const where: Prisma.TransportVehicleWhereInput = { conferenceEditionId: ctx.conferenceEditionId, ...(query.isActive === undefined ? {} : { isActive: query.isActive }), ...(query.q ? { OR: [{ registrationNumber: { contains: query.q, mode: 'insensitive' } }, { operatorName: { contains: query.q, mode: 'insensitive' } }] } : {}) };
    const [items,total]=await Promise.all([this.db.transportVehicle.findMany({where,orderBy:{registrationNumber:'asc'},...this.query(query)}),this.db.transportVehicle.count({where})]);return {items,pagination:this.page(query.page,query.limit,total)};
  }
  async saveVehicle(ctx: AuthorizationContext, input: Record<string, unknown>, id?: string) {
    this.require(ctx, 'transport.vehicle.manage');
    try {
      return await this.db.$transaction(async (tx) => {
        const vehicle = id ? await tx.transportVehicle.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId } }) : null;
        if (id && !vehicle) throw notFound();
        if (id && (typeof input.capacity === 'number' || input.isActive === false)) {
          await tx.$queryRaw`SELECT id FROM "TransportVehicle" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
          const allocated = await tx.transportAllocation.findMany({ where: { conferenceEditionId: ctx.conferenceEditionId, status: { in: ['ALLOCATED', 'CONFIRMED', 'BOARDED'] }, trip: { vehicleId: id, status: tripActive } }, select: { request: { select: { passengerCount: true } } } });
          const passengers = allocated.reduce((sum, allocation) => sum + allocation.request.passengerCount, 0);
          if (typeof input.capacity === 'number' && input.capacity < passengers) throw conflict('VEHICLE_CAPACITY_IN_USE', 'Capacity cannot be reduced below allocated passengers.');
          if (input.isActive === false && allocated.length) throw conflict('VEHICLE_ALLOCATIONS_ACTIVE', 'A vehicle with active passenger allocations cannot be deactivated.');
        }
        const result = id
          ? await tx.transportVehicle.update({ where: { id }, data: input as Prisma.TransportVehicleUncheckedUpdateInput })
          : await tx.transportVehicle.create({ data: { ...input, conferenceEditionId: ctx.conferenceEditionId } as Prisma.TransportVehicleUncheckedCreateInput });
        await this.audit(tx, ctx, id ? 'vehicle.update' : 'vehicle.create', 'TransportVehicle', result.id, {});
        return result;
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') throw conflict('VEHICLE_REGISTRATION_CONFLICT', 'Vehicle registration already exists in this conference.');
      throw error;
    }
  }
  async listDrivers(ctx: AuthorizationContext, query: DirectoryQuery) {
    this.require(ctx,'transport.driver.read');const where:Prisma.TransportDriverWhereInput={conferenceEditionId:ctx.conferenceEditionId,...(query.isActive===undefined?{}:{isActive:query.isActive}),...(query.q?{name:{contains:query.q,mode:'insensitive'}}:{})};const [items,total]=await Promise.all([this.db.transportDriver.findMany({where,orderBy:{name:'asc'},...this.query(query)}),this.db.transportDriver.count({where})]);return {items,pagination:this.page(query.page,query.limit,total)};
  }
  async saveDriver(ctx:AuthorizationContext,input:Record<string,unknown>,id?:string){this.require(ctx,'transport.driver.manage');return this.db.$transaction(async tx=>{if(id&&!await tx.transportDriver.findFirst({where:{id,conferenceEditionId:ctx.conferenceEditionId}}))throw notFound();if(id&&input.isActive===false){await tx.$queryRaw`SELECT id FROM "TransportDriver" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;const assigned=await tx.transportTrip.count({where:{conferenceEditionId:ctx.conferenceEditionId,driverId:id,status:tripActive}});if(assigned)throw conflict('DRIVER_TRIPS_ACTIVE','A driver with active trips cannot be deactivated.');}const result=id?await tx.transportDriver.update({where:{id},data:input as Prisma.TransportDriverUncheckedUpdateInput}):await tx.transportDriver.create({data:{...input,conferenceEditionId:ctx.conferenceEditionId} as Prisma.TransportDriverUncheckedCreateInput});await this.audit(tx,ctx,id?'driver.update':'driver.create','TransportDriver',result.id,{});return result;});}

  async listTrips(ctx:AuthorizationContext,query:DirectoryQuery,permission='transport.read'){this.require(ctx,permission);const day=await this.dayRange(ctx,query.date);const mayReadVehicle=ctx.permissionCodes.includes('transport.vehicle.read');const where:Prisma.TransportTripWhereInput={conferenceEditionId:ctx.conferenceEditionId,...(query.status?{status:query.status as never}:{}),...(day?{scheduledDepartureAt:day}:{}),...(query.q?{OR:[...(mayReadVehicle?[{vehicle:{registrationNumber:{contains:query.q,mode:'insensitive' as const}}}]:[]),{route:{name:{contains:query.q,mode:'insensitive' as const}}}]}:{})};const [items,total,edition]=await Promise.all([this.db.transportTrip.findMany({where,include:{route:{select:{id:true,name:true,routeCode:true}},originLocation:{select:{id:true,name:true}},destinationLocation:{select:{id:true,name:true}},vehicle:{select:{id:true,registrationNumber:true,vehicleType:true,capacity:true}},driver:{select:{id:true,name:true}},_count:{select:{allocations:true}}},orderBy:{scheduledDepartureAt:'asc'},...this.query(query)}),this.db.transportTrip.count({where}),this.db.conferenceEdition.findUnique({where:{id:ctx.conferenceEditionId},select:{timezone:true}})]);const mayReadDriver=ctx.permissionCodes.includes('transport.driver.read');return {items:items.map(item=>({...item,...(!mayReadVehicle?{vehicle:{id:'',registrationNumber:'Restricted',vehicleType:'',capacity:0}}:{}),...(!mayReadDriver?{driver:{id:'',name:'Restricted'}}:{})})),pagination:this.page(query.page,query.limit,total),timezone:edition?.timezone??'UTC'};}
  async createTrip(ctx:AuthorizationContext,input:CreateTransportTrip){
    this.require(ctx,'transport.trip.manage');const e=ctx.conferenceEditionId;const dep=new Date(input.scheduledDepartureAt),arr=new Date(input.scheduledArrivalAt);if(dep<=new Date())throw new AppError('Trips must be scheduled for a future departure.',400,'TRIP_IN_PAST');
    return this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "TransportVehicle" WHERE id = ${input.vehicleId}::uuid AND "conferenceEditionId" = ${e}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "TransportDriver" WHERE id = ${input.driverId}::uuid AND "conferenceEditionId" = ${e}::uuid FOR UPDATE`;
      const [vehicle,driver]=await Promise.all([tx.transportVehicle.findFirst({where:{id:input.vehicleId,conferenceEditionId:e,isActive:true}}),tx.transportDriver.findFirst({where:{id:input.driverId,conferenceEditionId:e,isActive:true}})]);if(!vehicle||!driver)throw notFound();
      if(input.routeId){if(!await tx.transportRoute.findFirst({where:{id:input.routeId,conferenceEditionId:e,isActive:true}}))throw notFound();}else{const ids=[input.originLocationId!,input.destinationLocationId!];const count=await tx.transportLocation.count({where:{id:{in:ids},conferenceEditionId:e,isActive:true}});if(count!==2)throw notFound();}
      const overlap=await tx.transportTrip.findFirst({where:{conferenceEditionId:e,status:tripActive,scheduledDepartureAt:{lt:arr},scheduledArrivalAt:{gt:dep},OR:[{vehicleId:input.vehicleId},{driverId:input.driverId}]},select:{id:true}});if(overlap)throw conflict('TRANSPORT_RESOURCE_OVERLAP','Vehicle or driver is already assigned to an overlapping trip.');
      const trip=await tx.transportTrip.create({data:{conferenceEditionId:e,routeId:input.routeId??null,originLocationId:input.originLocationId??null,destinationLocationId:input.destinationLocationId??null,vehicleId:input.vehicleId,driverId:input.driverId,scheduledDepartureAt:dep,scheduledArrivalAt:arr,operationalNotes:input.operationalNotes??null}});await this.audit(tx,ctx,'trip.create','TransportTrip',trip.id,{vehicleId:trip.vehicleId,driverId:trip.driverId});return trip;
    });
  }
  async updateTripStatus(ctx: AuthorizationContext, id: string, status: 'SCHEDULED' | 'BOARDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'DELAYED', notes?: string | null) {
    this.require(ctx, 'transport.operations.manage');
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "TransportTrip" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
      const old = await tx.transportTrip.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId } });
      if (!old) throw notFound();
      const transitions: Record<string, string[]> = { SCHEDULED: ['BOARDING', 'CANCELLED', 'DELAYED'], BOARDING: ['IN_PROGRESS', 'CANCELLED', 'DELAYED'], DELAYED: ['BOARDING', 'IN_PROGRESS', 'CANCELLED'], IN_PROGRESS: ['COMPLETED', 'DELAYED'], COMPLETED: [], CANCELLED: [] };
      if (!transitions[old.status]?.includes(status)) throw conflict('INVALID_TRIP_TRANSITION', `Cannot move trip from ${old.status} to ${status}.`);
      const now = new Date();
      const trip = await tx.transportTrip.update({ where: { id }, data: { status, ...(status === 'IN_PROGRESS' ? { actualDepartureAt: old.actualDepartureAt ?? now } : {}), ...(status === 'COMPLETED' ? { actualArrivalAt: now } : {}), ...(notes !== undefined ? { operationalNotes: notes } : {}) } });
      if (status === 'CANCELLED') {
        const active = await tx.transportAllocation.findMany({ where: { tripId: id, conferenceEditionId: ctx.conferenceEditionId, status: { not: 'CANCELLED' } }, select: { id: true, requestId: true, status: true } });
        await tx.transportAllocation.updateMany({ where: { id: { in: active.map((allocation) => allocation.id) } }, data: { status: 'CANCELLED' } });
        await tx.transportRequest.updateMany({ where: { id: { in: active.map((allocation) => allocation.requestId) }, status: { in: ['ALLOCATED', 'CONFIRMED'] } }, data: { status: 'APPROVED' } });
        for (const allocation of active) await this.audit(tx, ctx, 'allocation.status', 'TransportAllocation', allocation.id, { from: allocation.status, to: 'CANCELLED', reason: 'TRIP_CANCELLED' });
      }
      if (status === 'COMPLETED') {
        const missed = await tx.transportAllocation.findMany({ where: { tripId: id, conferenceEditionId: ctx.conferenceEditionId, status: { in: ['ALLOCATED', 'CONFIRMED'] } }, select: { id: true, status: true } });
        await tx.transportAllocation.updateMany({ where: { id: { in: missed.map((allocation) => allocation.id) } }, data: { status: 'NO_SHOW', noShowAt: now } });
        for (const allocation of missed) await this.audit(tx, ctx, 'allocation.status', 'TransportAllocation', allocation.id, { from: allocation.status, to: 'NO_SHOW', reason: 'TRIP_COMPLETED' });
        await tx.transportRequest.updateMany({ where: { conferenceEditionId: ctx.conferenceEditionId, status: { in: ['ALLOCATED', 'CONFIRMED'] }, allocations: { some: { tripId: id, status: { in: ['BOARDED', 'NO_SHOW'] } } } }, data: { status: 'COMPLETED' } });
      }
      await this.audit(tx, ctx, 'trip.status', 'TransportTrip', id, { from: old.status, to: status });
      return trip;
    });
  }
  async createAllocation(ctx:AuthorizationContext,input:CreateTransportAllocation){this.require(ctx,'transport.allocation.manage');const e=ctx.conferenceEditionId;return this.db.$transaction(async tx=>{await tx.$queryRaw`SELECT id FROM "TransportTrip" WHERE id = ${input.tripId}::uuid AND "conferenceEditionId" = ${e}::uuid FOR UPDATE`;await tx.$queryRaw`SELECT v.id FROM "TransportVehicle" v JOIN "TransportTrip" t ON t."vehicleId"=v.id AND t."conferenceEditionId"=v."conferenceEditionId" WHERE t.id=${input.tripId}::uuid AND t."conferenceEditionId"=${e}::uuid FOR UPDATE OF v`;const trip=await tx.transportTrip.findFirst({where:{id:input.tripId,conferenceEditionId:e,status:tripActive},include:{vehicle:true,route:true}});if(!trip||!trip.vehicle.isActive)throw notFound();await tx.$queryRaw`SELECT m.id FROM "ConferenceMembership" m JOIN "TransportRequest" r ON r."membershipId"=m.id AND r."conferenceEditionId"=m."conferenceEditionId" WHERE r.id=${input.requestId}::uuid AND r."conferenceEditionId"=${e}::uuid FOR UPDATE OF m`;await tx.$queryRaw`SELECT id FROM "TransportRequest" WHERE id=${input.requestId}::uuid AND "conferenceEditionId"=${e}::uuid FOR UPDATE`;const request=await tx.transportRequest.findFirst({where:{id:input.requestId,conferenceEditionId:e},include:{membership:{select:{status:true}},allocations:{where:{status:activeAllocation},select:{id:true}}}});if(!request)throw notFound();if(request.membership.status!=='ACTIVE')throw conflict('MEMBERSHIP_INACTIVE','Inactive memberships cannot be allocated to transport.');if(request.status!=='APPROVED'||request.allocations.length)throw conflict('REQUEST_NOT_ALLOCATABLE','Only approved requests without an active allocation may be assigned.');if(Math.abs(trip.scheduledDepartureAt.getTime()-request.requestedPickupAt.getTime())>7200000)throw conflict('TRIP_TIME_MISMATCH','Trip departure is more than two hours from the requested pickup time.');if(!trip.routeId&&(trip.originLocationId!==request.pickupLocationId||trip.destinationLocationId!==request.dropLocationId))throw conflict('TRIP_LOCATION_MISMATCH','Direct trip endpoints do not match the request locations.');
      if(trip.routeId){const stops=await tx.transportRouteStop.findMany({where:{routeId:trip.routeId,conferenceEditionId:e},orderBy:{sequence:'asc'}});const pu=stops.find(s=>s.id===input.pickupStopId),dr=stops.find(s=>s.id===input.dropStopId);if(!pu||!dr||pu.sequence>=dr.sequence||!pu.allowPickup||!dr.allowDropoff||pu.locationId!==request.pickupLocationId||dr.locationId!==request.dropLocationId)throw new AppError('Choose pickup and drop stops that match the request in route order.',400,'INVALID_ROUTE_STOPS');}else if(input.pickupStopId||input.dropStopId)throw new AppError('Direct trips do not use route stops.',400,'INVALID_ROUTE_STOPS');
      const overlap=await tx.transportAllocation.findFirst({where:{conferenceEditionId:e,membershipId:request.membershipId,status:activeAllocation,trip:{status:tripActive,scheduledDepartureAt:{lt:trip.scheduledArrivalAt},scheduledArrivalAt:{gt:trip.scheduledDepartureAt}}},select:{id:true}});if(overlap)throw conflict('PASSENGER_TRIP_OVERLAP','Participant already has an overlapping active trip.');
      const current=await tx.transportAllocation.findMany({where:{conferenceEditionId:e,tripId:trip.id,status:{in:['ALLOCATED','CONFIRMED','BOARDED']}},select:{request:{select:{passengerCount:true}}}});const seats=current.reduce((n,a)=>n+a.request.passengerCount,0);
      if(seats+request.passengerCount>trip.vehicle.capacity)throw conflict('VEHICLE_CAPACITY_EXCEEDED','Trip has insufficient remaining capacity.');
      const allocation=await tx.transportAllocation.create({data:{conferenceEditionId:e,requestId:request.id,tripId:trip.id,membershipId:request.membershipId,pickupStopId:input.pickupStopId??null,dropStopId:input.dropStopId??null}});await tx.transportRequest.update({where:{id:request.id},data:{status:'ALLOCATED'}});await this.audit(tx,ctx,'allocation.create','TransportAllocation',allocation.id,{requestId:request.id,tripId:trip.id,passengers:request.passengerCount});return allocation;
    });}
  async updateAllocation(ctx: AuthorizationContext, id: string, status: 'ALLOCATED' | 'CONFIRMED' | 'BOARDED' | 'NO_SHOW' | 'CANCELLED') {
    this.require(ctx, 'transport.operations.manage');
    return this.db.$transaction(async (tx) => {
      const reference = await tx.transportAllocation.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId }, select: { tripId: true, requestId: true } });
      if (!reference) throw notFound();
      // Match allocation creation's resource/request lock order to avoid races with
      // cancellation, reallocation and capacity checks.
      await tx.$queryRaw`SELECT id FROM "TransportTrip" WHERE id = ${reference.tripId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "TransportRequest" WHERE id = ${reference.requestId}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "TransportAllocation" WHERE id = ${id}::uuid AND "conferenceEditionId" = ${ctx.conferenceEditionId}::uuid FOR UPDATE`;
      const [old, trip] = await Promise.all([
        tx.transportAllocation.findFirst({ where: { id, conferenceEditionId: ctx.conferenceEditionId }, include: { request: true } }),
        tx.transportTrip.findFirst({ where: { id: reference.tripId, conferenceEditionId: ctx.conferenceEditionId }, select: { status: true } }),
      ]);
      if (!old || !trip) throw notFound();
      const allowed: Record<string, string[]> = { ALLOCATED: ['CONFIRMED', 'BOARDED', 'NO_SHOW', 'CANCELLED'], CONFIRMED: ['BOARDED', 'NO_SHOW', 'CANCELLED'], BOARDED: [], NO_SHOW: [], CANCELLED: [] };
      if (!allowed[old.status]?.includes(status)) throw conflict('INVALID_ALLOCATION_TRANSITION', `Cannot move allocation from ${old.status} to ${status}.`);
      if (status !== 'CANCELLED' && !['SCHEDULED', 'BOARDING', 'IN_PROGRESS', 'DELAYED'].includes(trip.status)) throw conflict('TRIP_NOT_ACTIVE', 'Allocations cannot change on a completed or cancelled trip.');
      if (status === 'BOARDED' && !['BOARDING', 'IN_PROGRESS'].includes(trip.status)) throw conflict('TRIP_NOT_BOARDING', 'Passengers can only be boarded while a trip is boarding or in progress.');
      if (status === 'NO_SHOW' && trip.status !== 'IN_PROGRESS') throw conflict('TRIP_NOT_IN_PROGRESS', 'No-shows can only be recorded after a trip departs.');
      const row = await tx.transportAllocation.update({ where: { id }, data: { status, ...(status === 'BOARDED' ? { boardedAt: new Date() } : {}), ...(status === 'NO_SHOW' ? { noShowAt: new Date() } : {}) } });
      if (status === 'CANCELLED') await tx.transportRequest.update({ where: { id: old.requestId }, data: { status: 'APPROVED' } });
      if (status === 'CONFIRMED') await tx.transportRequest.update({ where: { id: old.requestId }, data: { status: 'CONFIRMED' } });
      await this.audit(tx, ctx, 'allocation.status', 'TransportAllocation', id, { from: old.status, to: status });
      return row;
    });
  }
  async manifest(ctx: AuthorizationContext, tripId: string) {
    assertPermissions(ctx, ['transport.allocation.manage', 'transport.operations.manage'], 'ANY');
    const trip = await this.db.transportTrip.findFirst({
      where: { id: tripId, conferenceEditionId: ctx.conferenceEditionId },
      select: {
        id: true, scheduledDepartureAt: true, scheduledArrivalAt: true, status: true,
        vehicle: { select: { registrationNumber: true, capacity: true } },
        allocations: {
          where: { status: { not: 'CANCELLED' } },
          include: {
            request: {
              select: {
                passengerCount: true, direction: true, requestedPickupAt: true, specialRequirements: true,
                membership: { select: { registrationId: true, user: { select: { name: true } } } },
                pickupLocation: { select: { name: true } }, dropLocation: { select: { name: true } },
              },
            },
            pickupStop: { select: { sequence: true } }, dropStop: { select: { sequence: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!trip) throw notFound();
    return trip;
  }

  async reports(ctx: AuthorizationContext, query: DirectoryQuery) {
    this.require(ctx, 'transport.report.read');
    const tripPage = await this.listTrips(ctx, query, 'transport.report.read');
    const day = await this.dayRange(ctx, query.date);
    const pageTripIds = tripPage.items.map((trip) => trip.id);
    const allocations = await this.db.transportAllocation.findMany({
      where: {
        conferenceEditionId: ctx.conferenceEditionId,
        ...(day || query.status ? { trip: { ...(day ? { scheduledDepartureAt: day } : {}), ...(query.status ? { status: query.status as never } : {}) } } : {}),
      },
      select: { status: true, request: { select: { passengerCount: true } } },
    });
    const allocationCounts = Object.fromEntries(['ALLOCATED', 'CONFIRMED', 'BOARDED', 'NO_SHOW', 'CANCELLED'].map((status) => [status, allocations.filter((a) => a.status === status).length]));
    const pageAllocations = await this.db.transportAllocation.findMany({
      where: { conferenceEditionId: ctx.conferenceEditionId, tripId: { in: pageTripIds }, ...(query.status ? { status: query.status as never } : {}) },
      select: { status: true, tripId: true, request: { select: { passengerCount: true, requestedPickupAt: true, direction: true, membership: { select: { registrationId: true, user: { select: { name: true } } } }, pickupLocation: { select: { name: true } }, dropLocation: { select: { name: true } } } } },
    });
    const passengerDetails = pageAllocations.map((allocation) => ({ tripId: allocation.tripId, status: allocation.status, requestedPickupAt: allocation.request.requestedPickupAt, direction: allocation.request.direction, passengerCount: allocation.request.passengerCount, registrationId: allocation.request.membership.registrationId, participantName: allocation.request.membership.user.name, pickupLocation: allocation.request.pickupLocation.name, dropLocation: allocation.request.dropLocation.name }));
    return { ...tripPage, report: { allocationCounts, noShowPassengers: allocations.filter((a) => a.status === 'NO_SHOW').reduce((sum, a) => sum + a.request.passengerCount, 0), cancelledPassengers: allocations.filter((a) => a.status === 'CANCELLED').reduce((sum, a) => sum + a.request.passengerCount, 0), passengerDetails } };
  }
}
