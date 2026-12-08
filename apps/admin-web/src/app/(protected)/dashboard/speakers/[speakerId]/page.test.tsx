import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SpeakerDetailPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { useSpeakerDetailQuery } from '@/features/speakers/hooks/use-speakers';
import { ApiError } from '@/lib/api/client';

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: vi.fn() }),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/speakers/hooks/use-speakers', () => ({
  useSpeakerDetailQuery: vi.fn(),
  useUpdateSpeakerProfileMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTransitionSpeakerStatusMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useResendSpeakerInvitationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRevokeSpeakerAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactivateSpeakerAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('SpeakerDetailPage', () => {
  const activeConference = {
    id: 'conf-1',
    name: 'Innovation Conclave',
    editionCode: 'IIIC-2027',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders access denied when user lacks speaker.read permission', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakerDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakerDetailQuery>);

    render(<SpeakerDetailPage params={{ speakerId: 'spk-1' }} />);

    expect(screen.getByText('Access Denied')).toBeInTheDocument();
  });

  it('renders loading state while fetching speaker details', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakerDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakerDetailQuery>);

    render(<SpeakerDetailPage params={{ speakerId: 'spk-1' }} />);

    expect(screen.getByText(/Loading speaker details/i)).toBeInTheDocument();
  });

  it('renders 404 state when speaker is not found', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakerDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new ApiError('Speaker not found', 404, 'SPEAKER_NOT_FOUND'),
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakerDetailQuery>);

    render(<SpeakerDetailPage params={{ speakerId: 'spk-404' }} />);

    expect(screen.getByText('Speaker Profile Not Found')).toBeInTheDocument();
  });

  it('renders SpeakerDetailView when speaker record is loaded', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakerDetailQuery).mockReturnValue({
      data: {
        id: 'spk-1',
        membershipId: 'm-1',
        conferenceEditionId: activeConference.id,
        displayName: 'Prof. Albert Einstein',
        name: 'Albert Einstein',
        email: 'einstein@example.org',
        registrationId: 'SPK-EINSTEIN',
        membershipStatus: 'ACTIVE',
        bio: 'Theoretical physicist.',
        designation: 'Professor',
        affiliation: 'Institute for Advanced Study',
        department: 'Physics',
        country: 'USA',
        expertise: ['Relativity', 'Cosmology'],
        websiteUrl: 'https://einstein.example.org',
        photoUrl: null,
        status: 'CONFIRMED' as const,
        internalNotes: 'Nobel laureate keynote.',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakerDetailQuery>);

    render(<SpeakerDetailPage params={{ speakerId: 'spk-1' }} />);

    expect(screen.getByText('Prof. Albert Einstein')).toBeInTheDocument();
    expect(screen.getByText('Albert Einstein')).toBeInTheDocument();
    expect(screen.getAllByText('Institute for Advanced Study').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Relativity')).toBeInTheDocument();
  });
});
