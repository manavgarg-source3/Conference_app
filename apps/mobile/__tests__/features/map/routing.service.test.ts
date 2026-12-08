import { routingService } from '../../../src/features/map/services/routing.service';
import { Linking, Platform } from 'react-native';

describe('routingService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getRoute', () => {
    it('returns calculated walking route when OSRM responds successfully', async () => {
      const mockOsrmResponse = {
        routes: [
          {
            geometry: {
              coordinates: [
                [77.209, 28.6139],
                [77.21, 28.6145],
              ],
            },
            distance: 450,
            duration: 360,
          },
        ],
      };

      (globalThis as any).fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockOsrmResponse),
      });

      const res = await routingService.getRoute(
        { latitude: 28.6139, longitude: 77.209 },
        { latitude: 28.6145, longitude: 77.21 },
        'walking'
      );

      expect(res.isAvailable).toBe(true);
      expect(res.distanceMeters).toBe(450);
      expect(res.durationMinutes).toBe(6);
      expect(res.coordinates).toEqual([
        [28.6139, 77.209],
        [28.6145, 77.21],
      ]);
      expect(res.summary).toContain('0.5 km · ~6 mins');
    });

    it('returns graceful fallback when OSRM service fails', async () => {
      (globalThis as any).fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      const res = await routingService.getRoute(
        { latitude: 28.6139, longitude: 77.209 },
        { latitude: 28.6145, longitude: 77.21 },
        'driving'
      );

      expect(res.isAvailable).toBe(false);
      expect(res.coordinates).toEqual([]);
      expect(res.summary).toBe('Could not connect to routing service.');
    });
  });

  describe('openExternalNavigation', () => {
    it('opens native map URL when supported', async () => {
      const canOpenSpy = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
      const openSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as any);

      await routingService.openExternalNavigation({
        latitude: 28.6139,
        longitude: 77.209,
        label: 'Main Hall',
      });

      expect(canOpenSpy).toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalled();
    });
  });
});
