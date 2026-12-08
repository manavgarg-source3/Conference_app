import type { Server as HttpServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server, type Socket } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createClient } from 'redis';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { accessTokenService } from '../../modules/auth/access-token.service.js';
import { env } from '../../config/env.js';
import { logger } from '../../common/logger/logger.js';
import {
  MODULE_PERMISSIONS,
  type RealtimeModule,
  type ConferenceRealtimeEvent,
} from './socket-types.js';

let socketServer: Server | undefined;
let redisPubClient: ReturnType<typeof createClient> | undefined;
let redisSubClient: ReturnType<typeof createClient> | undefined;

/**
 * Broadcast an event to all authorized operators in a conference edition's module room.
 */
export function publishConferenceEvent<T = Record<string, unknown>>(
  module: RealtimeModule,
  editionId: string,
  event: string,
  entityId?: string,
  payload?: T
): void {
  if (!socketServer) return;

  const eventPayload: ConferenceRealtimeEvent<T> = {
    eventId: randomUUID(),
    conferenceEditionId: editionId,
    module,
    eventType: event,
    ...(entityId ? { entityId } : {}),
    occurredAt: new Date().toISOString(),
    ...(payload ? { payload } : {}),
  };

  const room = `conference:${editionId}:${module}`;
  socketServer.to(room).emit(event, eventPayload);

  logger.debug(
    {
      room,
      event,
      editionId,
      entityId,
      eventId: eventPayload.eventId,
    },
    'Real-time conference event published'
  );
}

/**
 * Broadcast ticket updates to the specific ticket room and edition helpdesk room.
 */
export function publishHelpdeskEvent(
  editionId: string,
  ticketId: string,
  event: 'ticket.updated' | 'ticket.message',
  membershipId?: string
): void {
  if (!socketServer) return;

  const payload = {
    eventId: randomUUID(),
    conferenceEditionId: editionId,
    ticketId,
    occurredAt: new Date().toISOString(),
  };

  socketServer.to(`ticket:${ticketId}`).emit(event, payload);
  socketServer.to(`edition:${editionId}:helpdesk`).emit(event, payload);

  if (membershipId) {
    socketServer.to(`membership:${membershipId}`).emit(event, payload);
  }

  logger.debug({ ticketId, editionId, event }, 'Real-time helpdesk event published');
}

/**
 * Broadcast an internal staff note. Deliberately restricted to the admin edition room.
 * Never sent to participant or ticket rooms.
 */
export function publishHelpdeskAdminNote(editionId: string, ticketId: string): void {
  if (!socketServer) return;

  const payload = {
    eventId: randomUUID(),
    conferenceEditionId: editionId,
    ticketId,
    occurredAt: new Date().toISOString(),
  };

  socketServer.to(`edition:${editionId}:helpdesk`).emit('ticket.note', payload);
  logger.debug({ ticketId, editionId }, 'Helpdesk admin note event published to admin room');
}

/**
 * Initialize and attach the central Socket.IO server to the HTTP server.
 */
