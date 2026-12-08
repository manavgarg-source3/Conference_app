import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { venueTransportApi } from '../../../api/venue-transport.api';
import { useAuth } from '../../auth/AuthContext';
import type {
  VenueHierarchyItem,
  TransportRouteItem,
  TransportRequestItem,
} from '../../../types/venue-transport';

export const venueTransportKeys = {
  venues: (editionId: string) => ['venues', 'hierarchy', editionId] as const,
  routes: (editionId: string) => ['transport', 'routes', editionId] as const,
  requests: (editionId: string, userId: string) => ['transport', 'requests', editionId, userId] as const,
};

export function useVenuesAndTransport(conferenceEditionId: string, includeTransport = true) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous';

  const venuesQuery = useQuery<VenueHierarchyItem[]>({
    queryKey: venueTransportKeys.venues(conferenceEditionId),
    queryFn: () => venueTransportApi.getVenues(conferenceEditionId),
    enabled: Boolean(conferenceEditionId),
    staleTime: 1000 * 60 * 10, // 10 minutes
  });

  const routesQuery = useQuery<TransportRouteItem[]>({
    queryKey: venueTransportKeys.routes(conferenceEditionId),
    queryFn: () => venueTransportApi.getRoutes(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && includeTransport),
    staleTime: 1000 * 60 * 10, // 10 minutes
  });

  const requestsQuery = useQuery<{ items: TransportRequestItem[]; pagination: unknown }>({
    queryKey: venueTransportKeys.requests(conferenceEditionId, userId),
    queryFn: () => venueTransportApi.getMyRequests(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && includeTransport && user?.id),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  const cancelMutation = useMutation({
    mutationFn: (requestId: string) =>
      venueTransportApi.cancelRequest(conferenceEditionId, requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: venueTransportKeys.requests(conferenceEditionId, userId),
      });
    },
  });

  const refetchAll = async () => {
    await Promise.all([
      venuesQuery.refetch(),
      ...(includeTransport ? [routesQuery.refetch(), requestsQuery.refetch()] : []),
    ]);
  };

  return {
    venues: venuesQuery.data ?? [],
    routes: routesQuery.data ?? [],
    myRequests: requestsQuery.data?.items ?? [],
    isLoading:
      venuesQuery.isLoading || (includeTransport && (routesQuery.isLoading || requestsQuery.isLoading)),
    isRefetching:
      venuesQuery.isRefetching ||
      (includeTransport && (routesQuery.isRefetching || requestsQuery.isRefetching)),
    cancelRequest: cancelMutation.mutateAsync,
    isCancelling: cancelMutation.isPending,
    refetch: refetchAll,
  };
}
