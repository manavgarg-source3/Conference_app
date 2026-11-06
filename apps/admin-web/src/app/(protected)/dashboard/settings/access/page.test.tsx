import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AccessManagementPage from './page';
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

describe('AccessManagementPage', () => {
  const activeConference = {
    id: 'conf-edition-1',
    name: 'Tech Conf 2026',
    editionCode: 'TC-2026',
    organizationId: 'org-1',
    timezone: 'UTC',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders unauthorized state when user lacks role permissions', () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['participant.read']),
      hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);

    renderWithClient(<AccessManagementPage />);

    expect(screen.getByText('Access Denied')).toBeInTheDocument();
    expect(
      screen.getByText(/You do not have permission to view or manage conference roles and permissions/i)
    ).toBeInTheDocument();
  });

  it('renders users & access hub with metrics and users table when authorized', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['role.manage', 'role.read']),
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(accessApi.listUsers).mockResolvedValue({
      items: [
        {
          id: 'mem-1',
          userId: 'u-1',
          registrationId: 'REG-001',
          membershipType: 'PARTICIPANT',
          status: 'ACTIVE',
          name: 'Jane Doe',
          email: 'jane@example.com',
          joinedAt: '2026-11-01T00:00:00Z',
          roles: [{ id: 'r-1', code: 'ATTENDEE', name: 'Attendee' }],
          effectivePermissionCount: 5,
          overrideCount: 0,
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    });

    vi.mocked(accessApi.listRoles).mockResolvedValue([
      {
        id: 'r-1',
        code: 'ATTENDEE',
        name: 'Attendee',
        description: 'Standard attendee',
        isSystemRole: false,
        memberCount: 1,
        permissions: [],
      },
    ]);

    renderWithClient(<AccessManagementPage />);

    expect(screen.getByText('Dynamic Role & Permission Management')).toBeInTheDocument();
    expect(screen.getByText(/WORKSPACE · TC-2026/i)).toBeInTheDocument();
    expect(screen.getByText('Conference Members')).toBeInTheDocument();
    expect(screen.getByText('Configured Roles')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Jane Doe')).toBeInTheDocument();
      expect(screen.getByText('jane@example.com')).toBeInTheDocument();
      expect(screen.getByText('5 perms')).toBeInTheDocument();
    });
  });

  it('handles error state gracefully when user query fails', async () => {
    vi.mocked(useSession).mockReturnValue({
      activeConference,
      accessToken: 'token-123',
      permissions: new Set(['role.read']),
      hasPermission: () => true,
    } as unknown as ReturnType<typeof useSession>);

    vi.mocked(accessApi.listUsers).mockRejectedValue(new Error('Network error loading users'));
    vi.mocked(accessApi.listRoles).mockResolvedValue([]);

    renderWithClient(<AccessManagementPage />);

    await waitFor(() => {
      expect(screen.getByText('Failed to load conference members')).toBeInTheDocument();
      expect(screen.getByText('Network error loading users')).toBeInTheDocument();
    });
  });
});

