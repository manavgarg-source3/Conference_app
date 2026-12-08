import { amenitiesService } from '../../../src/features/map/services/amenities.service';

describe('amenitiesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('parses Overpass API response into sorted amenity items', async () => {
    const mockOverpass = {
      elements: [
        {
          id: 101,
          lat: 28.614,
          lon: 77.21,
          tags: {
            name: 'Conference Cafe Bar',
            amenity: 'cafe',
            'addr:street': 'Main Avenue',
          },
        },
        {
          id: 102,
          lat: 28.618,
          lon: 77.215,
          tags: {
            name: 'Central Diner',
            amenity: 'restaurant',
          },
        },
      ],
    };

    (globalThis as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue(mockOverpass),
    });

    const items = await amenitiesService.getNearbyAmenities(28.6139, 77.209, 'food');

    expect(items.length).toBe(2);
    expect(items[0].name).toBe('Conference Cafe Bar');
    expect(items[0].category).toBe('food');
    expect(items[0].distanceMeters).toBeGreaterThan(0);
  });

  it('uses curated fallback amenities if Overpass fetch throws or times out', async () => {
    (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Gateway timeout'));

    const items = await amenitiesService.getNearbyAmenities(28.6139, 77.209, 'hotel');

    expect(items.length).toBeGreaterThan(0);
    expect(items[0].category).toBe('hotel');
    expect(items[0].id).toContain('fallback_hotel');
  });
});
