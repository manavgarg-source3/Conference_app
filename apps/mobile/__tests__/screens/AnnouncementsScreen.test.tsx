import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AnnouncementsScreen } from '../../src/screens/announcements/AnnouncementsScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as AnnouncementsHookModule from '../../src/features/announcements/hooks/useAnnouncements';
import * as UnreadCountHookModule from '../../src/features/announcements/hooks/useUnreadCount';
import type { AnnouncementItem } from '../../src/types/announcement';
import type { ConferenceMembership } from '../../src/types/conference';

jest.mock('../../src/components/OfflineBanner', () => ({
  OfflineBanner: () => null,
}));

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
  permissionCodes: ['announcement.read'],
};

const mockAnnouncements: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Urgent Weather Advisory',
    summary: 'Heavy rain expected',
    body: 'Due to severe rain, please enter through Gate 3.',
    priority: 'URGENT',
    publishedAt: '2027-02-15T02:00:00.000Z',
    expiresAt: null,
    readAt: null,
  },
  {
    id: 'ann-2',
    title: 'Lunch Break & Exhibition Hours',
    summary: 'Lunch buffet details',
    body: 'Buffet lunch will be served at Pavilion Dining Hall.',
    priority: 'NORMAL',
    publishedAt: '2027-02-15T06:00:00.000Z',
    expiresAt: null,
    readAt: '2027-02-15T07:00:00.000Z',
  },
];

describe('AnnouncementsScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof AnnouncementsScreen>[0]['navigation'];

  const mockRoute = {
    key: 'announcements-key',
    name: 'Announcements',
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof AnnouncementsScreen>[0]['route'];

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
    jest.spyOn(UnreadCountHookModule, 'useUnreadCount').mockReturnValue({
      unreadCount: 1,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);
  });

  it('renders announcements list with urgent banner and cards', () => {
    jest.spyOn(AnnouncementsHookModule, 'useAnnouncements').mockReturnValue({
      announcements: mockAnnouncements,
      pagination: { page: 1, limit: 20, total: mockAnnouncements.length, totalPages: 1 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      markAsRead: jest.fn(),
      hasPendingSync: false,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AnnouncementsScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Header and filter bar
    expect(root.findByProps({ title: 'Announcements' })).toBeTruthy();
    expect(root.findByProps({ children: 'All Notices' })).toBeTruthy();
    expect(root.findByProps({ children: 'Unread Only (1)' })).toBeTruthy();

    // Urgent banner shows urgent unread announcement, and list also displays card
    expect(root.findAllByProps({ children: 'Urgent Weather Advisory' }).length).toBeGreaterThanOrEqual(1);
    expect(root.findByProps({ children: 'Lunch Break & Exhibition Hours' })).toBeTruthy();

    // Tap on card navigates to AnnouncementDetail
    const cardTitle = root.findAllByProps({ children: 'Lunch Break & Exhibition Hours' })[0];
    let current: any = cardTitle;
    while (current && current.props?.onPress === undefined && current.parent) {
      current = current.parent;
    }
    expect(current).toBeTruthy();
    ReactTestRenderer.act(() => {
      current.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('AnnouncementDetail', {
      conferenceEditionId: 'ed-1',
      announcementId: 'ann-2',
    });
  });

  it('renders empty state when no announcements are available', () => {
    jest.spyOn(AnnouncementsHookModule, 'useAnnouncements').mockReturnValue({
      announcements: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      markAsRead: jest.fn(),
      hasPendingSync: false,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AnnouncementsScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'No Announcements Yet' })).toBeTruthy();
  });
});
