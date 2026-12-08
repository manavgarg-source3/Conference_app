import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ParticipantsDirectoryPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { useParticipantsQuery } from '@/features/participants/hooks/use-participants';

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: vi.fn() }),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/participants/hooks/use-participants', () => ({
  useParticipantsQuery: vi.fn(),
  useNextRegistrationIdQuery: () => ({ data: { prefix: 'IIIC27', previewRegistrationId: 'IIIC27-00001' } }),
  useParticipantCategoriesQuery: () => ({ data: [], isLoading: false }),
  useCreateCategoryMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateCategoryMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteCategoryMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateParticipantProfileMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCreateParticipantMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useImportParticipantsMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

describe('ParticipantsDirectoryPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders prompt when no conference edition is selected', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: null,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantsQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantsQuery>);

    render(<ParticipantsDirectoryPage />);

    expect(screen.getByText('No Conference Edition Selected')).toBeInTheDocument();
  });

  it('renders permission denied when user lacks participant.read', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: (perm: string) => perm !== 'participant.read',
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantsQuery).mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantsQuery>);

    render(<ParticipantsDirectoryPage />);

    expect(screen.getByText('Permission Denied')).toBeInTheDocument();
  });

  it('renders participants table, search, filters, and create button for authorized admin', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: (perm: string) => ['participant.read', 'participant.create', 'invitation.create'].includes(perm),
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantsQuery).mockReturnValue({
      data: {
        participants: [
          {
            participantId: 'p-1',
            membershipId: 'm-1',
            registrationId: 'REG-001',
            name: 'Dr. Jane Smith',
            email: 'jane@example.com',
            affiliation: 'MIT',
            designation: 'Fellow',
            department: 'CS',
            country: 'USA',
            participantCategory: 'RESEARCHER',
            membershipStatus: 'ACTIVE',
            accountStatus: 'ACTIVE',
            activationStatus: 'ACTIVATED',
            createdAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantsQuery>);

    render(<ParticipantsDirectoryPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Participants' })).toBeInTheDocument();
    expect(screen.getByText(/Total matching participants:/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Participant/i })).toBeInTheDocument();
    expect(screen.getByLabelText('Search participants')).toBeInTheDocument();
    expect(screen.getByText('Dr. Jane Smith')).toBeInTheDocument();
  });

  it('hides Create Participant button when admin lacks participant.create or invitation.create', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      // only read permission
      hasPermission: (perm: string) => perm === 'participant.read',
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantsQuery).mockReturnValue({
      data: {
        participants: [],
        pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantsQuery>);

    render(<ParticipantsDirectoryPage />);

    expect(screen.queryByRole('button', { name: /Create Participant/i })).not.toBeInTheDocument();
  });

  it('opens Create Participant modal when button is clicked', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(useParticipantsQuery).mockReturnValue({
      data: {
        participants: [],
        pagination: { page: 1, limit: 25, total: 0, totalPages: 0 },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    } as unknown as ReturnType<typeof useParticipantsQuery>);

    render(<ParticipantsDirectoryPage />);

    const createBtn = screen.getByRole('button', { name: /Create Participant/i });
    fireEvent.click(createBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Add Participant' })).toBeInTheDocument();
  });
});
