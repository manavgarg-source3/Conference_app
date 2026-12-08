import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { TransportService } from './transport.service.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';
import {
  adminRequestSchema,
  createAllocationSchema,
  createDriverSchema,
  createRequestSchema,
  createTransportLocationSchema,
  createTransportRouteSchema,
  createTripSchema,
  createVehicleSchema,
  directorySchema,
  requestDecisionSchema,
  updateAllocationSchema,
  updateDriverSchema,
  updateRequestSchema,
  updateTransportLocationSchema,
  updateTransportRouteSchema,
  updateTripStatusSchema,
  updateVehicleSchema,
} from './transport-validation.js';

const adminBase = '/admin/conferences/:conferenceEditionId/transport';
const memberBase = '/conferences/:conferenceEditionId/me/transport-requests';
const uuid = z.uuid();

const handler = (
  run: (req: Request) => Promise<unknown>,
  status = 200,
  event?: string,
  entityParam?: string
): RequestHandler => async (req, res, next) => {
  try {
    const data = await run(req);
    if (event && req.authorization) {
      const entityId =
        entityParam && typeof req.params[entityParam] === 'string'
          ? req.params[entityParam]
          : data && typeof (data as any).id === 'string'
          ? (data as any).id
          : undefined;
      publishConferenceEvent('transport', req.authorization.conferenceEditionId, event, entityId);
    }
    res.status(status).json({ success: true, data, requestId: req.requestId });
  } catch (error) {
    next(error);
  }
};

const id = (value: unknown) => uuid.parse(value);
const query = (req: Request) => directorySchema.parse(req.query);

