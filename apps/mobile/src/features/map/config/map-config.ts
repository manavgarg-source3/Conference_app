export const MOBILE_MAP_CONFIG = {
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors',
  maxZoom: 19,
  leafletCssUrl: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  leafletJsUrl: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  osrmBaseUrl: 'https://router.project-osrm.org/route/v1',
} as const;

export function isValidCoordinates(
  lat: number | string | null | undefined,
  lng: number | string | null | undefined,
): boolean {
  if (lat == null || lng == null || lat === '' || lng === '') return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return Number.isFinite(nLat) && Number.isFinite(nLng) && nLat >= -90 && nLat <= 90 && nLng >= -180 && nLng <= 180;
}

/**
 * Computes straight-line (great-circle) Haversine distance in meters.
 * Never confuse straight-line distance with road/walking network distance.
 */
export function calculateStraightLineDistanceMeters(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(to.latitude - from.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return 'Distance unavailable';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export interface ResolvedRoomLocation {
  latitude: number;
  longitude: number;
  venueName: string;
  venueAddress: string | null;
  buildingName: string | null;
  floorName: string | null;
  roomName: string;
  roomCode: string | null;
}

/**
 * Resolves canonical coordinates from Room -> Building -> Venue.
 * Returns null if no valid coordinates exist (never fabricates fallback coordinates).
 */
export function resolveSessionRoomLocation(
  room: {
    name: string;
    roomCode?: string | null;
    venueName?: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
    venue?: {
      name?: string;
      address?: string | null;
      city?: string | null;
      latitude?: number | string | null;
      longitude?: number | string | null;
    } | null;
    building?: {
      name?: string;
      latitude?: number | string | null;
      longitude?: number | string | null;
    } | null;
    floor?: {
      name?: string;
      floorNumber?: number;
    } | null;
  } | null | undefined,
): ResolvedRoomLocation | null {
  if (!room) return null;

  let lat: number | null = null;
  let lng: number | null = null;

  if (isValidCoordinates(room.latitude, room.longitude)) {
    lat = Number(room.latitude);
    lng = Number(room.longitude);
  } else if (isValidCoordinates(room.building?.latitude, room.building?.longitude)) {
    lat = Number(room.building!.latitude);
    lng = Number(room.building!.longitude);
  } else if (isValidCoordinates(room.venue?.latitude, room.venue?.longitude)) {
    lat = Number(room.venue!.latitude);
    lng = Number(room.venue!.longitude);
  }

  if (lat === null || lng === null) return null;

  const venueName = room.venue?.name || room.venueName || 'Conference Venue';
  const venueAddress = [room.venue?.address, room.venue?.city].filter(Boolean).join(', ') || null;
  const buildingName = room.building?.name ?? null;
  const floorName = room.floor?.name ?? (room.floor?.floorNumber != null ? `Floor ${room.floor.floorNumber}` : null);

  return {
    latitude: lat,
    longitude: lng,
    venueName,
    venueAddress,
    buildingName,
    floorName,
    roomName: room.name,
    roomCode: room.roomCode ?? null,
  };
}
