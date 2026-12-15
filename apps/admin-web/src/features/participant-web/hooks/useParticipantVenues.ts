'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ParticipantApiError } from '../api/participant-client';
import {
  participantVenuesApi,
  type MyTransportRequestsResult,
  type TransportRouteItem,
  type VenueHierarchyItem,
} from '../api/participant-venues';

export const participantVenueQueryKeys = {
  all: (editionId?: string, userId?: string) =>
    ['participant', 'venues-transport', editionId, userId] as const,
  venues: (editionId?: string) =>
    ['participant', 'venues-transport', editionId, 'venues'] as const,
  routes: (editionId?: string) =>
    ['participant', 'venues-transport', editionId, 'routes'] as const,
  myRequests: (editionId?: string, userId?: string) =>
    ['participant', 'venues-transport', editionId, userId, 'my-requests'] as const,
};

function shouldRetryVenueQuery(failureCount: number, err: unknown): boolean {
  if (
    err instanceof ParticipantApiError &&
    (err.status === 401 || err.status === 403 || err.status === 404)
  ) {
    return false;
  }
  return failureCount < 1;
}

export function useParticipantVenuesAndTransport(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  canViewTransfers = true,
) {
  const venuesQuery = useQuery<VenueHierarchyItem[]>({
    queryKey: participantVenueQueryKeys.venues(conferenceEditionId),
    queryFn: ({ signal }) => participantVenuesApi.getVenues(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 120_000,
    retry: shouldRetryVenueQuery,
  });

  const routesQuery = useQuery<TransportRouteItem[]>({
    queryKey: participantVenueQueryKeys.routes(conferenceEditionId),
    queryFn: ({ signal }) => participantVenuesApi.getRoutes(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 120_000,
    retry: shouldRetryVenueQuery,
  });

  const myRequestsQuery = useQuery<MyTransportRequestsResult>({
    queryKey: participantVenueQueryKeys.myRequests(conferenceEditionId, userId),
    queryFn: ({ signal }) => participantVenuesApi.getMyRequests(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId && userId && canViewTransfers),
    staleTime: 60_000,
    retry: shouldRetryVenueQuery,
  });

  return {
    venuesQuery,
    routesQuery,
    myRequestsQuery,
    venues: venuesQuery.data ?? [],
    routes: routesQuery.data ?? [],
    myRequests: myRequestsQuery.data?.items ?? [],
    transfersRestricted: Boolean(myRequestsQuery.data?.permissionRestricted) || !canViewTransfers,
  };
}

export function useCancelTransportRequest(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => {
      if (!conferenceEditionId) {
        throw new Error('Select a conference edition first.');
      }
      return participantVenuesApi.cancelRequest(conferenceEditionId, requestId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantVenueQueryKeys.myRequests(conferenceEditionId, userId),
      });
    },
  });
}