export function createTransportRoutes(client: PrismaClient, service: TransportService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const edition = (req: Request) =>
    typeof req.params.conferenceEditionId === 'string' ? req.params.conferenceEditionId : undefined;
  const authorization = createAuthorizationContextMiddleware(client, edition);
  const protect = (permissions: string[], mode: 'ALL' | 'ANY' = 'ALL') =>
    createPermissionMiddleware(client, permissions, mode);

  router.get(
    '/conferences/:conferenceEditionId/transport/routes',
    authenticate,
    authorization,
    handler((req) => service.getParticipantRoutes(req.authorization!.conferenceEditionId))
  );

  // Participant member transport requests
  router.get(
    `${memberBase}`,
    authenticate,
    authorization,
    protect(['transport.request.create']),
    handler((r) => service.listRequests(r.authorization!, query(r), true))
  );
  router.post(
    `${memberBase}`,
    authenticate,
    authorization,
    protect(['transport.request.create']),
    handler(
      (r) => service.createRequest(r.authorization!, createRequestSchema.parse(r.body), true),
      201,
      'transport.transfer_request.created'
    )
  );
  router.patch(
    `${memberBase}/:requestId`,
    authenticate,
    authorization,
    protect(['transport.request.create']),
    handler(
      (r) => service.updateRequest(r.authorization!, id(r.params.requestId), updateRequestSchema.parse(r.body), true),
      200,
      'transport.transfer_request.updated',
      'requestId'
    )
  );
  router.post(
    `${memberBase}/:requestId/cancel`,
    authenticate,
    authorization,
    protect(['transport.request.create']),
    handler(
      (r) => service.cancelOwnRequest(r.authorization!, id(r.params.requestId)),
      200,
      'transport.transfer_request.updated',
      'requestId'
    )
  );

  // Admin dashboard & locations
  router.get(
    `${adminBase}/dashboard`,
    authenticate,
    authorization,
    protect(['transport.read']),
    handler((r) => service.dashboard(r.authorization!))
  );
  router.get(
    `${adminBase}/locations`,
    authenticate,
    authorization,
    protect(['transport.read']),
    handler((r) => service.listLocations(r.authorization!, query(r)))
  );
  router.post(
    `${adminBase}/locations`,
    authenticate,
    authorization,
    protect(['transport.route.manage']),
    handler(
      (r) => service.createLocation(r.authorization!, createTransportLocationSchema.parse(r.body)),
      201,
      'transport.stop.updated'
    )
  );
  router.patch(
    `${adminBase}/locations/:locationId`,
    authenticate,
    authorization,
    protect(['transport.route.manage']),
    handler(
      (r) => service.updateLocation(r.authorization!, id(r.params.locationId), updateTransportLocationSchema.parse(r.body)),
      200,
      'transport.stop.updated',
      'locationId'
    )
  );

  // Admin request management
  router.get(
    `${adminBase}/requests`,
    authenticate,
    authorization,
    protect(['transport.request.manage']),
    handler((r) => service.listRequests(r.authorization!, query(r)))
  );
  router.post(
    `${adminBase}/requests`,
    authenticate,
    authorization,
    protect(['transport.request.manage']),
    handler(
      (r) => service.createRequest(r.authorization!, adminRequestSchema.parse(r.body)),
      201,
      'transport.transfer_request.created'
    )
  );
  router.patch(
    `${adminBase}/requests/:requestId`,
    authenticate,
    authorization,
    protect(['transport.request.manage']),
    handler(
      (r) => service.updateRequest(r.authorization!, id(r.params.requestId), updateRequestSchema.parse(r.body)),
      200,
      'transport.transfer_request.updated',
      'requestId'
    )
  );
  router.patch(
    `${adminBase}/requests/:requestId/status`,
    authenticate,
    authorization,
    protect(['transport.request.manage']),
    handler(
      (r) => {
        const body = requestDecisionSchema.parse(r.body);
        return service.decideRequest(r.authorization!, id(r.params.requestId), body.status, body.administrativeNotes);
      },
      200,
      'transport.transfer_request.updated',
      'requestId'
    )
  );
  router.get(
    `${adminBase}/requests/:requestId/history`,
    authenticate,
    authorization,
    protect(['transport.request.manage']),
    handler(async (r) => {
      const requestId = id(r.params.requestId);
      const exists = await client.transportRequest.findFirst({
        where: { id: requestId, conferenceEditionId: r.authorization!.conferenceEditionId },
        select: { id: true },
      });
      if (!exists) return [];
      return client.auditLog.findMany({
        where: {
          conferenceEditionId: r.authorization!.conferenceEditionId,
          entityType: { in: ['TransportRequest', 'TransportAllocation'] },
          OR: [{ entityId: requestId }, { metadata: { path: ['requestId'], equals: requestId } }],
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
    })
  );

  // Routes
  router.get(
    `${adminBase}/routes`,
    authenticate,
    authorization,
    protect(['transport.read']),
    handler((r) => service.listRoutes(r.authorization!, query(r)))
  );
  router.post(
    `${adminBase}/routes`,
    authenticate,
    authorization,
    protect(['transport.route.manage']),
    handler(
      (r) => service.createRoute(r.authorization!, createTransportRouteSchema.parse(r.body)),
      201,
      'transport.route.updated'
    )
  );
  router.patch(
    `${adminBase}/routes/:routeId`,
    authenticate,
    authorization,
    protect(['transport.route.manage']),
    handler(
      (r) => service.updateRoute(r.authorization!, id(r.params.routeId), updateTransportRouteSchema.parse(r.body)),
      200,
      'transport.route.updated',
      'routeId'
    )
  );

  // Vehicles
  router.get(
    `${adminBase}/vehicles`,
    authenticate,
    authorization,
    protect(['transport.vehicle.read']),
    handler((r) => service.listVehicles(r.authorization!, query(r)))
  );
  router.post(
    `${adminBase}/vehicles`,
    authenticate,
    authorization,
    protect(['transport.vehicle.manage']),
    handler(
      (r) => service.saveVehicle(r.authorization!, createVehicleSchema.parse(r.body) as Record<string, unknown>),
      201,
      'transport.vehicle.updated'
    )
  );
  router.patch(
    `${adminBase}/vehicles/:vehicleId`,
    authenticate,
    authorization,
    protect(['transport.vehicle.manage']),
    handler(
      (r) => service.saveVehicle(r.authorization!, updateVehicleSchema.parse(r.body) as Record<string, unknown>, id(r.params.vehicleId)),
      200,
      'transport.vehicle.updated',
      'vehicleId'
    )
  );

  // Drivers
  router.get(
    `${adminBase}/drivers`,
    authenticate,
    authorization,
    protect(['transport.driver.read']),
    handler((r) => service.listDrivers(r.authorization!, query(r)))
  );
  router.post(
    `${adminBase}/drivers`,
    authenticate,
    authorization,
    protect(['transport.driver.manage']),
    handler(
      (r) => service.saveDriver(r.authorization!, createDriverSchema.parse(r.body) as Record<string, unknown>),
      201,
      'transport.driver.updated'
    )
  );
  router.patch(
    `${adminBase}/drivers/:driverId`,
    authenticate,
    authorization,
    protect(['transport.driver.manage']),
    handler(
      (r) => service.saveDriver(r.authorization!, updateDriverSchema.parse(r.body) as Record<string, unknown>, id(r.params.driverId)),
      200,
      'transport.driver.updated',
      'driverId'
    )
  );

  // Trips
  router.get(
    `${adminBase}/trips`,
    authenticate,
    authorization,
    protect(['transport.read']),
    handler((r) => service.listTrips(r.authorization!, query(r)))
  );
  router.post(
    `${adminBase}/trips`,
    authenticate,
    authorization,
    protect(['transport.trip.manage']),
    handler(
      (r) => service.createTrip(r.authorization!, createTripSchema.parse(r.body)),
      201,
      'transport.trip.created'
    )
  );
  router.patch(
    `${adminBase}/trips/:tripId/status`,
    authenticate,
    authorization,
    protect(['transport.operations.manage']),
    handler(
      (r) => {
        const body = updateTripStatusSchema.parse(r.body);
        return service.updateTripStatus(r.authorization!, id(r.params.tripId), body.status, body.operationalNotes);
      },
      200,
      'transport.trip.status_changed',
      'tripId'
    )
  );
  router.get(
    `${adminBase}/trips/:tripId/manifest`,
    authenticate,
    authorization,
    protect(['transport.allocation.manage', 'transport.operations.manage'], 'ANY'),
    handler((r) => service.manifest(r.authorization!, id(r.params.tripId)))
  );

  // Allocations
  router.post(
    `${adminBase}/allocations`,
    authenticate,
    authorization,
    protect(['transport.allocation.manage']),
    handler(
      (r) => service.createAllocation(r.authorization!, createAllocationSchema.parse(r.body)),
      201,
      'transport.allocation.created'
    )
  );
  router.patch(
    `${adminBase}/allocations/:allocationId/status`,
    authenticate,
    authorization,
    protect(['transport.operations.manage']),
    handler(
      (r) => service.updateAllocation(r.authorization!, id(r.params.allocationId), updateAllocationSchema.parse(r.body).status),
      200,
      'transport.allocation.updated',
      'allocationId'
    )
  );

  // Reports
  router.get(
    `${adminBase}/reports`,
    authenticate,
    authorization,
    protect(['transport.report.read']),
    handler((r) => service.reports(r.authorization!, query(r)))
  );

  return router;
}
