import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { createAuthenticationMiddleware, createAuthorizationContextMiddleware, createPermissionMiddleware } from '../../middleware/authentication.middleware.js';
import type { LocationService } from './location.service.js';
import { createBuildingSchema, createFacilitySchema, createRoomSchema, createVenueSchema, directoryQuerySchema, updateBuildingSchema, updateFacilitySchema, updateRoomSchema, updateVenueSchema } from './location-validation.js';

const base = '/admin/conferences/:conferenceEditionId/locations';
const idSchema = z.uuid();
const parseId = (value: unknown) => idSchema.parse(value);
type RequestWithContext = Request & { authorization?: import('../authorization/authorization.service.js').AuthorizationContext };

function endpoint(service: LocationService, run: (request: RequestWithContext) => Promise<unknown>, status = 200): RequestHandler {
  return async (request, response, next) => {
    try { response.status(status).json({ success: true, data: await run(request), requestId: request.requestId }); }
    catch (error) { next(error); }
  };
}

export function createLocationRoutes(client: PrismaClient, service: LocationService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const authorization = createAuthorizationContextMiddleware(client, (request) => typeof request.params.conferenceEditionId === 'string' ? request.params.conferenceEditionId : undefined);
  const read = (permission: string) => createPermissionMiddleware(client, [permission]);
  const manage = (permission: string) => createPermissionMiddleware(client, [permission]);

  router.get('/conferences/:conferenceEditionId/locations/hierarchy', authenticate, async (req, res, next) => {
    try {
      requireAuthenticated(req);
      const data = await service.getParticipantHierarchy(parseId(req.params.conferenceEditionId));
      res.json({ success: true, message: 'Location hierarchy retrieved', data, requestId: req.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get(`${base}/hierarchy`, authenticate, authorization, read('venue.read'), endpoint(service, (req) => service.hierarchy(req.authorization!)));

  router.get(`${base}/venues`, authenticate, authorization, read('venue.read'), endpoint(service, (req) => service.listVenues(req.authorization!, directoryQuerySchema.parse(req.query))));
  router.post(`${base}/venues`, authenticate, authorization, manage('venue.manage'), endpoint(service, (req) => service.createVenue(req.authorization!, createVenueSchema.parse(req.body)), 201));
  router.get(`${base}/venues/:venueId`, authenticate, authorization, read('venue.read'), endpoint(service, (req) => service.getVenue(req.authorization!, parseId(req.params.venueId))));
  router.patch(`${base}/venues/:venueId`, authenticate, authorization, manage('venue.manage'), endpoint(service, (req) => service.updateVenue(req.authorization!, parseId(req.params.venueId), updateVenueSchema.parse(req.body))));

  router.get(`${base}/buildings`, authenticate, authorization, read('building.read'), endpoint(service, (req) => service.listBuildings(req.authorization!, directoryQuerySchema.parse(req.query))));
  router.post(`${base}/venues/:venueId/buildings`, authenticate, authorization, manage('building.manage'), endpoint(service, (req) => service.createBuilding(req.authorization!, parseId(req.params.venueId), createBuildingSchema.parse(req.body)), 201));
  router.get(`${base}/buildings/:buildingId`, authenticate, authorization, read('building.read'), endpoint(service, (req) => service.getBuilding(req.authorization!, parseId(req.params.buildingId))));
  router.patch(`${base}/buildings/:buildingId`, authenticate, authorization, manage('building.manage'), endpoint(service, (req) => service.updateBuilding(req.authorization!, parseId(req.params.buildingId), updateBuildingSchema.parse(req.body))));

  router.get(`${base}/rooms`, authenticate, authorization, read('room.read'), endpoint(service, (req) => service.listRooms(req.authorization!, directoryQuerySchema.parse(req.query))));
  router.post(`${base}/venues/:venueId/rooms`, authenticate, authorization, manage('room.manage'), endpoint(service, (req) => service.createRoom(req.authorization!, parseId(req.params.venueId), createRoomSchema.parse(req.body)), 201));
  router.get(`${base}/rooms/:roomId`, authenticate, authorization, read('room.read'), endpoint(service, (req) => service.getRoom(req.authorization!, parseId(req.params.roomId))));
  router.patch(`${base}/rooms/:roomId`, authenticate, authorization, manage('room.manage'), endpoint(service, (req) => service.updateRoom(req.authorization!, parseId(req.params.roomId), updateRoomSchema.parse(req.body))));

  router.get(`${base}/facilities`, authenticate, authorization, read('facility.read'), endpoint(service, (req) => service.listFacilities(req.authorization!, directoryQuerySchema.parse(req.query))));
  router.post(`${base}/facilities`, authenticate, authorization, manage('facility.manage'), endpoint(service, (req) => service.createFacility(req.authorization!, createFacilitySchema.parse(req.body)), 201));
  router.get(`${base}/facilities/:facilityId`, authenticate, authorization, read('facility.read'), endpoint(service, (req) => service.getFacility(req.authorization!, parseId(req.params.facilityId))));
  router.patch(`${base}/facilities/:facilityId`, authenticate, authorization, manage('facility.manage'), endpoint(service, (req) => service.updateFacility(req.authorization!, parseId(req.params.facilityId), updateFacilitySchema.parse(req.body))));
  router.delete(`${base}/facilities/:facilityId`, authenticate, authorization, manage('facility.manage'), endpoint(service, (req) => service.deactivateFacility(req.authorization!, parseId(req.params.facilityId))));

  return router;
}
