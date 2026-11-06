import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AccessDetailPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { accessApi } from '@/features/access/api/access-api';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/features/access/api/access-api', () => ({
  accessApi: {
    listUsers: vi.fn(),
    listRoles: vi.fn(),
    getUserDetail: vi.fn(),
    getPermissionCatalog: vi.fn(),
    listPermissions: vi.fn(),
    previewUserPermissions: vi.fn(),
    updateUserRoles: vi.fn(),
    updateUserPermissionOverrides: vi.fn(),
  },
}));

function renderWithClient(ui: React.ReactElement) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe('AccessDetailPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Tech Conf 2026',
    editionCode: 'TC-2026',
    organizationId: 'org-1',
    timezone: 'UTC',
  };

  const mockUserDetail = {
    membership: {
      id: 'mem-1',
      userId: 'u-1',
      registrationId: 'REG-2001',
      membershipType: 'PARTICIPANT',
      status: 'ACTIVE' as const,
      createdAt: '2026-11-01T00:00:00Z',
    },
    user: {
      id: 'u-1',
      name: 'Sarah Connor',
      email: 'sarah@example.com',
      status: 'ACTIVE',
    },
    edition: activeConference,
    roles: [
      {
        id: 'r-1',
        code: 'ATTENDEE',
        name: 'Attendee',
        isSystemRole: false,
        permissions: ['participant.read'],
      },
    ],
    inheritedPermissions: ['participant.read'],
    grantedPermissions: [
      {
        id: 'ov-1',
        permissionId: 'p-2',
        code: 'session.create',
        description: 'Create sessions',
        reason: 'Authorized track chair',
        createdAt: '2026-11-02T00:00:00Z',
      },
    ],
    deniedPermissions: [],
    effectivePermissions: ['participant.read', 'session.create'],
    recentAuditHistory: [
      {
        id: 'log-1',
        action: 'PERMISSION_OVERRIDES_UPDATED',
        timestamp: '2026-11-02T00:00:00Z',
        actorName: 'Admin User',
        actorEmail: 'admin@example.com',
        metadata: { reason: 'Authorized track chair' },
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders unauthorized state when user lacks permissions', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['speaker.read']),
      memberships: [],
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    renderWithClient(<AccessDetailPage params={{ membershipId: 'mem-1' }} />);

    expect(screen.getByText('User Access Control')).toBeInTheDocument();
    expect(screen.getByText(/You do not have permission to inspect or manage member permissions/i)).toBeInTheDocument();
  });

  it('loads and renders member access profile with role tabs and metrics', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['role.manage', 'role.read']),
      memberships: [{ id: 'admin-mem', conference: activeConference }],
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(accessApi.getUserDetail).mockResolvedValue(mockUserDetail);
    vi.mocked(accessApi.listRoles).mockResolvedValue([
      {
        id: 'r-1',
        code: 'ATTENDEE',
        name: 'Attendee',
        isSystemRole: false,
        memberCount: 5,
        permissions: [],
      },
    ]);
    vi.mocked(accessApi.getPermissionCatalog).mockResolvedValue({
      all: [],
      categories: [
        {
          module: 'participant',
          label: 'Participants',
          permissions: [{ id: 'p-1', code: 'participant.read', description: 'Read participants' }],
        },
      ],
    });

    renderWithClient(<AccessDetailPage params={{ membershipId: 'mem-1' }} />);

    await waitFor(() => {
      expect(screen.getByText('Sarah Connor')).toBeInTheDocument();
      expect(screen.getByText('sarah@example.com')).toBeInTheDocument();
      expect(screen.getByText('REG-2001')).toBeInTheDocument();
      expect(screen.getByText('Role Assignments (1)')).toBeInTheDocument();
      expect(screen.getByText('Permission Matrix & Overrides (2)')).toBeInTheDocument();
      expect(screen.getByText('Access Audit History (1)')).toBeInTheDocument();
    });
  });

  it('displays self-modification safeguard notice when viewing own access profile', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['role.manage', 'role.read']),
      memberships: [{ id: 'mem-1', conference: activeConference }], // Current membership is mem-1
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(accessApi.getUserDetail).mockResolvedValue(mockUserDetail);
    vi.mocked(accessApi.listRoles).mockResolvedValue([]);
    vi.mocked(accessApi.getPermissionCatalog).mockResolvedValue({ all: [], categories: [] });

    renderWithClient(<AccessDetailPage params={{ membershipId: 'mem-1' }} />);

    await waitFor(() => {
      expect(screen.getByText(/Self-modification safeguard enabled/i)).toBeInTheDocument();
      expect(screen.getByText('You')).toBeInTheDocument();
    });
  });

  it('switches between role, permission matrix, and audit tabs', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['role.manage', 'role.read']),
      memberships: [{ id: 'admin-mem', conference: activeConference }],
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(accessApi.getUserDetail).mockResolvedValue(mockUserDetail);
    vi.mocked(accessApi.listRoles).mockResolvedValue([
      {
        id: 'r-1',
        code: 'ATTENDEE',
        name: 'Attendee',
        isSystemRole: false,
        memberCount: 5,
        permissions: [],
      },
    ]);
    vi.mocked(accessApi.getPermissionCatalog).mockResolvedValue({
      all: [],
      categories: [
        {
          module: 'participant',
          label: 'Participants',
          permissions: [{ id: 'p-1', code: 'participant.read', description: 'Read participants' }],
        },
      ],
    });

    renderWithClient(<AccessDetailPage params={{ membershipId: 'mem-1' }} />);

    await waitFor(() => {
      expect(screen.getByText('Sarah Connor')).toBeInTheDocument();
    });

    // Switch to Audit tab
    const auditTabBtn = screen.getByText('Access Audit History (1)');
    fireEvent.click(auditTabBtn);

    expect(screen.getByText('PERMISSION_OVERRIDES_UPDATED')).toBeInTheDocument();
    expect(screen.getByText('Admin User')).toBeInTheDocument();
    expect(screen.getByText('admin@example.com')).toBeInTheDocument();

    // Switch to Permissions Matrix tab
    const matrixTabBtn = screen.getByText('Permission Matrix & Overrides (2)');
    fireEvent.click(matrixTabBtn);

    expect(screen.getByText('Participants (1)')).toBeInTheDocument();
    expect(screen.getByText('participant.read')).toBeInTheDocument();
  });

  it('renders read-only view for administrator with role.read but without role.manage', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['role.read']), // Only read!
      memberships: [{ id: 'admin-mem', conference: activeConference }],
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(accessApi.getUserDetail).mockResolvedValue(mockUserDetail);
    vi.mocked(accessApi.listRoles).mockResolvedValue([
      {
        id: 'r-1',
        code: 'ATTENDEE',
        name: 'Attendee',
        isSystemRole: false,
        memberCount: 5,
        permissions: [],
      },
    ]);
    vi.mocked(accessApi.getPermissionCatalog).mockResolvedValue({ all: [], categories: [] });

    renderWithClient(<AccessDetailPage params={{ membershipId: 'mem-1' }} />);

    await waitFor(() => {
      expect(screen.getByText(/Read-only view/i)).toBeInTheDocument();
    });
  });

  it('opens effective permission preview dialog when Preview button is clicked', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['role.manage', 'role.read']),
      memberships: [{ id: 'admin-mem', conference: activeConference }],
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(accessApi.getUserDetail).mockResolvedValue(mockUserDetail);
    vi.mocked(accessApi.listRoles).mockResolvedValue([
      {
        id: 'r-1',
        code: 'ATTENDEE',
        name: 'Attendee',
        isSystemRole: false,
        memberCount: 5,
        permissions: [],
      },
    ]);
    vi.mocked(accessApi.getPermissionCatalog).mockResolvedValue({ all: [], categories: [] });
    vi.mocked(accessApi.previewUserPermissions).mockResolvedValue({
      currentEffective: ['participant.read'],
      proposedEffective: ['participant.read'],
      newlyGranted: [],
      newlyDenied: [],
      inheritedFromRoles: ['participant.read'],
    });

    renderWithClient(<AccessDetailPage params={{ membershipId: 'mem-1' }} />);

    await waitFor(() => {
      expect(screen.getByText('Preview Access Summary')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Preview Access Summary'));

    await waitFor(() => {
      expect(screen.getByText(/Effective Permission Preview/i)).toBeInTheDocument();
      expect(screen.getByText(/Simulated impact of proposed access changes for Sarah Connor/i)).toBeInTheDocument();
    });
  });
});

