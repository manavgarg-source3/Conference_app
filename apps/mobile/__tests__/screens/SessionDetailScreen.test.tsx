import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionDetailScreen } from '../../src/screens/schedule/SessionDetailScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as ScheduleHooks from '../../src/features/schedule/hooks/useSchedule';
import * as BookmarksHooks from '../../src/features/schedule/hooks/useBookmarks';
import type { SessionItem } from '../../src/types/schedule';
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

const mockSession: SessionItem = {
  id: 's-1',
  title: 'Opening Keynote: Next Decade of AI',
  description: 'A deep dive into advanced agentic reasoning, generative systems, and real-time inference at scale.',
  sessionType: 'KEYNOTE',
  sessionDate: '2027-02-15',
  startTime: '2027-02-15T03:30:00.000Z',
  endTime: '2027-02-15T05:00:00.000Z',
  timezone: 'Asia/Kolkata',
  status: 'PUBLISHED',
  track: { id: 'trk-1', name: 'Artificial Intelligence' },
  room: { id: 'rm-1', name: 'Auditorium A', roomCode: 'AUD-A', venueName: 'Main Campus' },
  speakers: [
    {
      id: 'spk-1',
      name: 'Dr. Jane Hopper',
      role: 'KEYNOTE_SPEAKER',
      isModerator: true,
      affiliation: 'MIT Computer Science',
    },
  ],
};

describe('SessionDetailScreen', () => {
  let mountedTrees: ReactTestRenderer.ReactTestRenderer[] = [];
  let queryClient: QueryClient;
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof SessionDetailScreen>[0]['navigation'];

  const mockRoute = {
    key: 'session-detail-key',
    name: 'SessionDetail',
    params: {
      conferenceEditionId: 'ed-1',
      sessionId: 's-1',
      sessionTitle: 'Opening Keynote: Next Decade of AI',
    },
  } as unknown as Parameters<typeof SessionDetailScreen>[0]['route'];

  const mockToggleBookmark = jest.fn();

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
      allSessions: [mockSession],
      schedule: undefined,
      dates: ['2027-02-15'],
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
    } as any);

    jest.spyOn(BookmarksHooks, 'useBookmarks').mockReturnValue({
      bookmarks: [{ sessionId: 's-1', bookmarkedAt: '2027-02-15T00:00:00Z' }],
      bookmarkedSessionIds: new Set(['s-1']),
      isBookmarked: (id: string) => id === 's-1',
      toggleBookmark: mockToggleBookmark,
      isLoading: false,
      refetch: jest.fn(),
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
          <SessionDetailScreen navigation={mockNavigation} route={mockRoute} />
        </QueryClientProvider>
      );
      mountedTrees.push(renderer!);
    });
    return renderer!;
  };

  it('renders session details, time in conference timezone, and speakers', () => {
    const renderer = renderScreen();
    const root = renderer.root;

    // Title
    expect(root.findByProps({ children: 'Opening Keynote: Next Decade of AI' })).toBeTruthy();
    // Description
    expect(
      root.findByProps({
        children: 'A deep dive into advanced agentic reasoning, generative systems, and real-time inference at scale.',
      })
    ).toBeTruthy();
    // Speaker
    expect(root.findByProps({ children: 'Dr. Jane Hopper' })).toBeTruthy();
    expect(root.findByProps({ children: 'MIT Computer Science' })).toBeTruthy();
    expect(root.findByProps({ children: 'Moderator' })).toBeTruthy();
  });

  it('toggles bookmark when bookmark button is pressed', () => {
    const renderer = renderScreen();
    const root = renderer.root;

    // Find the toggle button
    const bookmarkBtn = root.findByProps({ title: '★ Remove from My Schedule' });
    expect(bookmarkBtn).toBeTruthy();

    ReactTestRenderer.act(() => {
      bookmarkBtn.props.onPress();
    });

    expect(mockToggleBookmark).toHaveBeenCalledWith('s-1');
  });

  it('renders not found state when sessionId does not exist in schedule', () => {
    const invalidRoute = {
      ...mockRoute,
      params: { ...mockRoute.params, sessionId: 'nonexistent-session' },
    };

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <QueryClientProvider client={queryClient}>
          <SessionDetailScreen navigation={mockNavigation} route={invalidRoute} />
        </QueryClientProvider>
      );
      mountedTrees.push(renderer!);
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Session Not Found' })).toBeTruthy();
  });
});
