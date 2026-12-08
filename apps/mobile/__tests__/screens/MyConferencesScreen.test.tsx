import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { MyConferencesScreen } from '../../src/screens/profile/MyConferencesScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import type { ConferenceMembership } from '../../src/types/conference';

const mockMembership1: ConferenceMembership = {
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
  permissionCodes: [],
};

const mockMembership2: ConferenceMembership = {
  id: 'mem-2',
  conferenceEditionId: 'ed-2',
  registrationId: 'REG-2002',
  membershipType: 'SPEAKER',
  status: 'ACTIVE',
  conference: {
    id: 'ed-2',
    name: 'International AI Forum 2027',
    editionCode: 'IAIF-2027',
    startDate: '2027-06-10T09:00:00Z',
    endDate: '2027-06-12T18:00:00Z',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
  },
  roles: [{ code: 'SPEAKER', name: 'Keynote Speaker' }],
  permissionCodes: [],
};

describe('MyConferencesScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof MyConferencesScreen>[0]['navigation'];

  const mockSelectConference = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'u-1', email: 'test@conf.org', name: 'Test User', status: 'ACTIVE', emailVerified: true },
      memberships: [mockMembership1, mockMembership2],
      selectedMembership: mockMembership1,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: mockSelectConference,
      refreshCurrentUser: jest.fn(),
    });
  });

  it('renders all conference memberships and active conference context', () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <MyConferencesScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;

    expect(root.findByProps({ testID: 'conference-item-mem-1' })).toBeTruthy();
    expect(root.findByProps({ testID: 'conference-item-mem-2' })).toBeTruthy();
    expect(root.findByProps({ children: 'Global Tech Summit 2027' })).toBeTruthy();
    expect(root.findByProps({ children: 'International AI Forum 2027' })).toBeTruthy();
    expect(root.findByProps({ children: 'REG-1001' })).toBeTruthy();
    expect(root.findByProps({ children: 'REG-2002' })).toBeTruthy();
  });

  it('switches conference edition when switch button is tapped', () => {
    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <MyConferencesScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;
    const switchBtn = root.findByProps({ title: 'Switch to This Conference' });

    ReactTestRenderer.act(() => {
      switchBtn.props.onPress();
    });

    expect(mockSelectConference).toHaveBeenCalledWith('mem-2');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ConferenceDashboard', {
      membershipId: 'mem-2',
      conferenceEditionId: 'ed-2',
    });
  });
});
