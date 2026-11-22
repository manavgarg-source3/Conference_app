import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AnnouncementDetailScreen } from '../../src/screens/announcements/AnnouncementDetailScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as AnnouncementsHookModule from '../../src/features/announcements/hooks/useAnnouncements';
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
    summary: 'Heavy rain alert',
    body: 'Due to severe rain, please enter through Gate 3.',
    priority: 'URGENT',
    publishedAt: '2027-02-15T02:00:00.000Z',
    expiresAt: null,
    readAt: null,
  },
];

describe('AnnouncementDetailScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof AnnouncementDetailScreen>[0]['navigation'];

  const mockRoute = {
    key: 'announcement-detail-key',
    name: 'AnnouncementDetail',
    params: {
      conferenceEditionId: 'ed-1',
      announcementId: 'ann-1',
    },
  } as unknown as Parameters<typeof AnnouncementDetailScreen>[0]['route'];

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

  it('renders announcement detail and automatically calls markAsRead', () => {
    const markAsReadMock = jest.fn();
    jest.spyOn(AnnouncementsHookModule, 'useAnnouncements').mockReturnValue({
      announcements: mockAnnouncements,
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      markAsRead: markAsReadMock,
      hasPendingSync: false,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AnnouncementDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Checks title and full text content
    expect(root.findByProps({ children: 'Urgent Weather Advisory' })).toBeTruthy();
    expect(root.findByProps({ children: 'Due to severe rain, please enter through Gate 3.' })).toBeTruthy();

    // Verifies markAsRead was called for this announcement ID
    expect(markAsReadMock).toHaveBeenCalledWith('ann-1');
  });

  it('renders not found state when announcement ID does not exist', () => {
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
        <AnnouncementDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Notice Not Found' })).toBeTruthy();
  });
});
