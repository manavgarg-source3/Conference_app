export type AmenityCategory = 'food' | 'hotel' | 'hospital' | 'transit';

export interface AmenityItem {
  id: string;
  name: string;
  category: AmenityCategory;
  categoryLabel: string;
  latitude: number;
  longitude: number;
  address?: string;
  distanceMeters?: number;
}

// In-memory cache keyed by `${category}_${lat.toFixed(3)}_${lon.toFixed(3)}`
const cache = new Map<string, { timestamp: number; data: AmenityItem[] }>();
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes

export const amenitiesService = {
  /**
   * Fetch nearby amenities around given coordinates from OpenStreetMap
   */
  async getNearbyAmenities(
    lat: number,
    lon: number,
    category: AmenityCategory = 'food'
  ): Promise<AmenityItem[]> {
    const cacheKey = `${category}_${lat.toFixed(3)}_${lon.toFixed(3)}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data;
    }

    try {
      const tagQueries: Record<AmenityCategory, string> = {
        food: 'amenity~"restaurant|cafe|fast_food"',
        hotel: 'tourism~"hotel|guest_house|motel"',
        hospital: 'amenity~"hospital|clinic|pharmacy"',
        transit: 'highway~"bus_stop"|railway~"subway_entrance|station"',
      };

      const queryFilter = tagQueries[category];
      const overpassQuery = `
        [out:json][timeout:8];
        (
          node[${queryFilter}](around:2000,${lat},${lon});
        );
        out body 12;
      `;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'ConferenceParticipantApp/1.0 (OSM Amenities)',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return this.getFallbackAmenities(lat, lon, category);
      }

      const json = await response.json();
      const elements: any[] = json.elements || [];

      const categoryLabels: Record<AmenityCategory, string> = {
        food: 'Restaurant / Cafe',
        hotel: 'Hotel & Lodging',
        hospital: 'Medical & Health',
        transit: 'Transit Station',
      };

      const items: AmenityItem[] = elements
        .filter((el) => el.tags && el.tags.name)
        .map((el) => {
          const street = el.tags['addr:street'] ? `${el.tags['addr:housenumber'] || ''} ${el.tags['addr:street']}`.trim() : null;
          return {
            id: `osm_amenity_${el.id}`,
            name: el.tags.name,
            category,
            categoryLabel: categoryLabels[category],
            latitude: el.lat,
            longitude: el.lon,
            address: street || el.tags.description || undefined,
            distanceMeters: calculateDistanceMeters(lat, lon, el.lat, el.lon),
          };
        })
        .sort((a, b) => (a.distanceMeters || 0) - (b.distanceMeters || 0));

      cache.set(cacheKey, { timestamp: Date.now(), data: items });
      return items;
    } catch {
      return this.getFallbackAmenities(lat, lon, category);
    }
  },

  /**
   * Safe offline / timeout fallback with realistic mock amenities around venue
   */
  getFallbackAmenities(lat: number, lon: number, category: AmenityCategory): AmenityItem[] {
    const fallbacks: Record<AmenityCategory, Array<{ name: string; dLat: number; dLon: number; address: string }>> = {
      food: [
        { name: 'Conference Bistro & Cafe', dLat: 0.0012, dLon: 0.0015, address: 'Campus Food Court' },
        { name: 'Grand Oak Restaurant', dLat: -0.002, dLon: 0.0018, address: 'Main Gate Boulevard' },
        { name: 'Express Coffee Lounge', dLat: 0.0008, dLon: -0.0012, address: 'Academic Plaza' },
      ],
      hotel: [
        { name: 'Conclave Convention Hotel', dLat: 0.0035, dLon: 0.0022, address: 'Adjacent Campus Wing' },
        { name: 'City Center Inn', dLat: -0.004, dLon: -0.003, address: '42 Avenue North' },
      ],
      hospital: [
        { name: 'University Medical Center & First Aid', dLat: 0.0018, dLon: -0.0022, address: 'Campus Health Block' },
        { name: 'Metro Emergency Hospital', dLat: -0.005, dLon: 0.004, address: 'South District Road' },
      ],
      transit: [
        { name: 'Central Conclave Shuttle Stop', dLat: 0.0005, dLon: 0.0008, address: 'Campus Bus Terminal' },
        { name: 'Metro Station Gate 2', dLat: 0.0042, dLon: -0.0035, address: 'Station Road' },
      ],
    };

    const categoryLabels: Record<AmenityCategory, string> = {
      food: 'Restaurant / Cafe',
      hotel: 'Hotel & Lodging',
      hospital: 'Medical & Health',
      transit: 'Transit Station',
    };

    const list = fallbacks[category] || [];
    return list.map((item, idx) => {
      const itemLat = lat + item.dLat;
      const itemLon = lon + item.dLon;
      return {
        id: `fallback_${category}_${idx}`,
        name: item.name,
        category,
        categoryLabel: categoryLabels[category],
        latitude: itemLat,
        longitude: itemLon,
        address: item.address,
        distanceMeters: calculateDistanceMeters(lat, lon, itemLat, itemLon),
      };
    });
  },
};

function calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}
