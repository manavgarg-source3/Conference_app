# Real-Time Socket.IO Infrastructure Architecture & Operations Guide

## 1. Executive Summary & Overview
This document specifies the architecture, security policies, room taxonomy, event catalog, and scaling strategy of the real-time Socket.IO communication layer implemented across the **Conference Management Platform**.

The real-time infrastructure provides event-driven UI updates and background data synchronization for authorized **Admin Web** operators, volunteer coordinators, and support staff without requiring manual browser refreshes or high-frequency polling.

### Key Tenets
1. **Source of Truth**: REST APIs persist all entities to PostgreSQL via Prisma. Socket.IO emits events *after* successful database commits.
2. **Channel Division**:
   - **Socket.IO**: Powers administrative dashboards, operational tracking, and active live sessions (Transport, Attendance, Volunteers, Campaign Deliveries, Helpdesk).
   - **Firebase Cloud Messaging (FCM)**: Exclusively powers background participant push notifications on mobile devices. Socket.IO is not used for mobile participant background push.
3. **Multi-Tenant Isolation**: Sockets are bound to active user sessions and conference editions. No socket client receives events outside its authorized conference edition or assigned permission scopes.

---

## 2. Server Infrastructure & Topology

The core socket server is implemented in [`apps/backend/src/infrastructure/realtime/socket-server.ts`](file:///c:/Users/Central%20library/Desktop/conferenceApp/conference-platform/apps/backend/src/infrastructure/realtime/socket-server.ts).

```
                      +-----------------------------+
                      |   Admin Web / Staff UI      |
                      +--------------+--------------+
                                     |
                                     | WebSocket / Polling (Auth Bearer JWT)
                                     v
                      +-----------------------------+
                      |      Express / HTTP Server  |
                      |   (Socket.IO Server Engine) |
                      +--------------+--------------+
                                     |
                +--------------------+--------------------+
                |                                         |
                v                                         v
   +--------------------------+              +--------------------------+
   | In-Memory Socket Adapter |              |   Redis Socket Adapter   |
   | (Single Instance / Dev)  |              | (@socket.io/redis-adapter|
   +--------------------------+              | Multi-Instance Cluster)  |
                                             +--------------------------+
```

### Connection & Authentication Lifecycle
1. **Connection Handshake**:
   - Client sends token in `auth.token` or `Authorization: Bearer <token>`.
   - Middleware extracts JWT, verifies cryptographic signature using `accessTokenService.verify(...)`.
   - Validates user active session in database (`prisma.userSession.findUnique`) ensuring revoked or expired sessions are rejected immediately.
   - Attaches `socket.data.user = { userId, sessionId, email }`.
2. **Room Subscriptions (`conference:join-module`)**:
   - Client emits `conference:join-module` with `{ conferenceEditionId, module }`.
   - Socket server queries `prisma.conferenceMembership` for the user in `conferenceEditionId`.
   - Checks role grants against `MODULE_PERMISSIONS[module]`.
   - If authorized, joins `conference:${conferenceEditionId}:${module}` and responds with `{ success: true, room }`.
   - If unauthorized or not a member, rejects with `{ success: false, error: '...' }` without admitting socket to the room.
3. **Helpdesk Subscriptions**:
   - `helpdesk:join-edition`: Requires staff permission (`helpdesk.ticket.read.all`). Joins `edition:${editionId}:helpdesk`.
   - `helpdesk:join`: For participants and staff to join specific ticket room `ticket:${ticketId}` after verifying ownership or support permission.

---

## 3. Room Taxonomy & Permissions

| Room Pattern | Target Audience | Required Role / Permission |
| :--- | :--- | :--- |
| `conference:${editionId}:transport` | Transport Managers, Fleet Dispatchers | Active membership + `transport.request.read` |
| `conference:${editionId}:attendance` | Attendance Staff, Security, Check-in Desks | Active membership + `attendance.record.read` |
| `conference:${editionId}:volunteers` | Volunteer Coordinators, Operations Leads | Active membership + `volunteer.shift.manage` |
| `conference:${editionId}:notifications` | Notification Admins, Broadcast Leads | Active membership + `notification.campaign.read` |
| `edition:${editionId}:helpdesk` | Support Agents, Helpdesk Admins | Active membership + `helpdesk.ticket.read.all` |
| `ticket:${ticketId}` | Ticket Creator & Support Agents | Participant creator or staff with `helpdesk.ticket.read.all` |

---

## 4. Event Catalog & Payload Specifications

All broadcast events conform to the standardized envelope `ConferenceRealtimeEvent`:

```typescript
export interface ConferenceRealtimeEvent<T = unknown> {
  eventId: string;             // UUID v4 unique event identifier (for deduplication)
  conferenceEditionId: string; // Tenant Conference Edition UUID
  module: RealtimeModule;      // 'transport' | 'attendance' | 'volunteers' | 'notifications' | 'helpdesk'
  event: string;               // Qualified event name
  occurredAt: string;          // ISO 8601 UTC timestamp
  entityId: string;            // Primary entity ID affected
  payload?: T;                 // Lightweight metadata / summary
}
```

### 4.1 Transport Operations
- `transport.transfer_request.created`
- `transport.transfer_request.updated`
- `transport.stop.updated`
- `transport.route.updated`
- `transport.vehicle.updated`
- `transport.driver.updated`
- `transport.trip.created`
- `transport.trip.status_changed`
- `transport.allocation.created`
- `transport.allocation.updated`

### 4.2 Attendance & Check-in Dashboard
- `attendance.checkin.created` (Manual check-ins, barcode scans, and geofence auto-checkins)
- `attendance.checkout.created`
- `attendance.checkin.updated` (Attendance corrections / approvals)
- `attendance.session.count_updated` (Live session headcount increments)

### 4.3 Volunteer Operations
- `volunteer.assignment.created`
- `volunteer.assignment.updated` (Acceptance, decline, checkout, supervisor overrides)
- `volunteer.task.status_changed` (Duty board transitions)

### 4.4 Notification Center
- `notification.campaign.created`
- `notification.campaign.scheduled`
- `notification.campaign.started`
- `notification.campaign.progress` (Real-time progress counters: sent, failed, remaining)
- `notification.campaign.completed`
- `notification.campaign.cancelled`

### 4.5 Helpdesk Operations
- `ticket.updated` (Status transition, priority changes)
- `ticket.message` (New public ticket message from participant or support agent)
- `ticket.note` (Internal private staff note, published exclusively to `edition:${editionId}:helpdesk`)

---

## 5. Client Resilience & Reliability

The Admin Web client is located at [`apps/admin-web/src/lib/realtime/socket-client.ts`](file:///c:/Users/Central%20library/Desktop/conferenceApp/conference-platform/apps/admin-web/src/lib/realtime/socket-client.ts).

### Reliability Features
1. **Connection State Tracking**: Exposes `useRealtimeStatus()` hook and reactive listeners for `'connected' | 'reconnecting' | 'disconnected'`.
2. **Visual Real-Time Indicator**: [`RealtimeStatusIndicator`](file:///c:/Users/Central%20library/Desktop/conferenceApp/conference-platform/apps/admin-web/src/components/app-shell/realtime-status-indicator.tsx) renders in the Admin Web topbar with clear live/reconnecting/offline states.
3. **Automatic Room Rejoining**: When a reconnection event fires after network drops, the client automatically re-subscribes to all active rooms in its internal subscription set.
4. **Event Deduplication**: A sliding cache of the last 500 `eventId`s is maintained in memory. If an identical event is re-received during connection jitter, duplicate REST refetches or duplicate toasts are discarded.

---

## 6. Multi-Instance Scaling with Redis Adapter

For production multi-node container environments (e.g. Docker Swarm, Kubernetes, Google Cloud Run):
- Set `REDIS_URL=redis://redis:6379`.
- The backend automatically initializes `@socket.io/redis-adapter` with dual pub/sub Redis clients.
- Events published on any node are broadcast seamlessly across all connected clients on all nodes.
- When `REDIS_URL` is omitted, the socket server falls back gracefully to in-memory event dispatch.

---

## 7. Verification Matrix

| Area | Suite | Status |
| :--- | :--- | :--- |
| **Backend Integration Tests** | `apps/backend/tests/integration/realtime-socket.test.ts` (8 tests) | PASS |
| **Backend Typecheck** | `apps/backend` (`tsc --noEmit`) | PASS |
| **Admin Web Unit Tests** | `apps/admin-web/src/lib/realtime/socket-client.test.ts` (2 tests) | PASS |
| **Admin Web Shell Tests** | `apps/admin-web/src/components/app-shell/shell.test.tsx` (10 tests) | PASS |
| **Admin Web Typecheck** | `apps/admin-web` (`tsc --noEmit`) | PASS |
| **Mobile Typecheck** | `apps/mobile` (`tsc --noEmit`) | PASS |
