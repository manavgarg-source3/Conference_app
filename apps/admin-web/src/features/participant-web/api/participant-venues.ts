import { ParticipantApiError, participantRequest } from './participant-client';

export interface FacilityItem {
  id: string;
  name: string;
  facilityType: string;
  locationDescription: string | null;
}

export interface RoomItem {
  id: string;
  name: string;
  roomCode: string;
  floorNumber: number;
  capacity: number;
  isAccessible: boolean;
  latitude?: number | null;
  longitude?: number | null;
  indoorX?: number | null;
  indoorY?: number | null;
  floor?: {
    id: string;
    name: string;
    floorNumber: number;
    floorPlanUrl: string | null;
  } | null;
  facilities: FacilityItem[];
  _count?: {
    sessions: number;
  };
}

export interface BuildingItem {
  id: string;
  name: string;
  buildingCode: string;
  floors: number;
  latitude?: number | null;
  longitude?: number | null;
  floorPlanUrl?: string | null;
  rooms: RoomItem[];
  facilities: FacilityItem[];
}

export interface VenueHierarchyItem {
  id: string;
  name: string;
  venueCode: string;
  category?: string | null;
  address: string | null;
  city: string | null;
  state?: string | null;
  country?: string | null;
  postalCode?: string | null;
  description?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  accessibilityInfo?: string | null;
  parkingInfo?: string | null;
  isActive?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  mapZoom?: number | null;
  entranceLatitude?: number | null;
  entranceLongitude?: number | null;
  buildings: BuildingItem[];
  rooms: RoomItem[];
  facilities: FacilityItem[];
}

export interface TransportStopItem {
  id: string;
  sequence: number;
  arrivalMinuteOfDay: number | null;
  departureMinuteOfDay: number | null;
  allowPickup: boolean;
  allowDropoff: boolean;
  latitude?: number | null;
  longitude?: number | null;
  location: {
    id: string;
    name: string;
    address: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };
}

export interface TransportRouteItem {
  id: string;
  name: string;
  routeCode: string;
  description: string | null;
  routePolyline?: string | null;
  originLocation: {
    id: string;
    name: string;
    address: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };
  destinationLocation: {
    id: string;
    name: string;
    address: string | null;
    latitude?: number | null;
    longitude?: number | null;
  };
  stops: TransportStopItem[];
}

export type TransportDirection = 'PICKUP' | 'DROP_OFF' | 'ROUND_TRIP';
export type TransportRequestStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'ALLOCATED'
  | 'CONFIRMED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export interface TransportRequestItem {
  id: string;
  direction: TransportDirection;
  status: TransportRequestStatus;
  requestedPickupAt: string;
  requestedDropAt: string | null;
  passengerCount: number;
  baggageCount: number | null;
  specialRequirements: string | null;
  pickupLocation?: { id: string; name: string; address: string | null; locationType?: string };
  dropLocation?: { id: string; name: string; address: string | null; locationType?: string };
  allocations?: Array<{
    id: string;
    status: string;
    trip: {
      id?: string;
      status?: string;
      scheduledDepartureAt: string;
      vehicle?: { registrationNumber: string; vehicleType: string };
      driver?: { name: string; phoneNumber: string };
    };
  }>;
  createdAt?: string;
}

export interface MyTransportRequestsResult {
  items: TransportRequestItem[];
  pagination?: unknown;
  permissionRestricted?: boolean;
}

export const participantVenuesApi = {
  getVenues(
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<VenueHierarchyItem[]> {
    return participantRequest<VenueHierarchyItem[]>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/locations/hierarchy`,
      { method: 'GET', signal },
    );
  },

  getRoutes(
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<TransportRouteItem[]> {
    return participantRequest<TransportRouteItem[]>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/transport/routes`,
      { method: 'GET', signal },
    );
  },

  async getMyRequests(
    conferenceEditionId: string,
    signal?: AbortSignal,
  ): Promise<MyTransportRequestsResult> {
    try {
      const data = await participantRequest<{ items: TransportRequestItem[]; pagination?: unknown }>(
        `/conferences/${encodeURIComponent(conferenceEditionId)}/me/transport-requests`,
        { method: 'GET', signal },
      );
      return {
        items: data.items ?? [],
        pagination: data.pagination,
      };
    } catch (err) {
      if (err instanceof ParticipantApiError && err.status === 403) {
        return {
          items: [],
          permissionRestricted: true,
        };
      }
      throw err;
    }
  },

  cancelRequest(
    conferenceEditionId: string,
    requestId: string,
  ): Promise<TransportRequestItem> {
    return participantRequest<TransportRequestItem>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/me/transport-requests/${encodeURIComponent(requestId)}/cancel`,
      { method: 'POST', body: JSON.stringify({}) },
    );
  },
};
