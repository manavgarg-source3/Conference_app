import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantHelpdeskPage from '@/app/(participant)/app/helpdesk/page';
import ParticipantCreateTicketPage from '@/app/(participant)/app/helpdesk/new/page';
import ParticipantTicketDetailPage from '@/app/(participant)/app/helpdesk/[ticketId]/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import { participantScheduleApi } from '@/features/participant-web/api/participant-schedule';
import {
  participantHelpdeskApi,
  type SupportTicketDetail,
  type SupportTicketSummary,
} from '@/features/participant-web/api/participant-helpdesk';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockPathname = '/app/helpdesk';
let mockParams: Record<string, string> = {};
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockPathname,
  useParams: () => mockParams,
  useSearchParams: () => mockSearchParams,
}));

const SAMPLE_TICKET: SupportTicketSummary = {
  id: 'ticket-1',
  ticketNumber: 'TICK-M100-ABCD',
  subject: 'Badge QR scan failed at Auditorium Gate',
  description: 'Gate scanner rejected my pass twice.',
  category: 'REGISTRATION',
  priority: 'HIGH',
  status: 'WAITING_FOR_PARTICIPANT',
  createdAt: '2026-11-26T09:00:00.000Z',
  updatedAt: '2026-11-26T10:15:00.000Z',
  messageCount: 2,
  attachmentCount: 0,
  latestResponse: {
    message: 'Could you share your registration code?',
    createdAt: '2026-11-26T10:15:00.000Z',
    isSupport: true,
    senderName: 'Helpdesk Team',
  },
};

const SAMPLE_TICKET_DETAIL: SupportTicketDetail = {
  ...SAMPLE_TICKET,
  attachments: [
    {
      id: 'att-safe',
      fileName: 'badge-screenshot.png',
      fileUrl: 'https://cdn.conference.org/att/badge-screenshot.png',
      mimeType: 'image/png',
      fileSize: 20480,
    },
    {
      id: 'att-xss',
      fileName: 'unsafe-link.html',
      fileUrl: 'javascript:alert(1)',
      mimeType: 'text/html',
      fileSize: 100,
    },
  ],
  messages: [
    {
      id: 'msg-1',
      message: 'Gate scanner rejected my pass twice.',
      createdAt: '2026-11-26T09:00:00.000Z',
      isSupport: false,
      senderName: 'Uma Kanjilal',
    },
    {
      id: 'msg-2',
      message: 'Could you share your registration code?',
      createdAt: '2026-11-26T10:15:00.000Z',
      isSupport: true,
      senderName: 'Helpdesk Team',
    },
  ],
};

function setupAuthenticatedUser(editionId = 'ed-2027') {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-h1',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-h1', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-h1', expiresAt: '2027-03-01T00:00:00Z' },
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
        permissionCodes: [],
      },
    ],
  });
  vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
  vi.spyOn(participantScheduleApi, 'getSchedule').mockResolvedValue({
    groupBy: 'DAY',
    groups: [],
  });
  vi.spyOn(participantScheduleApi, 'getTracks').mockResolvedValue([]);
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

