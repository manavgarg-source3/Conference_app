import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import {
  AuthProvider,
  isMembershipStaffEligible,
} from '../../src/features/auth/AuthContext';
import { PermissionProvider } from '../../src/features/auth/PermissionContext';
import { authApi } from '../../src/api/auth.api';
import { adminStaffApi } from '../../src/api/admin-staff.api';
import { secureStorage } from '../../src/services/secure-storage.service';
import { StaffDirectoryScreen } from '../../src/screens/admin/StaffDirectoryScreen';
import { StaffDetailScreen } from '../../src/screens/admin/StaffDetailScreen';
import { StaffFormScreen } from '../../src/screens/admin/StaffFormScreen';
import { StaffPermissionsPortalScreen } from '../../src/screens/admin/StaffPermissionsPortalScreen';
import { getAuthorizedStaffNavigationGroups } from '../../src/navigation/staff-navigation';
import { validateStaffForm } from '../../src/features/staff/staff-validation';
import { AppThemeProvider } from '../../src/theme';
import type { ConferenceMembership } from '../../src/types/conference';
import type { EffectivePermissionsResponse } from '../../src/types/permissions';
import type {
  StaffDetailResponse,
  StaffDirectoryItem,
  StaffListResponse,
  StaffPermissionsResponse,
} from '../../src/types/staff';

jest.mock('../../src/api/auth.api');
jest.mock('../../src/api/admin-staff.api');
jest.mock('../../src/services/secure-storage.service');
jest.mock('../../src/features/notifications/notification.service', () => ({
  NotificationService: {
    initialize: jest.fn().mockResolvedValue(undefined),
    cleanupOnLogout: jest.fn().mockResolvedValue(undefined),
  },
}));

const mockNavigate = jest.fn();
const mockReplace = jest.fn();
const mockGoBack = jest.fn();
let mockRouteParams: Record<string, unknown> = { conferenceEditionId: 'ed-1' };

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => ({
      navigate: mockNavigate,
      replace: mockReplace,
      goBack: mockGoBack,
    }),
    useRoute: () => ({
      params: mockRouteParams,
    }),
  };
});

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;
const mockedStaffApi = adminStaffApi as jest.Mocked<typeof adminStaffApi>;
const mockedSecureStorage = secureStorage as jest.Mocked<typeof secureStorage>;

const mockSession = {
  id: 'sess-1',
  createdAt: '2026-12-01T00:00:00.000Z',
  lastUsedAt: '2026-12-02T00:00:00.000Z',
  expiresAt: '2026-12-31T00:00:00.000Z',
};

const makeStaffMembership = (
  permissionCodes: string[],
  overrides: Partial<ConferenceMembership> = {}
): ConferenceMembership => ({
  id: 'mem-actor-1',
  conferenceEditionId: 'ed-1',
  registrationId: 'STAFF-001',
  membershipType: 'STAFF',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'IIIC 2027',
    editionCode: 'IIIC2027',
    startDate: '2027-01-10T00:00:00.000Z',
    endDate: '2027-01-12T00:00:00.000Z',
    timezone: 'Asia/Kolkata',
    status: 'ACTIVE',
  },
  roles: [{ code: 'ADMIN', name: 'Conference Admin' }],
  permissionCodes,
  permissionsVersion: 2,
  isStaff: true,
  staffProfile: {
    firstName: 'Mohit',
    lastName: 'Garg',
    designation: 'Director',
    department: 'Management',
    staffTier: 'DIRECTOR',
    showOnMobileApp: true,
    isActive: true,
  },
  ...overrides,
});

const makeEffectivePerms = (
  permissionCodes: string[],
  overrides: Partial<EffectivePermissionsResponse> = {}
): EffectivePermissionsResponse => ({
  userId: 'user-actor-1',
  conferenceEditionId: 'ed-1',
  membershipId: 'mem-actor-1',
  registrationId: 'STAFF-001',
  organizationId: 'org-1',
  membershipType: 'STAFF',
  isStaff: true,
  roles: [{ code: 'ADMIN', name: 'Conference Admin' }],
  permissionCodes,
  permissionsMetadata: [],
  permissionsVersion: 2,
  evaluatedAt: '2026-12-02T00:00:00.000Z',
  staffProfile: {
    firstName: 'Mohit',
    lastName: 'Garg',
    designation: 'Director',
    department: 'Management',
    staffTier: 'DIRECTOR',
    showOnMobileApp: true,
    isActive: true,
  },
  ...overrides,
});

