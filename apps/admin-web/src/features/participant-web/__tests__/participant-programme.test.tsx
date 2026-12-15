import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantSchedulePage from '@/app/(participant)/app/schedule/page';
import ParticipantSessionDetailPage from '@/app/(participant)/app/schedule/[sessionId]/page';
import ParticipantPeoplePage from '@/app/(participant)/app/people/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import {
  participantScheduleApi,
  type ParticipantScheduleResponse,
  type ParticipantSessionDetailResponse,
} from '@/features/participant-web/api/participant-schedule';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockPathname = '/app/schedule';
let mockParams: Record<string, string> = {};
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockPathname,
  useParams: () => mockParams,
  useSearchParams: () => mockSearchParams,
}));

const MOCK_SCHEDULE: ParticipantScheduleResponse = {
  groupBy: 'day',
  groups: [
    {
      label: '2027-02-12',
      sessions: [
        {
          id: 'sess-keynote',
          title: 'Opening Keynote: Open Digital Libraries',
          shortDescription: 'Setting the vision for open scholarship.',
          sessionType: 'KEYNOTE',
          sessionDate: '2027-02-12',
          startTime: '2027-02-12T04:00:00Z',
          endTime: '2027-02-12T05:00:00Z',
          timezone: 'Asia/Kolkata',
          status: 'PUBLISHED',
          track: { id: 'trk-ai', name: 'AI & Knowledge Systems' },
          room: { id: 'rm-1', name: 'Main Auditorium', roomCode: 'AUD-1' },
          speakers: [
            {
              id: 'sp-1',
              name: 'Dr. Ananya Sen',
              role: 'KEYNOTE_SPEAKER',
              isModerator: false,
              affiliation: 'IIT Delhi',
              photoUrl: null,
            },
          ],
        },
        {
          id: 'sess-workshop-overlap',
          title: 'Semantic Indexing Workshop',
          shortDescription: 'Hands-on session on metadata pipelines.',
          sessionType: 'WORKSHOP',
          sessionDate: '2027-02-12',
          startTime: '2027-02-12T04:30:00Z',
          endTime: '2027-02-12T05:30:00Z',
          timezone: 'Asia/Kolkata',
          status: 'PUBLISHED',
          track: { id: 'trk-infra', name: 'Cloud & Standards' },
          room: { id: 'rm-2', name: 'Lab 204', roomCode: 'L204' },
          speakers: [
            {
              id: 'sp-2',
              name: 'Prof. Vikram Rao',
              role: 'SPEAKER',
              isModerator: true,
              affiliation: 'IISc Bengaluru',
              photoUrl: null,
            },
          ],
        },
      ],
    },
    {
      label: '2027-02-13',
      sessions: [
        {
          id: 'sess-day2-panel',
          title: 'Day 2 Policy Roundtable',
          shortDescription: 'Cross-university consortium frameworks.',
          sessionType: 'PANEL',
          sessionDate: '2027-02-13',
          startTime: '2027-02-13T05:00:00Z',
          endTime: '2027-02-13T06:00:00Z',
          timezone: 'Asia/Kolkata',
          status: 'PUBLISHED',
          track: { id: 'trk-infra', name: 'Cloud & Standards' },
          room: { id: 'rm-3', name: 'Senate Hall', roomCode: 'SH-1' },
          speakers: [
            {
              id: 'sp-1',
              name: 'Dr. Ananya Sen',
              role: 'PANELIST',
              isModerator: false,
              affiliation: 'IIT Delhi',
              photoUrl: null,
            },
          ],
        },
      ],
    },
  ],
};

