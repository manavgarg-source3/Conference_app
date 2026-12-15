import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantAnnouncementsPage from '@/app/(participant)/app/announcements/page';
import ParticipantAnnouncementDetailPage from '@/app/(participant)/app/announcements/[announcementId]/page';
import ParticipantConferenceHubPage from '@/app/(participant)/app/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import {
  participantAnnouncementsApi,
  type ParticipantAnnouncementItem,
  type ParticipantAnnouncementListResponse,
} from '@/features/participant-web/api/participant-announcements';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockPathname = '/app/announcements';
let mockParams: Record<string, string> = {};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockPathname,
  useParams: () => mockParams,
}));

const MOCK_ITEMS: ParticipantAnnouncementItem[] = [
  {
    id: 'ann-urgent-unread',
    title: 'Auditorium Gate B Relocation',
    summary: 'Keynote session shifted to Convention Hall A.',
    body: 'First paragraph explaining the hall change.\n\nSecond paragraph with arrival guidance.',
    priority: 'URGENT',
    publishedAt: '2026-11-26T04:00:00.000Z',
    expiresAt: '2026-11-27T12:00:00.000Z',
    readAt: null,
  },
  {
    id: 'ann-normal-read',
    title: 'Welcome Packet & Wi-Fi Instructions',
    summary: null,
    body: 'Connect to IIIC-Guest with your registered badge ID.',
    priority: 'NORMAL',
    publishedAt: '2026-11-25T10:00:00.000Z',
    expiresAt: null,
    readAt: '2026-11-25T11:15:00.000Z',
  },
];

function setupAuthenticatedUser(editionId = 'ed-2027') {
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
        conferenceEditionId: editionId,
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: editionId,
          name: 'IGNOU Innovation Information Conclave 2027',
          editionCode: 'IIIC-2027',
          startDate: '2026-11-26T00:00:00Z',
          endDate: '2026-11-27T00:00:00Z',
          status: 'ACTIVE',
          timezone: 'Asia/Kolkata',
        },
        roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
        permissionCodes: ['announcement.read'],
      },
    ],
  });
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
}

