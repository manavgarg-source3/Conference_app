import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ScheduleScreen } from '../../src/screens/schedule/ScheduleScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as ScheduleHooks from '../../src/features/schedule/hooks/useSchedule';
import * as BookmarksHooks from '../../src/features/schedule/hooks/useBookmarks';
import type { SessionItem, TrackItem } from '../../src/types/schedule';
import type { ConferenceMembership } from '../../src/types/conference';

const mockMembership: ConferenceMembership = {
  id: 'mem-1',
  conferenceEditionId: 'ed-1',
  registrationId: 'REG-1001',
  membershipType: 'PARTICIPANT',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Global Tech Summit 2027',
    editionCode: 'GTS-2027',
    startDate: '2027-02-15T09:00:00Z',
    endDate: '2027-02-16T18:00:00Z',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
  },
  roles: [{ code: 'ATTENDEE', name: 'Attendee' }],
  permissionCodes: ['agenda.read'],
};

const mockTracks: TrackItem[] = [
  { id: 'trk-1', name: 'Artificial Intelligence' },
  { id: 'trk-2', name: 'Cloud Computing' },
];

const mockSessions: SessionItem[] = [
  {
    id: 's-1',
    title: 'Opening Keynote: Next Decade of AI',
    shortDescription: 'Keynote exploration of autonomous systems.',
    sessionType: 'KEYNOTE',
    sessionDate: '2027-02-15',
    startTime: '2027-02-15T03:30:00.000Z', // 09:00 IST
    endTime: '2027-02-15T05:00:00.000Z',   // 10:30 IST
    timezone: 'Asia/Kolkata',
    status: 'PUBLISHED',
    track: mockTracks[0],
    room: { id: 'rm-1', name: 'Auditorium A', roomCode: 'AUD-A' },
    speakers: [
      { id: 'spk-1', name: 'Dr. Jane Hopper', role: 'SPEAKER', isModerator: false, affiliation: 'MIT' },
    ],
  },
  {
    id: 's-2',
    title: 'Cloud Architecture Patterns',
    shortDescription: 'Scalable multi-cloud systems.',
    sessionType: 'WORKSHOP',
    sessionDate: '2027-02-15',
    startTime: '2027-02-15T04:30:00.000Z', // 10:00 IST (overlaps with s-1)
    endTime: '2027-02-15T06:00:00.000Z',   // 11:30 IST
    timezone: 'Asia/Kolkata',
    status: 'PUBLISHED',
    track: mockTracks[1],
    room: { id: 'rm-2', name: 'Hall B', roomCode: 'HL-B' },
    speakers: [
      { id: 'spk-2', name: 'John Doe', role: 'SPEAKER', isModerator: false },
    ],
  },
  {
    id: 's-3',
    title: 'Day 2 Quantum Computing',
    shortDescription: 'Introduction to qubits.',
    sessionType: 'BREAKOUT',
    sessionDate: '2027-02-16',
    startTime: '2027-02-16T03:30:00.000Z',
    endTime: '2027-02-16T04:30:00.000Z',
    timezone: 'Asia/Kolkata',
    status: 'PUBLISHED',
    track: mockTracks[0],
    room: { id: 'rm-1', name: 'Auditorium A', roomCode: 'AUD-A' },
    speakers: [],
  },
];

