import { apiClient } from '../services/api-client.service';
import type {
  VenueHierarchyItem,
  TransportRouteItem,
  TransportRequestItem,
  CreateTransportRequestInput,
} from '../types/venue-transport';

export const venueTransportApi = {
  /**
   * Fetch conference campus, building, room, and facility hierarchy
   */
  async getVenues(
    conferenceEditionId: string
  ): Promise<VenueHierarchyItem[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: VenueHierarchyItem[];
    }>(`/conferences/${conferenceEditionId}/locations/hierarchy`);
    return response.data.data;
  },

  /**
   * Fetch scheduled conference shuttle routes and stops
   */
  async getRoutes(
    conferenceEditionId: string
  ): Promise<TransportRouteItem[]> {
    const response = await apiClient.get<{
      success: boolean;
      data: TransportRouteItem[];
    }>(`/conferences/${conferenceEditionId}/transport/routes`);
    return response.data.data;
  },

  /**
   * Fetch participant's own transport requests (airport/railway transfers)
   */
  async getMyRequests(
    conferenceEditionId: string
  ): Promise<{ items: TransportRequestItem[]; pagination: unknown }> {
    const response = await apiClient.get<{
      success: boolean;
      data: { items: TransportRequestItem[]; pagination: unknown };
    }>(`/conferences/${conferenceEditionId}/me/transport-requests`);
    return response.data.data;
  },

  /**
   * Submit an airport or station transfer request
   */
  async createRequest(
    conferenceEditionId: string,
    input: CreateTransportRequestInput
  ): Promise<TransportRequestItem> {
    const response = await apiClient.post<{
      success: boolean;
      data: TransportRequestItem;
    }>(`/conferences/${conferenceEditionId}/me/transport-requests`, input);
    return response.data.data;
  },

  /**
   * Cancel own transport request
   */
  async cancelRequest(
    conferenceEditionId: string,
    requestId: string
  ): Promise<TransportRequestItem> {
    const response = await apiClient.post<{
      success: boolean;
      data: TransportRequestItem;
    }>(`/conferences/${conferenceEditionId}/me/transport-requests/${requestId}/cancel`, {});
    return response.data.data;
  },
};
