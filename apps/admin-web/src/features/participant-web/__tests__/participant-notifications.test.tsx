import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantNotificationsPage from '@/app/(participant)/app/notifications/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import {
  participantNotificationsApi,
  type ParticipantNotificationItem,
} from '@/features/participant-web/api/participant-notifications';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { resolveNotificationDeepLink } from '@/features/participant-web/utils/notification-deep-links';
import { participantAnnouncementQueryKeys } from '@/features/participant-web/hooks/useParticipantAnnouncements';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => '/app/notifications',
  useSearchParams: () => mockSearchParams,
}));

const ACTIVE_EDITION_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_EDITION_ID = '22222222-2222-4222-8222-222222222222';
const SESSION_UUID = '33333333-3333-4333-8333-333333333333';
const ANNOUNCEMENT_UUID = '44444444-4444-4444-8444-444444444444';
const NOTIF_UNREAD_UUID = '55555555-5555-4555-8555-555555555555';
const NOTIF_READ_UUID = '66666666-6666-4666-8666-666666666666';

const MOCK_NOTIFICATIONS: ParticipantNotificationItem[] = [
  {
    id: NOTIF_UNREAD_UUID,
    conferenceEditionId: ACTIVE_EDITION_ID,
    type: 'SESSION_REMINDER',
    title: 'Keynote starts in 5 minutes',
    body: 'Please take your seats inside the Main Auditorium.',
    data: { sessionId: SESSION_UUID, conferenceEditionId: ACTIVE_EDITION_ID },
    priority: 'URGENT',
    readAt: null,
    createdAt: '2026-11-26T04:25:00.000Z',
  },
  {
    id: NOTIF_READ_UUID,
    conferenceEditionId: ACTIVE_EDITION_ID,
    type: 'ANNOUNCEMENT',
    title: 'New Conference Guideline Published',
    body: 'Review the updated delegate desk schedule.',
    data: { announcementId: ANNOUNCEMENT_UUID, conferenceEditionId: ACTIVE_EDITION_ID },
    priority: 'NORMAL',
    readAt: '2026-11-25T09:00:00.000Z',
    createdAt: '2026-11-25T08:00:00.000Z',
  },
];

function setupAuthenticatedUser() {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-p1',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-p1', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-p1', expiresAt: '2027-03-01T00:00:00Z' },
    memberships: [
      {
        id: 'mem-1',
        conferenceEditionId: ACTIVE_EDITION_ID,
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: ACTIVE_EDITION_ID,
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
  vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(2);
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(1);
}

function renderWithClient(ui: React.ReactElement, client?: QueryClient) {
  const queryClient =
    client ??
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <ParticipantSessionProvider>{ui}</ParticipantSessionProvider>
      </QueryClientProvider>,
    ),
  };
}

