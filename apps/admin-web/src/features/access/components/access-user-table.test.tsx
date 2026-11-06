import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AccessUserTable } from './access-user-table';
import type { AccessUserListItem } from '../api/access-types';

const mockUsers: AccessUserListItem[] = [
  {
    id: 'mem-1',
    userId: 'u-1',
    registrationId: 'REG-1001',
    membershipType: 'PARTICIPANT',
    status: 'ACTIVE',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    phone: null,
    joinedAt: '2026-11-01T10:00:00Z',
    roles: [
      { id: 'r-1', code: 'ATTENDEE', name: 'Attendee' },
      { id: 'r-2', code: 'SPEAKER', name: 'Speaker' },
    ],
    effectivePermissionCount: 8,
    overrideCount: 1,
  },
  {
    id: 'mem-2',
    userId: 'u-2',
    registrationId: 'REG-1002',
    membershipType: 'ORGANIZER',
    status: 'SUSPENDED',
    name: 'Bob Smith',
    email: 'bob@example.com',
    phone: null,
    joinedAt: '2026-11-02T10:00:00Z',
    roles: [{ id: 'r-3', code: 'ORGANIZER', name: 'Organizer' }],
    effectivePermissionCount: 25,
    overrideCount: 0,
  },
];

const mockRoles = [
  { code: 'ATTENDEE', name: 'Attendee' },
  { code: 'SPEAKER', name: 'Speaker' },
  { code: 'ORGANIZER', name: 'Organizer' },
];

describe('AccessUserTable', () => {
  it('renders user directory table with rows and stats', () => {
    render(
      <AccessUserTable
        users={mockUsers}
        search=""
        onSearchChange={vi.fn()}
        statusFilter=""
        onStatusFilterChange={vi.fn()}
        roleFilter=""
        onRoleFilterChange={vi.fn()}
        availableRoles={mockRoles}
      />
    );

    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.getByText('alice@example.com')).toBeInTheDocument();
    expect(screen.getByText('REG-1001')).toBeInTheDocument();
    expect(screen.getByText('8 perms')).toBeInTheDocument();
    expect(screen.getByText('1 override')).toBeInTheDocument();

    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
    expect(screen.getByText('SUSPENDED')).toBeInTheDocument();
    expect(screen.getByText('25 perms')).toBeInTheDocument();
  });

  it('triggers search and filter change handlers', () => {
    const onSearchChange = vi.fn();
    const onRoleFilterChange = vi.fn();
    const onStatusFilterChange = vi.fn();

    render(
      <AccessUserTable
        users={mockUsers}
        search=""
        onSearchChange={onSearchChange}
        statusFilter=""
        onStatusFilterChange={onStatusFilterChange}
        roleFilter=""
        onRoleFilterChange={onRoleFilterChange}
        availableRoles={mockRoles}
      />
    );

    const searchInput = screen.getByPlaceholderText(/Search by name, email/i);
    fireEvent.change(searchInput, { target: { value: 'Alice' } });
    expect(onSearchChange).toHaveBeenCalledWith('Alice');

    const roleSelect = screen.getByLabelText(/Filter by role/i);
    fireEvent.change(roleSelect, { target: { value: 'SPEAKER' } });
    expect(onRoleFilterChange).toHaveBeenCalledWith('SPEAKER');

    const statusSelect = screen.getByLabelText(/Filter by status/i);
    fireEvent.change(statusSelect, { target: { value: 'ACTIVE' } });
    expect(onStatusFilterChange).toHaveBeenCalledWith('ACTIVE');
  });

  it('renders loading and empty states properly', () => {
    const { rerender } = render(
      <AccessUserTable
        users={[]}
        loading={true}
        search=""
        onSearchChange={vi.fn()}
        statusFilter=""
        onStatusFilterChange={vi.fn()}
        roleFilter=""
        onRoleFilterChange={vi.fn()}
        availableRoles={mockRoles}
      />
    );

    expect(screen.getByText('Loading users and access directory...')).toBeInTheDocument();

    rerender(
      <AccessUserTable
        users={[]}
        loading={false}
        search="xyz"
        onSearchChange={vi.fn()}
        statusFilter=""
        onStatusFilterChange={vi.fn()}
        roleFilter=""
        onRoleFilterChange={vi.fn()}
        availableRoles={mockRoles}
      />
    );

    expect(screen.getByText('No users match the search criteria.')).toBeInTheDocument();
  });

  it('renders pagination controls and triggers page change', () => {
    const onPageChange = vi.fn();
    render(
      <AccessUserTable
        users={mockUsers}
        search=""
        onSearchChange={vi.fn()}
        statusFilter=""
        onStatusFilterChange={vi.fn()}
        roleFilter=""
        onRoleFilterChange={vi.fn()}
        availableRoles={mockRoles}
        pagination={{ page: 1, limit: 10, total: 25, totalPages: 3 }}
        onPageChange={onPageChange}
      />
    );

    expect(screen.getByText(/Showing page 1 of 3/i)).toBeInTheDocument();
    const nextBtn = screen.getByRole('button', { name: /Next/i });
    expect(nextBtn).toBeEnabled();
    fireEvent.click(nextBtn);
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('renders inactive role badges when a role is deactivated', () => {
    const userWithInactiveRole: AccessUserListItem[] = [
      {
        id: 'mem-3',
        userId: 'u-3',
        registrationId: 'REG-1003',
        membershipType: 'VOLUNTEER',
        status: 'ACTIVE',
        name: 'Charlie Brown',
        email: 'charlie@example.com',
        phone: null,
        joinedAt: '2026-11-03T10:00:00Z',
        roles: [{ id: 'r-4', code: 'OLD_VOLUNTEER', name: 'Old Volunteer', isActive: false }],
        effectivePermissionCount: 0,
        overrideCount: 0,
      },
    ];

    render(
      <AccessUserTable
        users={userWithInactiveRole}
        search=""
        onSearchChange={vi.fn()}
        statusFilter=""
        onStatusFilterChange={vi.fn()}
        roleFilter=""
        onRoleFilterChange={vi.fn()}
        availableRoles={mockRoles}
      />
    );

    expect(screen.getByText('Old Volunteer (Inactive)')).toBeInTheDocument();
  });
});

