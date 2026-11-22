import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { VenuesScreen } from '../../src/screens/venues/VenuesScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as VenuesHookModule from '../../src/features/venue-transport/hooks/useVenuesAndTransport';
import type { ConferenceMembership } from '../../src/types/conference';
import type {
  VenueHierarchyItem,
  TransportRouteItem,
  TransportRequestItem,
} from '../../src/types/venue-transport';

jest.mock('../../src/components/OfflineBanner', () => ({
  OfflineBanner: () => null,
}));

const mockMembership: ConferenceMembership = {
  id: 'mem-101',
  conferenceEditionId: 'ed-1',
  registrationId: 'REG-1001-A',
  membershipType: 'PARTICIPANT',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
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
    name: 'Convention Center Campus',
    venueCode: 'CCC',
    address: '100 University Boulevard',
    city: 'New Delhi',
    facilities: [
      { id: 'fac-1', name: 'Main Information Desk', facilityType: 'HELPDESK', locationDescription: 'Lobby' },
    ],
    rooms: [],
    buildings: [
      {
        id: 'bld-1',
        name: 'Science Complex',
        buildingCode: 'SC-1',
        floors: 3,
        facilities: [],
        rooms: [
          {
            id: 'rm-101',
            name: 'Auditorium Hall A',
            roomCode: 'AUD-A',
            floorNumber: 1,
            capacity: 350,
            isAccessible: true,
            facilities: [],
            _count: { sessions: 4 },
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
    routeCode: 'SHUTTLE-AIRPORT',
    description: 'Direct shuttle connecting IGI Airport T3 with Conclave Campus',
    originLocation: { id: 'loc-1', name: 'Terminal 3 Gate 4', address: 'IGI Airport' },
    destinationLocation: { id: 'loc-2', name: 'Convention Center Main Gate', address: '100 University Blvd' },
    stops: [
      {
        id: 'stp-1',
        sequence: 1,
        arrivalMinuteOfDay: null,
        departureMinuteOfDay: 540, // 09:00 AM
        allowPickup: true,
        allowDropoff: false,
        location: { id: 'loc-1', name: 'Terminal 3 Gate 4', address: 'IGI Airport' },
      },
      {
        id: 'stp-2',
        sequence: 2,
        arrivalMinuteOfDay: 585, // 09:45 AM
        departureMinuteOfDay: null,
        allowPickup: false,
        allowDropoff: true,
        location: { id: 'loc-2', name: 'Convention Center Main Gate', address: '100 University Blvd' },
      },
    ],
  },
];

const mockRequests: TransportRequestItem[] = [
  {
    id: 'req-1',
    direction: 'PICKUP',
    status: 'ALLOCATED',
    requestedPickupAt: '2027-02-15T03:30:00.000Z',
    requestedDropAt: null,
    passengerCount: 1,
    baggageCount: 2,
    specialRequirements: 'Near Terminal 3 arrival hall',
    pickupLocation: { id: 'loc-1', name: 'Terminal 3', address: 'Airport' },
    dropLocation: { id: 'loc-2', name: 'Convention Center', address: 'Main Gate' },
    allocations: [
      {
        id: 'alloc-1',
        status: 'CONFIRMED',
        trip: {
          scheduledDepartureAt: '2027-02-15T04:00:00.000Z',
          vehicle: { registrationNumber: 'DL-01-AB-1234', vehicleType: 'SEDAN' },
          driver: { name: 'Rajesh Kumar', phoneNumber: '+91 98765 43210' },
        },
      },
    ],
    createdAt: '2027-02-10T10:00:00.000Z',
  },
];

describe('VenuesScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof VenuesScreen>[0]['navigation'];

  const mockRoute = {
    key: 'venues-key',
    name: 'Venues',
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof VenuesScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'u-1', email: 'alex@example.com', name: 'Alex Rivera', status: 'ACTIVE', emailVerified: true },
      memberships: [mockMembership],
      selectedMembership: mockMembership,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });
  });

  it('renders venues list with buildings and rooms', () => {
    jest.spyOn(VenuesHookModule, 'useVenuesAndTransport').mockReturnValue({
      venues: mockVenues,
      routes: mockRoutes,
      myRequests: mockRequests,
      isLoading: false,
      isRefetching: false,
      cancelRequest: jest.fn(),
      isCancelling: false,
      refetch: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <VenuesScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Header and Tab Controls
    expect(root.findByProps({ title: 'Venues & Transport' })).toBeTruthy();
    expect(root.findByProps({ children: 'Venues & Halls' })).toBeTruthy();
    expect(root.findByProps({ children: 'Shuttle Routes' })).toBeTruthy();
    expect(root.findByProps({ children: 'My Transfers' })).toBeTruthy();

    // Venue details
    expect(root.findByProps({ children: 'Convention Center Campus' })).toBeTruthy();
    expect(root.findByProps({ children: 'Science Complex' })).toBeTruthy();
    expect(root.findByProps({ children: 'Auditorium Hall A' })).toBeTruthy();
    expect(root.findByProps({ children: '♿ Accessible' })).toBeTruthy();
  });

  it('switches to shuttle routes tab and displays shuttle schedule', () => {
    jest.spyOn(VenuesHookModule, 'useVenuesAndTransport').mockReturnValue({
      venues: mockVenues,
      routes: mockRoutes,
      myRequests: mockRequests,
      isLoading: false,
      isRefetching: false,
      cancelRequest: jest.fn(),
      isCancelling: false,
      refetch: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <VenuesScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Switch to routes tab
    const routesTab = root.findByProps({ accessibilityLabel: 'Show conference shuttle bus routes' });
    ReactTestRenderer.act(() => {
      routesTab.props.onPress();
    });

    expect(root.findByProps({ children: 'Airport Express Shuttle' })).toBeTruthy();
    expect(root.findByProps({ children: 'SHUTTLE-AIRPORT' })).toBeTruthy();
    expect(root.findAllByProps({ children: 'Terminal 3 Gate 4' }).length).toBeGreaterThanOrEqual(1);
    expect(root.findAllByProps({ children: 'Convention Center Main Gate' }).length).toBeGreaterThanOrEqual(1);
  });

  it('switches to transfers tab and displays user airport transfers', () => {
    const cancelMock = jest.fn();
    jest.spyOn(VenuesHookModule, 'useVenuesAndTransport').mockReturnValue({
      venues: mockVenues,
      routes: mockRoutes,
      myRequests: mockRequests,
      isLoading: false,
      isRefetching: false,
      cancelRequest: cancelMock,
      isCancelling: false,
      refetch: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <VenuesScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Switch to transfers tab
    const transfersTab = root.findByProps({ accessibilityLabel: 'Show my airport and station transfer requests' });
    ReactTestRenderer.act(() => {
      transfersTab.props.onPress();
    });

    expect(root.findByProps({ children: 'Conference Transfers' })).toBeTruthy();
    expect(root.findByProps({ children: 'PICKUP' })).toBeTruthy();
    expect(root.findByProps({ children: 'ALLOCATED' })).toBeTruthy();
    expect(root.findByProps({ children: 'Vehicle: DL-01-AB-1234 (SEDAN)' })).toBeTruthy();
    expect(root.findByProps({ children: 'Driver: Rajesh Kumar (Phone: +91 98765 43210)' })).toBeTruthy();
  });
});