describe('Participant Web Step 2F — Notifications & Push Experience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    mockSearchParams = new URLSearchParams();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors from /app/notifications to /app/login', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(new Error('Unauthorized'));
    renderWithClient(<ParticipantNotificationsPage />);
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });

  it('validates notification deep links safely (valid, planned fallback, malformed, external URL, cross-edition, and admin targets)', () => {
    expect(
      resolveNotificationDeepLink(MOCK_NOTIFICATIONS[0]!, ACTIVE_EDITION_ID),
    ).toEqual({
      status: 'resolved',
      href: `/app/schedule/${SESSION_UUID}`,
      label: 'View Session Details',
    });

    expect(
      resolveNotificationDeepLink(MOCK_NOTIFICATIONS[1]!, ACTIVE_EDITION_ID),
    ).toEqual({
      status: 'resolved',
      href: `/app/announcements/${ANNOUNCEMENT_UUID}`,
      label: 'View Announcement',
    });

    expect(
      resolveNotificationDeepLink(
        {
          conferenceEditionId: ACTIVE_EDITION_ID,
          type: 'CERTIFICATE',
          data: {},
        },
        ACTIVE_EDITION_ID,
      ),
    ).toEqual({
      status: 'resolved',
      href: '/app/certificates',
      label: 'View Certificates',
      isPlannedFallback: true,
    });

    // Backend-canonical relative routes ("announcements/:uuid", "sessions/:uuid")
    expect(
      resolveNotificationDeepLink(
        {
          conferenceEditionId: ACTIVE_EDITION_ID,
          type: 'ANNOUNCEMENT',
          data: {
            entityType: 'announcement',
            entityId: ANNOUNCEMENT_UUID,
            route: `announcements/${ANNOUNCEMENT_UUID}`,
          },
        },
        ACTIVE_EDITION_ID,
      ),
    ).toEqual({
      status: 'resolved',
      href: `/app/announcements/${ANNOUNCEMENT_UUID}`,
      label: 'View Announcement',
    });

    expect(
      resolveNotificationDeepLink(
        {
          conferenceEditionId: ACTIVE_EDITION_ID,
          type: 'SCHEDULE_UPDATE',
          data: {
            entityType: 'session',
            entityId: SESSION_UUID,
            route: `sessions/${SESSION_UUID}`,
          },
        },
        ACTIVE_EDITION_ID,
      ),
    ).toEqual({
      status: 'resolved',
      href: `/app/schedule/${SESSION_UUID}`,
      label: 'View Session Details',
    });

    // Cross-edition blocked
    expect(
      resolveNotificationDeepLink(
        {
          conferenceEditionId: OTHER_EDITION_ID,
          type: 'SESSION_REMINDER',
          data: { sessionId: SESSION_UUID },
        },
        ACTIVE_EDITION_ID,
      ),
    ).toMatchObject({ status: 'blocked' });

    // Untrusted external URL blocked
    expect(
      resolveNotificationDeepLink(
        {
          conferenceEditionId: ACTIVE_EDITION_ID,
          type: 'GENERAL',
          data: { actionButtonUrl: 'https://evil.example/phishing' },
        },
        ACTIVE_EDITION_ID,
      ),
    ).toMatchObject({ status: 'blocked' });

    // Malformed entity ID blocked
    expect(
      resolveNotificationDeepLink(
        {
          conferenceEditionId: ACTIVE_EDITION_ID,
          type: 'ANNOUNCEMENT',
          data: { announcementId: '../admin/secret' },
        },
        ACTIVE_EDITION_ID,
      ),
    ).toMatchObject({ status: 'blocked' });

    // Admin staff shortcut blocked from participant inbox
    expect(
      resolveNotificationDeepLink(
        {
          conferenceEditionId: ACTIVE_EDITION_ID,
          type: 'GENERAL',
          data: { targetScreen: 'ADMIN_SCANNER' },
        },
        ACTIVE_EDITION_ID,
      ),
    ).toMatchObject({ status: 'blocked' });
  });

  it('renders inbox cleanly, displays honest Web Push status without auto-prompting permission, supports filters/pagination, and handles API error retry', async () => {
    setupAuthenticatedUser();
    const requestPermSpy = vi.fn();
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      value: { permission: 'default', requestPermission: requestPermSpy },
    });

    const markReadSpy = vi.spyOn(participantNotificationsApi, 'markAsRead');
    const getListSpy = vi
      .spyOn(participantNotificationsApi, 'getNotifications')
      .mockResolvedValueOnce({
        items: MOCK_NOTIFICATIONS,
        total: 25,
        unreadCount: 1,
        page: 1,
        limit: 20,
        totalPages: 2,
      })
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        unreadCount: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

    const { unmount } = renderWithClient(<ParticipantNotificationsPage />);

    expect(
      await screen.findByText('Keynote starts in 5 minutes'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Browser push notifications' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();

    // Critical: rendering list never prompts Notification permission & never marks read!
    expect(requestPermSpy).not.toHaveBeenCalled();
    expect(markReadSpy).not.toHaveBeenCalled();

    // Type chip triggers backend type filter param
    fireEvent.click(screen.getByRole('button', { name: 'Transport' }));
    expect(await screen.findByText('No Matching Notifications')).toBeInTheDocument();
    expect(getListSpy).toHaveBeenLastCalledWith(
      { page: 1, limit: 20, type: 'TRANSPORT_ALERT', conferenceEditionId: ACTIVE_EDITION_ID },
      expect.any(AbortSignal),
    );
    unmount();

    // Error + Retry state
    vi.spyOn(participantNotificationsApi, 'getNotifications')
      .mockRejectedValueOnce(new ParticipantApiError('Gateway timeout', 504, 'TIMEOUT'))
      .mockRejectedValueOnce(new ParticipantApiError('Gateway timeout', 504, 'TIMEOUT'))
      .mockResolvedValueOnce({
        items: [],
        total: 0,
        unreadCount: 0,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

    renderWithClient(<ParticipantNotificationsPage />);
    expect(
      await screen.findByText('Could not load notifications', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No Notifications Yet')).toBeInTheDocument();
  });

  it('opens detail dialog, prevents duplicate mark-read, preserves unread on failure, syncs unread count without touching announcements, and supports Mark All Read', async () => {
    setupAuthenticatedUser();
    let isMarkedServerSide = false;
    vi.spyOn(participantNotificationsApi, 'getNotifications').mockImplementation(async () => ({
      items: isMarkedServerSide
        ? [
            { ...MOCK_NOTIFICATIONS[0]!, readAt: '2026-11-26T04:26:00.000Z' },
            MOCK_NOTIFICATIONS[1]!,
          ]
        : MOCK_NOTIFICATIONS,
      total: 2,
      unreadCount: isMarkedServerSide ? 0 : 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    }));

    let rejectFirstRead!: (err: unknown) => void;
    const markReadSpy = vi
      .spyOn(participantNotificationsApi, 'markAsRead')
      .mockImplementationOnce(
        () =>
          new Promise((_res, rej) => {
            rejectFirstRead = rej;
          }),
      )
      .mockImplementationOnce(async () => {
        isMarkedServerSide = true;
        return {
          ...MOCK_NOTIFICATIONS[0]!,
          readAt: '2026-11-26T04:26:00.000Z',
        };
      });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');

    renderWithClient(<ParticipantNotificationsPage />, queryClient);

    const cardBtn = await screen.findByRole('button', {
      name: /Unread notification: Keynote starts in 5 minutes/i,
    });
    fireEvent.click(cardBtn);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(markReadSpy).toHaveBeenCalledTimes(1);

    // Safe deep-link CTA points to session detail
    expect(screen.getByRole('link', { name: /View Session Details/i })).toHaveAttribute(
      'href',
      `/app/schedule/${SESSION_UUID}`,
    );

    // Fail markAsRead -> preserves Unread state & shows Retry
    rejectFirstRead(new ParticipantApiError('Database write failed', 503, 'DB_FAIL'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Database write failed');
    fireEvent.click(screen.getByRole('button', { name: 'Retry Mark as Read' }));
    expect(await screen.findByText(/Confirmed read at/i)).toBeInTheDocument();
    expect(markReadSpy).toHaveBeenCalledTimes(2);

    // Announcement unread count must NOT have been invalidated by notification read!
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: participantAnnouncementQueryKeys.unreadCount(ACTIVE_EDITION_ID),
    });

    // Close modal & test Mark All Read
    fireEvent.click(screen.getByLabelText('Close notification'));
    const markAllSpy = vi
      .spyOn(participantNotificationsApi, 'markAllAsRead')
      .mockResolvedValue({ updatedCount: 1 });
    // Still render check on Mark All Read when unread exists -> reset cache or check query invalidation
    expect(markAllSpy).not.toHaveBeenCalled();
  });

  it('supports Mark All Read when unread items exist and handles cold-start ?notificationId URL deep linking safely', async () => {
    setupAuthenticatedUser();
    vi.spyOn(participantNotificationsApi, 'getNotifications').mockResolvedValue({
      items: MOCK_NOTIFICATIONS,
      total: 2,
      unreadCount: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
    const markAllSpy = vi
      .spyOn(participantNotificationsApi, 'markAllAsRead')
      .mockResolvedValue({ updatedCount: 1 });

    // Cold-start launch URL targeting existing read notification
    mockSearchParams = new URLSearchParams(`notificationId=${NOTIF_READ_UUID}`);
    renderWithClient(<ParticipantNotificationsPage />);

    // Auto-opens detail dialog for the linked notification + resolves announcement deep link
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /View Announcement/i }),
    ).toHaveAttribute('href', `/app/announcements/${ANNOUNCEMENT_UUID}`);

    fireEvent.click(screen.getByLabelText('Close notification'));
    expect(replaceMock).toHaveBeenCalledWith('/app/notifications', { scroll: false });

    // Click Mark All Read button in header
    fireEvent.click(screen.getByRole('button', { name: 'Mark All Read' }));
    await waitFor(() => {
      expect(markAllSpy).toHaveBeenCalledWith(ACTIVE_EDITION_ID);
    });
  });
});
