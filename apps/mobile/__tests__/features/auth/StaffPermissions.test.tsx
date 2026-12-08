import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AuthProvider,
  useAuth,
  isMembershipStaffEligible,
  type AuthContextType,
} from '../../../src/features/auth/AuthContext';
import {
  PermissionProvider,
  useStaffPermissions,
  type StaffPermissionContextType,
} from '../../../src/features/auth/PermissionContext';
import { authApi } from '../../../src/api/auth.api';
import { adminAttendanceApi } from '../../../src/api/admin-attendance.api';
import { adminParticipantsApi } from '../../../src/api/admin-participants.api';
import { secureStorage } from '../../../src/services/secure-storage.service';
import { StaffAccessGuard } from '../../../src/components/StaffAccessGuard';
import { AdminDashboardScreen } from '../../../src/screens/admin/AdminDashboardScreen';
import { StaffParticipantsScreen } from '../../../src/screens/admin/StaffParticipantsScreen';
import { StaffParticipantFormScreen } from '../../../src/screens/admin/StaffParticipantFormScreen';
import { getAuthorizedStaffNavigationGroups, STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../../src/navigation/staff-navigation';
import {
  NotificationNavigationService,
  navigationRef,
} from '../../../src/features/notifications/notification-navigation.service';
import { AppThemeProvider } from '../../../src/theme';
import type { ConferenceMembership } from '../../../src/types/conference';
import type { EffectivePermissionsResponse } from '../../../src/types/permissions';
import { Text, View } from 'react-native';

jest.mock('../../../src/api/auth.api');
jest.mock('../../../src/api/admin-attendance.api');
jest.mock('../../../src/api/admin-participants.api');
jest.mock('../../../src/services/secure-storage.service');
jest.mock('../../../src/features/notifications/notification.service', () => ({
  NotificationService: {
    initialize: jest.fn().mockResolvedValue(undefined),
    cleanupOnLogout: jest.fn().mockResolvedValue(undefined),
  },
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
let mockRouteParams: Record<string, unknown> = { conferenceEditionId: 'ed-1' };

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => ({
      navigate: mockNavigate,
      goBack: mockGoBack,
    }),
    useRoute: () => ({
      params: mockRouteParams,
    }),
  };
});

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;
const mockedAttendanceApi = adminAttendanceApi as jest.Mocked<typeof adminAttendanceApi>;
const mockedParticipantsApi = adminParticipantsApi as jest.Mocked<typeof adminParticipantsApi>;
const mockedSecureStorage = secureStorage as jest.Mocked<typeof secureStorage>;

const mockSession = {
  id: 'sess-1',
  createdAt: '2026-12-01T00:00:00.000Z',
  lastUsedAt: '2026-12-02T00:00:00.000Z',
  expiresAt: '2026-12-31T00:00:00.000Z',
};

const makeMembership = (
  overrides: Partial<ConferenceMembership> = {}
): ConferenceMembership => ({
  id: 'mem-1',
  conferenceEditionId: 'ed-1',
  registrationId: 'REG-STAFF-1',
  membershipType: 'STAFF',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Global Tech Summit',
    editionCode: 'GTS-2026',
    startDate: '2026-10-10T00:00:00.000Z',
    endDate: '2026-10-12T00:00:00.000Z',
    timezone: 'UTC',
    status: 'ACTIVE',
  },
  roles: [{ code: 'STAFF', name: 'Staff Member' }],
  permissionCodes: ['attendance.scan'],
  permissionsVersion: 1,
  isStaff: true,
  staffProfile: {
    firstName: 'Asha',
    lastName: 'Verma',
    designation: 'Coordinator',
    department: 'Operations',
    staffTier: 'COORDINATOR',
    showOnMobileApp: true,
    isActive: true,
  },
  ...overrides,
});

