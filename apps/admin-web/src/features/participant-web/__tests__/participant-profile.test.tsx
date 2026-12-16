import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantProfilePage from '@/app/(participant)/app/profile/page';
import ParticipantPreferencesPage from '@/app/(participant)/app/profile/preferences/page';
import ParticipantSecurityPage from '@/app/(participant)/app/profile/security/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import {
  participantProfileApi,
  type ActiveSessionRecord,
  type MyProfileResponse,
} from '@/features/participant-web/api/participant-profile';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockPathname = '/app/profile';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockPathname,
}));

const BASE_PROFILE: MyProfileResponse = {
  user: {
    id: 'user-1',
    email: 'ukanjilal@ignou.ac.in',
    name: 'Uma Kanjilal',
    phone: null,
    avatarUrl: null,
    preferences: {
      theme: 'light',
      language: 'en',
      accessibility: { largerText: false, reduceMotion: true },
    },
    status: 'ACTIVE',
    emailVerified: true,
    createdAt: '2026-10-01T10:00:00.000Z',
  },
  memberships: [
    {
      id: 'mem-1',
      conferenceEditionId: 'ed-2027',
      registrationId: 'DEMO-UMA-2027',
      membershipType: 'PARTICIPANT',
      status: 'ACTIVE',
      conference: {
        id: 'ed-2027',
        name: 'IGNOU Innovation Information Conclave 2027',
        editionCode: 'IIIC-2027',
        startDate: '2026-11-26T00:00:00Z',
        endDate: '2026-11-27T00:00:00Z',
        status: 'ACTIVE',
        timezone: 'Asia/Kolkata',
      },
      roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
      permissionCodes: [],
      participantProfile: {
        affiliation: 'IGNOU',
        designation: null,
        department: null,
        country: null,
        participantCategory: 'Academic',
        additionalProfileData: {
          city: null,
          bio: null,
          notificationPreferences: {
            announcements: true,
            scheduleUpdates: false,
            reminders: true,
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
      completionPercentage: 40,
    },
  ],
  activeMembership: null,
};
BASE_PROFILE.activeMembership = BASE_PROFILE.memberships[0]!;

const SAMPLE_SESSIONS: ActiveSessionRecord[] = [
  {
    id: 'sess-current',
    deviceId: 'web-1',
    deviceName: 'Chrome on Windows',
    platform: 'web',
    ipAddress: '127.0.0.1',
    userAgent: 'Mozilla/5.0 Chrome/131',
    createdAt: '2026-12-15T08:00:00.000Z',
    lastUsedAt: '2026-12-15T12:00:00.000Z',
    expiresAt: '2027-01-15T08:00:00.000Z',
    current: true,
  },
  {
    id: 'sess-other',
    deviceId: 'mob-1',
    deviceName: 'iPhone Safari PWA',
    platform: 'ios',
    ipAddress: '10.0.0.5',
    userAgent: 'Mozilla/5.0 iPhone',
    createdAt: '2026-12-14T10:00:00.000Z',
    lastUsedAt: '2026-12-14T11:30:00.000Z',
    expiresAt: '2027-01-14T10:00:00.000Z',
    current: false,
  },
];

function setupAuthenticatedSession() {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-p1',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-current', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      phone: null,
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-current', expiresAt: '2027-03-01T00:00:00Z' },
    memberships: [
      {
        id: 'mem-1',
        conferenceEditionId: 'ed-2027',
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: 'ed-2027',
          name: 'IGNOU Innovation Information Conclave 2027',
          editionCode: 'IIIC-2027',
          startDate: '2026-11-26T00:00:00Z',
          endDate: '2026-11-27T00:00:00Z',
          status: 'ACTIVE',
          timezone: 'Asia/Kolkata',
        },
        roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
        permissionCodes: [],
      },
    ],
  });
  vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParticipantSessionProvider>{ui}</ParticipantSessionProvider>
    </QueryClientProvider>,
  );
}

