'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ParticipantApiError } from '../api/participant-client';
import {
  participantHelpdeskApi,
  type CreateMessagePayload,
  type CreateTicketPayload,
  type SupportTicketDetail,
  type TicketListQuery,
  type TicketListResponse,
} from '../api/participant-helpdesk';

export const participantHelpdeskQueryKeys = {
  all: (editionId?: string, userId?: string) =>
    ['participant', 'helpdesk', editionId, userId] as const,
  list: (editionId?: string, userId?: string, params?: TicketListQuery) =>
    [
      'participant',
      'helpdesk',
      editionId,
      userId,
      'list',
      params?.status ?? 'ALL',
      params?.category ?? 'ALL',
      params?.search ?? '',
      params?.page ?? 1,
      params?.limit ?? 20,
    ] as const,
  detail: (editionId?: string, ticketId?: string, userId?: string) =>
    ['participant', 'helpdesk', editionId, userId, 'detail', ticketId] as const,
};

function shouldRetryHelpdeskQuery(failureCount: number, err: unknown): boolean {
  if (
    err instanceof ParticipantApiError &&
    (err.status === 401 || err.status === 403 || err.status === 404)
  ) {
    return false;
  }
  return failureCount < 1;
}

export function useParticipantHelpdeskTickets(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  params: TicketListQuery = {},
) {
  return useQuery<TicketListResponse>({
    queryKey: participantHelpdeskQueryKeys.list(conferenceEditionId, userId, params),
    queryFn: ({ signal }) =>
      participantHelpdeskApi.listTickets(conferenceEditionId!, params, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 30_000,
    retry: shouldRetryHelpdeskQuery,
  });
}

export function useParticipantTicketDetail(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  ticketId: string,
) {
  return useQuery<SupportTicketDetail>({
    queryKey: participantHelpdeskQueryKeys.detail(conferenceEditionId, ticketId, userId),
    queryFn: ({ signal }) =>
      participantHelpdeskApi.getTicketDetail(conferenceEditionId!, ticketId, signal),
    enabled: Boolean(conferenceEditionId && userId && ticketId),
    staleTime: 20_000,
    retry: shouldRetryHelpdeskQuery,
  });
}

export function useCreateParticipantTicket(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTicketPayload) => {
      if (!conferenceEditionId) {
        throw new Error('Select a conference edition first.');
      }
      return participantHelpdeskApi.createTicket(conferenceEditionId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantHelpdeskQueryKeys.all(conferenceEditionId, userId),
      });
    },
  });
}

export function useReplyParticipantTicket(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  ticketId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMessagePayload) => {
      if (!conferenceEditionId) {
        throw new Error('Select a conference edition first.');
      }
      return participantHelpdeskApi.replyTicket(conferenceEditionId, ticketId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantHelpdeskQueryKeys.detail(conferenceEditionId, ticketId, userId),
      });
      queryClient.invalidateQueries({
        queryKey: participantHelpdeskQueryKeys.all(conferenceEditionId, userId),
      });
    },
  });
}

export function useCloseParticipantTicket(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  ticketId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!conferenceEditionId) {
        throw new Error('Select a conference edition first.');
      }
      return participantHelpdeskApi.closeTicket(conferenceEditionId, ticketId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantHelpdeskQueryKeys.detail(conferenceEditionId, ticketId, userId),
      });
      queryClient.invalidateQueries({
        queryKey: participantHelpdeskQueryKeys.all(conferenceEditionId, userId),
      });
    },
  });
}

export function useReopenParticipantTicket(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  ticketId: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!conferenceEditionId) {
        throw new Error('Select a conference edition first.');
      }
      return participantHelpdeskApi.reopenTicket(conferenceEditionId, ticketId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantHelpdeskQueryKeys.detail(conferenceEditionId, ticketId, userId),
      });
      queryClient.invalidateQueries({
        queryKey: participantHelpdeskQueryKeys.all(conferenceEditionId, userId),
      });
    },
  });
}
