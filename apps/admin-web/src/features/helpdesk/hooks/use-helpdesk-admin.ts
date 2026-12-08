'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/components/providers/session-provider';
import { helpdeskAdminApi } from '../api/helpdesk-api';
import { subscribeRealtime } from '@/lib/realtime/socket-client';
import type {
  AdminTicketFilters,
  SupportTicketStatus,
  SupportTicketPriority,
  SupportTicketCategory,
} from '../schemas/helpdesk-types';

export function useHelpdeskMetrics(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('helpdesk.ticket.read') ||
    hasPermission('helpdesk.ticket.manage') ||
    hasPermission('settings.manage');
  return useQuery({
    queryKey: ['helpdesk-metrics', editionId],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return helpdeskAdminApi.getMetrics(accessToken, editionId, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 1000 * 30, // 30s
  });
}

export function useHelpdeskStaff(editionId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const canRead =
    hasPermission('helpdesk.ticket.read') ||
    hasPermission('helpdesk.ticket.manage') ||
    hasPermission('settings.manage');
  return useQuery({
    queryKey: ['helpdesk-staff', editionId],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return helpdeskAdminApi.listStaff(accessToken, editionId, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
    staleTime: 1000 * 60 * 5, // 5m
  });
}

export function useHelpdeskTickets(editionId: string | undefined, filters: AdminTicketFilters) {
  const { accessToken, hasPermission } = useSession();
  const queryClient = useQueryClient();
  const canRead =
    hasPermission('helpdesk.ticket.read') ||
    hasPermission('helpdesk.ticket.manage') ||
    hasPermission('settings.manage');
  useEffect(() => {
    if (!editionId || !accessToken || !canRead) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets-admin', editionId] });
      void queryClient.invalidateQueries({ queryKey: ['helpdesk-metrics', editionId] });
    };
    return subscribeRealtime(accessToken, editionId, 'helpdesk', ['ticket.updated', 'ticket.message', 'ticket.note'], refresh);
  }, [editionId, accessToken, queryClient, canRead]);
  return useQuery({
    queryKey: ['helpdesk-tickets-admin', editionId, filters],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return helpdeskAdminApi.listTickets(accessToken, editionId, filters, signal);
    },
    enabled: Boolean(accessToken && editionId && canRead),
  });
}

export function useHelpdeskTicket(editionId: string | undefined, ticketId: string | undefined) {
  const { accessToken, hasPermission } = useSession();
  const queryClient = useQueryClient();
  const canRead =
    hasPermission('helpdesk.ticket.read') ||
    hasPermission('helpdesk.ticket.manage') ||
    hasPermission('settings.manage');
  useEffect(() => {
    if (!editionId || !ticketId || !accessToken || !canRead) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['helpdesk-ticket-admin', editionId, ticketId] });
      void queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets-admin', editionId] });
    };
    return subscribeRealtime(accessToken, editionId, 'helpdesk', ['ticket.updated', 'ticket.message', 'ticket.note'], refresh, ticketId);
  }, [editionId, ticketId, accessToken, queryClient, canRead]);
  return useQuery({
    queryKey: ['helpdesk-ticket-admin', editionId, ticketId],
    queryFn: ({ signal }) => {
      if (!accessToken || !editionId || !ticketId) throw new Error('Ticket not specified.');
      return helpdeskAdminApi.getTicket(accessToken, editionId, ticketId, signal);
    },
    enabled: Boolean(accessToken && editionId && ticketId && canRead),
  });
}

export function useHelpdeskMutations(editionId: string | undefined) {
  const { accessToken } = useSession();
  const queryClient = useQueryClient();

  const refreshList = async () => {
    await queryClient.invalidateQueries({ queryKey: ['helpdesk-tickets-admin', editionId] });
    await queryClient.invalidateQueries({ queryKey: ['helpdesk-metrics', editionId] });
  };

  const refreshDetail = async (id: string) => {
    await queryClient.invalidateQueries({ queryKey: ['helpdesk-ticket-admin', editionId, id] });
    await refreshList();
  };

  const updateTicket = useMutation({
    mutationFn: ({
      id,
      input,
    }: {
      id: string;
      input: { status?: SupportTicketStatus; priority?: SupportTicketPriority; category?: SupportTicketCategory };
    }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return helpdeskAdminApi.updateTicket(accessToken, editionId, id, input);
    },
    onSuccess: (_, vars) => refreshDetail(vars.id),
  });

  const assignTicket = useMutation({
    mutationFn: ({ id, assignedToMembershipId }: { id: string; assignedToMembershipId: string | null }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return helpdeskAdminApi.assignTicket(accessToken, editionId, id, assignedToMembershipId);
    },
    onSuccess: (_, vars) => refreshDetail(vars.id),
  });

  const replyToParticipant = useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return helpdeskAdminApi.replyToParticipant(accessToken, editionId, id, message);
    },
    onSuccess: (_, vars) => refreshDetail(vars.id),
  });

  const addInternalNote = useMutation({
    mutationFn: ({ id, message }: { id: string; message: string }) => {
      if (!accessToken || !editionId) throw new Error('Select a conference edition first.');
      return helpdeskAdminApi.addInternalNote(accessToken, editionId, id, message);
    },
    onSuccess: (_, vars) => refreshDetail(vars.id),
  });

  return {
    updateTicket,
    assignTicket,
    replyToParticipant,
    addInternalNote,
  };
}
