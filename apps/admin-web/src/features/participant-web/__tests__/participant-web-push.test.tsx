import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { buildServiceWorkerScript } from '@/app/sw.js/route';
import { getFirebaseWebConfigurationStatus } from '@/features/participant-web/services/firebase-web-config';
import {
  ParticipantSessionProvider,
  useParticipantSession,
} from '@/features/participant-web/providers/participant-session-provider';
import { WebPushSettingsCard } from '@/features/participant-web/components/WebPushSettingsCard';
import { PwaRuntime } from '@/features/participant-web/components/PwaRuntime';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantNotificationsApi } from '@/features/participant-web/api/participant-notifications';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
  usePathname: () => '/app/notifications',
}));

const getMessagingMock = vi.fn(() => ({ app: 'mock-app' }));
const getTokenMock = vi.fn();
const deleteTokenMock = vi.fn();
const onMessageMock = vi.fn();
const isSupportedMock = vi.fn();

vi.mock('firebase/app', () => ({
  getApps: () => [],
  getApp: () => ({ name: '[DEFAULT]' }),
  initializeApp: vi.fn((cfg) => ({ options: cfg })),
}));

vi.mock('firebase/messaging', () => ({
  isSupported: () => isSupportedMock(),
  getMessaging: () => getMessagingMock(),
  getToken: (...args: unknown[]) => getTokenMock(...args),
  deleteToken: (...args: unknown[]) => deleteTokenMock(...args),
  onMessage: (...args: unknown[]) => onMessageMock(...args),
}));

function renderWithQueryClient(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return {
    client,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  };
}

