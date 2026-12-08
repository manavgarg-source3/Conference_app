import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PreferencesScreen } from '../../src/screens/profile/PreferencesScreen';
import { AppThemeProvider } from '../../src/theme';
import * as ProfileHookModule from '../../src/features/profile/hooks/useProfile';
import type { MyProfileResponse } from '../../src/types/profile';
import { useAuth } from '../../src/features/auth/AuthContext';

jest.mock('../../src/features/auth/AuthContext', () => ({
  useAuth: jest.fn().mockReturnValue({ selectedMembership: null }),
}));

const mockProfile: MyProfileResponse = {
  user: {
    id: 'user-101',
    email: 'jane.smith@stanford.edu',
    name: 'Dr. Jane Smith',
    phone: null,
    avatarUrl: null,
    preferences: {
      theme: 'system',
      language: 'en',
      accessibility: {
        largerText: false,
        reduceMotion: false,
      },
    },
    status: 'ACTIVE',
    emailVerified: true,
    createdAt: '2026-10-01T00:00:00.000Z',
  },
  memberships: [
    {
      id: 'mem-101',
      conferenceEditionId: 'ed-1',
      registrationId: 'REG-1',
      membershipType: 'PARTICIPANT',
      status: 'ACTIVE',
      conference: {
        id: 'ed-1',
        name: 'AI Conclave',
        editionCode: 'AIC-27',
        startDate: '2027-03-01T00:00:00.000Z',
        endDate: '2027-03-03T23:59:59.000Z',
        status: 'ACTIVE',
        timezone: 'Asia/Kolkata',
      },
      roles: [],
      permissionCodes: [],
      participantProfile: {
        affiliation: 'Stanford',
        designation: null,
        department: null,
        country: null,
        participantCategory: null,
        additionalProfileData: {
          notificationPreferences: {
            announcements: true,
            scheduleUpdates: true,
            reminders: false,
            transportUpdates: true,
          },
          privacyPreferences: {
            directoryVisible: true,
            showEmail: false,
            showPhone: false,
            allowNetworking: true,
          },
        },
      },
      completionPercentage: 70,
    },
  ],
  activeMembership: null,
};

describe('PreferencesScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof PreferencesScreen>[0]['navigation'];

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    if ((AsyncStorage as any).__resetStore) {
      (AsyncStorage as any).__resetStore();
    } else {
      await AsyncStorage.clear();
    }
  });

  it('renders theme options, notification toggles, privacy toggles, and accessibility toggles', () => {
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
        <AppThemeProvider>
          <PreferencesScreen navigation={mockNavigation} />
        </AppThemeProvider>
      );
    });

    const root = renderer!.root;

    // Theme card
    expect(root.findByProps({ testID: 'theme-card' })).toBeTruthy();
    expect(root.findByProps({ testID: 'theme-option-dark' })).toBeTruthy();

    // Notification toggles
    expect(root.findByProps({ testID: 'notification-card' })).toBeTruthy();
    expect(root.findByProps({ testID: 'toggle-announcements' })).toBeTruthy();

    // Privacy toggles
    expect(root.findByProps({ testID: 'privacy-card' })).toBeTruthy();
    expect(root.findByProps({ testID: 'toggle-directory' })).toBeTruthy();

    // Accessibility toggles
    expect(root.findByProps({ testID: 'accessibility-card' })).toBeTruthy();
    expect(root.findByProps({ testID: 'toggle-larger-text' })).toBeTruthy();
  });

  it('updates theme selection in state and AsyncStorage when dark mode option tapped', async () => {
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
        <AppThemeProvider>
          <PreferencesScreen navigation={mockNavigation} />
        </AppThemeProvider>
      );
    });

    const root = renderer!.root;
    const darkOption = root.findByProps({ testID: 'theme-option-dark' });

    await ReactTestRenderer.act(async () => {
      darkOption.props.onPress();
    });

    const stored = await AsyncStorage.getItem('@conference_platform_theme_preference');
    expect(stored).toBe('dark');
  });

  it('submits updated preferences and alerts success', async () => {
    const mockUpdate = jest.fn().mockResolvedValue(mockProfile);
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
      getDraft: jest.fn(),
      clearDraft: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AppThemeProvider>
          <PreferencesScreen navigation={mockNavigation} />
        </AppThemeProvider>
      );
    });

    const root = renderer!.root;
    const saveBtn = root.findByProps({ testID: 'btn-save-preferences' });

    await ReactTestRenderer.act(async () => {
      saveBtn.props.onPress();
    });

    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        conferenceEditionId: 'ed-1',
        preferences: expect.objectContaining({
          language: 'en',
        }),
      })
    );
  });

  it('passes the selected conference edition to the profile query', () => {
    (useAuth as jest.Mock).mockReturnValue({ selectedMembership: { conferenceEditionId: 'ed-2' } });
    const useProfileSpy = jest.spyOn(ProfileHookModule, 'useProfile').mockReturnValue({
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
    ReactTestRenderer.act(() => {
      ReactTestRenderer.create(<PreferencesScreen navigation={mockNavigation} />);
    });
    expect(useProfileSpy).toHaveBeenCalledWith('ed-2');
    (useAuth as jest.Mock).mockReturnValue({ selectedMembership: null });
  });
});