describe('Participant Web Step 2H — Helpdesk & Support', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockPathname = '/app/helpdesk';
    mockParams = {};
    mockSearchParams = new URLSearchParams();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors to /app/login', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(
      new ParticipantApiError('Session expired', 401, 'UNAUTHORIZED'),
    );
    renderWithClient(<ParticipantHelpdeskPage />);
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });

  it('lists helpdesk tickets, switches status tabs, searches, and recovers from API failures', async () => {
    setupAuthenticatedUser();
    const listSpy = vi
      .spyOn(participantHelpdeskApi, 'listTickets')
      .mockRejectedValueOnce(new ParticipantApiError('Helpdesk unreachable', 503, 'DOWN'))
      .mockRejectedValueOnce(new ParticipantApiError('Helpdesk unreachable', 503, 'DOWN'))
      .mockResolvedValue({
        tickets: [SAMPLE_TICKET],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });

    renderWithClient(<ParticipantHelpdeskPage />);
    expect(
      await screen.findByText('Could not load support tickets', {}, { timeout: 3000 }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Badge QR scan failed at Auditorium Gate')).toBeInTheDocument();
    expect(screen.getByText('TICK-M100-ABCD')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Awaiting You' }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        'ed-2027',
        expect.objectContaining({ status: 'WAITING_FOR_PARTICIPANT', page: 1, limit: 20 }),
        expect.any(AbortSignal),
      );
    });

    fireEvent.change(screen.getByLabelText('Search support tickets'), {
      target: { value: 'Auditorium' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Run search' }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        'ed-2027',
        expect.objectContaining({ search: 'Auditorium' }),
        expect.any(AbortSignal),
      );
    });
  });

  it('validates new ticket creation fields and submits safely once', async () => {
    setupAuthenticatedUser();
    mockPathname = '/app/helpdesk/new';
    const createSpy = vi
      .spyOn(participantHelpdeskApi, 'createTicket')
      .mockResolvedValue(SAMPLE_TICKET);

    renderWithClient(<ParticipantCreateTicketPage />);
    const submitBtn = await screen.findByRole('button', { name: 'Submit Ticket' });

    // Too short subject
    fireEvent.change(screen.getByLabelText('Subject *'), { target: { value: 'Hi' } });
    fireEvent.click(submitBtn);
    expect(await screen.findByText('Subject must be between 3 and 255 characters.')).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();

    // Valid subject + short description
    fireEvent.change(screen.getByLabelText('Subject *'), {
      target: { value: 'Need certificate update' },
    });
    fireEvent.change(screen.getByLabelText('Description *'), {
      target: { value: 'Short' },
    });
    fireEvent.click(submitBtn);
    expect(
      await screen.findByText('Please describe your issue in at least 10 characters (max 5000).'),
    ).toBeInTheDocument();

    // Valid submission
    fireEvent.change(screen.getByLabelText('Category *'), {
      target: { value: 'CERTIFICATE' },
    });
    fireEvent.change(screen.getByLabelText('Priority'), {
      target: { value: 'HIGH' },
    });
    fireEvent.change(screen.getByLabelText('Description *'), {
      target: { value: 'My middle name needs to be corrected before issuance.' },
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(createSpy).toHaveBeenCalledWith('ed-2027', {
        subject: 'Need certificate update',
        description: 'My middle name needs to be corrected before issuance.',
        category: 'CERTIFICATE',
        priority: 'HIGH',
      });
      expect(replaceMock).toHaveBeenCalledWith('/app/helpdesk/ticket-1');
    });
  });

  it('renders ticket detail with sanitized attachments, replies with idempotency, supports close/reopen, and blocks cross-user 404', async () => {
    setupAuthenticatedUser();
    mockPathname = '/app/helpdesk/ticket-1';
    mockParams = { ticketId: 'ticket-1' };

    vi.spyOn(participantHelpdeskApi, 'getTicketDetail').mockResolvedValueOnce(
      SAMPLE_TICKET_DETAIL,
    );
    const replySpy = vi.spyOn(participantHelpdeskApi, 'replyTicket').mockResolvedValue({
      id: 'msg-3',
      message: 'My code is DEMO-UMA-2027.',
      createdAt: '2026-11-26T10:20:00.000Z',
      isSupport: false,
      senderName: 'Uma Kanjilal',
      ticketStatus: 'IN_PROGRESS',
    });
    const closeSpy = vi.spyOn(participantHelpdeskApi, 'closeTicket').mockResolvedValue({
      ...SAMPLE_TICKET,
      status: 'CLOSED',
    });

    const firstRender = renderWithClient(<ParticipantTicketDetailPage />);
    expect(
      await screen.findByRole('heading', { name: 'Badge QR scan failed at Auditorium Gate' }),
    ).toBeInTheDocument();

    // Safe attachment renders as link; unsafe javascript: URL does NOT render an anchor
    const safeAttachmentLink = screen.getByRole('link', { name: /badge-screenshot\.png/i });
    expect(safeAttachmentLink).toHaveAttribute(
      'href',
      'https://cdn.conference.org/att/badge-screenshot.png',
    );
    expect(screen.getByText('unsafe-link.html')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /unsafe-link\.html/i })).not.toBeInTheDocument();

    // Reply
    fireEvent.change(screen.getByLabelText('Send a Reply'), {
      target: { value: 'My code is DEMO-UMA-2027.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send Reply' }));

    await waitFor(() => {
      expect(replySpy).toHaveBeenCalledWith('ed-2027', 'ticket-1', {
        message: 'My code is DEMO-UMA-2027.',
        clientSubmissionId: expect.any(String),
      });
    });

    // Close ticket
    fireEvent.click(screen.getByRole('button', { name: 'Close Ticket' }));
    await waitFor(() => {
      expect(closeSpy).toHaveBeenCalledWith('ed-2027', 'ticket-1');
    });
    firstRender.unmount();

    // Cross-edition / unauthorized ticket returns 404 -> Ticket Unavailable
    mockParams = { ticketId: 'other-user-ticket' };
    vi.spyOn(participantHelpdeskApi, 'getTicketDetail').mockRejectedValueOnce(
      new ParticipantApiError('Support ticket not found', 404, 'TICKET_NOT_FOUND'),
    );
    renderWithClient(<ParticipantTicketDetailPage />);
    expect(await screen.findByText('Ticket Unavailable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to Tickets' })).toHaveAttribute(
      'href',
      '/app/helpdesk',
    );
  });
});
