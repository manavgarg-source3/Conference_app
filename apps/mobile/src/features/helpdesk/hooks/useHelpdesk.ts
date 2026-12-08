import { useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { helpdeskApi } from '../../../api/helpdesk.api';
import { useAuth } from '../../auth/AuthContext';
import { useNetworkStatus } from '../../network/useNetworkStatus';
import { HelpdeskOfflineService } from '../services/helpdesk-offline.service';
import { secureStorage } from '../../../services/secure-storage.service';
import { getBaseUrl } from '../../../services/api-client.service';
import type {
  CreateTicketPayload,
  CreateMessagePayload,
  TicketListResponse,
  SupportTicketDetail,
} from '../../../types/helpdesk';

export function useHelpdeskTickets(
  conferenceEditionId: string,
  params?: { status?: string; category?: string; search?: string; page?: number; limit?: number }
) {
  return useQuery<TicketListResponse>({
    queryKey: ['helpdesk-tickets', conferenceEditionId, params],
    queryFn: () => helpdeskApi.listTickets(conferenceEditionId, params),
    enabled: Boolean(conferenceEditionId),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

export function useTicketDetail(conferenceEditionId: string, ticketId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    let socket: ReturnType<typeof io> | undefined;
    let cancelled = false;
    void secureStorage.getTokens().then(({ accessToken }) => {
      if (!accessToken || cancelled) return;
      const base = getBaseUrl().replace(/\/api\/v1\/?$/, '');
      socket = io(base, { auth: { token: accessToken }, transports: ['websocket'] });
      socket.on('connect', () => socket?.emit('helpdesk:join', { conferenceEditionId, ticketId }));
      const refresh = () => {
        void queryClient.invalidateQueries({ queryKey: ['helpdesk-ticket', conferenceEditionId, ticketId] });
        void queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets', conferenceEditionId] });
      };
      socket.on('ticket.updated', refresh);
      socket.on('ticket.message', refresh);
    });
    return () => { cancelled = true; socket?.disconnect(); };
  }, [conferenceEditionId, ticketId, queryClient]);
  return useQuery<SupportTicketDetail>({
    queryKey: ['helpdesk-ticket', conferenceEditionId, ticketId],
    queryFn: () => helpdeskApi.getTicketDetail(conferenceEditionId, ticketId),
    enabled: Boolean(conferenceEditionId && ticketId),
    staleTime: 1000 * 30, // 30 seconds
  });
}

export function useCreateTicket(conferenceEditionId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { isOffline } = useNetworkStatus();

  return useMutation({
    mutationFn: async (payload: CreateTicketPayload) => {
      if (isOffline) {
        if (!user?.id) throw new Error('User required for offline ticket queue');
        const queued = await HelpdeskOfflineService.enqueuePendingTicket(
          user.id,
          conferenceEditionId,
          payload
        );
        return {
          id: queued.id,
          ticketNumber: 'PENDING-SYNC',
          subject: payload.subject,
          description: payload.description,
          category: payload.category,
          priority: payload.priority || 'NORMAL',
          status: 'OPEN' as const,
          createdAt: queued.createdAt,
          updatedAt: queued.createdAt,
          messageCount: 1,
          attachmentCount: payload.attachment ? 1 : 0,
          latestResponse: null,
          isOfflineQueued: true,
        };
      }
      return helpdeskApi.createTicket(conferenceEditionId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets', conferenceEditionId] });
    },
  });
}

export function useReplyTicket(conferenceEditionId: string, ticketId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { isOffline } = useNetworkStatus();

  return useMutation({
    mutationFn: async (payload: CreateMessagePayload) => {
      if (isOffline) {
        if (!user?.id) throw new Error('User required for offline message queue');
        const queued = await HelpdeskOfflineService.enqueuePendingMessage(
          user.id,
          conferenceEditionId,
          ticketId,
          payload
        );
        return {
          id: queued.id,
          message: payload.message,
          createdAt: queued.createdAt,
          isSupport: false,
          senderName: user.name || 'You',
          attachments: payload.attachment ? [payload.attachment] : [],
          isOfflineQueued: true,
        };
      }
      return helpdeskApi.replyTicket(conferenceEditionId, ticketId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk-ticket', conferenceEditionId, ticketId] });
      queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets', conferenceEditionId] });
    },
  });
}

export function useCloseTicket(conferenceEditionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ticketId: string) => helpdeskApi.closeTicket(conferenceEditionId, ticketId),
    onSuccess: (_data, ticketId) => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk-ticket', conferenceEditionId, ticketId] });
      queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets', conferenceEditionId] });
    },
  });
}

export function useReopenTicket(conferenceEditionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ticketId: string) => helpdeskApi.reopenTicket(conferenceEditionId, ticketId),
    onSuccess: (_data, ticketId) => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk-ticket', conferenceEditionId, ticketId] });
      queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets', conferenceEditionId] });
    },
  });
}

/**
 * Background auto-synchronization for offline tickets and replies
 */
export function useHelpdeskOfflineSync(conferenceEditionId: string) {
  const { user } = useAuth();
  const { isOffline } = useNetworkStatus();
  const queryClient = useQueryClient();

  const sync = useCallback(async () => {
    if (isOffline || !user?.id || !conferenceEditionId) return;

    // 1. Sync pending tickets
    const pendingTickets = await HelpdeskOfflineService.getPendingTickets(user.id, conferenceEditionId);
    for (const item of pendingTickets) {
      try {
        await helpdeskApi.createTicket(conferenceEditionId, item.payload);
        await HelpdeskOfflineService.removePendingTicket(user.id, conferenceEditionId, item.clientSubmissionId);
      } catch {
        // Leave in queue for next retry
      }
    }

    // 2. Sync pending messages
    const pendingMessages = await HelpdeskOfflineService.getPendingMessages(user.id, conferenceEditionId);
    for (const msg of pendingMessages) {
      try {
        await helpdeskApi.replyTicket(conferenceEditionId, msg.ticketId, msg.payload);
        await HelpdeskOfflineService.removePendingMessage(user.id, conferenceEditionId, msg.clientSubmissionId);
      } catch {
        // Leave in queue for next retry
      }
    }

    if (pendingTickets.length > 0 || pendingMessages.length > 0) {
      queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets', conferenceEditionId] });
    }
  }, [isOffline, user?.id, conferenceEditionId, queryClient]);

  useEffect(() => {
    if (!isOffline) {
      sync();
    }
  }, [isOffline, sync]);

  return { sync };
}
