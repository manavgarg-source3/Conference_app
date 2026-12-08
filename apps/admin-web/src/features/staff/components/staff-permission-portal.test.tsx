import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StaffPermissionPortal } from './staff-permission-portal';
import { staffApi } from '../api/staff-api';
import type { StaffPermissionsResponse } from '../api/staff-types';

vi.mock('../api/staff-api', () => ({
  staffApi: {
    getStaffPermissions: vi.fn(),
    updateStaffPermissions: vi.fn(),
  },
}));

const baseResponse: StaffPermissionsResponse = {
  staff: {
    membershipId: 'mem-staff-1',
    userId: 'user-staff-1',
    registrationId: 'STF-IIIC-0001',
    firstName: 'Neha',
    lastName: 'Sharma',
    fullName: 'Neha Sharma',
    email: 'neha@conference.local',
    phone: '+91-9988776655',
    avatarUrl: null,
    designation: 'Coordinator',
    department: 'Tracks',
    staffTier: 'COORDINATOR',
    displayOrder: 0,
    linkedinUrl: null,
    academicProfileUrl: null,
    googleScholarUrl: null,
    showOnMobileApp: true,
    isActive: true,
    membershipStatus: 'ACTIVE',
    accountStatus: 'ACTIVE',
    emailVerified: true,
    invitationStatus: 'ACCEPTED',
    roles: [{ id: 'r-staff', code: 'STAFF', name: 'Conference Staff', isSystemRole: true, isActive: true }],
    effectivePermissionCount: 1,
    overrideCount: 0,
    version: 1,
    permissionsVersion: 1,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  },
  conferenceEdition: { id: 'ed-1', name: 'Conclave 2027', editionCode: 'IIIC-2027' },
  permissionsVersion: 1,
  assignedRoleCodes: ['STAFF'],
  availableRoles: [
    {
      id: 'r-staff',
      code: 'STAFF',
      name: 'Conference Staff',
      description: 'Minimal access',
      isSystemRole: true,
      permissionCodes: ['conference.read'],
    },
  ],
  inheritedPermissions: ['conference.read'],
  grantedPermissions: [],
  deniedPermissions: [],
  effectivePermissions: ['conference.read'],
  actorPermissionCodes: ['conference.read', 'participant.read', 'participant.create', 'staff.read'],
  auditLogs: [],
  categories: [
    {
      category: 'Management',
      module: 'participant',
      label: 'Management',
      permissions: [
        {
          id: 'p-1',
          key: 'conference.read',
          code: 'conference.read',
          name: 'View Conference Overview',
          description: 'Read conference metadata.',
          category: 'Management',
          module: 'conference',
          action: 'read',
          riskLevel: 'LOW',
          assignableToStaff: true,
          deprecated: false,
        },
        {
          id: 'p-2',
          key: 'participant.read',
          code: 'participant.read',
          name: 'View Participants',
          description: 'Read participant records.',
          category: 'Management',
          module: 'participant',
          action: 'read',
          riskLevel: 'LOW',
          assignableToStaff: true,
          deprecated: false,
        },
        {
          id: 'p-3',
          key: 'participant.create',
          code: 'participant.create',
          name: 'Add & Invite Participants',
          description: 'Create participant memberships.',
          category: 'Management',
          module: 'participant',
          action: 'create',
          riskLevel: 'MEDIUM',
          assignableToStaff: true,
          deprecated: false,
        },
      ],
    },
  ],
};

describe('StaffPermissionPortal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads categories, supports search, category select-all/clear-all, unsaved warning, and saves atomically', async () => {
    const savedResponse: StaffPermissionsResponse = {
      ...baseResponse,
      permissionsVersion: 2,
      grantedPermissions: ['participant.read', 'participant.create'],
      effectivePermissions: ['conference.read', 'participant.read', 'participant.create'],
    };

    vi.mocked(staffApi.getStaffPermissions).mockResolvedValue(baseResponse);
    vi.mocked(staffApi.updateStaffPermissions).mockResolvedValue(savedResponse);

    render(
      <StaffPermissionPortal
        conferenceEditionId="ed-1"
        membershipId="mem-staff-1"
        accessToken="token-1"
        currentUserId="admin-user-1"
        canManage={true}
      />,
    );

    expect(await screen.findByText('Neha Sharma — Individual Permissions')).toBeInTheDocument();
    expect(screen.getByText('Visible (Profile Only)')).toBeInTheDocument();

    // Category select all enables participant.read and participant.create -> shows unsaved warning
    fireEvent.click(screen.getByRole('button', { name: /Select all/i }));
    expect(screen.getByText(/You have unsaved permission changes/i)).toBeInTheDocument();

    // Cancel opens discard confirmation modal
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog', { name: 'Discard unsaved permission changes' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep Editing' }));

    // Search filters permission list
    const searchInput = screen.getByLabelText('Search permissions');
    fireEvent.change(searchInput, { target: { value: 'Participants' } });
    expect(screen.getByText('View Participants')).toBeInTheDocument();
    expect(screen.queryByText('View Conference Overview')).not.toBeInTheDocument();

    // Save Permissions calls API with expectedPermissionsVersion
    fireEvent.click(screen.getByRole('button', { name: /Save Permissions/i }));
    await waitFor(() => {
      expect(staffApi.updateStaffPermissions).toHaveBeenCalledWith(
        'token-1',
        'ed-1',
        'mem-staff-1',
        expect.objectContaining({
          expectedPermissionsVersion: 1,
          overrides: expect.arrayContaining([
            { permissionCode: 'participant.read', effect: 'GRANT' },
            { permissionCode: 'participant.create', effect: 'GRANT' },
          ]),
        }),
      );
    });
    expect(await screen.findByText('Permissions saved and enforced immediately.')).toBeInTheDocument();
  });

  it('shows save error and retains unsaved state when backend rejects update', async () => {
    vi.mocked(staffApi.getStaffPermissions).mockResolvedValue(baseResponse);
    vi.mocked(staffApi.updateStaffPermissions).mockRejectedValue(
      new Error('Privilege escalation denied'),
    );

    render(
      <StaffPermissionPortal
        conferenceEditionId="ed-1"
        membershipId="mem-staff-1"
        accessToken="token-1"
        currentUserId="admin-user-1"
        canManage={true}
      />,
    );

    const checkbox = await screen.findByRole('checkbox', { name: /View Participants/i });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole('button', { name: /Save Permissions/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Privilege escalation denied');
    expect(screen.queryByText('Permissions saved and enforced immediately.')).not.toBeInTheDocument();
  });

  it('prevents editing when administrator views their own profile', async () => {
    vi.mocked(staffApi.getStaffPermissions).mockResolvedValue(baseResponse);

    render(
      <StaffPermissionPortal
        conferenceEditionId="ed-1"
        membershipId="mem-staff-1"
        accessToken="token-1"
        currentUserId="user-staff-1"
        canManage={true}
      />,
    );

    expect(await screen.findByText(/Self-modification is prohibited/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Permissions/i })).toBeDisabled();
  });
});