function setPushCapableBrowser(permission: NotificationPermission = 'default') {
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(window, 'PushManager', { configurable: true, value: function PushManager() {} });
  const notifMock: {
    permission: NotificationPermission;
    requestPermission: ReturnType<typeof vi.fn>;
  } = {
    permission,
    requestPermission: vi.fn(async () => {
      notifMock.permission = 'granted';
      return 'granted';
    }),
  };
  Object.defineProperty(window, 'Notification', {
    configurable: true,
    value: notifMock,
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register: vi.fn().mockResolvedValue({ scope: '/' }),
      ready: Promise.resolve({ scope: '/' }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
  });
  isSupportedMock.mockResolvedValue(true);
}

function setFirebaseEnv(vapidKey?: string) {
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'AIzaTestKey123';
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = 'confrence-2dc76.firebaseapp.com';
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'confrence-2dc76';
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = 'confrence-2dc76.firebasestorage.app';
  process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = '843613429131';
  process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '1:843613429131:web:test123';
  process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY = vapidKey ?? '';
}

function LogoutTestHarness() {
  const { status, logout, logoutAll } = useParticipantSession();
  return (
    <div>
      <span data-testid="session-status">{status}</span>
      <button type="button" onClick={() => void logout()}>
        Logout Single
      </button>
      <button type="button" onClick={() => void logoutAll()}>
        Logout All
      </button>
    </div>
  );
}

describe('Step 2L — Firebase Web Push Notifications', () => {
  const originalEnv = { ...process.env };
  const originalUa = navigator.userAgent;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    pushMock.mockReset();
    getTokenMock.mockReset();
    deleteTokenMock.mockReset().mockResolvedValue(true);
    onMessageMock.mockReset().mockImplementation(() => () => {});
    isSupportedMock.mockReset().mockResolvedValue(true);
    setFirebaseEnv('BTestVapidPublicKey1234567890');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: originalUa,
    });
  });

  it('reports exact missing env variables when NEXT_PUBLIC_FIREBASE_VAPID_KEY is unset', () => {
    setFirebaseEnv('');
    const status = getFirebaseWebConfigurationStatus();
    expect(status.isCoreConfigured).toBe(true);
    expect(status.isVapidConfigured).toBe(false);
    expect(status.isConfigured).toBe(false);
    expect(status.missingVariables).toEqual(['NEXT_PUBLIC_FIREBASE_VAPID_KEY']);
  });

  it('generates unified /sw.js combining offline PWA rules, API bypass, and allowlisted deep-link push click', () => {
    const swScript = buildServiceWorkerScript({
      apiKey: 'AIzaTestKey123',
      projectId: 'confrence-2dc76',
      messagingSenderId: '843613429131',
      appId: '1:843613429131:web:test123',
    });

    expect(swScript).toContain("const OFFLINE_URL = '/offline';");
    expect(swScript).toContain("url.pathname.startsWith('/api/')");
    expect(swScript).toContain("request.headers.has('Authorization')");
    expect(swScript).toContain("importScripts('/vendor/firebase/firebase-app-compat.js', '/vendor/firebase/firebase-messaging-compat.js')");
    expect(swScript).toContain('messaging.onBackgroundMessage');
    expect(swScript).toContain("cleanPath.startsWith('dashboard') || cleanPath.startsWith('admin')");
    expect(swScript).toContain("self.addEventListener('notificationclick'");
  });

  it('detects iOS Safari non-standalone mode and instructs Add to Home Screen without prompting permission', async () => {
    setPushCapableBrowser('default');
    Object.defineProperty(navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15',
    });
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: false });
    window.matchMedia = vi.fn().mockReturnValue({ matches: false } as MediaQueryList);

    renderWithQueryClient(<WebPushSettingsCard userId="user-1" />);

    expect(
      await screen.findByText('Add to Home Screen Required on iOS'),
    ).toBeInTheDocument();
    expect(screen.getByText('Home Screen Required')).toBeInTheDocument();
    expect(window.Notification.requestPermission).not.toHaveBeenCalled();
  });

  it('surfaces missing VAPID config honestly and blocks opt-in without crashing', async () => {
    setFirebaseEnv('');
    setPushCapableBrowser('default');

    renderWithQueryClient(<WebPushSettingsCard userId="user-1" />);

    expect(
      await screen.findByText('Web Push Configuration Incomplete'),
    ).toBeInTheDocument();
    expect(screen.getByText(/NEXT_PUBLIC_FIREBASE_VAPID_KEY/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Enable Notifications/i }),
    ).not.toBeInTheDocument();
  });

  it('enables Web Push on explicit user click, registers WEB token on backend, and supports disable unregister', async () => {
    setPushCapableBrowser('default');
    getTokenMock.mockResolvedValue('fcm-web-token-abcdefghijklmnopqrstuvwxyz-123456');

    let serverDevices: Array<{
      id: string;
      platform: 'WEB';
      deviceId: string | null;
      deviceName: string | null;
      appVersion: string | null;
      isActive: boolean;
      lastSeenAt: string;
      maskedToken: string;
    }> = [];

    const listSpy = vi
      .spyOn(participantNotificationsApi, 'listRegisteredDevices')
      .mockImplementation(async () => serverDevices);

    const registerSpy = vi
      .spyOn(participantNotificationsApi, 'registerWebPushDevice')
      .mockImplementation(async (input) => {
        const record = {
          id: 'dev-uuid-1',
          platform: 'WEB' as const,
          deviceId: input.deviceId,
          deviceName: input.deviceName ?? 'Chrome · Windows',
          appVersion: 'pwa-web',
          isActive: true,
          lastSeenAt: '2026-12-16T06:00:00.000Z',
          maskedToken: 'fcm-fcm-...123456',
        };
        serverDevices = [record];
        return record;
      });

    const unregisterSpy = vi
      .spyOn(participantNotificationsApi, 'unregisterDevice')
      .mockImplementation(async () => {
        serverDevices = [];
        return 1;
      });

    renderWithQueryClient(<WebPushSettingsCard userId="user-1" />);

    const enableBtn = await screen.findByRole('button', { name: /Enable Notifications/i });
    expect(listSpy).toHaveBeenCalled();
    expect(window.Notification.requestPermission).not.toHaveBeenCalled();

    fireEvent.click(enableBtn);

    await waitFor(() => {
      expect(registerSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          token: 'fcm-web-token-abcdefghijklmnopqrstuvwxyz-123456',
          deviceId: expect.stringMatching(/^web-/),
          appVersion: 'pwa-web',
        }),
      );
    });

    expect(await screen.findByText('Push Notifications Enabled')).toBeInTheDocument();
    expect(screen.getByText('fcm-fcm-...123456')).toBeInTheDocument();

    const disableBtn = screen.getByRole('button', { name: /Disable Push/i });
    fireEvent.click(disableBtn);

    await waitFor(() => {
      expect(unregisterSpy).toHaveBeenCalledWith(expect.stringMatching(/^web-/));
      expect(deleteTokenMock).toHaveBeenCalled();
    });
  });

  it('handles foreground FCM messages by updating unread queries and showing a validated deep-link banner', async () => {
    setPushCapableBrowser('granted');

    let capturedOnMessage: ((payload: unknown) => void) | undefined;
    onMessageMock.mockImplementation((_messaging: unknown, cb: (payload: unknown) => void) => {
      capturedOnMessage = cb;
      return () => {};
    });

    vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
      accessToken: 'tok-p1',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: { id: 's1', expiresAt: '2026-12-30T00:00:00.000Z' },
    });
    vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'u1@conf.org',
        name: 'Participant One',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: { id: 's1', expiresAt: '2026-12-30T00:00:00.000Z' },
      memberships: [
        {
          id: 'm1',
          conferenceEditionId: '11111111-1111-4111-8111-111111111111',
          registrationId: 'REG-1',
          membershipType: 'PARTICIPANT',
          status: 'ACTIVE',
          roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
          permissionCodes: [],
          conference: {
            id: '11111111-1111-4111-8111-111111111111',
            name: 'IIIC 2027',
            editionCode: 'IIIC-2027',
            startDate: '2027-02-01',
            endDate: '2027-02-03',
            timezone: 'Asia/Kolkata',
            status: 'ACTIVE',
          },
        },
      ],
    });

    const { client } = renderWithQueryClient(
      <ParticipantSessionProvider>
        <PwaRuntime />
      </ParticipantSessionProvider>,
    );

    const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

    await waitFor(() => {
      expect(capturedOnMessage).toBeDefined();
    });

    const announcementUuid = '44444444-4444-4444-8444-444444444444';
    capturedOnMessage?.({
      notification: {
        title: 'Keynote Room Changed',
        body: 'Moved to Auditorium B at 10:30 AM.',
      },
      data: {
        notificationId: '55555555-5555-4555-8555-555555555555',
        type: 'ANNOUNCEMENT',
        route: `announcements/${announcementUuid}`,
      },
    });

    expect(await screen.findByText('Keynote Room Changed')).toBeInTheDocument();
    const viewLink = screen.getByRole('link', { name: /View Announcement/i });
    expect(viewLink).toHaveAttribute('href', `/app/announcements/${announcementUuid}`);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['participant', 'notifications', 'unread-count'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['participant', 'announcements', 'unread-count'],
    });
  });

  it('unregisters current browser Web Push device before logout and logoutAll', async () => {
    window.localStorage.setItem('participant_pwa_web_device_id', 'web-browser-uuid-999');

    vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
      accessToken: 'tok-p1',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: { id: 's1', expiresAt: '2026-12-30T00:00:00.000Z' },
    });
    vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
      user: {
        id: 'u1',
        email: 'u1@conf.org',
        name: 'Participant One',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: { id: 's1', expiresAt: '2026-12-30T00:00:00.000Z' },
      memberships: [],
    });

    const unregisterSpy = vi
      .spyOn(participantNotificationsApi, 'unregisterDevice')
      .mockResolvedValue(1);
    const logoutSpy = vi.spyOn(participantAuthApi, 'logout').mockResolvedValue(undefined);
    const logoutAllSpy = vi.spyOn(participantAuthApi, 'logoutAll').mockResolvedValue(undefined);

    renderWithQueryClient(
      <ParticipantSessionProvider>
        <LogoutTestHarness />
      </ParticipantSessionProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('session-status')).toHaveTextContent('authenticated');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Logout Single' }));

    await waitFor(() => {
      expect(unregisterSpy).toHaveBeenCalledWith('web-browser-uuid-999');
      expect(logoutSpy).toHaveBeenCalledTimes(1);
    });

    // Ensure unregister happened before logout cleared session
    expect(unregisterSpy.mock.invocationCallOrder[0]!).toBeLessThan(
      logoutSpy.mock.invocationCallOrder[0]!,
    );

    // Confirm logoutAll path also cleans up current browser device before clearing all sessions
    vi.spyOn(participantAuthApi, 'refresh').mockResolvedValueOnce({
      accessToken: 'tok-p2',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: { id: 's2', expiresAt: '2026-12-30T00:00:00.000Z' },
    });
    renderWithQueryClient(
      <ParticipantSessionProvider>
        <LogoutTestHarness />
      </ParticipantSessionProvider>,
    );

    const statuses = await screen.findAllByTestId('session-status');
    await waitFor(() => {
      expect(statuses[1]).toHaveTextContent('authenticated');
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Logout All' })[1]!);

    await waitFor(() => {
      expect(logoutAllSpy).toHaveBeenCalledTimes(1);
      expect(unregisterSpy).toHaveBeenCalledTimes(2);
    });
  });
});