function setupAuthenticatedSession(editionId = 'ed-1', editionCode = 'IIIC-2027') {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-p1',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-p1', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'u-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-p1', expiresAt: '2027-03-01T00:00:00Z' },
    memberships: [
      {
        id: `m-${editionId}`,
        conferenceEditionId: editionId,
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: editionId,
          name: `Conclave ${editionCode}`,
          editionCode,
          startDate: '2027-02-12T00:00:00Z',
          endDate: '2027-02-13T00:00:00Z',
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

describe('Participant Web Step 2C — Programme, Session Details & Speakers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockPathname = '/app/schedule';
    mockParams = {};
    mockSearchParams = new URLSearchParams();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads schedule, switches days, filters by track/type/search, and clears filters', async () => {
    setupAuthenticatedSession('ed-1');
    vi.spyOn(participantScheduleApi, 'getSchedule').mockResolvedValue(MOCK_SCHEDULE);
    vi.spyOn(participantScheduleApi, 'getTracks').mockResolvedValue([
      { id: 'trk-ai', name: 'AI & Knowledge Systems' },
      { id: 'trk-infra', name: 'Cloud & Standards' },
    ]);
    vi.spyOn(participantScheduleApi, 'getBookmarks').mockResolvedValue([]);

    renderWithClient(<ParticipantSchedulePage />);

    expect(
      await screen.findByText('Opening Keynote: Open Digital Libraries'),
    ).toBeInTheDocument();
    expect(screen.getByText('Semantic Indexing Workshop')).toBeInTheDocument();
    expect(screen.queryByText('Day 2 Policy Roundtable')).not.toBeInTheDocument();

    // Responsive navigation marks Agenda active
    const agendaLinks = screen.getAllByRole('link', { name: 'Agenda' });
    expect(agendaLinks.length).toBeGreaterThan(0);

    // Filter by Session Type: Workshop
    fireEvent.click(screen.getByRole('button', { name: 'Workshop' }));
    expect(screen.queryByText('Opening Keynote: Open Digital Libraries')).not.toBeInTheDocument();
    expect(screen.getByText('Semantic Indexing Workshop')).toBeInTheDocument();

    // Clear filters brings Keynote back
    fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }));
    expect(screen.getByText('Opening Keynote: Open Digital Libraries')).toBeInTheDocument();

    // Search by speaker name
    const searchInput = screen.getByLabelText('Search sessions, speakers, or rooms');
    fireEvent.change(searchInput, { target: { value: 'Vikram Rao' } });
    expect(screen.queryByText('Opening Keynote: Open Digital Libraries')).not.toBeInTheDocument();
    expect(screen.getByText('Semantic Indexing Workshop')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Clear search'));

    // Switch to Day 2
    fireEvent.click(screen.getByRole('tab', { name: /Day 2/i }));
    expect(await screen.findByText('Day 2 Policy Roundtable')).toBeInTheDocument();
    expect(
      screen.queryByText('Opening Keynote: Open Digital Libraries'),
    ).not.toBeInTheDocument();
  });

  it('supports optimistic bookmark toggle, conflict detection, and rollback on failure', async () => {
    setupAuthenticatedSession('ed-1');
    vi.spyOn(participantScheduleApi, 'getSchedule').mockResolvedValue(MOCK_SCHEDULE);
    vi.spyOn(participantScheduleApi, 'getTracks').mockResolvedValue([]);
    vi.spyOn(participantScheduleApi, 'getBookmarks').mockResolvedValue([
      { sessionId: 'sess-keynote', bookmarkedAt: '2027-02-01T00:00:00Z' },
      { sessionId: 'sess-workshop-overlap', bookmarkedAt: '2027-02-01T00:05:00Z' },
    ]);

    renderWithClient(<ParticipantSchedulePage />);

    // Both overlapping sessions are bookmarked -> conflict banner shows
    expect(
      await screen.findByText(/2 bookmarked sessions overlap in time/i),
    ).toBeInTheDocument();

    // Filter to My Schedule
    fireEvent.click(screen.getByRole('button', { name: /^My Schedule/i }));
    expect(screen.getByText('Opening Keynote: Open Digital Libraries')).toBeInTheDocument();

    // Fail bookmark removal -> should roll back & show error alert
    vi.spyOn(participantScheduleApi, 'removeBookmark').mockRejectedValue(
      new ParticipantApiError('Network hiccup saving schedule', 503, 'UPSTREAM_ERROR'),
    );

    const keynoteBookmarkBtn = screen.getByLabelText(
      'Remove Opening Keynote: Open Digital Libraries from My Schedule',
    );
    fireEvent.click(keynoteBookmarkBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent('Network hiccup saving schedule');
    // Rolled back to pressed state
    await waitFor(() => {
      expect(
        screen.getByLabelText('Remove Opening Keynote: Open Digital Libraries from My Schedule'),
      ).toHaveAttribute('aria-pressed', 'true');
    });
  });

  it('handles schedule API failures with retry action', async () => {
    setupAuthenticatedSession('ed-2', 'ED-2028');
    const getScheduleSpy = vi
      .spyOn(participantScheduleApi, 'getSchedule')
      .mockRejectedValueOnce(new ParticipantApiError('Backend offline', 503, 'SERVICE_DOWN'))
      .mockResolvedValueOnce(MOCK_SCHEDULE);
    vi.spyOn(participantScheduleApi, 'getTracks').mockResolvedValue([]);
    vi.spyOn(participantScheduleApi, 'getBookmarks').mockResolvedValue([]);

    renderWithClient(<ParticipantSchedulePage />);

    expect(await screen.findByText('Could not load schedule')).toBeInTheDocument();
    expect(screen.getByText('Backend offline')).toBeInTheDocument();
    expect(getScheduleSpy).toHaveBeenCalledWith('ed-2', expect.any(AbortSignal));

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText('Opening Keynote: Open Digital Libraries'),
    ).toBeInTheDocument();
  });

  it('renders session details, full description, speakers, and handles missing session cleanly', async () => {
    setupAuthenticatedSession('ed-1');
    mockPathname = '/app/schedule/sess-keynote';
    mockParams = { sessionId: 'sess-keynote' };

    const detailMock: ParticipantSessionDetailResponse = {
      id: 'sess-keynote',
      conferenceEditionId: 'ed-1',
      title: 'Opening Keynote: Open Digital Libraries',
      shortDescription: 'Setting the vision.',
      description: 'Extended keynote abstract explaining open standards across institutions.',
      sessionType: 'KEYNOTE',
      sessionDate: '2027-02-12',
      startTime: '2027-02-12T04:00:00Z',
      endTime: '2027-02-12T05:00:00Z',
      timezone: 'Asia/Kolkata',
      status: 'PUBLISHED',
      track: { id: 'trk-ai', name: 'AI & Knowledge Systems' },
      room: { id: 'rm-1', name: 'Main Auditorium', roomCode: 'AUD-1' },
      speakers: [
        {
          assignmentId: 'asgn-1',
          speakerProfileId: 'sp-1',
          role: 'KEYNOTE_SPEAKER',
          isModerator: false,
          name: 'Dr. Ananya Sen',
          affiliation: 'IIT Delhi',
          designation: 'Professor',
          photoUrl: null,
        },
      ],
    };

    vi.spyOn(participantScheduleApi, 'getSchedule').mockResolvedValue(MOCK_SCHEDULE);
    vi.spyOn(participantScheduleApi, 'getBookmarks').mockResolvedValue([]);
    vi.spyOn(participantScheduleApi, 'getSessionDetail').mockResolvedValue(detailMock);
    const addBookmarkSpy = vi
      .spyOn(participantScheduleApi, 'addBookmark')
      .mockResolvedValue({
        sessionId: 'sess-keynote',
        bookmarkedAt: '2027-02-01T00:00:00Z',
        action: 'created',
      });

    const { unmount } = renderWithClient(<ParticipantSessionDetailPage />);

    expect(
      await screen.findByText('Extended keynote abstract explaining open standards across institutions.'),
    ).toBeInTheDocument();
    const speakerLink = screen.getByRole('link', { name: /Dr\. Ananya Sen/i });
    expect(speakerLink).toHaveAttribute('href', '/app/people?speaker=sp-1');

    fireEvent.click(screen.getByRole('button', { name: 'Add to My Schedule' }));
    await waitFor(() => {
      expect(addBookmarkSpy).toHaveBeenCalledWith('ed-1', 'sess-keynote');
    });

    unmount();

    // Missing session returns graceful unavailable card
    mockParams = { sessionId: 'missing-id' };
    vi.spyOn(participantScheduleApi, 'getSessionDetail').mockRejectedValue(
      new ParticipantApiError('Session not found', 404, 'NOT_FOUND'),
    );

    renderWithClient(<ParticipantSessionDetailPage />);
    expect(await screen.findByText('Session Unavailable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to Programme' })).toHaveAttribute(
      'href',
      '/app/schedule',
    );
  });

  it('derives Speakers directory in /app/people, filters speakers, and opens speaker profile modal', async () => {
    setupAuthenticatedSession('ed-1');
    mockPathname = '/app/people';
    vi.spyOn(participantScheduleApi, 'getSchedule').mockResolvedValue(MOCK_SCHEDULE);
    vi.spyOn(participantScheduleApi, 'getSpeakerSchedule').mockResolvedValue([
      {
        assignmentId: 'a1',
        role: 'KEYNOTE_SPEAKER',
        isModerator: false,
        session: MOCK_SCHEDULE.groups[0].sessions[0],
      },
      {
        assignmentId: 'a2',
        role: 'PANELIST',
        isModerator: false,
        session: MOCK_SCHEDULE.groups[1].sessions[0],
      },
    ]);

    const { unmount } = renderWithClient(<ParticipantPeoplePage />);

    expect(await screen.findByText('Dr. Ananya Sen')).toBeInTheDocument();
    expect(screen.getByText('2 sessions')).toBeInTheDocument();
    expect(screen.getByText('Prof. Vikram Rao')).toBeInTheDocument();

    // Search filters speaker directory
    fireEvent.change(screen.getByLabelText('Search speakers'), { target: { value: 'Vikram' } });
    expect(screen.queryByText('Dr. Ananya Sen')).not.toBeInTheDocument();
    expect(screen.getByText('Prof. Vikram Rao')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Clear speaker search'));

    // Clicking speaker updates route with ?speaker=sp-1
    fireEvent.click(screen.getByRole('button', { name: /Dr\. Ananya Sen/i }));
    expect(pushMock).toHaveBeenCalledWith('/app/people?speaker=sp-1', { scroll: false });

    unmount();

    // Deep link ?speaker=sp-1 renders speaker profile dialog with session navigation links
    mockSearchParams = new URLSearchParams('speaker=sp-1');
    renderWithClient(<ParticipantPeoplePage />);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: /Opening Keynote: Open Digital Libraries/i }),
    ).toHaveAttribute('href', '/app/schedule/sess-keynote');
    expect(
      screen.getByRole('link', { name: /Day 2 Policy Roundtable/i }),
    ).toHaveAttribute('href', '/app/schedule/sess-day2-panel');
  });
});
