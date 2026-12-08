/**
 * Helpdesk Socket Re-export & Backward Compatibility Layer
 *
 * All central Socket.IO initialization and conference event publishing
 * is managed by `src/infrastructure/realtime/socket-server.ts`.
 */

export {
  attachSocketServer as attachHelpdeskSocket,
  attachSocketServer,
  publishConferenceEvent,
  publishHelpdeskEvent,
  publishHelpdeskAdminNote,
  closeRealtimeServer,
  io,
} from '../../infrastructure/realtime/socket-server.js';

export {
  MODULE_PERMISSIONS,
  type RealtimeModule,
  type ConferenceRealtimeEvent,
} from '../../infrastructure/realtime/socket-types.js';
