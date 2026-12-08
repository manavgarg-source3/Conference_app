import { Linking, Platform } from 'react-native';
import { MOBILE_MAP_CONFIG } from '../config/map-config';

export type RouteMode = 'walking' | 'driving';

export interface RouteResult {
  isAvailable: boolean;
  coordinates: Array<[number, number]>; // [lat, lng]
  distanceMeters: number;
  durationMinutes: number;
  summary: string;
}

export const routingService = {
  /**
   * Request real route calculation from OSRM
   */
  async getRoute(
    start: { latitude: number; longitude: number },
    destination: { latitude: number; longitude: number },
    mode: RouteMode = 'walking',
  ): Promise<RouteResult> {
    try {
      const profile = mode === 'walking' ? 'walking' : 'driving';
      const coordinates = `${start.longitude},${start.latitude};${destination.longitude},${destination.latitude}`;
      const url = `${MOBILE_MAP_CONFIG.osrmBaseUrl}/${profile}/${coordinates}?overview=full&geometries=geojson`;

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'ConferenceParticipantApp/1.0 (OSM Routing)',
        },
      });

      if (!response.ok) {
        return {
          isAvailable: false,
          coordinates: [],
          distanceMeters: 0,
          durationMinutes: 0,
          summary: 'Routing service temporarily unavailable.',
        };
      }

      const data = await response.json();
      if (!data.routes || data.routes.length === 0) {
        return {
          isAvailable: false,
          coordinates: [],
          distanceMeters: 0,
          durationMinutes: 0,
          summary: 'No route found between these locations.',
        };
      }

      const route = data.routes[0];
      // OSRM returns GeoJSON coordinates in [lng, lat] format; invert to [lat, lng] for Leaflet
      const latLngCoords: Array<[number, number]> = route.geometry.coordinates.map(
        (pt: [number, number]) => [pt[1], pt[0]]
      );

      return {
        isAvailable: true,
        coordinates: latLngCoords,
        distanceMeters: Math.round(route.distance),
        durationMinutes: Math.max(1, Math.round(route.duration / 60)),
        summary: `${(route.distance / 1000).toFixed(1)} km · ~${Math.max(1, Math.round(route.duration / 60))} mins`,
      };
    } catch {
      return {
        isAvailable: false,
        coordinates: [],
        distanceMeters: 0,
        durationMinutes: 0,
        summary: 'Could not connect to routing service.',
      };
    }
  },

  /**
   * External navigation fallback opening device Maps app (Apple Maps on iOS / Google Maps on Android)
   */
  async openExternalNavigation(
    destination: { latitude: number; longitude: number; label?: string },
  ) {
    const lat = destination.latitude;
    const lng = destination.longitude;
    const label = encodeURIComponent(destination.label || 'Conference Destination');

    const scheme = Platform.select({
      ios: `maps:0,0?q=${label}@${lat},${lng}`,
      android: `geo:0,0?q=${lat},${lng}(${label})`,
    });

    const webFallback = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

    if (scheme) {
      const supported = await Linking.canOpenURL(scheme).catch(() => false);
      if (supported) {
        await Linking.openURL(scheme);
        return;
      }
    }
    await Linking.openURL(webFallback);
  },
};
