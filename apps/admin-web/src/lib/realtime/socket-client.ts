'use client';

import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

export type RealtimeConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

let socket: Socket | undefined;
let connectedToken: string | undefined;
let currentStatus: RealtimeConnectionStatus = 'disconnected';
const statusListeners = new Set<(status: RealtimeConnectionStatus) => void>();
const joined = new Map<string, { count: number; ticketIds: Set<string> }>();

// Event deduplication cache
const processedEventIds = new Set<string>();
const MAX_PROCESSED_EVENTS = 500;

function setStatus(next: RealtimeConnectionStatus) {
  if (currentStatus === next) return;
  currentStatus = next;
  for (const listener of statusListeners) {
    listener(next);
  }
}

/**
 * Central client-side Socket.IO subscription manager.
 * Reuses a single authenticated socket per session and dynamically joins conference module rooms.
 */
export function subscribeRealtime(
  token: string,
  editionId: string,
  module: 'helpdesk' | 'transport' | 'attendance' | 'volunteers' | 'notifications' | 'certificates',
  events: string[],
  onEvent: () => void,
  ticketId?: string
) {
  const apiUrl = process.env.NEXT_PUBLIC_BACKEND_API_URL?.replace(/\/api\/v1\/?$/, '');
  if (!apiUrl || !token || !editionId) return () => {};

  if (!socket || connectedToken !== token) {
    socket?.disconnect();
    joined.clear();
    connectedToken = token;
    setStatus('reconnecting');

    socket = io(apiUrl, {
      auth: { token },
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socket.on('connect', () => {
      setStatus('connected');
      // Rejoin all active subscriptions on connect / reconnect
      for (const [room, subscription] of joined) {
        if (room.endsWith(':helpdesk')) {
          const conferenceEditionId = room.split(':')[1];
          socket?.emit('helpdesk:join-edition', { conferenceEditionId });
          for (const activeTicketId of subscription.ticketIds) {
            socket?.emit('helpdesk:join', { conferenceEditionId, ticketId: activeTicketId });
          }
        } else {
          const [, edition, mod] = room.split(':');
          socket?.emit('conference:join-module', { conferenceEditionId: edition, module: mod });
        }
      }
    });

    socket.on('disconnect', () => {
      setStatus('disconnected');
    });

    socket.on('connect_error', () => {
      setStatus('reconnecting');
    });
  }

  const room =
    module === 'helpdesk'
      ? `edition:${editionId}:helpdesk`
      : `conference:${editionId}:${module}`;
  const subscription = joined.get(room) ?? { count: 0, ticketIds: new Set<string>() };
  subscription.count += 1;
  if (ticketId) subscription.ticketIds.add(ticketId);
  joined.set(room, subscription);

  if (socket.connected) {
    if (module === 'helpdesk') {
      socket.emit('helpdesk:join-edition', { conferenceEditionId: editionId });
      if (ticketId) socket.emit('helpdesk:join', { conferenceEditionId: editionId, ticketId });
    } else {
      socket.emit('conference:join-module', { conferenceEditionId: editionId, module });
    }
  }

  // Deduplicated event handler wrapper
  const deduplicatedHandler = (data?: { eventId?: string }) => {
    if (data?.eventId) {
      if (processedEventIds.has(data.eventId)) return;
      processedEventIds.add(data.eventId);
      if (processedEventIds.size > MAX_PROCESSED_EVENTS) {
        const first = processedEventIds.values().next().value;
        if (first) processedEventIds.delete(first);
      }
    }
    onEvent();
  };

  for (const event of events) {
    socket.on(event, deduplicatedHandler);
  }

  return () => {
    for (const event of events) {
      socket?.off(event, deduplicatedHandler);
    }
    const active = joined.get(room);
    if (active) {
      active.count -= 1;
      if (ticketId) active.ticketIds.delete(ticketId);
      if (active.count <= 0) joined.delete(room);
      else joined.set(room, active);
    }
    if (!joined.size) {
      socket?.disconnect();
      socket = undefined;
      connectedToken = undefined;
      setStatus('disconnected');
    }
  };
}

/**
 * React hook to observe live real-time connection status across the application.
 */
export function useRealtimeStatus() {
  const [status, setStatusState] = useState<RealtimeConnectionStatus>(currentStatus);

  useEffect(() => {
    setStatusState(currentStatus);
    const listener = (newStatus: RealtimeConnectionStatus) => setStatusState(newStatus);
    statusListeners.add(listener);
    return () => {
      statusListeners.delete(listener);
    };
  }, []);

  return {
    status,
    isConnected: status === 'connected',
    isReconnecting: status === 'reconnecting',
    isDisconnected: status === 'disconnected',
  };
}