const sampleStaffOne: StaffDirectoryItem = {
  membershipId: 'mem-staff-2',
  userId: 'user-staff-2',
  registrationId: 'STAFF-002',
  firstName: 'Ananya',
  lastName: 'Sharma',
  fullName: 'Ananya Sharma',
  email: 'ananya@conf.org',
  phone: '+919999999999',
  avatarUrl: null,
  designation: 'Track Chair',
  department: 'Scientific',
  staffTier: 'MANAGER',
  displayOrder: 0,
  linkedinUrl: 'https://linkedin.com/in/ananya',
  academicProfileUrl: null,
  googleScholarUrl: null,
  showOnMobileApp: true,
  isActive: true,
  membershipStatus: 'ACTIVE',
  accountStatus: 'ACTIVE',
  emailVerified: true,
  invitationStatus: 'ACCEPTED',
  roles: [{ id: 'r-staff', code: 'STAFF', name: 'Staff Member', isSystemRole: true, isActive: true }],
  effectivePermissionCount: 3,
  overrideCount: 1,
  version: 4,
  permissionsVersion: 3,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-02T11:00:00.000Z',
};

const sampleStaffTwo: StaffDirectoryItem = {
  ...sampleStaffOne,
  membershipId: 'mem-staff-3',
  userId: 'user-staff-3',
  registrationId: 'STAFF-003',
  firstName: 'Rohan',
  lastName: 'Verma',
  fullName: 'Rohan Verma',
  email: 'rohan@conf.org',
  designation: 'Registration Lead',
  department: 'Operations',
  staffTier: 'COORDINATOR',
  displayOrder: 1,
  showOnMobileApp: false,
  isActive: false,
  membershipStatus: 'SUSPENDED',
};

const sampleListResponse: StaffListResponse = {
  items: [sampleStaffOne, sampleStaffTwo],
  pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
  summary: {
    total: 2,
    active: 1,
    pending: 0,
    inactive: 1,
    visibleOnMobileApp: 1,
    departments: ['Scientific', 'Operations'],
    roles: [
      { code: 'ADMIN', name: 'Conference Admin' },
      { code: 'STAFF', name: 'Staff Member' },
    ],
  },
};

const sampleDetailResponse: StaffDetailResponse = {
  staff: sampleStaffOne,
  auditLogs: [
    {
      id: 'log-1',
      action: 'STAFF_PROFILE_UPDATED',
      metadata: { fields: ['designation'] },
      createdAt: '2026-12-02T11:00:00.000Z',
      actorUser: { id: 'user-actor-1', name: 'Mohit Garg', email: 'mohit@conf.org' },
    },
  ],
};