describe('ScheduleScreen', () => {
  let mountedTrees: ReactTestRenderer.ReactTestRenderer[] = [];
  let queryClient: QueryClient;
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof ScheduleScreen>[0]['navigation'];

  const mockRoute = {
    key: 'schedule-key',
    name: 'Schedule',
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof ScheduleScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
    mountedTrees = [];
    queryClient = new QueryClient();

    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'u-1', email: 'test@example.com', name: 'Alex Rivera', status: 'ACTIVE', emailVerified: true },
      memberships: [mockMembership],
      selectedMembership: mockMembership,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });

    jest.spyOn(ScheduleHooks, 'useConferenceSchedule').mockReturnValue({
      schedule: {
        groupBy: 'date',
        groups: [
          { label: '2027-02-15', sessions: [mockSessions[0], mockSessions[1]] },
          { label: '2027-02-16', sessions: [mockSessions[2]] },
        ],
      },
      allSessions: mockSessions,
      dates: ['2027-02-15', '2027-02-16'],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn().mockResolvedValue({}),
      isRefetching: false,
    } as any);

    jest.spyOn(ScheduleHooks, 'useConferenceTracks').mockReturnValue({
      tracks: mockTracks,
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    } as any);

    jest.spyOn(BookmarksHooks, 'useBookmarks').mockReturnValue({
      bookmarks: [{ sessionId: 's-1', bookmarkedAt: '2027-02-15T00:00:00Z' }],
      bookmarkedSessionIds: new Set(['s-1']),
      isBookmarked: (id: string) => id === 's-1',
      toggleBookmark: jest.fn(),
      isLoading: false,
      refetch: jest.fn().mockResolvedValue({}),
      reconcilePendingQueue: jest.fn(),
      hasPendingSync: false,
    });
  });

  afterEach(async () => {
    for (const tree of mountedTrees) {
      await ReactTestRenderer.act(async () => tree.unmount());
    }
  });

  const renderScreen = () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <QueryClientProvider client={queryClient}>
          <ScheduleScreen navigation={mockNavigation} route={mockRoute} />
        </QueryClientProvider>
      );
      mountedTrees.push(renderer!);
    });
    return renderer!;
  };

  it('renders schedule with sessions for the active date', () => {
    const renderer = renderScreen();
    const root = renderer.root;

    // Opening Keynote session title displayed
    expect(root.findByProps({ children: 'Opening Keynote: Next Decade of AI' })).toBeTruthy();
    // Second session on Day 1 displayed
    expect(root.findByProps({ children: 'Cloud Architecture Patterns' })).toBeTruthy();

    // Day 2 session should NOT be shown on Day 1
    const day2Matches = root.findAllByProps({ children: 'Day 2 Quantum Computing' });
    expect(day2Matches.length).toBe(0);
  });

  it('allows switching day tabs to view Day 2 sessions', () => {
    const renderer = renderScreen();
    const root = renderer.root;

    // Find Day 2 tab
    const day2Tab = root.findByProps({ accessibilityLabel: 'Day 2, Tue Feb 16' });
    expect(day2Tab).toBeTruthy();

    ReactTestRenderer.act(() => {
      day2Tab.props.onPress();
    });

    // Now Day 2 Quantum Computing should be visible
    expect(root.findByProps({ children: 'Day 2 Quantum Computing' })).toBeTruthy();
  });

  it('shows conflict advisory warning when both overlapping sessions are bookmarked', () => {
    // Mock both s-1 and s-2 as bookmarked
    jest.spyOn(BookmarksHooks, 'useBookmarks').mockReturnValue({
      bookmarks: [
        { sessionId: 's-1', bookmarkedAt: '2027-02-15T00:00:00Z' },
        { sessionId: 's-2', bookmarkedAt: '2027-02-15T00:00:00Z' },
      ],
      bookmarkedSessionIds: new Set(['s-1', 's-2']),
      isBookmarked: (id: string) => id === 's-1' || id === 's-2',
      toggleBookmark: jest.fn(),
      isLoading: false,
      refetch: jest.fn().mockResolvedValue({}),
      reconcilePendingQueue: jest.fn(),
      hasPendingSync: false,
    });

    const renderer = renderScreen();
    const root = renderer.root;

    // Advisory banner displayed
    expect(root.findByProps({ children: 'Schedule Conflict Advisory (2 bookmarked sessions)' })).toBeTruthy();
  });

  it('navigates to SessionDetail when a session card is pressed', () => {
    const renderer = renderScreen();
    const root = renderer.root;

    const sessionCardButton = root.findByProps({ accessibilityLabel: 'Session: Opening Keynote: Next Decade of AI' });
    expect(sessionCardButton).toBeTruthy();

    ReactTestRenderer.act(() => {
      sessionCardButton.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith('SessionDetail', {
      conferenceEditionId: 'ed-1',
      sessionId: 's-1',
      sessionTitle: 'Opening Keynote: Next Decade of AI',
    });
  });
});
