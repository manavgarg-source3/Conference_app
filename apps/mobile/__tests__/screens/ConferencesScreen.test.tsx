import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ConferencesScreen } from '../../src/screens/conferences/ConferencesScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import type { ConferenceMembership } from '../../src/types/conference';

const mockMemberships: ConferenceMembership[] = [
  {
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
  },
  {
    id: 'mem-2',
    conferenceEditionId: 'ed-2',
    registrationId: 'REG-2002',
    membershipType: 'SPEAKER',
    status: 'ACTIVE',
    conference: {
      id: 'ed-2',
      name: 'AI Innovations Forum 2027',
      editionCode: 'AIIF-2027',
      startDate: '2027-03-01T09:00:00Z',
      endDate: '2027-03-03T18:00:00Z',
      status: 'SCHEDULED',
      timezone: 'Asia/Kolkata',
    },
    roles: [{ code: 'SPEAKER', name: 'Keynote Speaker' }],
    permissionCodes: ['session.read', 'speaker.read'],
  },
];

describe('ConferencesScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
  } as unknown as Parameters<typeof ConferencesScreen>[0]['navigation'];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders participant conferences with dynamic edition codes and roles', () => {
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 'u-1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        status: 'ACTIVE',
        emailVerified: true,
      },
      memberships: mockMemberships,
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
        <ConferencesScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Global Tech Summit 2026' })).toBeTruthy();
    expect(root.findByProps({ children: 'AI Innovations Forum 2027' })).toBeTruthy();
    expect(root.findByProps({ children: 'GTS-2026' })).toBeTruthy();
    expect(root.findByProps({ children: 'AIIF-2027' })).toBeTruthy();
    expect(root.findByProps({ children: 'Keynote Speaker' })).toBeTruthy();
  });

  it('renders empty state when no conferences are associated', () => {
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 'u-1',
        email: 'alex@example.com',
        name: 'Alex Rivera',
        status: 'ACTIVE',
        emailVerified: true,
      },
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
        <ConferencesScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'No Conferences Found' })).toBeTruthy();
  });
});

