import { apiRequest } from '@/lib/api/client';
import { MAP_CONFIG } from './map-config';
import type { BuildingInput, BuildingRecord, DirectoryPage, FacilityInput, FacilityRecord, FloorInput, FloorRecord, RoomInput, RoomRecord, VenueInput, VenueRecord } from './location-types';

type Filters = { q?: string; page?: number; limit?: number; isActive?: boolean; venueId?: string; buildingId?: string; roomId?: string };
const endpoint = (editionId: string, path: string) => `/admin/conferences/${encodeURIComponent(editionId)}/locations/${path}`;
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

function queryString(filters: Filters = {}) {
  const params = new URLSearchParams();
  for (const key of ['q', 'page', 'limit', 'venueId', 'buildingId', 'roomId'] as const) {
    const value = filters[key];
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  if (filters.isActive !== undefined) params.set('isActive', String(filters.isActive));
  return params.size ? `?${params}` : '';
}

export const locationApi = {
  venues(token: string, editionId: string, filters: Filters = {}, signal?: AbortSignal) {
    return apiRequest<DirectoryPage<VenueRecord>>(`${endpoint(editionId, 'venues')}${queryString(filters)}`, { headers: auth(token), signal });
  },
  venue(token: string, editionId: string, id: string, signal?: AbortSignal) {
    return apiRequest<VenueRecord>(endpoint(editionId, `venues/${encodeURIComponent(id)}`), { headers: auth(token), signal });
  },
  createVenue(token: string, editionId: string, input: VenueInput) {
    return apiRequest<VenueRecord>(endpoint(editionId, 'venues'), { method: 'POST', headers: auth(token), body: JSON.stringify(input) });
  },
  updateVenue(token: string, editionId: string, id: string, input: Partial<VenueInput>) {
    return apiRequest<VenueRecord>(endpoint(editionId, `venues/${encodeURIComponent(id)}`), { method: 'PATCH', headers: auth(token), body: JSON.stringify(input) });
  },
  buildings(token: string, editionId: string, filters: Filters = {}, signal?: AbortSignal) {
    return apiRequest<DirectoryPage<BuildingRecord>>(`${endpoint(editionId, 'buildings')}${queryString(filters)}`, { headers: auth(token), signal });
  },
  building(token: string, editionId: string, id: string, signal?: AbortSignal) {
    return apiRequest<BuildingRecord>(endpoint(editionId, `buildings/${encodeURIComponent(id)}`), { headers: auth(token), signal });
  },
  createBuilding(token: string, editionId: string, venueId: string, input: BuildingInput) {
    return apiRequest<BuildingRecord>(endpoint(editionId, `venues/${encodeURIComponent(venueId)}/buildings`), { method: 'POST', headers: auth(token), body: JSON.stringify(input) });
  },
  updateBuilding(token: string, editionId: string, id: string, input: Partial<BuildingInput>) {
    return apiRequest<BuildingRecord>(endpoint(editionId, `buildings/${encodeURIComponent(id)}`), { method: 'PATCH', headers: auth(token), body: JSON.stringify(input) });
  },
  floors(token: string, editionId: string, buildingId: string, signal?: AbortSignal) {
    return apiRequest<FloorRecord[]>(endpoint(editionId, `buildings/${encodeURIComponent(buildingId)}/floors`), { headers: auth(token), signal });
  },
  floor(token: string, editionId: string, id: string, signal?: AbortSignal) {
    return apiRequest<FloorRecord>(endpoint(editionId, `floors/${encodeURIComponent(id)}`), { headers: auth(token), signal });
  },
  createFloor(token: string, editionId: string, buildingId: string, input: FloorInput) {
    return apiRequest<FloorRecord>(endpoint(editionId, `buildings/${encodeURIComponent(buildingId)}/floors`), { method: 'POST', headers: auth(token), body: JSON.stringify(input) });
  },
  updateFloor(token: string, editionId: string, id: string, input: Partial<FloorInput>) {
    return apiRequest<FloorRecord>(endpoint(editionId, `floors/${encodeURIComponent(id)}`), { method: 'PATCH', headers: auth(token), body: JSON.stringify(input) });
  },
  deleteFloor(token: string, editionId: string, id: string) {
    return apiRequest<{ success: boolean }>(endpoint(editionId, `floors/${encodeURIComponent(id)}`), { method: 'DELETE', headers: auth(token) });
  },
  async searchNominatim(query: string, signal?: AbortSignal) {
    if (!query.trim()) return [];
    const url = `${MAP_CONFIG.nominatimSearchUrl}?format=json&addressdetails=1&q=${encodeURIComponent(query.trim())}&limit=5`;
    const res = await fetch(url, { headers: { 'User-Agent': 'ConferencePlatform/1.0 (AdminWeb OSM Geocoder)' }, signal });
    if (!res.ok) return [];
    return (await res.json()) as Array<{
      place_id: number;
      lat: string;
      lon: string;
      display_name: string;
      address?: Record<string, string>;
    }>;
  },
  async reverseNominatim(lat: number, lon: number, signal?: AbortSignal) {
    const url = `${MAP_CONFIG.nominatimReverseUrl}?format=json&addressdetails=1&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'ConferencePlatform/1.0 (AdminWeb OSM Geocoder)' }, signal });
    if (!res.ok) return null;
    return (await res.json()) as { display_name?: string; address?: Record<string, string> };
  },
  rooms(token: string, editionId: string, filters: Filters = {}, signal?: AbortSignal) {
    return apiRequest<DirectoryPage<RoomRecord>>(`${endpoint(editionId, 'rooms')}${queryString(filters)}`, { headers: auth(token), signal });
  },
  room(token: string, editionId: string, id: string, signal?: AbortSignal) {
    return apiRequest<RoomRecord>(endpoint(editionId, `rooms/${encodeURIComponent(id)}`), { headers: auth(token), signal });
  },
  createRoom(token: string, editionId: string, venueId: string, input: RoomInput) {
    return apiRequest<RoomRecord>(endpoint(editionId, `venues/${encodeURIComponent(venueId)}/rooms`), { method: 'POST', headers: auth(token), body: JSON.stringify(input) });
  },
  updateRoom(token: string, editionId: string, id: string, input: Partial<RoomInput>) {
    return apiRequest<RoomRecord>(endpoint(editionId, `rooms/${encodeURIComponent(id)}`), { method: 'PATCH', headers: auth(token), body: JSON.stringify(input) });
  },
  facilities(token: string, editionId: string, filters: Filters = {}, signal?: AbortSignal) {
    return apiRequest<DirectoryPage<FacilityRecord>>(`${endpoint(editionId, 'facilities')}${queryString(filters)}`, { headers: auth(token), signal });
  },
  facility(token: string, editionId: string, id: string, signal?: AbortSignal) {
    return apiRequest<FacilityRecord>(endpoint(editionId, `facilities/${encodeURIComponent(id)}`), { headers: auth(token), signal });
  },
  createFacility(token: string, editionId: string, input: FacilityInput) {
    return apiRequest<FacilityRecord>(endpoint(editionId, 'facilities'), { method: 'POST', headers: auth(token), body: JSON.stringify(input) });
  },
  updateFacility(token: string, editionId: string, id: string, input: Partial<FacilityInput>) {
    return apiRequest<FacilityRecord>(endpoint(editionId, `facilities/${encodeURIComponent(id)}`), { method: 'PATCH', headers: auth(token), body: JSON.stringify(input) });
  },
  deactivateFacility(token: string, editionId: string, id: string) {
    return apiRequest<FacilityRecord>(endpoint(editionId, `facilities/${encodeURIComponent(id)}`), { method: 'DELETE', headers: auth(token) });
  },
  hierarchy(token: string, editionId: string, signal?: AbortSignal) {
    return apiRequest<VenueRecord[]>(endpoint(editionId, 'hierarchy'), { headers: auth(token), signal });
  },
};
