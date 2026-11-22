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
  rooms: RoomItem[];
  facilities: FacilityItem[];
}

export interface VenueHierarchyItem {
  id: string;
  name: string;
  venueCode: string;
  address: string | null;
  city: string | null;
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
  location: {
    id: string;
    name: string;
    address: string | null;
  };
}

export interface TransportRouteItem {
  id: string;
  name: string;
  routeCode: string;
  description: string | null;
  originLocation: {
    id: string;
    name: string;
    address: string | null;
  };
  destinationLocation: {
    id: string;
    name: string;
    address: string | null;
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
  pickupLocation?: { id: string; name: string; address: string | null };
  dropLocation?: { id: string; name: string; address: string | null };
  allocations?: Array<{
    id: string;
    status: string;
    trip: {
      scheduledDepartureAt: string;
      vehicle?: { registrationNumber: string; vehicleType: string };
      driver?: { name: string; phoneNumber: string };
    };
  }>;
  createdAt: string;
}

export interface CreateTransportRequestInput {
  pickupLocationId: string;
  dropLocationId: string;
  direction: TransportDirection;
  requestedPickupAt: string;
  requestedDropAt?: string | null;
  passengerCount?: number;
  baggageCount?: number | null;
  specialRequirements?: string | null;
}
