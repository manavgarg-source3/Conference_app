import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProtectedLayout } from './protected-layout';
import type { SessionContextValue } from '@/components/providers/session-provider';

const { pathname, mockReplace, mockRefreshSession, mockSession } = vi.hoisted(() => {
  const replace = vi.fn();
  const refresh = vi.fn();
  const path = { value: '/dashboard/participants' };
  const session = {
    value: {
      status: 'authenticated' as const,
      accessToken: 'dummy-token',
      user: { id: 'u1', name: 'Admin', email: 'admin@conf.org', status: 'ACTIVE', emailVerified: true },
      session: { id: 's1', expiresAt: '2026-12-31' },
      memberships: [],
      activeConference: null,
      activeRoles: [],
      permissions: new Set<string>(),
      hasPermission: () => true,
      setActiveConference: () => {},
      login: async () => true,
      refreshSession: refresh,
      logout: async () => {},
    } as SessionContextValue,
  };
  return { pathname: path, mockReplace: replace, mockRefreshSession: refresh, mockSession: session };
});

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: () => mockSession.value,
}));

vi.mock('./shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div data-testid="app-shell">{children}</div>,
}));

describe('ProtectedLayout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    pathname.value = '/dashboard/participants';
  });

  it('renders children within AppShell when user is already authenticated', async () => {
    mockSession.value.status = 'authenticated';

    render(<ProtectedLayout><p>Protected dashboard data</p></ProtectedLayout>);

    expect(screen.getByTestId('app-shell')).toBeInTheDocument();
    expect(screen.getByText('Protected dashboard data')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('redirects to /login?next=... immediately when status is unauthenticated', async () => {
    mockSession.value.status = 'unauthenticated';

    render(<ProtectedLayout><p>Protected dashboard data</p></ProtectedLayout>);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login?next=%2Fdashboard%2Fparticipants');
    });
    expect(screen.queryByText('Protected dashboard data')).not.toBeInTheDocument();
  });

  it('restores session when status is unknown, rendering children after successful refresh', async () => {
    mockSession.value.status = 'unknown';
    mockRefreshSession.mockImplementationOnce(async () => {
      mockSession.value.status = 'authenticated';
      return true;
    });

    render(<ProtectedLayout><p>Restored secret content</p></ProtectedLayout>);

    // Initially checking session loading screen
    expect(screen.getByLabelText('Checking session')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Restored secret content')).toBeInTheDocument();
    });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('redirects to login when session restoration fails on refresh', async () => {
    mockSession.value.status = 'unknown';
    mockRefreshSession.mockResolvedValueOnce(false);

    render(<ProtectedLayout><p>Secret content</p></ProtectedLayout>);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/login?next=%2Fdashboard%2Fparticipants');
    });
    expect(screen.queryByText('Secret content')).not.toBeInTheDocument();
  });
});

