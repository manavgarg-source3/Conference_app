import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from './shell';
import type { SessionContextValue } from '@/components/providers/session-provider';

const { pathname, mockReplace, mockLogout, mockSession } = vi.hoisted(() => {
  const replace = vi.fn();
  const logout = vi.fn();
  const path = { value: '/dashboard' };
  const session = {
    value: {
      status: 'unauthenticated' as const,
      accessToken: null,
      user: null,
      session: null,
      memberships: [],
      activeConference: null,
      activeRoles: [],
      permissions: new Set<string>(),
      hasPermission: () => false,
      setActiveConference: () => {},
      login: async () => false,
      refreshSession: async () => false,
      logout,
    } as SessionContextValue,
  };
  return { pathname: path, mockReplace: replace, mockLogout: logout, mockSession: session };
});

vi.mock('next/navigation', () => ({
  usePathname: () => pathname.value,
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: () => mockSession.value,
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

beforeEach(() => {
  pathname.value = '/dashboard';
  mockReplace.mockReset();
  mockLogout.mockReset();
  mockSession.value = {
    status: 'unauthenticated',
    accessToken: null,
    user: null,
    session: null,
    memberships: [],
    activeConference: null,
    activeRoles: [],
    permissions: new Set<string>([
      'participant.read', 'speaker.read', 'agenda.read',
      'announcement.read', 'attendance.event.read', 'transport.read',
      'conference.read', 'volunteer.manage', 'report.read', 'settings.manage',
    ]),
    hasPermission: (perm: string) => mockSession.value.permissions.has(perm),
    setActiveConference: vi.fn(),
    login: async () => false,
    refreshSession: async () => false,
    logout: mockLogout,
  };
});

describe('application navigation', () => {
  it('renders accessible navigation entries and marks the active route', () => {
    render(<AppShell><p>Page content</p></AppShell>);
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Participants' })).toHaveAttribute('href', '/dashboard/participants');
    expect(screen.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Page content')).toBeInTheDocument();
  });

  it('marks nested routes active and keeps the parent module in the breadcrumb', () => {
    pathname.value = '/dashboard/participants/member-1';
    render(<AppShell><p>Participant details</p></AppShell>);
    expect(screen.getByRole('link', { name: 'Participants' })).toHaveAttribute('aria-current', 'page');
    expect(document.querySelector('.breadcrumbs strong')).toHaveTextContent('Participants');
  });

  it('shows Settings for role or audit administrators using the active membership permissions', () => {
    mockSession.value.permissions = new Set(['role.manage']);
    render(<AppShell><p>Settings</p></AppShell>);
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/dashboard/settings');
    expect(screen.queryByRole('link', { name: 'Reports' })).not.toBeInTheDocument();
  });

  it('offers only the user memberships in the edition selector and switches by edition id', () => {
    const switchEdition = vi.fn();
    mockSession.value.memberships = [
      { conference: { id: 'edition-a', name: 'Conference A', editionCode: 'ED-A' } },
      { conference: { id: 'edition-b', name: 'Conference B', editionCode: 'ED-B' } },
    ] as SessionContextValue['memberships'];
    mockSession.value.activeConference = { id: 'edition-a', name: 'Conference A', editionCode: 'ED-A' };
    mockSession.value.setActiveConference = switchEdition;
    render(<AppShell><p>Page content</p></AppShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Select conference edition' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /ED-B.*Conference B/ }));
    expect(switchEdition).toHaveBeenCalledWith('edition-b');
  });

  it('shows announcement management only to members with admin access', () => {
    const { rerender } = render(<AppShell><p>Page content</p></AppShell>);
    expect(screen.queryByRole('link', { name: 'Announcements' })).not.toBeInTheDocument();
    mockSession.value.permissions.add('announcement.admin.read');
    rerender(<AppShell><p>Page content</p></AppShell>);
    expect(screen.getByRole('link', { name: 'Announcements' })).toHaveAttribute('href', '/dashboard/announcements');
  });

  it('shows previously implemented management areas when their edition grants are present', () => {
    const { rerender } = render(<AppShell><p>Page content</p></AppShell>);
    for (const permission of ['venue.read', 'building.read', 'room.read', 'facility.read', 'programme.manage', 'speaker.read', 'attendance.event.read']) {
      mockSession.value.permissions.add(permission);
    }
    rerender(<AppShell><p>Page content</p></AppShell>);
    for (const label of ['Venues', 'Programme', 'Speakers', 'Attendance']) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument();
    }
  });

  it('supports desktop collapse and mobile drawer controls', () => {
    render(<AppShell><p>Content</p></AppShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(document.querySelector('.app-shell')).toHaveClass('app-shell--collapsed');
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
    expect(document.querySelector('.sidebar')).toHaveClass('sidebar--open');
    fireEvent.click(screen.getByRole('button', { name: 'Close navigation' }));
    expect(document.querySelector('.sidebar')).not.toHaveClass('sidebar--open');
  });

  it('shows neutral account and logout placeholders without implying an authenticated profile', () => {
    mockSession.value.user = null;
    render(<AppShell><p>Content</p></AppShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(screen.getByText('Account details are not connected yet.')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toBeDisabled();
  });

  it('shows authenticated user profile and allows clicking logout', async () => {
    mockSession.value = {
      ...mockSession.value,
      status: 'authenticated',
      user: {
        id: 'user-1',
        name: 'Conference Admin',
        email: 'admin@conference.org',
        status: 'ACTIVE',
        emailVerified: true,
      },
      activeConference: {
        id: 'conf-1',
        name: 'Annual Conclave 2027',
        editionCode: 'AC-2027',
      },
    };

    render(<AppShell><p>Content</p></AppShell>);
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    expect(screen.getAllByText('Conference Admin').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('admin@conference.org')).toBeInTheDocument();

    const logoutBtn = screen.getByRole('menuitem', { name: 'Log out' });
    expect(logoutBtn).not.toBeDisabled();
    fireEvent.click(logoutBtn);
    expect(mockLogout).toHaveBeenCalledTimes(1);
  });

  it('hides unauthorized navigation items based on missing permissions', () => {
    mockSession.value.permissions = new Set<string>(['agenda.read', 'speaker.read']);
    render(<AppShell><p>Content</p></AppShell>);

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Programme' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Speakers' })).toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Participants' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument();
  });
});