const samplePermissionsResponse: StaffPermissionsResponse = {
  staff: sampleStaffOne,
  conferenceEdition: { id: 'ed-1', name: 'IIIC 2027', editionCode: 'IIIC2027' },
  permissionsVersion: 3,
  assignedRoleCodes: ['STAFF'],
  availableRoles: [
    {
      id: 'r-staff',
      code: 'STAFF',
      name: 'Staff Member',
      description: 'Default operational staff',
      isSystemRole: true,
      permissionCodes: ['staff.read', 'speaker.read'],
    },
    {
      id: 'r-admin',
      code: 'ADMIN',
      name: 'Conference Admin',
      description: 'Full staff management access',
      isSystemRole: true,
      permissionCodes: ['staff.read', 'staff.create', 'speaker.read'],
    },
  ],
  inheritedPermissions: ['staff.read', 'speaker.read'],
  grantedPermissions: ['speaker.create'],
  deniedPermissions: [],
  effectivePermissions: ['staff.read', 'speaker.read', 'speaker.create'],
  categories: [
    {
      category: 'staff_management',
      module: 'staff',
      label: 'Staff Management',
      permissions: [
        {
          id: 'p-1',
          key: 'staff.read',
          code: 'staff.read',
          name: 'View Staff Directory',
          description: 'Read staff profiles and roles',
          category: 'staff_management',
          module: 'staff',
          action: 'read',
          riskLevel: 'LOW',
          assignableToStaff: true,
          deprecated: false,
        },
        {
          id: 'p-2',
          key: 'staff.create',
          code: 'staff.create',
          name: 'Create Staff',
          description: 'Invite and onboard staff members',
          category: 'staff_management',
          module: 'staff',
          action: 'create',
          riskLevel: 'HIGH',
          assignableToStaff: true,
          deprecated: false,
        },
        {
          id: 'p-3',
          key: 'staff.delete',
          code: 'staff.delete',
          name: 'Delete Staff',
          description: 'Remove staff members permanently',
          category: 'staff_management',
          module: 'staff',
          action: 'delete',
          riskLevel: 'CRITICAL',
          assignableToStaff: true,
          deprecated: false,
        },
      ],
    },
    {
      category: 'speaker_management',
      module: 'speakers',
      label: 'Speaker Management',
      permissions: [
        {
          id: 'p-4',
          key: 'speaker.read',
          code: 'speaker.read',
          name: 'View Speakers',
          description: 'View conference speakers',
          category: 'speaker_management',
          module: 'speakers',
          action: 'read',
          riskLevel: 'LOW',
          assignableToStaff: true,
          deprecated: false,
        },
        {
          id: 'p-5',
          key: 'speaker.create',
          code: 'speaker.create',
          name: 'Create Speakers',
          description: 'Create new speaker records',
          category: 'speaker_management',
          module: 'speakers',
          action: 'create',
          riskLevel: 'MEDIUM',
          assignableToStaff: true,
          deprecated: false,
        },
      ],
    },
    {
      category: 'legacy_volunteer',
      module: 'volunteer',
      label: 'Volunteer Legacy',
      permissions: [
        {
          id: 'p-vol',
          key: 'volunteer.manage',
          code: 'volunteer.manage',
          name: 'Manage Volunteers',
          description: 'Hidden legacy volunteer permission',
          category: 'legacy_volunteer',
          module: 'volunteer',
          action: 'manage',
          riskLevel: 'LOW',
          assignableToStaff: true,
          deprecated: false,
        },
      ],
    },
    {
      category: 'legacy_transport',
      module: 'transport',
      label: 'Transporter Legacy',
      permissions: [
        {
          id: 'p-tr',
          key: 'transport.assign',
          code: 'transport.assign',
          name: 'Assign Transporters',
          description: 'Hidden legacy transport permission',
          category: 'legacy_transport',
          module: 'transport',
          action: 'assign',
          riskLevel: 'LOW',
          assignableToStaff: true,
          deprecated: false,
        },
      ],
    },
  ],
  actorPermissionCodes: ['staff.read', 'staff.create', 'speaker.read', 'speaker.create'],
  auditLogs: [
    {
      id: 'alog-1',
      action: 'STAFF_PERMISSIONS_UPDATED',
      metadata: { grants: 1 },
      createdAt: '2026-12-02T12:00:00.000Z',
      actorUser: { id: 'user-actor-1', name: 'Mohit Garg', email: 'mohit@conf.org' },
    },
  ],
};

const flushMicrotasks = async () => {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
    });
  }
};

const extractAllText = (tree: ReactTestRenderer.ReactTestRenderer): string =>
  tree.root
    .findAllByType('Text' as React.ElementType)
    .map((node) => node.props.children)
    .flat()
    .filter((v) => typeof v === 'string' || typeof v === 'number')
    .join(' ');

