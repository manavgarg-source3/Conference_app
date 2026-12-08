export type LocationCategory = 'CONFERENCE_CENTER' | 'UNIVERSITY' | 'HOTEL' | 'AUDITORIUM' | 'VIRTUAL' | 'OTHER';
export type RoomType = 'AUDITORIUM' | 'CONFERENCE_HALL' | 'SEMINAR_ROOM' | 'CLASSROOM' | 'LABORATORY' | 'EXHIBITION_SPACE' | 'OTHER';
export type FacilityType = 'WIFI' | 'PARKING' | 'ACCESSIBILITY' | 'RESTROOM' | 'MEDICAL_ASSISTANCE' | 'REGISTRATION_DESK' | 'CAFETERIA' | 'DRINKING_WATER' | 'PRAYER_ROOM' | 'QUIET_ROOM' | 'EMERGENCY_EXIT' | 'FIRST_AID' | 'OTHER';
export type LocationScope = 'EDITION' | 'VENUE' | 'BUILDING' | 'ROOM';

export type DirectoryPage<T> = { items: T[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
export type VenueRecord = {
  id: string; conferenceEditionId: string; name: string; venueCode: string | null; category: LocationCategory; address: string | null;
  city: string | null; state: string | null; country: string | null; postalCode: string | null; latitude: number | string | null; longitude: number | string | null;
  mapZoom?: number | null; entranceLatitude?: number | string | null; entranceLongitude?: number | string | null; boundaryGeoJson?: unknown;
  mapUrl: string | null; contactName: string | null; contactPhone: string | null; accessibilityInfo: string | null; parkingInfo: string | null;
  description: string | null; isActive: boolean; _count?: { buildings: number; rooms: number };
  buildings?: Array<BuildingRecord & { floors?: FloorRecord[]; rooms: Array<RoomRecord & { _count?: { sessions: number } }>; facilities?: FacilityRecord[] }>;
  rooms?: Array<RoomRecord & { _count?: { sessions: number } }>;
  facilities?: FacilityRecord[];
};
export type BuildingRecord = {
  id: string; conferenceEditionId: string; venueId: string; name: string; buildingCode: string; description: string | null;
  locationNotes: string | null; latitude: number | string | null; longitude: number | string | null; numberOfFloors: number | null;
  mapZoom?: number | null; floorPlanUrl?: string | null;
  accessibilityInfo: string | null; isActive: boolean; venue?: Pick<VenueRecord, 'id' | 'name' | 'venueCode'>; _count?: { rooms: number };
  floors?: FloorRecord[];
};
export type FloorRecord = {
  id: string; conferenceEditionId: string; buildingId: string; floorNumber: number; name: string; floorPlanUrl: string | null;
  floorPlanWidth: number | null; floorPlanHeight: number | null; isActive: boolean; rooms?: RoomRecord[];
};
export type RoomRecord = {
  id: string; conferenceEditionId: string; venueId: string; buildingId: string | null; floorId?: string | null; name: string; roomCode: string; floorNumber: number | null;
  indoorX?: number | null; indoorY?: number | null; latitude?: number | string | null; longitude?: number | string | null;
  capacity: number | null; roomType: RoomType; description: string | null; seatingArrangement: string | null; avEquipment: string[];
  accessibilityInfo: string | null; directions: string | null; isActive: boolean; venue?: Pick<VenueRecord, 'id' | 'name' | 'venueCode'>;
  building?: Pick<BuildingRecord, 'id' | 'name' | 'buildingCode'> | null;
  floor?: Pick<FloorRecord, 'id' | 'name' | 'floorNumber'> | null;
  _count?: { sessions: number };
  sessions?: LocationSession[];
  facilities?: FacilityRecord[];
};
export type FacilityRecord = {
  id: string; conferenceEditionId: string; facilityType: FacilityType; name: string; description: string | null; details: string | null;
  directions: string | null; locationType: LocationScope; locationId: string | null; venue?: { id: string; name: string } | null;
  building?: { id: string; name: string } | null; room?: { id: string; name: string; roomCode: string } | null; isActive: boolean;
};
export type LocationSession = { id: string; title: string; status: string; sessionDate: string | null; startTime: string | null; endTime: string | null; timezone: string };

export type VenueInput = Omit<VenueRecord, 'id' | 'conferenceEditionId' | '_count'>;
export type BuildingInput = Omit<BuildingRecord, 'id' | 'conferenceEditionId' | 'venue' | '_count'>;
export type FloorInput = Omit<FloorRecord, 'id' | 'conferenceEditionId' | 'rooms'>;
export type RoomInput = Omit<RoomRecord, 'id' | 'conferenceEditionId' | 'venue' | 'building' | 'floor' | '_count'>;
export type FacilityInput = Omit<FacilityRecord, 'id' | 'conferenceEditionId' | 'venue' | 'building' | 'room'>;
