import {
  calculateStraightLineDistanceMeters,
  formatDistance,
  isValidCoordinates,
  resolveSessionRoomLocation,
} from './map-config';

describe('mobile map-config geospatial helpers', () => {
  it('validates coordinate pairs strictly', () => {
    expect(isValidCoordinates(28.6139, 77.209)).toBe(true);
    expect(isValidCoordinates('28.6139', '77.2090')).toBe(true);
    expect(isValidCoordinates(null, 77.209)).toBe(false);
    expect(isValidCoordinates(91, 77.209)).toBe(false);
    expect(isValidCoordinates(28.6139, 181)).toBe(false);
    expect(isValidCoordinates('', '')).toBe(false);
  });

  it('computes accurate straight-line Haversine distance in meters', () => {
    // India Gate (28.6129, 77.2295) to Connaught Place (28.6315, 77.2167) ~ 2.4 km
    const dist = calculateStraightLineDistanceMeters(
      { latitude: 28.6129, longitude: 77.2295 },
      { latitude: 28.6315, longitude: 77.2167 },
    );
    expect(dist).toBeGreaterThan(2200);
    expect(dist).toBeLessThan(2600);
  });

  it('formats distances cleanly in meters and kilometers', () => {
    expect(formatDistance(450)).toBe('450 m');
    expect(formatDistance(2400)).toBe('2.4 km');
    expect(formatDistance(-5)).toBe('Distance unavailable');
  });

  it('resolves canonical session room location from nested venue and returns null when unconfigured', () => {
    const resolved = resolveSessionRoomLocation({
      name: 'Auditorium Alpha',
      roomCode: 'AUD-A',
      venue: {
        name: 'Bengaluru Tech Convention Center',
        address: 'MG Road',
        city: 'Bengaluru',
        latitude: 12.971598,
        longitude: 77.594566,
      },
      building: { name: 'North Wing', latitude: null, longitude: null },
      floor: { name: 'Level 2', floorNumber: 2 },
    });

    expect(resolved).toEqual({
      latitude: 12.971598,
      longitude: 77.594566,
      venueName: 'Bengaluru Tech Convention Center',
      venueAddress: 'MG Road, Bengaluru',
      buildingName: 'North Wing',
      floorName: 'Level 2',
      roomName: 'Auditorium Alpha',
      roomCode: 'AUD-A',
    });

    const missing = resolveSessionRoomLocation({
      name: 'Unpinned Room',
      venue: { name: 'No Coords Venue', latitude: null, longitude: null },
    });
    expect(missing).toBeNull();
  });
});
