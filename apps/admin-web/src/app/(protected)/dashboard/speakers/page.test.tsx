import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SpeakersDirectoryPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { useSpeakersQuery } from '@/features/speakers/hooks/use-speakers';

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: vi.fn() }),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/speakers/hooks/use-speakers', () => ({
  useSpeakersQuery: vi.fn(),
  useEligibleMembersQuery: () => ({ data: [], isLoading: false }),
  useCreateSpeakerFromMemberMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useInviteExternalSpeakerMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('SpeakersDirectoryPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders prompt when no active conference is selected', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: null,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakersQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakersQuery>);

    render(<SpeakersDirectoryPage />);

    expect(screen.getByText('No Active Conference Selected')).toBeInTheDocument();
  });

  it('renders access denied when user lacks speaker.read permission', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => false, // Lacks speaker.read
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakersQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakersQuery>);

    render(<SpeakersDirectoryPage />);

    expect(screen.getByText('Access Denied')).toBeInTheDocument();
  });

  it('renders speakers directory with table and Add Speaker button when authorized', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakersQuery).mockReturnValue({
      data: {
        speakers: [
          {
            id: 'spk-1',
            membershipId: 'm-1',
            conferenceEditionId: activeConference.id,
            displayName: 'Prof. Marie Curie',
            name: 'Marie Curie',
            email: 'marie@example.com',
            registrationId: 'SPK-CURIE',
            membershipStatus: 'ACTIVE',
            bio: null,
            designation: 'Professor of Physics',
            affiliation: 'Sorbonne',
            department: 'Physics',
            country: 'France',
            expertise: ['Radioactivity', 'Chemistry'],
            websiteUrl: null,
            photoUrl: null,
            status: 'CONFIRMED' as const,
            internalNotes: null,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakersQuery>);

    render(<SpeakersDirectoryPage />);

    expect(screen.getByText('Speakers')).toBeInTheDocument();
    expect(screen.getByText('IIIC-2027')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Speaker/i })).toBeInTheDocument();
    expect(screen.getByText('Prof. Marie Curie')).toBeInTheDocument();
    expect(screen.getByText('SPK-CURIE')).toBeInTheDocument();
    expect(screen.getByText('Sorbonne')).toBeInTheDocument();
  });
});