export async function attachSocketServer(
  server: HttpServer,
  prisma: PrismaClient
): Promise<Server> {
  const io = new Server(server, {
    path: '/socket.io',
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
    pingTimeout: 30000,
    pingInterval: 25000,
    maxHttpBufferSize: 1e6, // 1 MB payload limit
  });

  // Configure Redis adapter if REDIS_URL is provided for multi-instance scaling
  if (env.REDIS_URL) {
    try {
      redisPubClient = createClient({ url: env.REDIS_URL });
      redisSubClient = redisPubClient.duplicate();
      await Promise.all([redisPubClient.connect(), redisSubClient.connect()]);
      io.adapter(createAdapter(redisPubClient, redisSubClient));
      logger.info({ redisUrl: env.REDIS_URL }, 'Socket.IO Redis adapter attached');
    } catch (err) {
      logger.error({ err }, 'Failed to connect Redis adapter for Socket.IO; continuing with in-memory adapter');
    }
  } else {
    logger.info('Socket.IO running with in-memory adapter (single-instance mode)');
  }

  // Authentication Middleware: verify JWT access token and active DB session
  io.use(async (socket: Socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7)
          : undefined);

      if (typeof token !== 'string' || !token) {
        return next(new Error('unauthorized'));
      }

      const claims = await accessTokenService.verify(token);

      const session = await prisma.userSession.findFirst({
        where: {
          id: claims.sessionId,
          userId: claims.userId,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          user: { status: 'ACTIVE' },
        },
        select: { id: true, userId: true },
      });

      if (!session) {
        return next(new Error('unauthorized'));
      }

      socket.data.userId = claims.userId;
      socket.data.sessionId = claims.sessionId;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  // Client connection and room subscription handlers
  io.on('connection', (socket: Socket) => {
    logger.debug({ userId: socket.data.userId, socketId: socket.id }, 'Socket client connected');

    // Subscribe to a specific module within a conference edition
    socket.on(
      'conference:join-module',
      async (
        data: { conferenceEditionId?: string; module?: string },
        callback?: (res: { success: boolean; room?: string; error?: string }) => void
      ) => {
        try {
          const { conferenceEditionId, module } = data || {};
          if (!conferenceEditionId || !module || !(module in MODULE_PERMISSIONS)) {
            callback?.({ success: false, error: 'INVALID_REQUEST' });
            return;
          }

          const requestedModule = module as RealtimeModule;

          // Verify user has an active membership in the requested conference edition
          const membership = await prisma.conferenceMembership.findFirst({
            where: {
              userId: socket.data.userId,
              conferenceEditionId,
              status: 'ACTIVE',
            },
            select: {
              id: true,
              membershipRoles: {
                include: {
                  conferenceRole: {
                    include: {
                      rolePermissions: {
                        include: { permission: true },
                      },
                    },
                  },
                },
              },
            },
          });

          if (!membership) {
            logger.warn(
              { userId: socket.data.userId, conferenceEditionId, module },
              'Socket join rejected: user not an active member of conference'
            );
            callback?.({ success: false, error: 'NOT_CONFERENCE_MEMBER' });
            return;
          }

          const userPermissions = membership.membershipRoles.flatMap((r) =>
            r.conferenceRole.rolePermissions.map((p) => p.permission.code)
          );

          const requiredPermissions = MODULE_PERMISSIONS[requestedModule] ?? [];
          const hasPermission = userPermissions.some((p) =>
            requiredPermissions.includes(p)
          );

          if (!hasPermission) {
            logger.warn(
              { userId: socket.data.userId, conferenceEditionId, module },
              'Socket join rejected: insufficient permissions for module room'
            );
            callback?.({ success: false, error: 'FORBIDDEN' });
            return;
          }

          const room = `conference:${conferenceEditionId}:${requestedModule}`;
          socket.join(room);
          logger.debug({ userId: socket.data.userId, room }, 'Socket joined conference module room');
          callback?.({ success: true, room });
        } catch (err) {
          logger.error({ err }, 'Error in conference:join-module handler');
          callback?.({ success: false, error: 'INTERNAL_ERROR' });
        }
      }
    );

    // Helpdesk Edition Admin room
    socket.on(
      'helpdesk:join-edition',
      async (
        data: { conferenceEditionId?: string },
        callback?: (res: { success: boolean; error?: string }) => void
      ) => {
        try {
          const { conferenceEditionId } = data || {};
          if (!conferenceEditionId) {
            callback?.({ success: false, error: 'MISSING_EDITION_ID' });
            return;
          }

          const membership = await prisma.conferenceMembership.findFirst({
            where: {
              userId: socket.data.userId,
              conferenceEditionId,
              status: 'ACTIVE',
            },
            select: {
              id: true,
              membershipRoles: {
                include: {
                  conferenceRole: {
                    include: {
                      rolePermissions: {
                        include: { permission: true },
                      },
                    },
                  },
                },
              },
            },
          });

          if (!membership) {
            callback?.({ success: false, error: 'NOT_A_MEMBER' });
            return;
          }

          const userPermissions = membership.membershipRoles.flatMap((r) =>
            r.conferenceRole.rolePermissions.map((p) => p.permission.code)
          );

          const isStaff = userPermissions.some((p) =>
            ['helpdesk.ticket.read', 'helpdesk.ticket.manage', 'conference.manage', 'settings.manage', 'volunteer.manage'].includes(p)
          );

          if (!isStaff) {
            callback?.({ success: false, error: 'FORBIDDEN' });
            return;
          }

          const room = `edition:${conferenceEditionId}:helpdesk`;
          socket.join(room);
          callback?.({ success: true });
        } catch (err) {
          logger.error({ err }, 'Error in helpdesk:join-edition');
          callback?.({ success: false, error: 'INTERNAL_ERROR' });
        }
      }
    );

    // Specific Ticket room
    socket.on(
      'helpdesk:join',
      async (
        data: { conferenceEditionId?: string; ticketId?: string },
        callback?: (res: { success: boolean; error?: string }) => void
      ) => {
        try {
          const { conferenceEditionId, ticketId } = data || {};
          if (!conferenceEditionId || !ticketId) {
            callback?.({ success: false, error: 'MISSING_PARAMS' });
            return;
          }

          const membership = await prisma.conferenceMembership.findFirst({
            where: {
              userId: socket.data.userId,
              conferenceEditionId,
              status: 'ACTIVE',
            },
            select: {
              id: true,
              membershipRoles: {
                include: {
                  conferenceRole: {
                    include: {
                      rolePermissions: {
                        include: { permission: true },
                      },
                    },
                  },
                },
              },
            },
          });

          if (!membership) {
            callback?.({ success: false, error: 'NOT_A_MEMBER' });
            return;
          }

          const userPermissions = membership.membershipRoles.flatMap((r) =>
            r.conferenceRole.rolePermissions.map((p) => p.permission.code)
          );

          const isStaff = userPermissions.some((p) =>
            ['helpdesk.ticket.read', 'helpdesk.ticket.manage', 'conference.manage', 'settings.manage', 'volunteer.manage'].includes(p)
          );

          // Verify ticket exists and belongs to either the user or the staff member's edition
          const ticket = await prisma.supportTicket.findFirst({
            where: {
              id: ticketId,
              conferenceEditionId,
              ...(isStaff ? {} : { membershipId: membership.id }),
            },
            select: { id: true, membershipId: true },
          });

          if (!ticket) {
            callback?.({ success: false, error: 'TICKET_NOT_FOUND' });
            return;
          }

          socket.join(`ticket:${ticket.id}`);
          socket.join(`membership:${membership.id}`);
          if (isStaff) {
            socket.join(`edition:${conferenceEditionId}:helpdesk`);
          }

          callback?.({ success: true });
        } catch (err) {
          logger.error({ err }, 'Error in helpdesk:join');
          callback?.({ success: false, error: 'INTERNAL_ERROR' });
        }
      }
    );

    socket.on('disconnect', (reason) => {
      logger.debug(
        { userId: socket.data.userId, socketId: socket.id, reason },
        'Socket client disconnected'
      );
    });
  });

  socketServer = io;
  return io;
}

/**
 * Gracefully close the real-time server and underlying Redis connections.
 */
export async function closeRealtimeServer(): Promise<void> {
  if (socketServer) {
    await new Promise<void>((resolve) => {
      socketServer!.close(() => resolve());
    });
    socketServer = undefined;
  }
  if (redisPubClient?.isOpen) {
    await redisPubClient.quit().catch(() => {});
  }
  if (redisSubClient?.isOpen) {
    await redisSubClient.quit().catch(() => {});
  }
}

export { socketServer as io };
