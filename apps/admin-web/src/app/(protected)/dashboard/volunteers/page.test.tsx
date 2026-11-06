import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import VolunteersPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { volunteerApi } from '@/features/volunteers/api/volunteer-api';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/volunteers/api/volunteer-api', () => ({
  volunteerApi: {
    dashboard: vi.fn(),
    listVolunteers: vi.fn(),
    listEligibleMembers: vi.fn(),
    listTeams: vi.fn(),
    listDuties: vi.fn(),
    listShifts: vi.fn(),
    listShiftAttendances: vi.fn(),
    getSelfVolunteerData: vi.fn(),
    createVolunteerProfile: vi.fn(),
    createTeam: vi.fn(),
    createDuty: vi.fn(),
    createShift: vi.fn(),
    assignVolunteerToShift: vi.fn(),
    cancelAssignment: vi.fn(),
    checkInVolunteer: vi.fn(),
    checkOutVolunteer: vi.fn(),
    correctAttendance: vi.fn(),
    respondToAssignment: vi.fn(),
  },
}));

function renderWithClient(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('VolunteersPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Tech Conf 2026',
    editionCode: 'TC-2026',
    timezone: 'UTC',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders prompt when no active conference is selected', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference: null,
      accessToken: 'token-123',
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    renderWithClient(<VolunteersPage />);
    expect(screen.getByText('Select a conference edition')).toBeInTheDocument();
  });

  it('renders volunteer management tabs, metrics, and directory for administrators', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      hasPermission: (perm: string) =>
        ['volunteer.read', 'volunteer.manage', 'volunteer.team.manage', 'volunteer.duty.manage', 'volunteer.shift.manage', 'volunteer.assignment.manage', 'volunteer.attendance.manage'].includes(perm),
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(volunteerApi.dashboard).mockResolvedValue({
      totalVolunteers: 12,
      activeVolunteers: 10,
      unfilledDuties: 2,
      confirmedAssignments: 12,
      pendingConfirmations: 3,
      attendanceStats: {
        present: 8,
        late: 1,
        absent: 1,
        excused: 0,
      },
      teamDistribution: [],
      upcomingShifts: [],
    });

    vi.mocked(volunteerApi.listVolunteers).mockResolvedValue({
      items: [
        {
          id: 'vol-1',
          membershipId: 'mem-1',
          conferenceEditionId: 'conf-edition-1',
          status: 'ACTIVE',
          skills: ['Registration'],
          languages: ['English'],
          preferredDutyAreas: ['Desk'],
          createdAt: '2026-11-06T10:00:00Z',
          updatedAt: '2026-11-06T10:00:00Z',
          membership: {
            id: 'mem-1',
            registrationId: 'REG-101',
            user: { id: 'u-1', name: 'Alice Smith', email: 'alice@example.com' },
          },
          teamMemberships: [],
          _count: { shiftAssignments: 1 },
        },
      ],
      pagination: {
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      },
    });

    vi.mocked(volunteerApi.listEligibleMembers).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(volunteerApi.listTeams).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(volunteerApi.listDuties).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(volunteerApi.listShifts).mockResolvedValue({
      items: [],
      pagination: { total: 0, page: 1, limit: 100, totalPages: 1 },
    });
    vi.mocked(volunteerApi.listShiftAttendances).mockResolvedValue([]);

    renderWithClient(<VolunteersPage />);

    expect(screen.getByText('Volunteer & Operations Management')).toBeInTheDocument();
    expect((await screen.findAllByText('12'))[0]).toBeInTheDocument();
    expect(screen.getByText('Total volunteers')).toBeInTheDocument();
    expect(screen.getByText('Unfilled duties')).toBeInTheDocument();
    expect(screen.getByText('Alice Smith')).toBeInTheDocument();

    // Verify tabs exist
    expect(screen.getByRole('button', { name: 'Volunteers Directory' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Teams & Departments' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duties' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Shifts & Roster' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Shift Attendance' })).toBeInTheDocument();
  });

  it('renders only My Volunteer Schedule tab for volunteer self-service users without admin permissions', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      hasPermission: (perm: string) => perm === 'volunteer.schedule.read' || perm === 'volunteer.assignment.respond',
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(volunteerApi.dashboard).mockResolvedValue({
      totalVolunteers: 0,
      activeVolunteers: 0,
      unfilledDuties: 0,
      confirmedAssignments: 0,
      pendingConfirmations: 0,
      attendanceStats: {
        present: 0,
        late: 0,
        absent: 0,
        excused: 0,
      },
      teamDistribution: [],
      upcomingShifts: [],
    });

    vi.mocked(volunteerApi.getSelfVolunteerData).mockResolvedValue({
      isVolunteer: true,
      profile: {
        id: 'vol-self',
        status: 'ACTIVE',
        skills: ['Crowd Control'],
        languages: ['English'],
        preferredDutyAreas: ['Auditorium'],
        availabilityNotes: 'Morning only',
      },
      teams: [
        {
          id: 't-1',
          name: 'Stage Operations',
          code: 'STAGE',
          role: 'MEMBER',
          joinedAt: '2026-11-06T10:00:00Z',
        },
      ],
      assignments: [],
    });

    renderWithClient(<VolunteersPage />);

    expect(screen.getByText('Volunteer & Operations Management')).toBeInTheDocument();
    // Directory should not be visible to self-service only
    expect(screen.queryByRole('button', { name: 'Directory' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'My Volunteer Schedule' })).toBeInTheDocument();
    expect(await screen.findByText('Crowd Control')).toBeInTheDocument();
    expect(screen.getByText('Stage Operations')).toBeInTheDocument();
  });
});
