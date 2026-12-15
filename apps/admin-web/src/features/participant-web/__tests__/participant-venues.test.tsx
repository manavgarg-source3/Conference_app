import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantVenuesPage from '@/app/(participant)/app/venues/page';
import ParticipantVenueDetailPage from '@/app/(participant)/app/venues/[venueId]/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import {
  participantVenuesApi,
  type TransportRequestItem,
  type TransportRouteItem,
  type VenueHierarchyItem,
} from '@/features/participant-web/api/participant-venues';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockPathname = '/app/venues';
let mockParams: Record<string, string> = {};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockPathname,
  useParams: () => mockParams,
}));

const SAMPLE_VENUE_WITH_COORDS: VenueHierarchyItem = {
  id: 'venue-1',
  name: 'IGNOU Convention Centre',
  venueCode: 'MAIN-CAMPUS',
  category: 'CONVENTION_CENTER',
  address: 'Maidan Garhi',
  city: 'New Delhi',
  state: 'Delhi',
  country: 'India',
  postalCode: '110068',
  description: 'Primary academic conclave venue.',
  contactName: 'Campus Helpdesk',
  contactPhone: '+91-11-2957-1000',
  accessibilityInfo: 'Step-free ramp access at Gate 2.',
  parkingInfo: 'Visitor parking near Block B.',
  latitude: 28.5012,
  longitude: 77.2041,
  buildings: [
    {
      id: 'bldg-1',
      name: 'Academic Block A',
      buildingCode: 'BLK-A',
      floors: 3,
      rooms: [
        {
          id: 'room-1',
          name: 'Dr. Radhakrishnan Auditorium',
          roomCode: 'AUD-01',
          floorNumber: 1,
          capacity: 500,
          isAccessible: true,
          floor: {
            id: 'fl-1',
            name: 'First Floor',
            floorNumber: 1,
            floorPlanUrl: 'https://cdn.conference.org/maps/floor1.png',
          },
          facilities: [{ id: 'fac-1', name: 'Audio Loop', facilityType: 'AV', locationDescription: null }],
          _count: { sessions: 4 },
        },
      ],
      facilities: [],
    },
  ],
  rooms: [],
  facilities: [{ id: 'vfac-1', name: 'Registration Desk', facilityType: 'SERVICE', locationDescription: null }],
};

const VENUE_MISSING_COORDS: VenueHierarchyItem = {
  id: 'venue-2',
  name: 'Annexe Seminar Hall',
  venueCode: 'ANNEXE',
  address: null,
  city: null,
  latitude: 0,
  longitude: 0,
  buildings: [
    {
      id: 'bldg-2',
      name: 'Block C',
      buildingCode: 'BLK-C',
      floors: 1,
      rooms: [
        {
          id: 'room-unsafe',
          name: 'Room C1',
          roomCode: 'C-101',
          floorNumber: 1,
          capacity: 40,
          isAccessible: false,
          floor: {
            id: 'fl-2',
            name: 'Ground',
            floorNumber: 1,
            floorPlanUrl: 'javascript:alert(1)',
          },
          facilities: [],
        },
      ],
      facilities: [],
    },
  ],
  rooms: [],
  facilities: [],
};

const SAMPLE_ROUTE: TransportRouteItem = {
  id: 'route-1',
  name: 'Metro to IGNOU Main Gate',
  routeCode: 'SHUTTLE-01',
  description: 'Runs every 20 minutes.',
  originLocation: { id: 'loc-1', name: 'Saket Metro Gate 2', address: 'MB Road', latitude: 28.5205, longitude: 77.2015 },
  destinationLocation: { id: 'loc-2', name: 'IGNOU Convention Centre', address: 'Maidan Garhi', latitude: 28.5012, longitude: 77.2041 },
  stops: [
    {
      id: 'stop-1',
      sequence: 1,
      arrivalMinuteOfDay: null,
      departureMinuteOfDay: 510,
      allowPickup: true,
      allowDropoff: false,
      location: { id: 'loc-1', name: 'Saket Metro Gate 2', address: 'MB Road', latitude: 28.5205, longitude: 77.2015 },
    },
    {
      id: 'stop-2',
      sequence: 2,
      arrivalMinuteOfDay: 530,
      departureMinuteOfDay: null,
      allowPickup: false,
      allowDropoff: true,
      location: { id: 'loc-2', name: 'IGNOU Convention Centre', address: 'Maidan Garhi', latitude: null, longitude: null },
    },
  ],
};

const SAMPLE_TRANSFER: TransportRequestItem = {
  id: 'req-1',
  direction: 'PICKUP',
  status: 'REQUESTED',
  requestedPickupAt: '2026-11-26T04:30:00.000Z',
  requestedDropAt: null,
  passengerCount: 1,
  baggageCount: 2,
  specialRequirements: null,
  pickupLocation: { id: 'loc-air', name: 'IGI Airport T3', address: 'New Delhi' },
  dropLocation: { id: 'loc-2', name: 'IGNOU Guest House', address: 'Maidan Garhi' },
  allocations: [],
};

