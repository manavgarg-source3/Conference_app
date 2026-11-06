import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PermissionMatrix } from './permission-matrix';
import type { PermissionCategory, UserAccessDetail } from '../api/access-types';

const mockCategories: PermissionCategory[] = [
  {
    module: 'participant',
    label: 'Participants',
    permissions: [
      { id: 'p-1', code: 'participant.read', description: 'View participant directory' },
      { id: 'p-2', code: 'participant.write', description: 'Create and update participants' },
    ],
  },
  {
    module: 'role',
    label: 'Roles & Access',
    permissions: [
      { id: 'p-3', code: 'role.read', description: 'View roles and permissions' },
      { id: 'p-4', code: 'role.manage', description: 'Assign roles and overrides' },
    ],
  },
];

const mockDetail: UserAccessDetail = {
  membership: {
    id: 'mem-1',
    userId: 'u-1',
    registrationId: 'REG-1001',
    membershipType: 'PARTICIPANT',
    status: 'ACTIVE',
    createdAt: '2026-11-01T10:00:00Z',
  },
  user: {
    id: 'u-1',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    status: 'ACTIVE',
  },
  edition: {
    id: 'ed-1',
    name: 'Test Edition',
    editionCode: 'ED-TEST',
    organizationId: 'org-1',
  },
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
  grantedPermissions: [],
  deniedPermissions: [],
  effectivePermissions: ['participant.read'],
  recentAuditHistory: [],
};

describe('PermissionMatrix', () => {
  it('renders permission categories and rows with initial inherited status', () => {
    render(
      <PermissionMatrix
        categories={mockCategories}
        detail={mockDetail}
        onSaveOverrides={vi.fn()}
      />
    );

    expect(screen.getByText('Participants (2)')).toBeInTheDocument();
    expect(screen.getByText('Roles & Access (2)')).toBeInTheDocument();

    expect(screen.getByText('participant.read')).toBeInTheDocument();
    expect(screen.getByText('View participant directory')).toBeInTheDocument();
    expect(screen.getByText('Inherited (Role)')).toBeInTheDocument();

    expect(screen.getByText('participant.write')).toBeInTheDocument();
    expect(screen.getByText('Role Default (Unassigned)')).toBeInTheDocument();
  });

  it('stages a direct GRANT override and enables save button', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <PermissionMatrix
        categories={mockCategories}
        detail={mockDetail}
        onSaveOverrides={onSave}
      />
    );

    // Click GRANT for participant.write (second item)
    const grantButtons = screen.getAllByRole('button', { name: /Grant/i });
    fireEvent.click(grantButtons[1]);

    // Save button should appear
    const saveButton = screen.getByRole('button', { name: /Save 1 Override Change/i });
    expect(saveButton).toBeInTheDocument();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith([
        {
          permissionCode: 'participant.write',
          effect: 'GRANT',
          reason: undefined,
        },
      ]);
    });
  });

  it('stages a direct DENY override on an inherited permission', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <PermissionMatrix
        categories={mockCategories}
        detail={mockDetail}
        onSaveOverrides={onSave}
      />
    );

    // Click DENY on participant.read (which is inherited)
    const denyButtons = screen.getAllByRole('button', { name: /Deny/i });
    fireEvent.click(denyButtons[0]);

    const saveButton = screen.getByRole('button', { name: /Save 1 Override Change/i });
    expect(saveButton).toBeInTheDocument();

    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith([
        {
          permissionCode: 'participant.read',
          effect: 'DENY',
          reason: undefined,
        },
      ]);
    });
  });

  it('allows resetting staged changes back to initial state using Discard', () => {
    render(
      <PermissionMatrix
        categories={mockCategories}
        detail={mockDetail}
        onSaveOverrides={vi.fn()}
      />
    );

    const grantButtons = screen.getAllByRole('button', { name: /Grant/i });
    fireEvent.click(grantButtons[1]);

    expect(screen.getByRole('button', { name: /Save 1 Override Change/i })).toBeInTheDocument();

    // Click Discard
    const discardButton = screen.getByRole('button', { name: /Discard/i });
    fireEvent.click(discardButton);

    expect(screen.queryByRole('button', { name: /Save 1 Override Change/i })).not.toBeInTheDocument();
  });
});
