import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { ProfilePhotoScreen } from '../../src/screens/profile/ProfilePhotoScreen';
import * as ProfileHookModule from '../../src/features/profile/hooks/useProfile';
import type { MyProfileResponse } from '../../src/types/profile';

const mockProfile: MyProfileResponse = {
  user: {
    id: 'user-101',
    email: 'jane.smith@stanford.edu',
    name: 'Dr. Jane Smith',
    phone: null,
    avatarUrl: 'https://example.com/existing-photo.jpg',
    preferences: {},
    status: 'ACTIVE',
    emailVerified: true,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  memberships: [],
  activeMembership: null,
};

describe('ProfilePhotoScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof ProfilePhotoScreen>[0]['navigation'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('renders photo preview card, remove button, and preset companion avatars', () => {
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
        <ProfilePhotoScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;

    expect(root.findByProps({ testID: 'photo-preview-card' })).toBeTruthy();
    expect(root.findByProps({ testID: 'btn-remove-photo' })).toBeTruthy();
    expect(root.findByProps({ testID: 'preset-avatar-tech' })).toBeTruthy();
    expect(root.findByProps({ testID: 'preset-avatar-researcher' })).toBeTruthy();
  });

  it('applies preset companion avatar when tapped', async () => {
    const mockUpload = jest.fn().mockResolvedValue({ avatarUrl: 'https://example.com/new.jpg' });
    jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
      profile: mockProfile,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
      error: null,
      updateProfile: jest.fn(),
      isUpdating: false,
      updateError: null,
      uploadPhoto: mockUpload,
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
        <ProfilePhotoScreen navigation={mockNavigation} />
      );
    });

    const root = renderer!.root;
    const presetCard = root.findByProps({ testID: 'preset-avatar-tech' });

    await ReactTestRenderer.act(async () => {
      presetCard.props.onPress();
    });

    expect(mockUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        photoUrl: expect.stringContaining('unsplash.com'),
      })
    );
  });
});
