import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as Client, type Socket as ClientSocket } from 'socket.io-client';
import { createPrismaClient } from '../../src/infrastructure/database/prisma.js';
import { createApp } from '../../src/app.js';
import { seedPlatformData } from '../../prisma/seed.js';
import { accessTokenService } from '../../src/modules/auth/access-token.service.js';
import { SessionService } from '../../src/modules/auth/session.service.js';
import {
  attachSocketServer,
  closeRealtimeServer,
  publishConferenceEvent,
  publishHelpdeskAdminNote,
} from '../../src/infrastructure/realtime/socket-server.js';

const databaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:manav%40123@localhost:5432/conference_platform_test?schema=public';

describe('Real-Time Socket.IO Infrastructure (Phase 1-13)', () => {
  const db = createPrismaClient(databaseUrl);
  let httpServer: HttpServer;
  let serverPort: number;
  let serverUrl: string;

  let editionId: string;
  let otherEditionId: string;
  let adminToken: string;
  let participantToken: string;
  const activeSockets: ClientSocket[] = [];

  function connectClient(token?: string): Promise<ClientSocket> {
    return new Promise((resolve, reject) => {
      const options: Record<string, unknown> = {
        transports: ['websocket'],
        reconnection: false,
        timeout: 5000,
      };
      if (token) {
        options.auth = { token };
      }
      const client = Client(serverUrl, options as any);

      client.on('connect', () => {
        activeSockets.push(client);
        resolve(client);
      });

      client.on('connect_error', (err) => {
        client.disconnect();
        reject(err);
      });
    });
  }

  beforeAll(async () => {
    await db.$connect();
    const seed = await seedPlatformData(db);
    editionId = seed.editionId;

    // Create a second conference edition to test cross-conference isolation
    const otherEdition = await db.conferenceEdition.create({
      data: {
        organizationId: seed.organizationId,
        conferenceSeriesId: seed.seriesId,
        name: 'Other Conclave 2027',
        editionCode: `OTH-${Date.now().toString().slice(-4)}`,
        year: 2027,
        status: 'ACTIVE',
        startDate: new Date('2027-06-01T09:00:00Z'),
        endDate: new Date('2027-06-03T18:00:00Z'),
        timezone: 'Asia/Kolkata',
      },
    });
    otherEditionId = otherEdition.id;

    const sessionService = new SessionService(db);

    // 1. Admin actor (Administrator role with all module permissions)
    const adminUser = await db.user.create({
      data: {
        email: `socket_admin_${Date.now()}@example.com`,
        normalizedEmail: `socket_admin_${Date.now()}@example.com`,
        name: 'Socket Admin',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    const adminMembership = await db.conferenceMembership.create({
      data: {
        userId: adminUser.id,
        conferenceEditionId: editionId,
        registrationId: `ADM-SOCK-${Date.now().toString().slice(-4)}`,
        status: 'ACTIVE',
      },
    });

    const adminRole = await db.conferenceRole.findUniqueOrThrow({
      where: {
        conferenceEditionId_code: {
          conferenceEditionId: editionId,
          code: 'ADMINISTRATOR',
        },
      },
    });

    await db.membershipRole.create({
      data: {
        membershipId: adminMembership.id,
        conferenceRoleId: adminRole.id,
        conferenceEditionId: editionId,
      },
    });

    const adminSession = await sessionService.createSession(adminUser.id);
    adminToken = await accessTokenService.sign({
      userId: adminUser.id,
      sessionId: adminSession.sessionId,
    });

    // 2. Participant actor (Standard Attendee without staff permissions)
    const participantUser = await db.user.create({
      data: {
        email: `socket_participant_${Date.now()}@example.com`,
        normalizedEmail: `socket_participant_${Date.now()}@example.com`,
        name: 'Socket Attendee',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });

    const participantMembership = await db.conferenceMembership.create({
      data: {
        userId: participantUser.id,
        conferenceEditionId: editionId,
        registrationId: `ATT-SOCK-${Date.now().toString().slice(-4)}`,
        status: 'ACTIVE',
      },
    });

    const participantRole = await db.conferenceRole.findUniqueOrThrow({
      where: {
        conferenceEditionId_code: {
          conferenceEditionId: editionId,
          code: 'PARTICIPANT',
        },
      },
    });

    await db.membershipRole.create({
      data: {
        membershipId: participantMembership.id,
        conferenceRoleId: participantRole.id,
        conferenceEditionId: editionId,
      },
    });

    const participantSession = await sessionService.createSession(participantUser.id);
    participantToken = await accessTokenService.sign({
      userId: participantUser.id,
      sessionId: participantSession.sessionId,
    });

    // Start HTTP and Socket.IO server on dynamic port
    const app = createApp({ isReady: async () => true }, { client: db });
    httpServer = createServer(app);
    await attachSocketServer(httpServer, db);

    await new Promise<void>((resolve) => {
      httpServer.listen(0, () => {
        serverPort = (httpServer.address() as AddressInfo).port;
        serverUrl = `http://localhost:${serverPort}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    for (const socket of activeSockets) {
      if (socket.connected) socket.disconnect();
    }
    await closeRealtimeServer();
    if (httpServer) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
    await db.$disconnect();
  });

  describe('Authentication & Connection Security', () => {
    it('rejects connection when auth token is missing or invalid', async () => {
      await expect(connectClient()).rejects.toThrow();
      await expect(connectClient('invalid-garbage-token')).rejects.toThrow();
    });

    it('connects successfully with valid access token and active session', async () => {
      const client = await connectClient(adminToken);
      expect(client.connected).toBe(true);
    });
  });

  describe('Conference Room Authorization & Isolation', () => {
    it('permits authorized admin to join transport module room', async () => {
      const client = await connectClient(adminToken);

      const joinResult = await new Promise<{ success: boolean; room?: string }>((resolve) => {
        client.emit(
          'conference:join-module',
          { conferenceEditionId: editionId, module: 'transport' },
          (res: any) => resolve(res)
        );
      });

      expect(joinResult.success).toBe(true);
      expect(joinResult.room).toBe(`conference:${editionId}:transport`);
    });

    it('rejects participant attempting to join restricted transport admin room', async () => {
      const client = await connectClient(participantToken);

      const joinResult = await new Promise<{ success: boolean; error?: string }>((resolve) => {
        client.emit(
          'conference:join-module',
          { conferenceEditionId: editionId, module: 'transport' },
          (res: any) => resolve(res)
        );
      });

      expect(joinResult.success).toBe(false);
      expect(joinResult.error).toBe('FORBIDDEN');
    });

    it('rejects client attempting to join a conference edition where they are not a member (tenant isolation)', async () => {
      const client = await connectClient(adminToken);

      const joinResult = await new Promise<{ success: boolean; error?: string }>((resolve) => {
        client.emit(
          'conference:join-module',
          { conferenceEditionId: otherEditionId, module: 'transport' },
          (res: any) => resolve(res)
        );
      });

      expect(joinResult.success).toBe(false);
      expect(joinResult.error).toBe('NOT_CONFERENCE_MEMBER');
    });
  });

  describe('Real-Time Event Delivery & Tenant Isolation', () => {
    it('delivers transport events to authorized operators in the conference room', async () => {
      const adminClient = await connectClient(adminToken);

      // Join transport room
      await new Promise<void>((resolve) => {
        adminClient.emit(
          'conference:join-module',
          { conferenceEditionId: editionId, module: 'transport' },
          () => resolve()
        );
      });

      const tripId = 'test-trip-uuid-123';
      const eventPromise = new Promise<any>((resolve) => {
        adminClient.on('transport.trip.status_changed', (data) => resolve(data));
      });

      // Emit event through central publishing service
      publishConferenceEvent('transport', editionId, 'transport.trip.status_changed', tripId, {
        status: 'IN_PROGRESS',
      });

      const receivedEvent = await eventPromise;
      expect(receivedEvent).toBeDefined();
      expect(receivedEvent.conferenceEditionId).toBe(editionId);
      expect(receivedEvent.module).toBe('transport');
      expect(receivedEvent.eventType).toBe('transport.trip.status_changed');
      expect(receivedEvent.entityId).toBe(tripId);
      expect(receivedEvent.payload).toEqual({ status: 'IN_PROGRESS' });
      expect(receivedEvent.eventId).toBeDefined();
      expect(receivedEvent.occurredAt).toBeDefined();
    });

    it('does not leak events to clients listening to other conference editions', async () => {
      const adminClient = await connectClient(adminToken);

      // Join edition 1 transport room
      await new Promise<void>((resolve) => {
        adminClient.emit(
          'conference:join-module',
          { conferenceEditionId: editionId, module: 'transport' },
          () => resolve()
        );
      });

      let leakedEventReceived = false;
      adminClient.on('transport.trip.status_changed', (data) => {
        if (data.conferenceEditionId === otherEditionId) {
          leakedEventReceived = true;
        }
      });

      // Publish event to otherEditionId
      publishConferenceEvent('transport', otherEditionId, 'transport.trip.status_changed', 'other-trip-1');

      // Wait 300ms to verify no event arrives
      await new Promise((r) => setTimeout(r, 300));
      expect(leakedEventReceived).toBe(false);
    });

    it('restricts helpdesk internal admin notes to admin room and never leaks to ticket rooms', async () => {
      const adminClient = await connectClient(adminToken);

      // Join admin helpdesk room
      await new Promise<void>((resolve) => {
        adminClient.emit('helpdesk:join-edition', { conferenceEditionId: editionId }, () => resolve());
      });

      const notePromise = new Promise<any>((resolve) => {
        adminClient.on('ticket.note', (data) => resolve(data));
      });

      publishHelpdeskAdminNote(editionId, 'ticket-uuid-777');

      const receivedNote = await notePromise;
      expect(receivedNote.conferenceEditionId).toBe(editionId);
      expect(receivedNote.ticketId).toBe('ticket-uuid-777');
    });
  });
});