function setupAuthenticatedUser(editionId = 'ed-2027', permissionCodes: string[] = []) {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-v1',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-v1', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-v1', expiresAt: '2027-03-01T00:00:00Z' },
    memberships: [
      {
        id: 'mem-1',
        conferenceEditionId: editionId,
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: editionId,
          name: 'IGNOU Innovation Information Conclave 2027',
          editionCode: 'IIIC-2027',
          startDate: '2026-11-26T00:00:00Z',
          endDate: '2026-11-27T00:00:00Z',
          status: 'ACTIVE',
          timezone: 'Asia/Kolkata',
        },
        roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
        permissionCodes,
      },
    ],
  });
  vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParticipantSessionProvider>{ui}</ParticipantSessionProvider>
    </QueryClientProvider>,
  );
}

describe('Participant Web Step 2H — Venues, Maps & Transport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockPathname = '/app/venues';
    mockParams = {};
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders venues, validated external map links, hides invalid/0,0 coords and unsafe floorPlan links, and supports shuttle routes & transfer cancellation', async () => {
    setupAuthenticatedUser('ed-2027', ['transport.request.create']);
    vi.spyOn(participantVenuesApi, 'getVenues').mockResolvedValue([
      SAMPLE_VENUE_WITH_COORDS,
      VENUE_MISSING_COORDS,
    ]);
    vi.spyOn(participantVenuesApi, 'getRoutes').mockResolvedValue([SAMPLE_ROUTE]);
    vi.spyOn(participantVenuesApi, 'getMyRequests').mockResolvedValue({
      items: [SAMPLE_TRANSFER],
    });
    const cancelSpy = vi
      .spyOn(participantVenuesApi, 'cancelRequest')
      .mockResolvedValue({ ...SAMPLE_TRANSFER, status: 'CANCELLED' });

    renderWithClient(<ParticipantVenuesPage />);

    expect(await screen.findByText('IGNOU Convention Centre')).toBeInTheDocument();
    expect(screen.getByText('Step-free ramp access at Gate 2.')).toBeInTheDocument();
    expect(screen.getByText('Visitor parking near Block B.')).toBeInTheDocument();
    expect(screen.getByText('Dr. Radhakrishnan Auditorium')).toBeInTheDocument();

    // Only valid venue produces an external Open Map link; (0,0) Annexe does not
    const openMapLinks = screen.getAllByRole('link', { name: /Open Map/i });
    expect(openMapLinks).toHaveLength(1);
    expect(openMapLinks[0]).toHaveAttribute(
      'href',
      expect.stringContaining('https://www.openstreetmap.org/'),
    );

    // Unsafe javascript: floorPlanUrl is suppressed while safe https:// renders
    const floorPlanLinks = screen.getAllByRole('link', { name: /Floor Plan/i });
    expect(floorPlanLinks).toHaveLength(1);
    expect(floorPlanLinks[0]).toHaveAttribute(
      'href',
      'https://cdn.conference.org/maps/floor1.png',
    );

    // Switch to Shuttle Routes tab
    fireEvent.click(screen.getByRole('tab', { name: 'Shuttle Routes' }));
    expect(await screen.findByText('Metro to IGNOU Main Gate')).toBeInTheDocument();
    expect(screen.getByText('8:30 AM')).toBeInTheDocument();
    expect(screen.getByText('8:50 AM')).toBeInTheDocument();

    // Switch to My Transfers tab and cancel pending transfer
    fireEvent.click(screen.getByRole('tab', { name: 'My Transfers' }));
    expect(await screen.findByText('IGI Airport T3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Request' }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('ed-2027', 'req-1');
    });
  });

  it('renders venue detail with missing coordinates message cleanly and shows Venue Unavailable for missing/cross-edition IDs', async () => {
    setupAuthenticatedUser('ed-2027', []);
    vi.spyOn(participantVenuesApi, 'getVenues').mockResolvedValue([VENUE_MISSING_COORDS]);

    mockPathname = '/app/venues/venue-2';
    mockParams = { venueId: 'venue-2' };
    const firstRender = renderWithClient(<ParticipantVenueDetailPage />);

    expect(
      await screen.findByRole('heading', { name: 'Annexe Seminar Hall' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Map coordinates have not been published for this venue yet.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Address not published by organizers')).toBeInTheDocument();
    firstRender.unmount();

    // Cross-edition / unknown venue
    mockParams = { venueId: 'other-edition-venue' };
    renderWithClient(<ParticipantVenueDetailPage />);
    expect(await screen.findByText('Venue Unavailable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to Venues' })).toHaveAttribute(
      'href',
      '/app/venues',
    );
  });
});