const makeEffectivePerms = (
  overrides: Partial<EffectivePermissionsResponse> = {}
): EffectivePermissionsResponse => ({
  userId: 'user-1',
  membershipId: 'mem-1',
  registrationId: 'REG-STAFF-1',
  organizationId: 'org-1',
  conferenceEditionId: 'ed-1',
  membershipType: 'STAFF',
  isStaff: true,
  staffProfile: {
    firstName: 'Asha',
    lastName: 'Verma',
    designation: 'Coordinator',
    department: 'Operations',
    staffTier: 'COORDINATOR',
    showOnMobileApp: true,
    isActive: true,
  },
  roles: [{ code: 'STAFF', name: 'Staff Member' }],
  permissionCodes: ['attendance.scan'],
  permissionsMetadata: [
    {
      key: 'attendance.scan',
      name: 'Scan Attendance QR',
      category: 'Operations',
      module: 'Attendance',
      riskLevel: 'MEDIUM',
    },
  ],
  permissionsVersion: 1,
  evaluatedAt: '2026-12-02T00:00:00.000Z',
  ...overrides,
});

const flushMicrotasks = async () => {
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
  });
};

describe('Phase 3 Staff Permissions & Authorization Integration', () => {
  it('maps announcement routes to the backend registry permissions', () => {
    expect(STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncements).toEqual(['announcement.admin.read', 'announcement.manage']);
    expect(STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncementDetail).toEqual(['announcement.admin.read', 'announcement.manage']);
    expect(STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncementForm).toEqual(['announcement.create', 'announcement.update', 'announcement.manage']);
  });
  let queryClient: QueryClient;
  let mountedTrees: ReactTestRenderer.ReactTestRenderer[] = [];

  beforeEach(async () => {
    jest.clearAllMocks();
    mountedTrees = [];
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
  });

  afterEach(async () => {
    for (const tree of mountedTrees) {
      await act(async () => {
        tree.unmount();
      });
    }
    NotificationNavigationService.setNavigationAccessEvaluator(null);
    queryClient.clear();
  });

  it('evaluates staff eligibility strictly from backend fields and never grants via showOnMobileApp or designation', () => {
    const participantWithShowFlag = makeMembership({
      membershipType: 'PARTICIPANT',
      isStaff: false,
      permissionCodes: [],
      roles: [{ code: 'DELEGATE', name: 'Delegate' }],
      staffProfile: {
        firstName: 'Fake',
        lastName: 'Flag',
        designation: 'Director',
        department: 'Executive',
        staffTier: 'DIRECTOR',
        showOnMobileApp: true,
        isActive: true,
      },
    });
    expect(isMembershipStaffEligible(participantWithShowFlag)).toBe(false);

    const inactiveStaff = makeMembership({
      isStaff: true,
      permissionCodes: ['attendance.scan'],
      staffProfile: {
        firstName: 'Inactive',
        lastName: 'Staff',
        designation: 'Admin',
        department: 'Ops',
        staffTier: 'MANAGER',
        showOnMobileApp: true,
        isActive: false,
      },
    });
    expect(isMembershipStaffEligible(inactiveStaff)).toBe(false);
  });

  it('fetches /auth/permissions, supports hasPermission/hasAnyPermission/hasAllPermissions, and stays resilient to unknown permissions', async () => {
    const staffMem = makeMembership({
      permissionCodes: ['attendance.scan', 'participant.read'],
    });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Asha Verma',
        email: 'asha@example.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [staffMem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms({
        permissionCodes: ['attendance.scan', 'participant.read'],
        permissionsVersion: 4,
      })
    );

    const permsRef: { current: StaffPermissionContextType | null } = { current: null };
    const Probe = () => {
      permsRef.current = useStaffPermissions();
      return <View />;
    };

    await act(async () => {
      mountedTrees.push(
        ReactTestRenderer.create(
          <AppThemeProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <PermissionProvider>
                  <Probe />
                </PermissionProvider>
              </AuthProvider>
            </QueryClientProvider>
          </AppThemeProvider>
        )
      );
    });
    await flushMicrotasks();

    expect(mockedAuthApi.getEffectivePermissions).toHaveBeenCalledWith('ed-1');
    expect(permsRef.current?.isStaff).toBe(true);
    expect(permsRef.current?.isStaffActive).toBe(true);
    expect(permsRef.current?.permissionsVersion).toBe(4);
    expect(permsRef.current?.hasPermission('attendance.scan')).toBe(true);
    expect(permsRef.current?.hasPermission('future.unknown.permission')).toBe(false);
    expect(permsRef.current?.hasAnyPermission(['staff.delete', 'participant.read'])).toBe(true);
    expect(permsRef.current?.hasAllPermissions(['attendance.scan', 'participant.read'])).toBe(true);
    expect(permsRef.current?.hasAllPermissions(['attendance.scan', 'staff.delete'])).toBe(false);
  });

  it('does NOT log user out on 403 permission error, while clearing session on 401 and failing closed on inactive staff', async () => {
    const staffMem = makeMembership();
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Asha Verma',
        email: 'asha@example.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [staffMem],
    });
    mockedAuthApi.getEffectivePermissions.mockRejectedValue({
      response: { status: 403, data: { message: 'Staff profile suspended' } },
    });

    const authRef: { current: AuthContextType | null } = { current: null };
    const permsRef: { current: StaffPermissionContextType | null } = { current: null };
    const Probe = () => {
      authRef.current = useAuth();
      permsRef.current = useStaffPermissions();
      return <View />;
    };

    await act(async () => {
      mountedTrees.push(
        ReactTestRenderer.create(
          <AppThemeProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <PermissionProvider>
                  <Probe />
                </PermissionProvider>
              </AuthProvider>
            </QueryClientProvider>
          </AppThemeProvider>
        )
      );
    });
    await flushMicrotasks();

    expect(authRef.current?.isAuthenticated).toBe(true);
    expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();
    expect(permsRef.current?.isStaffActive).toBe(false);
    expect(permsRef.current?.hasPermission('attendance.scan')).toBe(false);

    // Next check 401 session revocation
    mockedAuthApi.getCurrentUser.mockRejectedValue({
      response: { status: 401 },
    });
    await act(async () => {
      await authRef.current?.refreshCurrentUser();
    });
    await flushMicrotasks();

    expect(mockedSecureStorage.clearTokens).toHaveBeenCalledTimes(1);
    expect(authRef.current?.isAuthenticated).toBe(false);
  });

  it('prevents stale edition permissions leak on rapid conference edition switches (Edition A -> Edition B)', async () => {
    const edAMem = makeMembership({
      id: 'mem-a',
      conferenceEditionId: 'ed-a',
      permissionCodes: ['attendance.scan'],
      isStaff: true,
    });
    const edBMem = makeMembership({
      id: 'mem-b',
      conferenceEditionId: 'ed-b',
      membershipType: 'PARTICIPANT',
      roles: [{ code: 'DELEGATE', name: 'Delegate' }],
      permissionCodes: [],
      isStaff: false,
      staffProfile: null,
    });

    let resolveEdA!: (v: EffectivePermissionsResponse) => void;
    const edAPromise = new Promise<EffectivePermissionsResponse>((resolve) => {
      resolveEdA = resolve;
    });

    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Dual User',
        email: 'dual@example.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [edAMem, edBMem],
    });
    mockedAuthApi.getEffectivePermissions.mockImplementation(async (editionId) => {
      if (editionId === 'ed-a') return edAPromise;
      return makeEffectivePerms({
        membershipId: 'mem-b',
        conferenceEditionId: 'ed-b',
        membershipType: 'PARTICIPANT',
        isStaff: false,
        staffProfile: null,
        roles: [{ code: 'DELEGATE', name: 'Delegate' }],
        permissionCodes: [],
        permissionsMetadata: [],
      });
    });

    const authRef: { current: AuthContextType | null } = { current: null };
    const permsRef: { current: StaffPermissionContextType | null } = { current: null };
    const Probe = () => {
      authRef.current = useAuth();
      permsRef.current = useStaffPermissions();
      return <View />;
    };

    await act(async () => {
      mountedTrees.push(
        ReactTestRenderer.create(
          <AppThemeProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <PermissionProvider>
                  <Probe />
                </PermissionProvider>
              </AuthProvider>
            </QueryClientProvider>
          </AppThemeProvider>
        )
      );
    });
    await flushMicrotasks();

    // Select Edition A (starts slow fetch), then immediately switch to Edition B
    act(() => {
      authRef.current?.selectConference('mem-a');
    });
    act(() => {
      authRef.current?.selectConference('mem-b');
    });
    await flushMicrotasks();

    // Resolve delayed Edition A response AFTER Edition B is active
    await act(async () => {
      resolveEdA(
        makeEffectivePerms({
          membershipId: 'mem-a',
          conferenceEditionId: 'ed-a',
          permissionCodes: ['attendance.scan', 'participant.create'],
        })
      );
    });
    await flushMicrotasks();

    expect(authRef.current?.selectedMembership?.conferenceEditionId).toBe('ed-b');
    expect(permsRef.current?.isStaff).toBe(false);
    expect(permsRef.current?.hasPermission('attendance.scan')).toBe(false);
    expect(authRef.current?.interfaceMode).toBe('participant');
  });

  it('loads distinct staff permissions for each edition when switching between staff memberships', async () => {
    const staffA = makeMembership({
      id: 'mem-staff-a',
      conferenceEditionId: 'ed-a',
      permissionCodes: ['attendance.scan'],
    });
    const staffB = makeMembership({
      id: 'mem-staff-b',
      conferenceEditionId: 'ed-b',
      permissionCodes: ['participant.read'],
    });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Multi Edition Staff',
        email: 'staff@example.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [staffA, staffB],
    });
    mockedAuthApi.getEffectivePermissions.mockImplementation(async (editionId) =>
      makeEffectivePerms({
        membershipId: editionId === 'ed-a' ? staffA.id : staffB.id,
        conferenceEditionId: editionId,
        permissionCodes: editionId === 'ed-a' ? ['attendance.scan'] : ['participant.read'],
      })
    );

    const authRef: { current: AuthContextType | null } = { current: null };
    const permsRef: { current: StaffPermissionContextType | null } = { current: null };
    const Probe = () => {
      authRef.current = useAuth();
      permsRef.current = useStaffPermissions();
      return <View />;
    };

    await act(async () => {
      mountedTrees.push(
        ReactTestRenderer.create(
          <AppThemeProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <PermissionProvider>
                  <Probe />
                </PermissionProvider>
              </AuthProvider>
            </QueryClientProvider>
          </AppThemeProvider>
        )
      );
    });
    await flushMicrotasks();

    act(() => authRef.current?.selectConference(staffA.id));
    await flushMicrotasks();
    expect(authRef.current?.selectedMembership?.conferenceEditionId).toBe('ed-a');
    expect(permsRef.current?.hasPermission('attendance.scan')).toBe(true);
    expect(permsRef.current?.hasPermission('participant.read')).toBe(false);

    act(() => authRef.current?.selectConference(staffB.id));
    await flushMicrotasks();
    expect(authRef.current?.selectedMembership?.conferenceEditionId).toBe('ed-b');
    expect(permsRef.current?.hasPermission('attendance.scan')).toBe(false);
    expect(permsRef.current?.hasPermission('participant.read')).toBe(true);
  });

  it('refreshes permissions after a protected action returns 403, hides cached staff data, and keeps the session', async () => {
    const staffMem = makeMembership({
      permissionCodes: ['participant.read', 'participant.create'],
    });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Asha Verma',
        email: 'asha@example.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [staffMem],
    });
    mockedAuthApi.getEffectivePermissions
      .mockResolvedValueOnce(
        makeEffectivePerms({
          permissionCodes: ['participant.read', 'participant.create'],
        })
      )
      .mockResolvedValueOnce(
        makeEffectivePerms({ permissionCodes: ['conference.read'], permissionsVersion: 2 })
      );
    mockedParticipantsApi.listParticipants.mockResolvedValue({
      participants: [
        {
          participantId: 'private-row',
          membershipId: 'participant-membership',
          registrationId: 'REG-PRIVATE',
          name: 'Cached Restricted Record',
          email: 'restricted@example.com',
          phone: null,
          affiliation: null,
          designation: null,
          department: null,
          participantCategory: 'DELEGATE',
          membershipStatus: 'ACTIVE',
          accountStatus: 'ACTIVE',
          activationStatus: 'ACTIVATED',
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    mockedParticipantsApi.createParticipant.mockRejectedValue({
      response: { status: 403, data: { message: 'Permission revoked' } },
    });

    mockRouteParams = { conferenceEditionId: 'ed-1' };
    mockedParticipantsApi.listCategories.mockResolvedValue([]);
    mockedParticipantsApi.previewNextRegistrationId.mockResolvedValue({
      prefix: 'REG',
      previewRegistrationId: 'REG-001',
    });

    const authRef: { current: AuthContextType | null } = { current: null };
    const permsRef: { current: StaffPermissionContextType | null } = { current: null };
    let openCreateScreen!: () => void;
    const Probe = () => {
      const [showForm, setShowForm] = React.useState(false);
      openCreateScreen = () => {
        mockRouteParams = { conferenceEditionId: 'ed-1', mode: 'create' };
        setShowForm(true);
      };
      authRef.current = useAuth();
      permsRef.current = useStaffPermissions();
      return showForm ? <StaffParticipantFormScreen /> : <StaffParticipantsScreen />;
    };

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <AppThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <PermissionProvider>
                <Probe />
              </PermissionProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppThemeProvider>
      );
      mountedTrees.push(tree);
    });
    await flushMicrotasks();

    expect(tree.root.findByProps({ testID: 'participant-row-private-row' })).toBeTruthy();
    await act(async () => {
      tree.root.findByProps({ testID: 'staff-participants-add-btn' }).props.onPress();
    });
    expect(mockNavigate).toHaveBeenCalledWith('StaffParticipantForm', {
      conferenceEditionId: 'ed-1',
      mode: 'create',
    });
    await act(async () => {
      openCreateScreen();
    });
    await flushMicrotasks();

    await act(async () => {
      tree.root.findByProps({ testID: 'participant-input-name' }).props.onChangeText('New Participant');
      tree.root.findByProps({ testID: 'participant-input-email' }).props.onChangeText('new@example.com');
      tree.root.findByProps({ testID: 'participant-input-category' }).props.onChangeText('Delegate');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'participant-form-submit-btn' }).props.onPress();
      await flushMicrotasks();
      await flushMicrotasks();
    });

    expect(mockedParticipantsApi.createParticipant).toHaveBeenCalled();
    expect(mockedAuthApi.getEffectivePermissions).toHaveBeenCalledTimes(2);
    expect(authRef.current?.isAuthenticated).toBe(true);
    expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();
    expect(permsRef.current?.hasPermission('participant.read')).toBe(false);
    expect(tree.root.findByProps({ testID: 'staff-guard-denied' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'participant-row-private-row' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ children: 'Cached Restricted Record' })).toHaveLength(0);
    expect(
      queryClient.getQueryData(['staff-participants', 'ed-1', { page: 1, limit: 20, search: '' }])
    ).toBeUndefined();
    mockRouteParams = { conferenceEditionId: 'ed-1' };
  });

  it('computes categorized navigation and hides unauthorized categories (Scenario A & Scenario B)', () => {
    const scannerGroups = getAuthorizedStaffNavigationGroups((codes) =>
      codes.includes('attendance.scan')
    );
    expect(scannerGroups.map((g) => g.category)).toEqual(['Operations']);
    expect(scannerGroups[0].items.map((i) => i.id)).toEqual(['admin-scanner']);

    const participantReadGroups = getAuthorizedStaffNavigationGroups((codes) =>
      codes.includes('participant.read')
    );
    expect(participantReadGroups.map((g) => g.category)).toEqual(['Management']);
    expect(participantReadGroups[0].items.map((i) => i.id)).toEqual(['staff-participants']);

    const sessionReaderGroups = getAuthorizedStaffNavigationGroups((codes) =>
      codes.includes('attendance.session.read')
    );
    expect(sessionReaderGroups.flatMap((group) => group.items.map((item) => item.id))).toEqual([
      'admin-session-attendance',
    ]);
  });

  it('Scenario A: scanner-only AdminDashboard renders QR scanner & Operations only and skips metrics query', async () => {
    const staffMem = makeMembership({ permissionCodes: ['attendance.scan'] });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Scanner Staff',
        email: 's@test.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [staffMem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms({ permissionCodes: ['attendance.scan'] })
    );

    const mockStackNav = { navigate: jest.fn(), goBack: jest.fn() } as any;
    const mockRoute = { params: { membershipId: 'mem-1', conferenceEditionId: 'ed-1' } } as any;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <AppThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <PermissionProvider>
                <AdminDashboardScreen navigation={mockStackNav} route={mockRoute} />
              </PermissionProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppThemeProvider>
      );
      mountedTrees.push(tree);
    });
    await flushMicrotasks();

    expect(mockedAttendanceApi.getOverview).not.toHaveBeenCalled();
    expect(tree.root.findByProps({ testID: 'staff-category-operations' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'staff-module-admin-scanner' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'staff-category-management' })).toHaveLength(0);
    expect(tree.root.findAllByProps({ testID: 'staff-module-staff-participants' })).toHaveLength(0);
  });

  it('Scenario B: read-only staff sees StaffParticipants list without Add/Edit/Delete controls', async () => {
    const staffMem = makeMembership({ permissionCodes: ['participant.read'] });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Reader Staff',
        email: 'r@test.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [staffMem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms({ permissionCodes: ['participant.read'] })
    );
    mockedParticipantsApi.listParticipants.mockResolvedValue({
      participants: [
        {
          participantId: 'p-1',
          membershipId: 'pm-1',
          registrationId: 'REG-101',
          name: 'Dr. Kiran Rao',
          email: 'kiran@example.com',
          phone: null,
          affiliation: 'IIT Delhi',
          designation: 'Professor',
          department: 'CS',
          participantCategory: 'DELEGATE',
          membershipStatus: 'ACTIVE',
          accountStatus: 'ACTIVE',
          activationStatus: 'ACTIVATED',
        },
      ],
      pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <AppThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <PermissionProvider>
                <StaffParticipantsScreen />
              </PermissionProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppThemeProvider>
      );
      mountedTrees.push(tree);
    });
    await flushMicrotasks();

    expect(mockedParticipantsApi.listParticipants).toHaveBeenCalledWith('ed-1', {
      page: 1,
      limit: 20,
      search: '',
    });
    expect(tree.root.findByProps({ testID: 'participant-row-p-1' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'staff-participants-readonly-badge' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'staff-participants-add-btn' })).toHaveLength(0);
  });

  it('Scenario D & E: StaffAccessGuard blocks participant/revoked access before rendering children', async () => {
    const revokedMem = makeMembership({ permissionCodes: ['attendance.scan'] });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Asha',
        email: 'a@test.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [revokedMem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms({
        permissionCodes: [],
        permissionsVersion: 2,
      })
    );

    const ProtectedChild = () => <Text testID="secret-child">Protected Content</Text>;

    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <AppThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <PermissionProvider>
                <StaffAccessGuard
                  conferenceEditionId="ed-1"
                  requiredPermissions={['attendance.scan']}
                  screenTitle="QR Attendance Scanner"
                >
                  <ProtectedChild />
                </StaffAccessGuard>
              </PermissionProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppThemeProvider>
      );
      mountedTrees.push(tree);
    });
    await flushMicrotasks();

    expect(tree.root.findByProps({ testID: 'staff-guard-denied' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'secret-child' })).toHaveLength(0);
  });

  it('updates effective permissions cleanly when refreshPermissions observes incremented permissionsVersion', async () => {
    const staffMem = makeMembership({ permissionCodes: ['attendance.scan'], permissionsVersion: 1 });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-1',
        name: 'Asha',
        email: 'a@test.com',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: mockSession,
      memberships: [staffMem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValueOnce(
      makeEffectivePerms({ permissionCodes: ['attendance.scan'], permissionsVersion: 1 })
    );

    const permsRef: { current: StaffPermissionContextType | null } = { current: null };
    const Probe = () => {
      permsRef.current = useStaffPermissions();
      return <View />;
    };

    await act(async () => {
      mountedTrees.push(
        ReactTestRenderer.create(
          <AppThemeProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <PermissionProvider>
                  <Probe />
                </PermissionProvider>
              </AuthProvider>
            </QueryClientProvider>
          </AppThemeProvider>
        )
      );
    });
    await flushMicrotasks();

    expect(permsRef.current?.hasPermission('attendance.scan')).toBe(true);
    expect(permsRef.current?.permissionsVersion).toBe(1);

    mockedAuthApi.getEffectivePermissions.mockResolvedValueOnce(
      makeEffectivePerms({ permissionCodes: ['participant.read'], permissionsVersion: 2 })
    );

    await act(async () => {
      await permsRef.current?.refreshPermissions();
    });
    await flushMicrotasks();

    expect(permsRef.current?.permissionsVersion).toBe(2);
    expect(permsRef.current?.hasPermission('attendance.scan')).toBe(false);
    expect(permsRef.current?.hasPermission('participant.read')).toBe(true);
  });

  it('validates push notification deep links against active edition scope and staff permissions', async () => {
    const navSpy = jest.spyOn(navigationRef, 'navigate').mockImplementation(() => {});
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);

    NotificationNavigationService.setNavigationAccessEvaluator({
      hasActiveConferenceMembership: (editionId) => editionId === 'ed-1',
      canAccessStaffRoute: (editionId, required) =>
        editionId === 'ed-1' && required.includes('attendance.scan'),
    });

    NotificationNavigationService.handleNotificationNavigation({
      type: 'ADMIN_SCANNER',
      conferenceEditionId: 'ed-1',
    });
    expect(navSpy).toHaveBeenCalledWith('AdminScanner', {
      conferenceEditionId: 'ed-1',
      sessionId: undefined,
      sessionTitle: undefined,
    });

    navSpy.mockClear();

    // A session-scoped scanner calls the session mark endpoint and therefore
    // requires attendance.session.mark even when attendance.scan is granted.
    NotificationNavigationService.handleNotificationNavigation({
      type: 'ADMIN_SCANNER',
      conferenceEditionId: 'ed-1',
      sessionId: 'session-1',
    });
    expect(navSpy).toHaveBeenCalledWith('Notifications', {
      conferenceEditionId: 'ed-1',
    });

    navSpy.mockClear();

    NotificationNavigationService.handleNotificationNavigation({
      type: 'ADMIN_SCANNER',
      conferenceEditionId: 'ed-other',
    });
    expect(navSpy).toHaveBeenCalledWith('Conferences');

    navSpy.mockClear();

    NotificationNavigationService.handleNotificationNavigation({
      type: 'STAFF_PARTICIPANTS',
      conferenceEditionId: 'ed-1',
    });
    expect(navSpy).toHaveBeenCalledWith('Notifications', {
      conferenceEditionId: 'ed-1',
    });

    navSpy.mockRestore();
  });
});
