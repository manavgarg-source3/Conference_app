export const MAP_CONFIG = {
  tileUrl: process.env.NEXT_PUBLIC_OSM_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
  maxZoom: 19,
  defaultCenter: {
    latitude: 20.5937,
    longitude: 78.9629,
    zoom: 5,
  },
  nominatimSearchUrl:
    process.env.NEXT_PUBLIC_NOMINATIM_SEARCH_URL || 'https://nominatim.openstreetmap.org/search',
  nominatimReverseUrl:
    process.env.NEXT_PUBLIC_NOMINATIM_REVERSE_URL || 'https://nominatim.openstreetmap.org/reverse',
  leafletCssUrl: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  leafletIconBaseUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images',
} as const;

export function isValidCoordinatePair(
  lat: number | string | null | undefined,
  lng: number | string | null | undefined,
): boolean {
  if (lat == null || lng == null || lat === '' || lng === '') return false;
  const nLat = Number(lat);
  const nLng = Number(lng);
  return Number.isFinite(nLat) && Number.isFinite(nLng) && nLat >= -90 && nLat <= 90 && nLng >= -180 && nLng <= 180;
}

export function formatCoordinates(
  lat: number | string | null | undefined,
  lng: number | string | null | undefined,
): string {
  if (!isValidCoordinatePair(lat, lng)) return 'Not set';
  return `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;
}
