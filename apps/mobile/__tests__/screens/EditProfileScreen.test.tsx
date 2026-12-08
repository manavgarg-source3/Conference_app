import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { EditProfileScreen } from '../../src/screens/profile/EditProfileScreen';
import * as ProfileHookModule from '../../src/features/profile/hooks/useProfile';
import type { MyProfileResponse } from '../../src/types/profile';

const mockProfile: MyProfileResponse = {
  user: {
    id: 'user-101',
    email: 'jane.smith@stanford.edu',
    name: 'Dr. Jane Smith',
    phone: '+1 650 123 4567',
    avatarUrl: null,
    preferences: {},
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
      permissionCodes: [],
      participantProfile: {
        affiliation: 'Stanford AI Lab',
        designation: 'Senior Scientist',
        department: 'CS',
        country: 'United States',
        participantCategory: 'FACULTY',
        additionalProfileData: {
          city: 'Palo Alto',
          bio: 'AI researcher',
        },
      },
      completionPercentage: 85,
    },
  ],
  activeMembership: null,
};

describe('EditProfileScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof EditProfileScreen>[0]['navigation'];

  const mockRoute = {
    key: 'edit-profile-key',
    name: 'EditProfile',
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof EditProfileScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('pre-fills editable fields and displays read-only registration card', () => {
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
      getDraft: jest.fn().mockResolvedValue(null),
      clearDraft: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <EditProfileScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Read-only registration metadata
    expect(root.findByProps({ testID: 'readonly-admin-card' })).toBeTruthy();
    expect(root.findByProps({ children: 'REG-STANFORD-01' })).toBeTruthy();
    expect(root.findByProps({ children: 'jane.smith@stanford.edu' })).toBeTruthy();

    // Editable input pre-filled values
    expect(root.findByProps({ testID: 'input-name' }).props.value).toBe('Dr. Jane Smith');
    expect(root.findByProps({ testID: 'input-phone' }).props.value).toBe('+1 650 123 4567');
    expect(root.findByProps({ testID: 'input-affiliation' }).props.value).toBe('Stanford AI Lab');
    expect(root.findByProps({ testID: 'input-city' }).props.value).toBe('Palo Alto');
  });

  it('validates required name field before submitting', async () => {
    const mockUpdate = jest.fn();
    jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
      profile: mockProfile,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
      updateProfile: mockUpdate,
      isUpdating: false,
      updateError: null,
      uploadPhoto: jest.fn(),
      isUploadingPhoto: false,
      removePhoto: jest.fn(),
      isRemovingPhoto: false,
      hasPendingQueue: false,
      saveDraft: jest.fn(),
      getDraft: jest.fn().mockResolvedValue(null),
      clearDraft: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <EditProfileScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    const nameInput = root.findByProps({ testID: 'input-name' });

    // Empty the name input
    ReactTestRenderer.act(() => {
      nameInput.props.onChangeText('');
    });

    const saveBtn = root.findByProps({ testID: 'btn-save-profile' });
    await ReactTestRenderer.act(async () => {
      saveBtn.props.onPress();
    });

    expect(mockUpdate).not.toHaveBeenCalled();
    // Displays validation error under name field
    expect(root.findByProps({ children: 'Full name is required' })).toBeTruthy();
  });

  it('submits valid updates and clears draft', async () => {
    const mockUpdate = jest.fn().mockResolvedValue(mockProfile);
    const mockClearDraft = jest.fn();
    jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
      profile: mockProfile,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
      updateProfile: mockUpdate,
      isUpdating: false,
      updateError: null,
      uploadPhoto: jest.fn(),
      isUploadingPhoto: false,
      removePhoto: jest.fn(),
      isRemovingPhoto: false,
      hasPendingQueue: false,
      saveDraft: jest.fn(),
      getDraft: jest.fn().mockResolvedValue(null),
      clearDraft: mockClearDraft,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <EditProfileScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    const saveBtn = root.findByProps({ testID: 'btn-save-profile' });

    await ReactTestRenderer.act(async () => {
      saveBtn.props.onPress();
    });

    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Dr. Jane Smith',
        phone: '+1 650 123 4567',
        affiliation: 'Stanford AI Lab',
      })
    );
    expect(mockClearDraft).toHaveBeenCalled();
  });
});
