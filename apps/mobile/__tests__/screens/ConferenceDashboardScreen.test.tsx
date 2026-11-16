import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ConferenceDashboardScreen } from '../../src/screens/dashboard/ConferenceDashboardScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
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

  it('renders dedicated conference dashboard with participant identity badge and features', () => {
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
    // Hero title matches dynamic conference name
    expect(root.findAllByProps({ children: 'Global Tech Summit 2026' }).length).toBeGreaterThanOrEqual(1);
    // Participant identity
    expect(root.findByProps({ children: 'Alex Rivera' })).toBeTruthy();
    expect(root.findByProps({ children: 'REG-1001' })).toBeTruthy();
    expect(root.findByProps({ children: '2 active' })).toBeTruthy();
    // Features
    expect(root.findByProps({ children: 'Programme & Schedule' })).toBeTruthy();
    expect(root.findByProps({ children: 'Announcements' })).toBeTruthy();
    expect(root.findByProps({ children: 'Attendance & Digital Pass' })).toBeTruthy();

    // Schedule CTA button navigates to Schedule screen
    const scheduleBtn = root.findByProps({ title: '📅 Browse Schedule & Bookmarks' });
    expect(scheduleBtn).toBeTruthy();
    ReactTestRenderer.act(() => {
      scheduleBtn.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Schedule', {
      conferenceEditionId: 'ed-1',
    });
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
  });
});
