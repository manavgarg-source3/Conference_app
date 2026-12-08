import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ParticipantDetailPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { useParticipantDetailQuery } from '@/features/participants/hooks/use-participants';
import { ApiError } from '@/lib/api/client';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: vi.fn() }),
}));

vi.mock('@/features/participants/hooks/use-participants', () => ({
  useParticipantDetailQuery: vi.fn(),
  useUpdateParticipantProfileMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useResendParticipantInvitationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRevokeParticipantMembershipMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRevokeAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactivateAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('ParticipantDetailPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
  };
  const membershipId = 'mem-uuid-1';
  const params = { participantId: membershipId };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loading state when detail is loading', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantDetailQuery>);

    render(<ParticipantDetailPage params={params} />);

    expect(screen.getByText('Loading participant details…')).toBeInTheDocument();
  });

  it('renders not found state when backend returns 404 PARTICIPANT_NOT_FOUND', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      error: new ApiError('Not found', 404, 'PARTICIPANT_NOT_FOUND'),
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantDetailQuery>);

    render(<ParticipantDetailPage params={params} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Participant Not Found' })).toBeInTheDocument();
  });

  it('renders permission denied when user lacks participant.read', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantDetailQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantDetailQuery>);

    render(<ParticipantDetailPage params={params} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Permission Denied' })).toBeInTheDocument();
  });

  it('renders participant detail view when data is loaded successfully', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantDetailQuery).mockReturnValue({
      data: {
        participantId: 'user-1',
        membershipId,
        registrationId: 'REG-2027-042',
        name: 'Dr. Jane Smith',
        email: 'jane@example.com',
        affiliation: 'Global Lab',
        designation: 'Fellow',
        department: 'CS',
        country: 'India',
        participantCategory: 'RESEARCHER',
        membershipStatus: 'ACTIVE',
        accountStatus: 'ACTIVE',
        activationStatus: 'ACTIVATED',
        createdAt: '2026-01-01T00:00:00.000Z',
        invitation: { status: 'ACCEPTED', expiresAt: null, lastDeliveryStatus: 'SENT' },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantDetailQuery>);

    render(<ParticipantDetailPage params={params} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Dr. Jane Smith' })).toBeInTheDocument();
    expect(screen.getByText('jane@example.com')).toBeInTheDocument();
    expect(screen.getByText('Global Lab')).toBeInTheDocument();
  });
});
