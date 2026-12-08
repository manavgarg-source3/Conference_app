import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SessionDetailPage from './page';
import { useSession } from '@/components/providers/session-provider';
import {
  useSessionDetailQuery,
  useSessionPublishingHistoryQuery,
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
  useSessionDetailQuery: vi.fn(),
  useSessionPublishingHistoryQuery: vi.fn(() => ({ data: [], isLoading: false })),
  useTracksQuery: vi.fn(),
  useVenuesQuery: vi.fn(),
  useTransitionSessionStatusMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSessionMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAssignSpeakerMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRemoveSpeakerAssignmentMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useEligibleSpeakersQuery: () => ({ data: [], isLoading: false }),
}));

describe('SessionDetailPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Innovation Conclave 2027',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders unauthorized when user lacks programme read permission', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSessionDetailQuery).mockReturnValue({ data: undefined, isLoading: false } as unknown as ReturnType<typeof useSessionDetailQuery>);
    vi.mocked(useTracksQuery).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useTracksQuery>);
    vi.mocked(useVenuesQuery).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useVenuesQuery>);

    render(<SessionDetailPage params={{ sessionId: 's-1' }} />);
    expect(screen.getByTestId('session-detail-unauthorized')).toBeInTheDocument();
  });

  it('renders session details with speakers and metadata when authorized', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSessionDetailQuery).mockReturnValue({
      data: {
        id: 's-1',
        title: 'Deep Multi-Agent Coordination',
        shortDescription: 'Keynote lecture on consensus mechanisms',
        description: 'Comprehensive technical review of Paxos, Raft, and PBFT.',
        sessionType: 'KEYNOTE',
        sessionDate: '2027-04-10',
        startTime: '2027-04-10T10:00:00.000Z',
        endTime: '2027-04-10T11:30:00.000Z',
        timezone: 'Asia/Kolkata',
        status: 'PUBLISHED',
        displayOrder: 1,
        track: { id: 't-1', name: 'Systems Track' },
        room: { id: 'r-1', name: 'Hall Alpha', roomCode: 'HA-1', venueName: 'Academic Center' },
        speakers: [
          {
            assignmentId: 'as-1',
            speakerProfileId: 'spk-1',
            role: 'KEYNOTE_SPEAKER',
            displayOrder: 1,
            isModerator: false,
            speaker: {
              id: 'spk-1',
              name: 'Dr. Leslie Lamport',
              affiliation: 'Microsoft Research',
              designation: 'Distinguished Scientist',
              email: 'lamport@example.com',
            },
          },
        ],
      },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useSessionDetailQuery>);

    vi.mocked(useTracksQuery).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useTracksQuery>);
    vi.mocked(useVenuesQuery).mockReturnValue({ data: [] } as unknown as ReturnType<typeof useVenuesQuery>);

    render(<SessionDetailPage params={{ sessionId: 's-1' }} />);

    expect(screen.getByText('Deep Multi-Agent Coordination')).toBeInTheDocument();
    expect(screen.getByText('Dr. Leslie Lamport')).toBeInTheDocument();
    expect(screen.getByText('Hall Alpha (HA-1)')).toBeInTheDocument();
    expect(screen.getByText('Back to Programme Hub')).toBeInTheDocument();
  });
});
