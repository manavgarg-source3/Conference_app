import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import StaffManagementPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { staffApi } from '@/features/staff/api/staff-api';

vi.mock('@/components/providers/session-provider', () => ({
  useSession: vi.fn(),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: vi.fn(),
}));

vi.mock('@/features/staff/api/staff-api', () => ({
  staffApi: {
    list: vi.fn(),
    previewNextRegistrationId: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
    remove: vi.fn(),
    reorder: vi.fn(),
  },
}));

const activeConference = {
  id: 'ed-1',
  name: 'Conclave 2027',
  editionCode: 'IIIC-2027',
  startDate: '2027-01-12T00:00:00Z',
  endDate: '2027-01-14T00:00:00Z',
  status: 'ACTIVE',
  timezone: 'UTC',
};

describe('StaffManagementPage', () => {
  const notify = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useToast).mockReturnValue({ notify });
  });

  it('renders unauthorized state when user lacks staff.read permission', () => {
    vi.mocked(useSession).mockReturnValue({
      status: 'authenticated',
      accessToken: 'token-1',
      user: { id: 'u-1', name: 'Guest', email: 'g@test.local', phone: null, status: 'ACTIVE', emailVerified: true },
      session: null,
      memberships: [],
      activeConference,
      activeRoles: [],
      permissions: new Set<string>(),
      hasPermission: () => false,
      setActiveConference: vi.fn(),
      login: vi.fn(),
      refreshSession: vi.fn(),
      logout: vi.fn(),
    });

    render(<StaffManagementPage />);
    expect(screen.getByText('Permission Denied')).toBeInTheDocument();
  });

  it('loads paginated staff directory from backend, supports filters, and validates Add Staff form', async () => {
    vi.mocked(useSession).mockReturnValue({
      status: 'authenticated',
      accessToken: 'token-1',
      user: { id: 'admin-1', name: 'Admin', email: 'admin@test.local', phone: null, status: 'ACTIVE', emailVerified: true },
      session: null,
      memberships: [],
      activeConference,
      activeRoles: [],
      permissions: new Set(['staff.read', 'staff.create', 'staff.update', 'staff.permissions.manage']),
      hasPermission: (p) => ['staff.read', 'staff.create', 'staff.update', 'staff.permissions.manage'].includes(p),
      setActiveConference: vi.fn(),
      login: vi.fn(),
      refreshSession: vi.fn(),
      logout: vi.fn(),
    });

    vi.mocked(staffApi.list).mockResolvedValue({
      items: [
        {
          membershipId: 'mem-1',
          userId: 'u-staff-1',
          registrationId: 'STF-IIIC2027-0001',
          firstName: 'Dr. Kavita',
          lastName: 'Nair',
          fullName: 'Dr. Kavita Nair',
          email: 'kavita@conference.local',
          phone: '+91-9811112222',
          avatarUrl: null,
          designation: 'Chair',
          department: 'Programme',
          staffTier: 'CHAIRPERSON',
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
          roles: [{ id: 'r-1', code: 'STAFF', name: 'Conference Staff', isSystemRole: true, isActive: true }],
          effectivePermissionCount: 3,
          overrideCount: 2,
          version: 1,
          permissionsVersion: 1,
          createdAt: '2026-12-01T00:00:00Z',
          updatedAt: '2026-12-01T00:00:00Z',
        },
      ],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      summary: {
        total: 1,
        active: 1,
        pending: 0,
        inactive: 0,
        visibleOnMobileApp: 1,
        departments: ['Programme'],
        roles: [{ code: 'STAFF', name: 'Conference Staff' }],
      },
    });
    vi.mocked(staffApi.previewNextRegistrationId).mockResolvedValue({ previewRegistrationId: 'STF-IIIC2027-0002' });

    render(<StaffManagementPage />);

    expect(await screen.findByText('Dr. Kavita Nair')).toBeInTheDocument();
    expect(screen.getByText(/STF-IIIC2027-0001/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Permissions/i })).toHaveAttribute(
      'href',
      '/dashboard/staff/mem-1/permissions',
    );

    // Search triggers backend query with page=1
    fireEvent.change(screen.getByLabelText(/Search staff/i), { target: { value: 'Kavita' } });
    await waitFor(() => {
      expect(staffApi.list).toHaveBeenLastCalledWith(
        'token-1',
        'ed-1',
        expect.objectContaining({ search: 'Kavita', page: 1 }),
      );
    });

    // Open Add Staff form & verify password/invite security defaults
    fireEvent.click(screen.getByRole('button', { name: /Add Staff Member/i }));
    expect(await screen.findByRole('dialog', { name: 'Add Staff Member' })).toBeInTheDocument();
    // Never exposes any default password
    expect(screen.queryByLabelText(/Initial Password/i)).not.toBeInTheDocument();
  });
});