describe('Participant Web Step 2I — Profile, Account Settings & Security', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    mockPathname = '/app/profile';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to /app/login and handles profile load failure + retry', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValueOnce(
      new ParticipantApiError('Unauthorized', 401, 'UNAUTHORIZED'),
    );
    const unauthRender = renderWithClient(<ParticipantProfilePage />);
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
    unauthRender.unmount();

    setupAuthenticatedSession();
    vi.spyOn(participantProfileApi, 'getProfile')
      .mockRejectedValueOnce(new ParticipantApiError('Service unavailable', 503, 'DOWN'))
      .mockRejectedValueOnce(new ParticipantApiError('Service unavailable', 503, 'DOWN'))
      .mockResolvedValue(BASE_PROFILE);

    renderWithClient(<ParticipantProfilePage />);
    expect(await screen.findByText('Could not load profile', {}, { timeout: 3000 })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Uma Kanjilal' })).toBeInTheDocument();
  });

  it('displays missing optional fields gracefully, enforces read-only registration fields, validates edits, preserves input on failure, and saves profile updates', async () => {
    setupAuthenticatedSession();
    vi.spyOn(participantProfileApi, 'getProfile').mockResolvedValue(BASE_PROFILE);
    const updatedProfile: MyProfileResponse = {
      ...BASE_PROFILE,
      user: { ...BASE_PROFILE.user, name: 'Prof. Uma Kanjilal', phone: '+91 9810011223' },
      activeMembership: {
        ...BASE_PROFILE.activeMembership!,
        completionPercentage: 85,
        participantProfile: {
          ...BASE_PROFILE.activeMembership!.participantProfile!,
          designation: 'Vice Chancellor',
          country: 'India',
        },
      },
    };
    const updateSpy = vi
      .spyOn(participantProfileApi, 'updateProfile')
      .mockRejectedValueOnce(new ParticipantApiError('Database write timeout', 500, 'DB_ERR'))
      .mockResolvedValueOnce(updatedProfile);

    renderWithClient(<ParticipantProfilePage />);

    expect(await screen.findByRole('heading', { name: 'Uma Kanjilal' })).toBeInTheDocument();
    expect(screen.getByText('DEMO-UMA-2027')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getAllByText('Not specified').length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: 'Edit Profile' }));

    // Validation: empty name + invalid phone
    fireEvent.change(screen.getByLabelText('Full Name *'), { target: { value: '   ' } });
    fireEvent.change(screen.getByLabelText('Phone Number'), { target: { value: 'abcdefg' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByText('Full name is required.')).toBeInTheDocument();
    expect(screen.getByText('Please enter a valid phone number.')).toBeInTheDocument();
    expect(updateSpy).not.toHaveBeenCalled();

    // Valid edit -> first fails & keeps input intact -> second succeeds
    fireEvent.change(screen.getByLabelText('Full Name *'), {
      target: { value: 'Prof. Uma Kanjilal' },
    });
    fireEvent.change(screen.getByLabelText('Phone Number'), {
      target: { value: '+91 9810011223' },
    });
    fireEvent.change(screen.getByLabelText('Designation / Title'), {
      target: { value: 'Vice Chancellor' },
    });
    fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'India' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect(await screen.findByText('Database write timeout')).toBeInTheDocument();
    expect(screen.getByLabelText('Full Name *')).toHaveValue('Prof. Uma Kanjilal');

    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByText('Profile updated successfully.')).toBeInTheDocument();
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Prof. Uma Kanjilal',
        phone: '+91 9810011223',
        conferenceEditionId: 'ed-2027',
        designation: 'Vice Chancellor',
        country: 'India',
      }),
    );
  });

  it('loads and persists theme, notification category, and privacy preferences without unsupported Web Push fakes', async () => {
    setupAuthenticatedSession();
    mockPathname = '/app/profile/preferences';
    vi.spyOn(participantProfileApi, 'getProfile').mockResolvedValue(BASE_PROFILE);
    const updateSpy = vi
      .spyOn(participantProfileApi, 'updateProfile')
      .mockRejectedValueOnce(new ParticipantApiError('Save failed', 500, 'SAVE_ERR'))
      .mockResolvedValueOnce(BASE_PROFILE);

    renderWithClient(<ParticipantPreferencesPage />);

    expect(
      await screen.findByRole('region', { name: 'Browser push notifications' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Account Settings & Preferences' }),
    ).toBeInTheDocument();

    const scheduleSwitch = screen.getByRole('switch', { name: /Schedule Updates/i });
    expect(scheduleSwitch).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(scheduleSwitch);
    expect(scheduleSwitch).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    // Failed save retains edited state and shows error
    fireEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));
    expect(await screen.findByText('Save failed')).toBeInTheDocument();
    expect(scheduleSwitch).toHaveAttribute('aria-checked', 'true');

    // Retry succeeds with strict backend notification keys only
    fireEvent.click(screen.getByRole('button', { name: 'Save Preferences' }));
    expect(
      await screen.findByText('Account settings and preferences saved.'),
    ).toBeInTheDocument();
    expect(updateSpy).toHaveBeenLastCalledWith({
      preferences: {
        theme: 'dark',
        language: 'en',
        accessibility: { largerText: false, reduceMotion: true },
      },
      conferenceEditionId: 'ed-2027',
      notificationPreferences: {
        announcements: true,
        scheduleUpdates: true,
        reminders: true,
        transportUpdates: true,
      },
      privacyPreferences: {
        directoryVisible: true,
        showEmail: false,
        showPhone: false,
        allowNetworking: true,
      },
    });
  });

  it('handles password validation, password visibility, wrong current password, password change, session listing/revocation, and logout-all safely', async () => {
    setupAuthenticatedSession();
    mockPathname = '/app/profile/security';
    vi.spyOn(participantProfileApi, 'getActiveSessions').mockResolvedValue(SAMPLE_SESSIONS);
    const changePwSpy = vi
      .spyOn(participantProfileApi, 'changePassword')
      .mockRejectedValueOnce(
        new ParticipantApiError('Current password does not match', 400, 'INVALID_CURRENT_PASSWORD'),
      )
      .mockResolvedValueOnce({ message: 'Password changed successfully' });
    const revokeSpy = vi.spyOn(participantProfileApi, 'revokeSession').mockResolvedValue();
    const logoutAllSpy = vi.spyOn(participantAuthApi, 'logoutAll').mockResolvedValue();

    renderWithClient(<ParticipantSecurityPage />);

    expect(
      await screen.findByRole('heading', { name: 'Password & Security' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Chrome on Windows')).toBeInTheDocument();
    expect(screen.getByText('Current Session')).toBeInTheDocument();
    expect(screen.getByText('iPhone Safari PWA')).toBeInTheDocument();

    // Password visibility toggle
    const currentInput = screen.getByLabelText('Current Password *');
    expect(currentInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show current password' }));
    expect(currentInput).toHaveAttribute('type', 'text');

    // Mismatch + short password validation
    fireEvent.change(currentInput, { target: { value: 'wrong-pass' } });
    fireEvent.change(screen.getByLabelText('New Password *'), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText('Confirm New Password *'), {
      target: { value: 'mismatch' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(
      await screen.findByText('New password must be at least 8 characters long.'),
    ).toBeInTheDocument();
    expect(screen.getByText('New passwords do not match.')).toBeInTheDocument();
    expect(changePwSpy).not.toHaveBeenCalled();

    // Wrong current password error
    fireEvent.change(screen.getByLabelText('New Password *'), { target: { value: 'NewSecret123' } });
    fireEvent.change(screen.getByLabelText('Confirm New Password *'), {
      target: { value: 'NewSecret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(await screen.findByText('Current password does not match')).toBeInTheDocument();

    // Successful password change -> clears fields, never leaks into storage
    fireEvent.change(currentInput, { target: { value: 'uma@12345' } });
    fireEvent.click(screen.getByRole('button', { name: 'Update Password' }));
    expect(
      await screen.findByText(/All other active sessions have been signed out for security/i),
    ).toBeInTheDocument();
    expect(currentInput).toHaveValue('');
    expect(JSON.stringify(window.localStorage)).not.toContain('NewSecret123');
    expect(JSON.stringify(window.sessionStorage)).not.toContain('NewSecret123');

    // Revoke non-current session
    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }));
    await waitFor(() => {
      expect(revokeSpy).toHaveBeenCalledWith('sess-other');
    });

    // Sign out all devices confirmation -> logoutAll + redirect
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out All Devices' }));
    expect(await screen.findByText('Confirm Sign Out Everywhere')).toBeInTheDocument();
    const confirmBtns = screen.getAllByRole('button', { name: 'Sign Out All Devices' });
    fireEvent.click(confirmBtns[confirmBtns.length - 1]!);

    await waitFor(() => {
      expect(logoutAllSpy).toHaveBeenCalledTimes(1);
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });
});
