import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ConferenceDashboardScreen } from '../../src/screens/dashboard/ConferenceDashboardScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as UnreadCountModule from '../../src/features/announcements/hooks/useUnreadCount';
import * as NotificationsModule from '../../src/features/notifications/hooks/useNotifications';
import type { ConferenceMembership } from '../../src/types/conference';

const mockMembership: ConferenceMembership = {
  id: 'mem-1',
  conferenceEditionId: 'ed-1',
  registrationId: 'REG-1001',
  membershipType: 'PARTICIPANT',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Global Tech Summit 2026',
    editionCode: 'GTS-2026',
    startDate: '2026-11-10T09:00:00Z',
    endDate: '2026-11-12T18:00:00Z',
    status: 'ACTIVE',
    timezone: 'UTC',
  },
  roles: [{ code: 'ATTENDEE', name: 'Attendee' }],
  permissionCodes: ['session.read', 'announcement.read'],
};

describe('ConferenceDashboardScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
  } as unknown as Parameters<typeof ConferenceDashboardScreen>[0]['navigation'];

  const mockRoute = {
    key: 'dashboard-key',
    name: 'ConferenceDashboard',
    params: {
      membershipId: 'mem-1',
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof ConferenceDashboardScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders premium conference dashboard with top header, hero card, identity card, quick pass, 3-column grid, and bottom tabs', () => {
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 'u-1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        status: 'ACTIVE',
        emailVerified: true,
      },
      memberships: [mockMembership],
      selectedMembership: mockMembership,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });

    jest.spyOn(UnreadCountModule, 'useUnreadCount').mockReturnValue({
      unreadCount: 3,
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    jest.spyOn(NotificationsModule, 'useUnreadNotificationCount').mockReturnValue({
      data: { unreadCount: 2, totalCount: 5 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ConferenceDashboardScreen
          navigation={mockNavigation}
          route={mockRoute}
        />
      );
    });

    const root = renderer!.root;

    // 1. Top Header with User Initials (Alex Rivera -> AR) and Unread Badges
    expect(root.findAllByProps({ children: 'AR' }).length).toBeGreaterThanOrEqual(1);
    expect(root.findAllByProps({ children: 'GTS-2026' }).length).toBeGreaterThanOrEqual(1);

    // 2. Conference Hero Card matches dynamic conference name & live status
    expect(root.findAllByProps({ children: 'Global Tech Summit 2026' }).length).toBeGreaterThanOrEqual(1);
    expect(root.findByProps({ children: 'LIVE NOW' })).toBeTruthy();

    // 3. Participant Identity Card (Phase 3.C)
    expect(root.findByProps({ children: 'Alex Rivera' })).toBeTruthy();
    expect(root.findByProps({ children: 'REG-1001' })).toBeTruthy();
    expect(root.findByProps({ children: 'ATTENDEE' })).toBeTruthy();

    // 4. Quick Pass Banner (Phase 3.E)
    expect(root.findByProps({ children: 'Digital Pass is Ready' })).toBeTruthy();

    // 5. 3-Column Grid Modules (Phase 3.D)
    expect(root.findByProps({ children: 'CONFERENCE HUB' })).toBeTruthy();
    expect(root.findByProps({ children: 'Programme & Schedule' })).toBeTruthy();
    expect(root.findByProps({ children: 'Announcements' })).toBeTruthy();
    expect(root.findByProps({ children: '3 new' })).toBeTruthy();
    expect(root.findByProps({ children: 'Attendance & Digital Pass' })).toBeTruthy();
    expect(root.findByProps({ children: 'Venue Map' })).toBeTruthy();
    expect(root.findByProps({ children: 'Feedback & Surveys' })).toBeTruthy();
    expect(root.findByProps({ children: 'Speakers & People' })).toBeTruthy();
    expect(root.findByProps({ children: 'Help & Support' })).toBeTruthy();
    expect(root.findByProps({ children: 'Profile & Settings' })).toBeTruthy();

    // 6. Test Navigation from Grid Modules
    const pressFeature = (title: string, targetRoute: string) => {
      const titleNode = root.findByProps({ children: title });
      let touchable: any = titleNode;
      while (touchable && touchable.props?.onPress === undefined && touchable.parent) {
        touchable = touchable.parent;
      }
      expect(touchable).toBeTruthy();
      expect(touchable.props.disabled).toBe(false);
      ReactTestRenderer.act(() => touchable.props.onPress());
      expect(mockNavigation.navigate).toHaveBeenCalledWith(targetRoute, {
        conferenceEditionId: 'ed-1',
      });
    };

    pressFeature('Programme & Schedule', 'Schedule');
    pressFeature('Announcements', 'Announcements');
    pressFeature('Attendance & Digital Pass', 'Attendance');
    pressFeature('Venue Map', 'Venues');
    pressFeature('Feedback & Surveys', 'Surveys');
    pressFeature('Help & Support', 'HelpdeskDashboard');
    pressFeature('Profile & Settings', 'Profile');

    // 7. Test Quick Pass Navigation
    const quickPassText = root.findByProps({ children: 'Digital Pass is Ready' });
    let quickPassTouchable: any = quickPassText;
    while (quickPassTouchable && quickPassTouchable.props?.onPress === undefined && quickPassTouchable.parent) {
      quickPassTouchable = quickPassTouchable.parent;
    }
    expect(quickPassTouchable).toBeTruthy();
    ReactTestRenderer.act(() => quickPassTouchable.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Attendance', {
      conferenceEditionId: 'ed-1',
    });

    // 8. Test Fixed Bottom Navigation Tabs (Phase 4)
    const agendaTab = root.findByProps({ children: 'Agenda' });
    let agendaBtn: any = agendaTab;
    while (agendaBtn && agendaBtn.props?.onPress === undefined && agendaBtn.parent) {
      agendaBtn = agendaBtn.parent;
    }
    expect(agendaBtn).toBeTruthy();
    ReactTestRenderer.act(() => agendaBtn.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Schedule', {
      conferenceEditionId: 'ed-1',
    });

    const peopleTab = root.findByProps({ children: 'People' });
    let peopleBtn: any = peopleTab;
    while (peopleBtn && peopleBtn.props?.onPress === undefined && peopleBtn.parent) {
      peopleBtn = peopleBtn.parent;
    }
    expect(peopleBtn).toBeTruthy();
    ReactTestRenderer.act(() => peopleBtn.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Schedule', {
      conferenceEditionId: 'ed-1',
    });
    ReactTestRenderer.act(() => renderer!.unmount());
  });

  it('renders error state when conference is not found', () => {
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      memberships: [],
      selectedMembership: null,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });

    jest.spyOn(NotificationsModule, 'useUnreadNotificationCount').mockReturnValue({
      data: { unreadCount: 0, totalCount: 0 },
      isLoading: false,
      isError: false,
      error: null,
      refetch: jest.fn(),
    } as any);

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ConferenceDashboardScreen
          navigation={mockNavigation}
          route={mockRoute}
        />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Conference Not Found' })).toBeTruthy();
    ReactTestRenderer.act(() => renderer!.unmount());
  });
});
