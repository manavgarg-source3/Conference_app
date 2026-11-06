import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProgrammeHubPage from './page';
import { useSession } from '@/components/providers/session-provider';
import {
  useProgrammeOverviewQuery,
  useSessionsQuery,
  useTracksQuery,
  useVenuesQuery,
} from '@/features/programme/hooks/use-programme';

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: vi.fn() }),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/programme/hooks/use-programme', () => ({
  useProgrammeOverviewQuery: vi.fn(),
  useSessionsQuery: vi.fn(),
  useTracksQuery: vi.fn(),
  useVenuesQuery: vi.fn(),
  useCreateSessionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSessionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useScheduleViewQuery: () => ({ data: { groupBy: 'date', groups: [] }, isLoading: false }),
  useCreateTrackMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTrackMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateVenueMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateRoomMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('ProgrammeHubPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders access denied when user lacks programme permissions', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useProgrammeOverviewQuery).mockReturnValue({ data: undefined, isLoading: false } as unknown as ReturnType<typeof useProgrammeOverviewQuery>);
    vi.mocked(useSessionsQuery).mockReturnValue({ data: undefined, isLoading: false } as unknown as ReturnType<typeof useSessionsQuery>);
    vi.mocked(useTracksQuery).mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useTracksQuery>);
    vi.mocked(useVenuesQuery).mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useVenuesQuery>);

    render(<ProgrammeHubPage />);
    expect(screen.getByTestId('programme-unauthorized')).toBeInTheDocument();
    expect(screen.getByText('Access Restricted')).toBeInTheDocument();
  });

  it('renders programme hub with overview, tabs and table when authorized', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useProgrammeOverviewQuery).mockReturnValue({
      data: {
        timezone: 'Asia/Kolkata',
        totalSessions: 5,
        draftSessions: 1,
        scheduledSessions: 2,
        publishedSessions: 2,
        cancelledSessions: 0,
        tracksCount: 2,
        venuesCount: 1,
        roomsCount: 2,
      },
      isLoading: false,
    } as unknown as ReturnType<typeof useProgrammeOverviewQuery>);

    vi.mocked(useSessionsQuery).mockReturnValue({
      data: {
        sessions: [
          {
            id: 'sess-1',
            title: 'Foundations of Autonomous Agents',
            sessionType: 'KEYNOTE',
            status: 'PUBLISHED',
            sessionDate: '2027-04-10',
            startTime: '2027-04-10T09:00:00.000Z',
            endTime: '2027-04-10T10:30:00.000Z',
            timezone: 'Asia/Kolkata',
            track: { id: 't-1', name: 'Main Track' },
            room: { id: 'r-1', name: 'Hall 1', roomCode: 'H1', venueName: 'Venue A' },
            speakers: [],
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof useSessionsQuery>);

    vi.mocked(useTracksQuery).mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useTracksQuery>);
    vi.mocked(useVenuesQuery).mockReturnValue({ data: [], isLoading: false } as unknown as ReturnType<typeof useVenuesQuery>);

    render(<ProgrammeHubPage />);

    expect(screen.getByTestId('programme-hub-page')).toBeInTheDocument();
    expect(screen.getByText('Programme & Schedule')).toBeInTheDocument();
    expect(screen.getByText('Add Session')).toBeInTheDocument();
    expect(screen.getByText('Foundations of Autonomous Agents')).toBeInTheDocument();
    expect(screen.getByText('Sessions Directory')).toBeInTheDocument();
    expect(screen.getByText('Schedule View')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tracks' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Venues & Rooms' })).toBeInTheDocument();
  });
});