describe('Mobile Staff Management', () => {
  let queryClient: QueryClient;
  let mountedTrees: ReactTestRenderer.ReactTestRenderer[] = [];
  let alertSpy: jest.SpyInstance;

  beforeEach(async () => {
    jest.clearAllMocks();
    mountedTrees = [];
    mockRouteParams = { conferenceEditionId: 'ed-1' };
    await AsyncStorage.clear();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });
    mockedSecureStorage.getTokens.mockResolvedValue({
      accessToken: 'token-1',
      refreshToken: 'refresh-1',
    });
    mockedSecureStorage.clearTokens.mockResolvedValue(undefined);
    mockedAuthApi.logout.mockResolvedValue(undefined);
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(jest.fn());
  });

  afterEach(async () => {
    alertSpy.mockRestore();
    for (const tree of mountedTrees) {
      await act(async () => {
        tree.unmount();
      });
    }
    queryClient.clear();
  });

  const setupAuthSession = (
    permissions: string[],
    options: { userId?: string; isActive?: boolean } = {}
  ) => {
    const membership = makeStaffMembership(permissions, {
      staffProfile: {
        firstName: 'Mohit',
        lastName: 'Garg',
        designation: 'Director',
        department: 'Management',
        staffTier: 'DIRECTOR',
        showOnMobileApp: true,
        isActive: options.isActive ?? true,
      },
    });
    const effective = makeEffectivePerms(permissions, {
      userId: options.userId ?? 'user-actor-1',
      staffProfile: {
        firstName: 'Mohit',
        lastName: 'Garg',
        designation: 'Director',
        department: 'Management',
        staffTier: 'DIRECTOR',
        showOnMobileApp: true,
        isActive: options.isActive ?? true,
      },
    });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: options.userId ?? 'user-actor-1',
        email: 'mohit@conf.org',
        name: 'Mohit Garg',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [membership],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(effective);
  };

  const renderWithProviders = async (element: React.ReactElement) => {
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <AppThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <PermissionProvider>{element}</PermissionProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppThemeProvider>
      );
    });
    mountedTrees.push(tree);
    await flushMicrotasks();
    return tree;
  };

  describe('Permissions, Eligibility & Validation', () => {
    it('shows Staff Members module in Management group only when staff.read is present', () => {
      const withAccess = getAuthorizedStaffNavigationGroups((codes) =>
        codes.includes('staff.read')
      );
      const mgmt = withAccess.find((g) => g.category === 'Management');
      expect(mgmt?.items.map((i) => i.routeName)).toContain('StaffDirectory');

      const withoutAccess = getAuthorizedStaffNavigationGroups((codes) =>
        codes.includes('speaker.read')
      );
      const mgmtNoStaff = withoutAccess.find((g) => g.category === 'Management');
      expect(mgmtNoStaff?.items.map((i) => i.routeName)).not.toContain('StaffDirectory');
    });

    it('treats showOnMobileApp without operational permissions as participant-only', () => {
      const participantMembership = makeStaffMembership([], {
        membershipType: 'DELEGATE',
        isStaff: false,
        staffProfile: {
          firstName: 'Public',
          lastName: 'Listing',
          designation: null,
          department: null,
          staffTier: 'SUPPORT',
          showOnMobileApp: true,
          isActive: true,
        },
      });
      expect(isMembershipStaffEligible(participantMembership, null)).toBe(false);

      const granularStaffMembership = makeStaffMembership(['staff.create'], {
        membershipType: 'STAFF',
      });
      expect(isMembershipStaffEligible(granularStaffMembership, null)).toBe(true);
    });

    it('validates staff form required fields, 12-char password mode, and URLs', () => {
      const errors = validateStaffForm(
        {
          firstName: '',
          lastName: '',
          email: 'bad-email',
          registrationId: '!',
          phone: '',
          accountSetupMode: 'PASSWORD',
          password: 'short',
          designation: '',
          department: '',
          staffTier: 'COORDINATOR',
          roleCode: 'STAFF',
          displayOrder: '-1',
          linkedinUrl: 'ftp://invalid.com',
          academicProfileUrl: '',
          googleScholarUrl: '',
          showOnMobileApp: true,
        },
        { mode: 'create' }
      );

      expect(errors.firstName).toBeDefined();
      expect(errors.email).toBeDefined();
      expect(errors.registrationId).toBeDefined();
      expect(errors.password).toContain('12 characters');
      expect(errors.displayOrder).toBeDefined();
      expect(errors.linkedinUrl).toContain('http:// or https://');
    });
  });

  describe('StaffDirectoryScreen', () => {
    it('blocks directory access when staff.read permission is missing', async () => {
      setupAuthSession(['speaker.read']);
      const tree = await renderWithProviders(<StaffDirectoryScreen />);
      expect(extractAllText(tree)).toContain('Access Restricted');
      expect(mockedStaffApi.listStaff).not.toHaveBeenCalled();
    });

    it('renders KPI summary, directory visibility badges, and triggers search & filters', async () => {
      setupAuthSession(['staff.read', 'staff.create', 'staff.update']);
      mockedStaffApi.listStaff.mockResolvedValue(sampleListResponse);
      mockedStaffApi.reorderStaff.mockResolvedValue({ updatedCount: 2 });

      const tree = await renderWithProviders(<StaffDirectoryScreen />);
      const text = extractAllText(tree);
      expect(text).toContain('Ananya Sharma');
      expect(text).toContain('Rohan Verma');
      expect(text).toContain('Directory: Visible on App');
      expect(text).toContain('Directory: Hidden on App');
      expect(text).toContain('+ Add');

      const searchInput = tree.root.findByProps({ testID: 'staff-search-input' });
      const searchSubmit = tree.root.findByProps({ testID: 'staff-search-submit' });
      await act(async () => {
        searchInput.props.onChangeText('ananya');
      });
      await act(async () => {
        searchSubmit.props.onPress();
      });
      await flushMicrotasks();

      expect(mockedStaffApi.listStaff).toHaveBeenLastCalledWith(
        'ed-1',
        expect.objectContaining({ search: 'ananya', page: 1 })
      );

      const moveDownBtn = tree.root.findByProps({
        testID: `staff-move-down-${sampleStaffOne.membershipId}`,
      });
      await act(async () => {
        moveDownBtn.props.onPress();
      });
      await flushMicrotasks();

      expect(mockedStaffApi.reorderStaff).toHaveBeenCalledWith('ed-1', [
        { membershipId: sampleStaffOne.membershipId, displayOrder: 1 },
        { membershipId: sampleStaffTwo.membershipId, displayOrder: 0 },
      ]);
    });

    it('hides + Add and reorder controls for read-only staff.read users', async () => {
      setupAuthSession(['staff.read']);
      mockedStaffApi.listStaff.mockResolvedValue(sampleListResponse);

      const tree = await renderWithProviders(<StaffDirectoryScreen />);
      expect(extractAllText(tree)).not.toContain('+ Add');
      expect(
        tree.root.findAllByProps({
          testID: `staff-move-down-${sampleStaffOne.membershipId}`,
        })
      ).toHaveLength(0);
    });

    it('refreshes permissions on 403 without logging user out', async () => {
      setupAuthSession(['staff.read']);
      mockedStaffApi.listStaff.mockRejectedValue({
        response: { status: 403, data: { error: { message: 'Staff permission denied' } } },
      });

      const tree = await renderWithProviders(<StaffDirectoryScreen />);
      expect(extractAllText(tree)).toContain('Access Denied');
      expect(mockedAuthApi.getEffectivePermissions).toHaveBeenCalledTimes(2);
      expect(mockedAuthApi.logout).not.toHaveBeenCalled();
      expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();
    });
  });

  describe('StaffDetailScreen', () => {
    it('deactivates staff member with required reason and opens confirmation modal', async () => {
      setupAuthSession([
        'staff.read',
        'staff.update',
        'staff.status.manage',
        'staff.delete',
        'staff.permissions.manage',
      ]);
      mockRouteParams = { conferenceEditionId: 'ed-1', membershipId: sampleStaffOne.membershipId };
      mockedStaffApi.getStaffDetail.mockResolvedValue(sampleDetailResponse);
      mockedStaffApi.updateStaffStatus.mockResolvedValue({
        staff: { ...sampleStaffOne, isActive: false },
      });
      mockedStaffApi.deleteStaff.mockResolvedValue({
        deleted: true,
        membershipId: sampleStaffOne.membershipId,
      });

      const tree = await renderWithProviders(<StaffDetailScreen />);
      expect(extractAllText(tree)).toContain('Ananya Sharma');
      expect(extractAllText(tree)).toContain('STAFF_PROFILE_UPDATED');

      const statusBtn = tree.root.findByProps({ testID: 'staff-detail-status-btn' });
      await act(async () => {
        statusBtn.props.onPress();
      });

      const confirmStatusBtn = tree.root.findByProps({ testID: 'staff-status-confirm-btn' });
      await act(async () => {
        confirmStatusBtn.props.onPress();
      });
      expect(extractAllText(tree)).toContain('at least 2 characters');

      const reasonInput = tree.root.findByProps({ testID: 'staff-status-reason-input' });
      await act(async () => {
        reasonInput.props.onChangeText('Role completed');
      });
      await act(async () => {
        confirmStatusBtn.props.onPress();
      });
      await flushMicrotasks();

      expect(mockedStaffApi.updateStaffStatus).toHaveBeenCalledWith('ed-1', sampleStaffOne.membershipId, {
        isActive: false,
        reason: 'Role completed',
        expectedVersion: sampleStaffOne.version,
      });

      const deleteBtn = tree.root.findByProps({ testID: 'staff-detail-delete-btn' });
      await act(async () => {
        deleteBtn.props.onPress();
      });
      const confirmDeleteBtn = tree.root.findByProps({ testID: 'staff-delete-confirm-btn' });
      await act(async () => {
        confirmDeleteBtn.props.onPress();
      });
      await flushMicrotasks();

      expect(mockedStaffApi.deleteStaff).toHaveBeenCalledWith(
        'ed-1',
        sampleStaffOne.membershipId,
        undefined
      );
      expect(mockGoBack).toHaveBeenCalled();
    });

    it('disables status and delete controls on own account', async () => {
      setupAuthSession(['staff.read', 'staff.status.manage', 'staff.delete'], {
        userId: sampleStaffOne.userId,
      });
      mockRouteParams = { conferenceEditionId: 'ed-1', membershipId: sampleStaffOne.membershipId };
      mockedStaffApi.getStaffDetail.mockResolvedValue(sampleDetailResponse);

      const tree = await renderWithProviders(<StaffDetailScreen />);
      expect(extractAllText(tree)).toContain('blocked for security');
      expect(
        tree.root.findByProps({ testID: 'staff-detail-status-btn' }).props.disabled
      ).toBe(true);
      expect(
        tree.root.findByProps({ testID: 'staff-detail-delete-btn' }).props.disabled
      ).toBe(true);
    });
  });

  describe('StaffFormScreen', () => {
    it('creates staff member in INVITATION mode with prefilled registrationId and handles 409 error on edit', async () => {
      setupAuthSession(['staff.read', 'staff.create', 'staff.update']);
      mockRouteParams = {
        conferenceEditionId: 'ed-1',
        mode: 'create',
        availableRoles: sampleListResponse.summary.roles,
      };
      mockedStaffApi.previewNextRegistrationId.mockResolvedValue({
        previewRegistrationId: 'STAFF-009',
      });
      mockedStaffApi.createStaff.mockResolvedValue({
        staff: sampleStaffOne,
        invitationDeliveryStatus: 'SENT',
      });

      const tree = await renderWithProviders(<StaffFormScreen />);
      expect(
        tree.root.findByProps({ testID: 'staff-registration-id-input' }).props.value
      ).toBe('STAFF-009');

      await act(async () => {
        tree.root.findByProps({ testID: 'staff-first-name-input' }).props.onChangeText('Meera');
        tree.root.findByProps({ testID: 'staff-email-input' }).props.onChangeText('meera@conf.org');
        tree.root.findByProps({ testID: 'staff-tier-DIRECTOR' }).props.onPress();
        tree.root.findByProps({ testID: 'staff-show-on-app-switch' }).props.onValueChange(false);
      });

      await act(async () => {
        tree.root.findByProps({ testID: 'staff-form-submit-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedStaffApi.createStaff).toHaveBeenCalledWith(
        'ed-1',
        expect.objectContaining({
          firstName: 'Meera',
          email: 'meera@conf.org',
          registrationId: 'STAFF-009',
          accountSetupMode: 'INVITATION',
          staffTier: 'DIRECTOR',
          showOnMobileApp: false,
        })
      );

      // Edit mode with concurrent modification error (409)
      mockRouteParams = {
        conferenceEditionId: 'ed-1',
        mode: 'edit',
        membershipId: sampleStaffOne.membershipId,
      };
      mockedStaffApi.getStaffDetail.mockResolvedValue(sampleDetailResponse);
      mockedStaffApi.updateStaff.mockRejectedValue({
        response: {
          status: 409,
          data: {
            error: {
              code: 'CONCURRENT_MODIFICATION',
              message: 'Updated by another administrator',
            },
          },
        },
      });

      const editTree = await renderWithProviders(<StaffFormScreen />);
      await act(async () => {
        editTree.root
          .findByProps({ testID: 'staff-designation-input' })
          .props.onChangeText('Program Lead');
      });
      await act(async () => {
        editTree.root.findByProps({ testID: 'staff-form-submit-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedStaffApi.updateStaff).toHaveBeenCalledWith(
        'ed-1',
        sampleStaffOne.membershipId,
        expect.objectContaining({
          designation: 'Program Lead',
          expectedVersion: sampleStaffOne.version,
        })
      );
      expect(
        editTree.root.findByProps({ testID: 'staff-form-banner-error' }).props.children
      ).toContain('Updated by another administrator');
    });
  });

  describe('StaffPermissionsPortalScreen', () => {
    it('hides volunteer.* and transport.* permissions, locks unheld actor permissions, computes GRANT/DENY diff, and refreshes AuthContext permissions', async () => {
      setupAuthSession(['staff.read', 'staff.permissions.manage', 'role.manage']);
      mockRouteParams = {
        conferenceEditionId: 'ed-1',
        membershipId: sampleStaffOne.membershipId,
      };
      mockedStaffApi.getStaffPermissions.mockResolvedValue(samplePermissionsResponse);
      mockedStaffApi.updateStaffPermissions.mockResolvedValue({
        ...samplePermissionsResponse,
        permissionsVersion: 4,
      });

      const tree = await renderWithProviders(<StaffPermissionsPortalScreen />);
      const text = extractAllText(tree);

      // Legacy volunteer/transport modules hidden just like Admin Web
      expect(text).not.toContain('volunteer.manage');
      expect(text).not.toContain('transport.assign');

      // Visible permissions render with inheritance/override badges
      expect(text).toContain('staff.read');
      expect(text).toContain('Inherited');
      expect(text).toContain('speaker.create');
      expect(text).toContain('GRANT Override');
      expect(text).toContain('staff.delete');
      expect(text).toContain('Locked (Not Held)');

      // Toggle speaker.read off (creates DENY override) and staff.create on (creates GRANT override)
      await act(async () => {
        tree.root.findByProps({ testID: 'perm-toggle-speaker.read' }).props.onPress();
        tree.root.findByProps({ testID: 'perm-toggle-staff.create' }).props.onPress();
      });

      const saveBtn = tree.root.findByProps({ testID: 'permissions-save-btn' });
      await act(async () => {
        saveBtn.props.onPress();
      });

      await act(async () => {
        tree.root
          .findByProps({ testID: 'permissions-reason-input' })
          .props.onChangeText('Updated committee duties');
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'permissions-confirm-save-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedStaffApi.updateStaffPermissions).toHaveBeenCalledWith(
        'ed-1',
        sampleStaffOne.membershipId,
        {
          roleCodes: ['STAFF'],
          overrides: [
            { permissionCode: 'staff.create', effect: 'GRANT' },
            { permissionCode: 'speaker.read', effect: 'DENY' },
          ],
          reason: 'Updated committee duties',
          expectedPermissionsVersion: 3,
        }
      );
      // AuthContext permissions refreshed after save
      expect(mockedAuthApi.getEffectivePermissions.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    it('blocks self permission modification cleanly and surfaces 403 privilege escalation errors without logout', async () => {
      setupAuthSession(['staff.read', 'staff.permissions.manage'], {
        userId: sampleStaffOne.userId,
      });
      mockRouteParams = {
        conferenceEditionId: 'ed-1',
        membershipId: sampleStaffOne.membershipId,
      };
      mockedStaffApi.getStaffPermissions.mockResolvedValue(samplePermissionsResponse);

      const selfTree = await renderWithProviders(<StaffPermissionsPortalScreen />);
      expect(extractAllText(selfTree)).toContain('Self-Modification Locked');
      expect(selfTree.root.findAllByProps({ testID: 'permissions-save-btn' })).toHaveLength(0);

      // Now test backend 403 PRIVILEGE_ESCALATION_DENIED on save
      setupAuthSession(['staff.read', 'staff.permissions.manage']);
      mockedStaffApi.updateStaffPermissions.mockRejectedValue({
        response: {
          status: 403,
          data: {
            error: {
              code: 'PRIVILEGE_ESCALATION_DENIED',
              message: 'Cannot grant permissions you do not hold',
            },
          },
        },
      });

      const otherTree = await renderWithProviders(<StaffPermissionsPortalScreen />);
      await act(async () => {
        otherTree.root.findByProps({ testID: 'perm-toggle-staff.create' }).props.onPress();
      });
      await act(async () => {
        otherTree.root.findByProps({ testID: 'permissions-save-btn' }).props.onPress();
      });
      await act(async () => {
        otherTree.root.findByProps({ testID: 'permissions-confirm-save-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(
        otherTree.root.findByProps({ testID: 'permissions-banner-error' }).props.children
      ).toContain('Cannot grant permissions you do not hold');
      expect(mockedAuthApi.logout).not.toHaveBeenCalled();
      expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();
    });
  });
});
