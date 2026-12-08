import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ProfileScreen } from '../../src/screens/profile/ProfileScreen';
import * as ProfileHookModule from '../../src/features/profile/hooks/useProfile';
import type { MyProfileResponse } from '../../src/types/profile';

jest.mock('../../src/components/OfflineBanner', () => ({
  OfflineBanner: () => null,
}));

const mockProfile: MyProfileResponse = {
  user: {
    id: 'user-101',
    email: 'jane.smith@stanford.edu',
    name: 'Dr. Jane Smith',
    phone: '+1 650 123 4567',
    avatarUrl: 'https://example.com/avatar.jpg',
    preferences: {
      theme: 'system',
      language: 'en',
    },
    status: 'ACTIVE',
    emailVerified: true,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  memberships: [
    {
      id: 'mem-101',
      conferenceEditionId: 'ed-1',
      registrationId: 'REG-STANFORD-01',
      membershipType: 'PARTICIPANT',
      status: 'ACTIVE',
      conference: {
        id: 'ed-1',
        name: 'Global AI Summit 2027',
        editionCode: 'GAIS-2027',
        startDate: '2027-03-01T00:00:00.000Z',
        endDate: '2027-03-03T23:59:59.000Z',
        status: 'ACTIVE',
        timezone: 'Asia/Kolkata',
      },
      roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
      permissionCodes: ['survey.read'],
      participantProfile: {
        affiliation: 'Stanford AI Lab',
        designation: 'Senior Scientist',
        department: 'CS',
        country: 'United States',
        participantCategory: 'FACULTY',
        additionalProfileData: {
          city: 'Palo Alto',
        },
      },
      completionPercentage: 85,
    },
  ],
  activeMembership: null,
};

describe('ProfileScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof ProfileScreen>[0]['navigation'];

  const mockRoute = {
    key: 'profile-key',
    name: 'Profile',
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof ProfileScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders loading indicator when profile is loading', () => {
    jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
      profile: undefined,
      isLoading: true,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
      updateProfile: jest.fn(),
      isUpdating: false,
      updateError: null,
      uploadPhoto: jest.fn(),
      isUploadingPhoto: false,
      removePhoto: jest.fn(),
      isRemovingPhoto: false,
      hasPendingQueue: false,
      saveDraft: jest.fn(),
      getDraft: jest.fn(),
      clearDraft: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ProfileScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Loading profile details...' })).toBeTruthy();
  });

  it('renders participant overview, avatar, name, email, and completion bar', () => {
    jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
      profile: mockProfile,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
      updateProfile: jest.fn(),
      isUpdating: false,
      updateError: null,
      uploadPhoto: jest.fn(),
      isUploadingPhoto: false,
      removePhoto: jest.fn(),
      isRemovingPhoto: false,
      hasPendingQueue: false,
      saveDraft: jest.fn(),
      getDraft: jest.fn(),
      clearDraft: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ProfileScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Name and email
    expect(root.findByProps({ testID: 'profile-hero-name' }).props.children).toBe('Dr. Jane Smith');
    expect(root.findByProps({ children: 'jane.smith@stanford.edu' })).toBeTruthy();
    expect(root.findByProps({ children: '+1 650 123 4567' })).toBeTruthy();

    // Completion percentage
    expect(root.findByProps({ children: '85%' })).toBeTruthy();

    // Registration card details
    expect(root.findByProps({ testID: 'profile-reg-id' }).props.children).toBe('REG-STANFORD-01');
    expect(root.findByProps({ children: 'Stanford AI Lab' })).toBeTruthy();
    expect(root.findByProps({ children: 'Senior Scientist' })).toBeTruthy();
  });

  it('renders offline unsynced edits banner when hasPendingQueue is true', () => {
    jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
      profile: mockProfile,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
      updateProfile: jest.fn(),
      isUpdating: false,
      updateError: null,
      uploadPhoto: jest.fn(),
      isUploadingPhoto: false,
      removePhoto: jest.fn(),
      isRemovingPhoto: false,
      hasPendingQueue: true,
      saveDraft: jest.fn(),
      getDraft: jest.fn(),
      clearDraft: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ProfileScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ testID: 'pending-queue-banner' })).toBeTruthy();
  });

  it('navigates to sub-screens when menu items are tapped', () => {
    jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
      profile: mockProfile,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
      updateProfile: jest.fn(),
      isUpdating: false,
      updateError: null,
      uploadPhoto: jest.fn(),
      isUploadingPhoto: false,
      removePhoto: jest.fn(),
      isRemovingPhoto: false,
      hasPendingQueue: false,
      saveDraft: jest.fn(),
      getDraft: jest.fn(),
      clearDraft: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <ProfileScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Tap Edit Profile
    const editBtn = root.findByProps({ testID: 'menu-edit-profile' });
    ReactTestRenderer.act(() => {
      editBtn.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('EditProfile', {
      conferenceEditionId: 'ed-1',
    });

    // Tap Profile Photo
    const photoBtn = root.findByProps({ testID: 'menu-profile-photo' });
    ReactTestRenderer.act(() => {
      photoBtn.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ProfilePhoto');

    // Tap Preferences
    const prefsBtn = root.findByProps({ testID: 'menu-preferences' });
    ReactTestRenderer.act(() => {
      prefsBtn.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Preferences');

    // Tap Account Security
    const secBtn = root.findByProps({ testID: 'menu-account-security' });
    ReactTestRenderer.act(() => {
      secBtn.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('AccountSecurity');
  });
});