function renderWithQueryClient(ui: React.ReactElement, client?: QueryClient) {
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

describe('Participant Web Step 2E — Announcements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockPathname = '/app/announcements';
    mockParams = {};
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors from /app/announcements to /app/login', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(new Error('Unauthorized'));
    renderWithQueryClient(<ParticipantAnnouncementsPage />);
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });

  it('loads announcements list, distinguishes read/unread, supports filters & pagination, and never marks read on list render', async () => {
    setupAuthenticatedUser('ed-2027');
    vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(1);
    const markReadSpy = vi.spyOn(participantAnnouncementsApi, 'markAnnouncementRead');

    const getListSpy = vi
      .spyOn(participantAnnouncementsApi, 'getAnnouncements')
      .mockResolvedValueOnce({
        announcements: MOCK_ITEMS,
        pagination: { page: 1, limit: 20, total: 22, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        announcements: [
          {
            ...MOCK_ITEMS[1]!,
            id: 'ann-page2',
            title: 'Day 2 Evening Networking Dinner',
          },
        ],
        pagination: { page: 2, limit: 20, total: 22, totalPages: 2 },
      })
      .mockResolvedValueOnce({
        announcements: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

    renderWithQueryClient(<ParticipantAnnouncementsPage />);

    // Renders both items + urgent banner + conference timezone date
    expect(
      await screen.findByRole('link', { name: /^Unread announcement: Auditorium Gate B Relocation/i }),
    ).toHaveAttribute('href', '/app/announcements/ann-urgent-unread');
    expect(
      screen.getByRole('link', { name: /^Urgent unread announcement: Auditorium Gate B Relocation/i }),
    ).toHaveAttribute('href', '/app/announcements/ann-urgent-unread');
    expect(
      screen.getByRole('link', { name: /^Read announcement: Welcome Packet & Wi-Fi Instructions/i }),
    ).toHaveAttribute('href', '/app/announcements/ann-normal-read');
    expect(screen.getByText(/Urgent Notice/i)).toBeInTheDocument();
    expect(screen.getByText(/Thu, Nov 26, 2026/i)).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();

    // Critical: listing must never mark items read!
    expect(markReadSpy).not.toHaveBeenCalled();

    // Pagination Next page
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Day 2 Evening Networking Dinner')).toBeInTheDocument();
    expect(getListSpy).toHaveBeenLastCalledWith(
      'ed-2027',
      { page: 2, limit: 20 },
      expect.any(AbortSignal),
    );

    // Unread filter empty state
    fireEvent.click(screen.getByRole('button', { name: /Unread Only/i }));
    expect(await screen.findByText("You're All Caught Up!")).toBeInTheDocument();
    expect(getListSpy).toHaveBeenLastCalledWith(
      'ed-2027',
      { page: 1, limit: 20, read: 'unread' },
      expect.any(AbortSignal),
    );
  });

  it('handles list API failure cleanly and recovers on Retry', async () => {
    setupAuthenticatedUser('ed-77');
    vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
    const listSpy = vi
      .spyOn(participantAnnouncementsApi, 'getAnnouncements')
      .mockRejectedValueOnce(new ParticipantApiError('Server temporarily down', 503, 'UPSTREAM_ERR'))
      .mockRejectedValueOnce(new ParticipantApiError('Server temporarily down', 503, 'UPSTREAM_ERR'))
      .mockResolvedValueOnce({
        announcements: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      });

    renderWithQueryClient(<ParticipantAnnouncementsPage />);

    expect(
      await screen.findByText('Could not load announcements', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Server temporarily down')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No Announcements Yet')).toBeInTheDocument();
    expect(listSpy).toHaveBeenCalledWith(
      'ed-77',
      { page: 1, limit: 20 },
      expect.any(AbortSignal),
    );
  });

  it('renders plain-text detail safely, prevents script execution, marks read once, and updates dashboard unread count', async () => {
    setupAuthenticatedUser('ed-2027');
    const unreadSpy = vi
      .spyOn(participantHubApi, 'getAnnouncementUnreadCount')
      .mockResolvedValueOnce(1)
      .mockResolvedValue(0);

    const xssItem: ParticipantAnnouncementItem = {
      ...MOCK_ITEMS[0]!,
      body: 'Line 1 before break.\n\n<script>window.__xssFired = true;</script> Safe plain text.',
    };
    vi.spyOn(participantAnnouncementsApi, 'getAnnouncementDetail').mockResolvedValue(xssItem);
    const markReadSpy = vi
      .spyOn(participantAnnouncementsApi, 'markAnnouncementRead')
      .mockResolvedValue({ readAt: '2026-11-26T05:00:00.000Z', changed: true });

    mockPathname = '/app/announcements/ann-urgent-unread';
    mockParams = { announcementId: 'ann-urgent-unread' };

    const sharedClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { unmount } = renderWithQueryClient(<ParticipantAnnouncementDetailPage />, sharedClient);

    expect(
      await screen.findByRole('heading', { name: 'Auditorium Gate B Relocation' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/First paragraph|Line 1 before break/i)).toBeInTheDocument();
    expect(screen.getByText(/<script>window.__xssFired = true;<\/script>/)).toBeInTheDocument();
    expect((window as unknown as { __xssFired?: boolean }).__xssFired).toBeUndefined();
    expect(document.querySelectorAll('article script').length).toBe(0);

    // Back link points to /app/announcements
    expect(screen.getByRole('link', { name: /Back to Announcements/i })).toHaveAttribute(
      'href',
      '/app/announcements',
    );

    await waitFor(() => {
      expect(markReadSpy).toHaveBeenCalledTimes(1);
    });
    expect(markReadSpy).toHaveBeenCalledWith('ed-2027', 'ann-urgent-unread');
    expect(await screen.findByText('Confirmed read')).toBeInTheDocument();

    unmount();

    // Dashboard receives synchronized 0 unread state (no contradiction with opened notice)
    mockPathname = '/app';
    mockParams = {};
    renderWithQueryClient(<ParticipantConferenceHubPage />, sharedClient);
    await waitFor(() => {
      expect(unreadSpy).toHaveBeenCalled();
    });
    expect(screen.queryByText('1 new')).not.toBeInTheDocument();
  });

  it('preserves unread state when mark-read fails, prevents duplicate concurrent calls, and handles 404/expired detail gracefully', async () => {
    setupAuthenticatedUser('ed-2027');
    vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(1);
    vi.spyOn(participantAnnouncementsApi, 'getAnnouncementDetail').mockResolvedValue(MOCK_ITEMS[0]!);

    let rejectPending!: (err: unknown) => void;
    const markReadSpy = vi
      .spyOn(participantAnnouncementsApi, 'markAnnouncementRead')
      .mockImplementationOnce(
        () =>
          new Promise((_resolve, reject) => {
            rejectPending = reject;
          }),
      )
      .mockResolvedValueOnce({ readAt: '2026-11-26T06:00:00.000Z', changed: true });

    mockPathname = '/app/announcements/ann-urgent-unread';
    mockParams = { announcementId: 'ann-urgent-unread' };

    const { unmount } = renderWithQueryClient(<ParticipantAnnouncementDetailPage />);

    expect(await screen.findByText('Marking Read...')).toBeInTheDocument();
    expect(markReadSpy).toHaveBeenCalledTimes(1);

    // Reject -> preserves Unread state and allows manual retry
    rejectPending(new ParticipantApiError('Failed to save read receipt', 503, 'WRITE_ERROR'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to save read receipt');
    expect(screen.getByText('Unread')).toBeInTheDocument();
    expect(screen.queryByText('Confirmed read')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry Mark as Read' }));
    expect(await screen.findByText('Confirmed read')).toBeInTheDocument();
    expect(markReadSpy).toHaveBeenCalledTimes(2);
    unmount();

    // Expired / cross-edition / missing returns clean Unavailable card
    vi.spyOn(participantAnnouncementsApi, 'getAnnouncementDetail').mockRejectedValue(
      new ParticipantApiError('Announcement was not found.', 404, 'NOT_FOUND'),
    );
    mockParams = { announcementId: 'expired-or-other-edition-id' };

    renderWithQueryClient(<ParticipantAnnouncementDetailPage />);
    expect(await screen.findByText('Announcement Unavailable')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Return to Announcements' }),
    ).toHaveAttribute('href', '/app/announcements');
  });
});
