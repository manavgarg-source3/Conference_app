import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { ConferenceMapScreen } from '../../src/screens/venues/ConferenceMapScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as VenuesHookModule from '../../src/features/venue-transport/hooks/useVenuesAndTransport';
import type { ConferenceMembership } from '../../src/types/conference';
import type { VenueHierarchyItem, TransportRouteItem } from '../../src/types/venue-transport';

jest.mock('../../src/features/map/components/LeafletMapView', () => ({
  LeafletMapView: (props: any) => {
    const React = require('react');
    const { View, Text, TouchableOpacity } = require('react-native');
    return (
      <View testID="mock-leaflet-map">
        <Text testID="marker-count">{props.markers?.length || 0}</Text>
        {props.markers?.map((m: any) => (
          <TouchableOpacity
            key={m.id}
            testID={`marker-${m.id}`}
            onPress={() => props.onMarkerPress?.(m)}
          >
            <Text>{m.title}</Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  },
}));

const mockMembership: ConferenceMembership = {
  id: 'mem-101',
  conferenceEditionId: 'ed-1',
  registrationId: 'REG-1001-A',
  membershipType: 'PARTICIPANT',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Tech Conclave 2027',
    editionCode: 'TC-2027',
    startDate: '2027-02-15T09:00:00Z',
    endDate: '2027-02-16T18:00:00Z',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
  },
  roles: [{ code: 'ATTENDEE', name: 'Attendee' }],
  permissionCodes: ['venue.read'],
};

const mockVenues: VenueHierarchyItem[] = [
  {
    id: 'ven-1',
    name: 'Main Convention Complex',
    venueCode: 'MCC',
    address: '100 University Boulevard',
    city: 'New Delhi',
    latitude: 28.6139,
    longitude: 77.209,
    facilities: [],
    rooms: [],
    buildings: [
      {
        id: 'bld-1',
        name: 'Science Tower',
        buildingCode: 'ST-1',
        floors: 3,
        latitude: 28.6145,
        longitude: 77.2095,
        floorPlanUrl: 'https://example.com/floorplans/st-1.png',
        facilities: [],
        rooms: [
          {
            id: 'rm-101',
            name: 'Auditorium Hall A',
            roomCode: 'AUD-A',
            floorNumber: 1,
            capacity: 300,
            isAccessible: true,
            indoorX: 45.5,
            indoorY: 60.2,
            facilities: [],
          },
        ],
      },
    ],
  },
];

const mockRoutes: TransportRouteItem[] = [
  {
    id: 'rt-1',
    name: 'Airport Express Shuttle',
    routeCode: 'SH-01',
    description: 'Direct shuttle',
    originLocation: { id: 'loc-1', name: 'Airport T3', address: null },
    destinationLocation: { id: 'loc-2', name: 'Convention Center', address: null },
    stops: [
      {
        id: 'st-1',
        sequence: 1,
        arrivalMinuteOfDay: 540,
        departureMinuteOfDay: 550,
        allowPickup: true,
        allowDropoff: false,
        latitude: 28.556,
        longitude: 77.1,
        location: {
          id: 'loc-1',
          name: 'Airport T3 Gate 4',
          address: 'Terminal 3',
          latitude: 28.556,
          longitude: 77.1,
        },
      },
    ],
  },
];

describe('ConferenceMapScreen', () => {
  const mockNavigation: any = {
    goBack: jest.fn(),
    navigate: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'user-1', email: 'test@example.com', fullName: 'John Doe' },
      memberships: [mockMembership],
      activeMembership: mockMembership,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      refreshSession: jest.fn(),
      clearAuth: jest.fn(),
    } as any);

    jest.spyOn(VenuesHookModule, 'useVenuesAndTransport').mockReturnValue({
      venues: mockVenues,
      routes: mockRoutes,
      myRequests: [],
      isLoading: false,
      isRefetching: false,
      cancelRequest: jest.fn(),
      isCancelling: false,
      refetch: jest.fn(),
    });
  });

  it('renders interactive map header and venue-focused category filters', async () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ConferenceMapScreen
          navigation={mockNavigation}
          route={{
            key: 'map-key',
            name: 'ConferenceMap',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />
      );
    });

    const root = renderer!.root;
    const allText = root.findAllByType(Text).map((t) => t.props.children);
    expect(allText).toContain('Interactive Campus Map');
    expect(allText).toContain('🌐 All');
    expect(allText).toContain('🏛️ Venues');
    expect(allText).toContain('🏢 Buildings');
    expect(allText).toContain('🚪 Halls & Rooms');
    expect(allText).not.toContain('🚌 Shuttle Stops');
    expect(allText).toContain('☕ Amenities');
    await act(async () => renderer!.unmount());
  }, 10000);

  it('displays selected marker card when marker is tapped', async () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <ConferenceMapScreen
          navigation={mockNavigation}
          route={{
            key: 'map-key',
            name: 'ConferenceMap',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />
      );
    });

    const root = renderer!.root;
    // Find the Auditorium Hall A marker and tap it
    const hallMarker = root.findByProps({ testID: 'marker-room_rm-101' });
    await act(async () => {
      hallMarker.props.onPress();
    });

    const allText = root.findAllByType(Text).map((t) => t.props.children);
    expect(allText).toContain('Auditorium Hall A');
    expect(allText).toContain('Maps App');
    expect(allText).toContain('Indoor Plan');
    await act(async () => renderer!.unmount());
  }, 10000);
});
