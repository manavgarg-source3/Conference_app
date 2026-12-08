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
  useSpeakerOverviewQuery: () => ({
    data: {
      kpis: {
        totalSpeakers: 1,
        activeSpeakers: 1,
        pendingInvitations: 0,
        acceptedInvitations: 1,
        expiredOrFailedInvitations: 0,
        speakersWithSessions: 1,
        speakersWithoutSessions: 0,
        revokedAccounts: 0,
      },
      distribution: {
        byStatus: [{ status: 'CONFIRMED', count: 1 }],
        byType: [{ speakerType: 'KEYNOTE', count: 1 }],
        byOrganization: [{ organization: 'Sorbonne', count: 1 }],
      },
      sessions: { totalSessionAssignments: 1, upcomingSessionsCount: 1, multiSessionSpeakersCount: 0 },
      needsAttention: {
        pendingInvitationsCount: 0,
        expiredOrFailedInvitationsCount: 0,
        missingProfilesCount: 0,
        unassignedSpeakersCount: 0,
        revokedAccountsCount: 0,
      },
      recentActivity: [],
    },
    isLoading: false,
    refetch: vi.fn(),
  }),
  useNextSpeakerIdQuery: () => ({ data: { prefix: 'IIIC27-SPK', previewSpeakerId: 'IIIC27-SPK-00001' } }),
  useInviteExternalSpeakerMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSpeakerProfileMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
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

    expect(screen.getByText('No Conference Edition Selected')).toBeInTheDocument();
  });

  it('renders access denied when user lacks speaker.read permission', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useSpeakersQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useSpeakersQuery>);

    render(<SpeakersDirectoryPage />);

    expect(screen.getByText('Permission Denied')).toBeInTheDocument();
  });

  it('renders speakers directory with overview analytics, table, and Invite Speaker button when authorized', () => {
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
            phone: null,
            registrationId: 'SPK-CURIE',
            membershipStatus: 'ACTIVE',
            accountStatus: 'ACTIVE' as const,
            activationStatus: 'ACTIVATED' as const,
            invitationStatus: 'ACCEPTED' as const,
            assignedSessionsCount: 1,
            bio: null,
            designation: 'Professor of Physics',
            affiliation: 'Sorbonne',
            department: 'Physics',
            country: 'France',
            city: 'Paris',
            expertise: ['Radioactivity', 'Chemistry'],
            experience: null,
            speakerType: 'KEYNOTE',
            linkedinUrl: null,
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

    expect(screen.getByText('Total Speakers')).toBeInTheDocument();
    expect(screen.getByText('Prof. Marie Curie')).toBeInTheDocument();
    expect(screen.getByText('SPK-CURIE')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Invite Speaker/i })).toBeInTheDocument();
  });
});
