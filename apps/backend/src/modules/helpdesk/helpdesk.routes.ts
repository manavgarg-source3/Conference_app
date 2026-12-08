import { Router } from 'express';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { HelpdeskService } from './helpdesk.service.js';
import { publishHelpdeskAdminNote, publishHelpdeskEvent } from './helpdesk-socket.js';
import {
  createTicketSchema,
  createMessageSchema,
  createInternalNoteSchema,
  assignTicketSchema,
  updateTicketAdminSchema,
  participantTicketQuerySchema,
  adminTicketQuerySchema,
} from './helpdesk-validation.js';

export function createHelpdeskRoutes(client: PrismaClient, service: HelpdeskService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });

  const authorizeHelpdeskRead = createPermissionMiddleware(
    client,
    ['helpdesk.ticket.read', 'helpdesk.ticket.manage'],
    'ANY',
  );
  const authorizeHelpdeskManage = createPermissionMiddleware(
    client,
    ['helpdesk.ticket.manage'],
    'ANY',
  );

  // =========================================================================
  // Participant Routes
  // =========================================================================

  // Create participant ticket
  router.post(
    '/conferences/:conferenceEditionId/helpdesk/tickets',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = createTicketSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const ticket = await service.createParticipantTicket(request.authorization, parsed.data);
        publishHelpdeskEvent(request.authorization.conferenceEditionId, ticket.id, 'ticket.message', request.authorization.membershipId);
        response.status(201).json({
          success: true,
          message: 'Support ticket created successfully',
          data: { ticket },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // List participant tickets
  router.get(
    '/conferences/:conferenceEditionId/helpdesk/tickets',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsedQuery = participantTicketQuerySchema.safeParse(request.query);
      const query = parsedQuery.success ? parsedQuery.data : { page: 1, limit: 20 };
      try {
        const result = await service.listParticipantTickets(request.authorization, query);
        response.status(200).json({
          success: true,
          data: result,
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Get participant ticket detail
  router.get(
    '/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const ticket = await service.getParticipantTicketDetail(request.authorization, ticketId);
        response.status(200).json({
          success: true,
          data: { ticket },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Add message / reply from participant
  router.post(
    '/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId/messages',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = createMessageSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const message = await service.addParticipantMessage(request.authorization, ticketId, parsed.data);
        publishHelpdeskEvent(request.authorization.conferenceEditionId, ticketId, 'ticket.message');
        response.status(201).json({
          success: true,
          message: 'Reply sent successfully',
          data: { message },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Close ticket by participant
  router.post(
    '/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId/close',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const ticket = await service.closeParticipantTicket(request.authorization, ticketId);
        publishHelpdeskEvent(request.authorization.conferenceEditionId, ticketId, 'ticket.updated');
        response.status(200).json({
          success: true,
          message: 'Ticket closed successfully',
          data: { ticket },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Reopen ticket by participant
  router.post(
    '/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId/reopen',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const ticket = await service.reopenParticipantTicket(request.authorization, ticketId);
        publishHelpdeskEvent(request.authorization.conferenceEditionId, ticketId, 'ticket.updated');
        response.status(200).json({
          success: true,
          message: 'Ticket reopened successfully',
          data: { ticket },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // =========================================================================
  // Admin & Support Staff Routes
  // =========================================================================

  // Metrics summary
  router.get(
    '/admin/conferences/:conferenceEditionId/helpdesk/metrics',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskRead,
    async (request, response, next) => {
      try {
        const metrics = await service.getAdminMetrics(request.authorization!);
        response.status(200).json({
          success: true,
          data: { metrics },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Staff members eligible for assignment
  router.get(
    '/admin/conferences/:conferenceEditionId/helpdesk/staff',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskRead,
    async (request, response, next) => {
      try {
        const staff = await service.listStaffMembers(request.authorization!);
        response.status(200).json({
          success: true,
          data: { staff },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // List all tickets for admin
  router.get(
    '/admin/conferences/:conferenceEditionId/helpdesk/tickets',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskRead,
    async (request, response, next) => {
      const parsedQuery = adminTicketQuerySchema.safeParse(request.query);
      const query = parsedQuery.success ? parsedQuery.data : { page: 1, limit: 25 };
      try {
        const result = await service.listAdminTickets(request.authorization!, query);
        response.status(200).json({
          success: true,
          data: result,
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Get admin ticket detail (with internal notes and history)
  router.get(
    '/admin/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskRead,
    async (request, response, next) => {
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const ticket = await service.getAdminTicketDetail(request.authorization!, ticketId);
        response.status(200).json({
          success: true,
          data: { ticket },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Update ticket status / priority / category
  router.patch(
    '/admin/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskManage,
    async (request, response, next) => {
      const parsed = updateTicketAdminSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const ticket = await service.updateTicketAdmin(request.authorization!, ticketId, parsed.data);
        publishHelpdeskEvent(request.authorization!.conferenceEditionId, ticketId, 'ticket.updated');
        response.status(200).json({
          success: true,
          message: 'Ticket updated successfully',
          data: { ticket },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Assign ticket to a staff member
  router.post(
    '/admin/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId/assign',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskManage,
    async (request, response, next) => {
      const parsed = assignTicketSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const ticket = await service.assignTicket(request.authorization!, ticketId, parsed.data);
        publishHelpdeskEvent(request.authorization!.conferenceEditionId, ticketId, 'ticket.updated');
        response.status(200).json({
          success: true,
          message: 'Ticket assigned successfully',
          data: { ticket },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Admin reply to participant (public message)
  router.post(
    '/admin/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId/messages',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskManage,
    async (request, response, next) => {
      const parsed = createMessageSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const message = await service.addAdminMessage(request.authorization!, ticketId, parsed.data);
        publishHelpdeskEvent(request.authorization!.conferenceEditionId, ticketId, 'ticket.message');
        response.status(201).json({
          success: true,
          message: 'Reply sent to participant',
          data: { message },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  // Admin internal note (never visible to participant)
  router.post(
    '/admin/conferences/:conferenceEditionId/helpdesk/tickets/:ticketId/notes',
    authenticate,
    resolveAuthorization,
    authorizeHelpdeskManage,
    async (request, response, next) => {
      const parsed = createInternalNoteSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      const ticketId = typeof request.params.ticketId === 'string' ? request.params.ticketId : '';
      try {
        const note = await service.addAdminInternalNote(request.authorization!, ticketId, parsed.data);
        publishHelpdeskAdminNote(request.authorization!.conferenceEditionId, ticketId);
        response.status(201).json({
          success: true,
          message: 'Internal note added',
          data: { note },
          requestId: request.requestId,
        });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}
