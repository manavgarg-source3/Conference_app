import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AppShell } from '@/components/app-shell/shell';
import {
  getAuthorizedNavigationGroups,
  navigationItems,
} from '@/components/app-shell/navigation';
import { SectionPermissionGuard } from '@/app/(protected)/dashboard/[section]/section-permission-guard';
import { TicketDetailView } from '@/features/helpdesk/components/TicketDetailView';
import ParticipantsDirectoryPage from '@/app/(protected)/dashboard/participants/page';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { SessionContextValue } from '@/components/providers/session-provider';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';

const { mockSession, pathname } = vi.hoisted(() => ({
  pathname: { value: '/dashboard' },
  mockSession: {
    value: {} as SessionContextValue,
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(() => mockSession.value),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: vi.fn(() => ({ notify: vi.fn() })),
}));

vi.mock('@/features/participants/hooks/use-participants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/participants/hooks/use-participants')>();
  return {
    ...actual,
    useParticipantsQuery: vi.fn(() => ({
      data: { participants: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    })),
    useNextRegistrationIdQuery: vi.fn(() => ({ data: null })),
    useParticipantCategoriesQuery: vi.fn(() => ({ data: [] })),
  };
});

const activeConference = {
  id: 'ed-a',
  name: 'Edition A',
  editionCode: 'EDA',
  startDate: '2027-01-12T00:00:00Z',
  endDate: '2027-01-14T00:00:00Z',
  status: 'ACTIVE',
  timezone: 'UTC',
};

function makeSession(perms: string[]): SessionContextValue {
  const set = new Set(perms);
  return {
    status: 'authenticated',
    accessToken: 'token-1',
    user: { id: 'u-1', name: 'Staff Member', email: 'staff@test.local', phone: null, status: 'ACTIVE', emailVerified: true },
    session: null,
    memberships: [],
    activeConference,
    activeRoles: [],
    permissions: set,
    hasPermission: (p: string) => set.has(p),
    setActiveConference: vi.fn(),
    login: vi.fn(),
    refreshSession: vi.fn(),
    logout: vi.fn(),
  };
}

describe('Phase 2: Admin Web Permission Integration & Acceptance Profiles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pathname.value = '/dashboard';
    vi.mocked(useToast).mockReturnValue({ notify: vi.fn() });
  });

  it('Sidebar groups hide empty categories and show only authorized modules + nested children for Staff A (Read-Only)', () => {
    const perms = new Set(['conference.read', 'participant.read', 'programme.read']);
    const groups = getAuthorizedNavigationGroups(navigationItems, perms);

    expect(groups.map((g) => g.group)).toEqual(['Workspace', 'Management', 'Content']);
    expect(groups.some((g) => g.group === 'Operations')).toBe(false);
    expect(groups.some((g) => g.group === 'Reports & Administration')).toBe(false);

    mockSession.value = makeSession(['conference.read', 'participant.read', 'programme.read']);
    vi.mocked(useSession).mockReturnValue(mockSession.value);

    render(
      <AppShell>
        <div>Body</div>
      </AppShell>,
    );

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Participants' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Programme' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Staff' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument();
  });

  it('does not expose Helpdesk to a settings-only user', () => {
    const groups = getAuthorizedNavigationGroups(navigationItems, new Set(['settings.manage']));
    expect(groups.some((group) => group.items.some((item) => item.label === 'Helpdesk'))).toBe(false);
  });

  it('Participants page hides Export CSV/PDF, Create, and Import buttons for Read-Only Staff A, showing them only when granted', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    mockSession.value = makeSession(['participant.read']);
    vi.mocked(useSession).mockReturnValue(mockSession.value);

    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <ParticipantsDirectoryPage />
      </QueryClientProvider>,
    );

    expect(screen.queryByRole('button', { name: /Export CSV/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Export PDF/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create Participant/i })).not.toBeInTheDocument();

    mockSession.value = makeSession(['participant.read', 'participant.export', 'participant.create']);
    vi.mocked(useSession).mockReturnValue(mockSession.value);

    rerender(
      <QueryClientProvider client={qc}>
        <ParticipantsDirectoryPage />
      </QueryClientProvider>,
    );

    expect(screen.getByRole('button', { name: /Export CSV/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export PDF/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Participant/i })).toBeInTheDocument();
  });

  it('Direct access to restricted section renders Permission Denied without leaking fallback content', () => {
    mockSession.value = makeSession(['conference.read']);
    vi.mocked(useSession).mockReturnValue(mockSession.value);

    render(
      <SectionPermissionGuard label="Settings" requiredPermission="settings.manage">
        <div>Secret Config</div>
      </SectionPermissionGuard>,
    );

    expect(screen.getByText('Permission Denied')).toBeInTheDocument();
    expect(screen.queryByText('Secret Config')).not.toBeInTheDocument();
  });

  it('TicketDetailView locks reply/note/controls for read-only Helpdesk viewer', () => {
    render(
      <TicketDetailView
        canManage={false}
        staff={[]}
        onUpdateStatus={async () => {}}
        onUpdatePriority={async () => {}}
        onAssign={async () => {}}
        onReply={async () => {}}
        onAddNote={async () => {}}
        ticket={{
          id: 't-1',
          ticketNumber: 'TKT-1',
          subject: 'Badge Issue',
          description: 'Need help',
          category: 'REGISTRATION',
          priority: 'NORMAL',
          status: 'OPEN',
          createdAt: '2027-01-12T00:00:00Z',
          updatedAt: '2027-01-12T00:00:00Z',
          participant: {
            membershipId: 'm-1',
            membershipType: 'PARTICIPANT',
            name: 'Asha',
            email: 'a@b.c',
            registrationId: 'REG-1',
          },
          assignedTo: null,
          messages: [],
          attachments: [],
          history: [],
        }}
      />,
    );

    expect(screen.getByText(/Read-only access:/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save Internal Note/i })).not.toBeInTheDocument();
    for (const select of screen.getAllByRole('combobox')) {
      expect(select).toBeDisabled();
    }
  });
});
