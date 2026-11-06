import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import VolunteerDetailPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { volunteerApi } from '@/features/volunteers/api/volunteer-api';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/volunteers/api/volunteer-api', () => ({
  volunteerApi: {
    getVolunteerProfile: vi.fn(),
    updateVolunteerProfile: vi.fn(),
  },
}));

function renderWithClient(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('VolunteerDetailPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Tech Conf 2026',
    editionCode: 'TC-2026',
    timezone: 'UTC',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders unauthorized state when user lacks volunteer.read and volunteer.manage permissions', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    renderWithClient(<VolunteerDetailPage params={{ volunteerId: 'vol-1' }} />);
    expect(screen.getByTestId('volunteer-detail-unauthorized')).toBeInTheDocument();
    expect(screen.getByText('Permission denied')).toBeInTheDocument();
  });

  it('renders volunteer details when loaded', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      hasPermission: (perm: string) => perm === 'volunteer.read' || perm === 'volunteer.manage',
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(volunteerApi.getVolunteerProfile).mockResolvedValue({
      id: 'vol-1',
      membershipId: 'mem-1',
      conferenceEditionId: 'conf-edition-1',
      status: 'ACTIVE',
      skills: ['Badge Scanning', 'Wayfinding'],
      languages: ['English', 'German'],
      preferredDutyAreas: ['Info Desk'],
      availabilityNotes: 'Available all mornings',
      createdAt: '2026-11-06T10:00:00Z',
      updatedAt: '2026-11-06T10:00:00Z',
      membership: {
        id: 'mem-1',
        registrationId: 'REG-500',
        user: { id: 'u-5', name: 'Elena Rostova', email: 'elena@example.com' },
      },
      teamMemberships: [],
      _count: { shiftAssignments: 1 },
    });

    renderWithClient(<VolunteerDetailPage params={{ volunteerId: 'vol-1' }} />);

    expect(await screen.findByText('Elena Rostova')).toBeInTheDocument();
    expect(screen.getByText('REG-500')).toBeInTheDocument();
    expect(screen.getByText('Badge Scanning')).toBeInTheDocument();
  });
});
