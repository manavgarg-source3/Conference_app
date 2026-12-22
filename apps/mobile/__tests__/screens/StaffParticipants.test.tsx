import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';
import {
  AuthProvider,
  isMembershipStaffEligible,
  useAuth,
  type AuthContextType,
} from '../../src/features/auth/AuthContext';
import { PermissionProvider } from '../../src/features/auth/PermissionContext';
import { authApi } from '../../src/api/auth.api';
import { adminParticipantsApi } from '../../src/api/admin-participants.api';
import { secureStorage } from '../../src/services/secure-storage.service';
import { StaffParticipantsScreen } from '../../src/screens/admin/StaffParticipantsScreen';
import { StaffParticipantDetailScreen } from '../../src/screens/admin/StaffParticipantDetailScreen';
import { StaffParticipantFormScreen } from '../../src/screens/admin/StaffParticipantFormScreen';
import { getAuthorizedStaffNavigationGroups } from '../../src/navigation/staff-navigation';
import { validateParticipantForm } from '../../src/features/participants/participant-validation';
import { AppThemeProvider } from '../../src/theme';
import type { ConferenceMembership } from '../../src/types/conference';
import type { EffectivePermissionsResponse } from '../../src/types/permissions';
import type {
  ParticipantCategoryRecord,
  ParticipantDetailRecord,
  ParticipantDirectoryRecord,
} from '../../src/types/participants';

jest.mock('../../src/api/auth.api');
jest.mock('../../src/api/admin-participants.api');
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
const mockedParticipantsApi = adminParticipantsApi as jest.Mocked<typeof adminParticipantsApi>;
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
  id: 'mem-staff-1',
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
  roles: [{ code: 'STAFF', name: 'Staff' }],
  permissionCodes,
  permissionsVersion: 1,
  isStaff: true,
  staffProfile: {
    firstName: 'Kiran',
    lastName: 'Das',
    designation: 'Registrar',
    department: 'Registration',
    staffTier: 'MANAGER',
    showOnMobileApp: false,
    isActive: true,
  },
  ...overrides,
});

const makeEffectivePerms = (
  permissionCodes: string[],
  overrides: Partial<EffectivePermissionsResponse> = {}
): EffectivePermissionsResponse => ({
  userId: 'user-1',
  membershipId: 'mem-staff-1',
  registrationId: 'STAFF-001',
  organizationId: 'org-1',
  conferenceEditionId: 'ed-1',
  membershipType: 'STAFF',
  isStaff: true,
  staffProfile: {
    firstName: 'Kiran',
    lastName: 'Das',
    designation: 'Registrar',
    department: 'Registration',
    staffTier: 'MANAGER',
    showOnMobileApp: false,
    isActive: true,
  },
  roles: [{ code: 'STAFF', name: 'Staff' }],
  permissionCodes,
  permissionsMetadata: [],
  permissionsVersion: 1,
  evaluatedAt: '2026-12-03T00:00:00.000Z',
  ...overrides,
});

const sampleParticipant: ParticipantDirectoryRecord = {
  participantId: 'part-1',
  membershipId: 'mem-part-1',
  registrationId: 'IIIC2027-001',
  name: 'Dr. Aditi Rao',
  email: 'aditi@iisc.ac.in',
  phone: '+91 98100 00001',
  affiliation: 'IISc Bangalore',
  designation: 'Professor',
  department: 'CS',
  country: 'India',
  city: 'Bengaluru',
  gender: 'Female',
  participantCategory: 'Delegate',
  categoryId: 'cat-delegate',
  categoryColor: '#4f46e5',
  registrationType: 'PARTICIPANT',
  membershipStatus: 'ACTIVE',
  accountStatus: 'ACTIVE',
  activationStatus: 'ACTIVATED',
  invitationStatus: 'ACCEPTED',
  createdAt: '2026-12-01T10:00:00.000Z',
};

const sampleParticipantDetail: ParticipantDetailRecord = {
  ...sampleParticipant,
  avatarUrl: null,
  joinedAt: '2026-12-01T10:00:00.000Z',
  lastLoginAt: '2026-12-02T12:00:00.000Z',
  invitation: {
    status: 'PENDING',
    sentAt: '2026-12-01T10:05:00.000Z',
    expiresAt: '2026-12-04T10:05:00.000Z',
    lastDeliveryStatus: 'SENT',
  },
  attendance: {
    eventCheckedIn: true,
    eventCheckedInAt: '2027-01-10T08:30:00.000Z',
    sessionsAttendedCount: 3,
  },
};

const sampleCategories: ParticipantCategoryRecord[] = [
  {
    id: 'cat-delegate',
    conferenceEditionId: 'ed-1',
    name: 'Delegate',
    code: 'DELEGATE',
    description: 'Regular attendee',
    color: '#4f46e5',
    displayOrder: 1,
    isActive: true,
    participantCount: 10,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
  },
];

const flushMicrotasks = async () => {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
    });
  }
};

describe('Mobile Participant Management', () => {
  let queryClient: QueryClient;
  let mountedTrees: ReactTestRenderer.ReactTestRenderer[] = [];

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
  });

  afterEach(async () => {
    for (const tree of mountedTrees) {
      await act(async () => {
        tree.unmount();
      });
    }
    queryClient.clear();
  });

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
      mountedTrees.push(tree);
    });
    await flushMicrotasks();
    return tree;
  };

  it('exposes Participants in Management navigation and validates create/edit fields matching backend Zod rules', () => {
    const groups = getAuthorizedStaffNavigationGroups((codes) =>
      codes.includes('participant.read')
    );
    expect(groups.map((g) => g.category)).toEqual(['Management']);
    expect(groups[0].items.map((i) => i.routeName)).toContain('StaffParticipants');
    expect(isMembershipStaffEligible(makeStaffMembership(['participant.export'], { isStaff: undefined }))).toBe(true);

    const errors = validateParticipantForm(
      {
        name: '',
        email: 'bad',
        phone: '123',
        gender: '',
        city: '',
        country: '',
        registrationId: 'bad id!',
        categoryId: '',
        participantCategory: '',
        passType: 'BOTH',
        registrationType: 'PARTICIPANT',
        membershipStatus: 'ACTIVE',
        affiliation: '',
        designation: '',
        department: '',
        password: 'short',
      },
      { mode: 'create' }
    );
    expect(errors.name).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.phone).toBeTruthy();
    expect(errors.registrationId).toBeTruthy();
    expect(errors.category).toBeTruthy();
    expect(errors.password).toBeTruthy();
  });

  it('lists participants with search, status/more filters, pagination, hides Add & Export for read-only staff, and supports authorized export', async () => {
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as any);

    const mem = makeStaffMembership(['participant.read', 'participant.export']);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Kiran', email: 'kiran@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [mem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms(['participant.read', 'participant.export'])
    );
    mockedParticipantsApi.listCategories.mockResolvedValue(sampleCategories);
    mockedParticipantsApi.listParticipants.mockResolvedValue({
      participants: [sampleParticipant],
      pagination: { page: 1, limit: 20, total: 35, totalPages: 2 },
    });
    mockedParticipantsApi.exportCsv.mockResolvedValue({
      content: 'name,email\nDr. Aditi Rao,aditi@iisc.ac.in',
      filename: 'participants-ed1.csv',
    });

    const tree = await renderWithProviders(<StaffParticipantsScreen />);

    expect(tree.root.findByProps({ testID: 'participant-row-part-1' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'participants-pagination' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'staff-participants-readonly-badge' })).toBeTruthy();
    expect(tree.root.findAllByProps({ testID: 'staff-participants-add-btn' })).toHaveLength(0);
    expect(tree.root.findByProps({ testID: 'participants-export-bar' })).toBeTruthy();

    // Search + status filter trigger server-side params
    await act(async () => {
      tree.root.findByProps({ testID: 'participant-search-input' }).props.onChangeText('Aditi');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'participant-search-btn' }).props.onPress();
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'participant-status-filter-ACTIVE' }).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedParticipantsApi.listParticipants).toHaveBeenLastCalledWith(
      'ed-1',
      expect.objectContaining({
        page: 1,
        limit: 20,
        search: 'Aditi',
        membershipStatus: 'ACTIVE',
      })
    );

    // Export CSV calls export endpoint + Share
    await act(async () => {
      tree.root.findByProps({ testID: 'participants-export-csv-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(mockedParticipantsApi.exportCsv).toHaveBeenCalledWith(
      'ed-1',
      expect.objectContaining({ search: 'Aditi', membershipStatus: 'ACTIVE' })
    );
    expect(shareSpy).toHaveBeenCalled();

    shareSpy.mockRestore();
  });

  it('handles loading/error/retry/empty states and 403 without logging out, plus edition isolation on switch', async () => {
    const ed1Mem = makeStaffMembership(['participant.read'], {
      id: 'mem-ed-1',
      conferenceEditionId: 'ed-1',
    });
    const ed2Mem = makeStaffMembership([], {
      id: 'mem-ed-2',
      conferenceEditionId: 'ed-2',
      membershipType: 'PARTICIPANT',
      isStaff: false,
      staffProfile: null,
    });

    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Kiran', email: 'kiran@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [ed1Mem, ed2Mem],
    });
    mockedAuthApi.getEffectivePermissions.mockImplementation(async (editionId) => {
      if (editionId === 'ed-1') {
        return makeEffectivePerms(['participant.read'], {
          membershipId: 'mem-ed-1',
          conferenceEditionId: 'ed-1',
        });
      }
      return makeEffectivePerms([], {
        membershipId: 'mem-ed-2',
        conferenceEditionId: 'ed-2',
        isStaff: false,
        staffProfile: null,
      });
    });

    mockedParticipantsApi.listParticipants.mockRejectedValue({
      response: { status: 403, data: { message: 'Forbidden' } },
    });

    const authRef: { current: AuthContextType | null } = { current: null };
    const Probe = () => {
      authRef.current = useAuth();
      return <StaffParticipantsScreen />;
    };

    const tree = await renderWithProviders(<Probe />);
    act(() => {
      authRef.current?.selectConference('mem-ed-1');
    });
    await flushMicrotasks();

    expect(tree.root.findByProps({ testID: 'participants-error-state' })).toBeTruthy();
    expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();

    // Retry -> empty state
    mockedParticipantsApi.listParticipants.mockResolvedValue({
      participants: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'participants-retry-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(tree.root.findByProps({ testID: 'participants-empty-state' })).toBeTruthy();

    // Switching to edition where user is non-staff denies access immediately
    act(() => {
      authRef.current?.selectConference('mem-ed-2');
    });
    await flushMicrotasks();
    expect(tree.root.findByProps({ testID: 'staff-guard-denied' })).toBeTruthy();
  });

  it('renders ParticipantDetail with attendance/registration cards, hides actions for read-only, and runs confirmed lifecycle actions when authorized', async () => {
    mockRouteParams = { conferenceEditionId: 'ed-1', membershipId: 'mem-part-1' };

    // 1) Read-only staff check
    const readMem = makeStaffMembership(['participant.read']);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Kiran', email: 'kiran@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [readMem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(makeEffectivePerms(['participant.read']));
    mockedParticipantsApi.getParticipantDetail.mockResolvedValue(sampleParticipantDetail);

    const readTree = await renderWithProviders(<StaffParticipantDetailScreen />);
    expect(readTree.root.findByProps({ testID: 'participant-attendance-card' })).toBeTruthy();
    expect(readTree.root.findAllByProps({ testID: 'participant-edit-btn' })).toHaveLength(0);
    expect(readTree.root.findAllByProps({ testID: 'participant-revoke-account-btn' })).toHaveLength(0);

    await act(async () => {
      readTree.unmount();
    });
    mountedTrees = [];

    // 2) Full lifecycle permission check (resend invitation, revoke account with reason)
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms(['participant.read', 'participant.update', 'participant.revoke', 'invitation.create'])
    );
    const pendingDetail: ParticipantDetailRecord = {
      ...sampleParticipantDetail,
      accountStatus: 'PENDING',
      activationStatus: 'PENDING',
    };
    mockedParticipantsApi.getParticipantDetail.mockResolvedValue(pendingDetail);
    mockedParticipantsApi.resendInvitation.mockResolvedValue({
      status: 'SENT',
      expiresAt: '2026-12-06T00:00:00.000Z',
    });
    mockedParticipantsApi.revokeAccount.mockResolvedValue({
      ...pendingDetail,
      accountStatus: 'SUSPENDED',
      membershipStatus: 'SUSPENDED',
    });

    const adminTree = await renderWithProviders(<StaffParticipantDetailScreen />);
    expect(adminTree.root.findByProps({ testID: 'participant-edit-btn' })).toBeTruthy();

    await act(async () => {
      adminTree.root.findByProps({ testID: 'participant-resend-invite-btn' }).props.onPress();
    });
    await act(async () => {
      adminTree.root.findByProps({ testID: 'participant-resend-confirm-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(mockedParticipantsApi.resendInvitation).toHaveBeenCalledWith('ed-1', 'mem-part-1');

    await act(async () => {
      adminTree.root.findByProps({ testID: 'participant-revoke-account-btn' }).props.onPress();
    });
    await act(async () => {
      adminTree.root
        .findByProps({ testID: 'participant-revoke-reason-input' })
        .props.onChangeText('Duplicate registration verified');
    });
    await act(async () => {
      adminTree.root.findByProps({ testID: 'participant-revoke-confirm-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(mockedParticipantsApi.revokeAccount).toHaveBeenCalledWith(
      'ed-1',
      'mem-part-1',
      'Duplicate registration verified'
    );
  });

  it('handles Create Participant (validation, duplicate 409 error, success summary) and Edit Participant flows', async () => {
    const mem = makeStaffMembership(['participant.create', 'participant.update']);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Kiran', email: 'kiran@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [mem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms(['participant.create', 'participant.update'])
    );
    mockedParticipantsApi.previewNextRegistrationId.mockResolvedValue({
      prefix: 'IIIC2027-REG',
      previewRegistrationId: 'IIIC2027-REG-042',
    });
    mockedParticipantsApi.listCategories.mockResolvedValue(sampleCategories);

    // 1) Create flow
    mockRouteParams = { conferenceEditionId: 'ed-1', mode: 'create' };
    const createTree = await renderWithProviders(<StaffParticipantFormScreen />);

    // Invalid empty submit does not hit API
    await act(async () => {
      createTree.root.findByProps({ testID: 'participant-form-submit-btn' }).props.onPress();
    });
    expect(createTree.root.findByProps({ testID: 'participant-form-error' })).toBeTruthy();
    expect(mockedParticipantsApi.createParticipant).not.toHaveBeenCalled();

    // Fill fields
    await act(async () => {
      createTree.root.findByProps({ testID: 'participant-input-name' }).props.onChangeText('Rohan Mehta');
      createTree.root.findByProps({ testID: 'participant-input-email' }).props.onChangeText('rohan@iitd.ac.in');
      createTree.root.findByProps({ testID: 'participant-category-option-cat-delegate' }).props.onPress();
    });

    // Duplicate error handling keeps form intact
    mockedParticipantsApi.createParticipant.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { code: 'ACCOUNT_LINK_REQUIRED' }, message: 'Duplicate' },
      },
    });
    await act(async () => {
      createTree.root.findByProps({ testID: 'participant-form-submit-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(createTree.root.findByProps({ testID: 'participant-form-error' })).toBeTruthy();

    // Retry -> success summary
    mockedParticipantsApi.createParticipant.mockResolvedValueOnce({
      participantId: 'part-new',
      membershipId: 'mem-new',
      registrationId: 'IIIC2027-REG-042',
      name: 'Rohan Mehta',
      email: 'rohan@iitd.ac.in',
      participantCategory: 'Delegate',
      categoryId: 'cat-delegate',
      membershipStatus: 'PENDING',
      accountStatus: 'PENDING',
      creationMethod: 'INVITATION_SENT',
      invitationDeliveryStatus: 'SENT',
    });
    await act(async () => {
      createTree.root.findByProps({ testID: 'participant-form-submit-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(createTree.root.findByProps({ testID: 'participant-created-summary' })).toBeTruthy();

    await act(async () => {
      createTree.unmount();
    });
    mountedTrees = [];

    // 2) Edit flow preloads existing values and updates modified field while preserving others
    mockRouteParams = { conferenceEditionId: 'ed-1', mode: 'edit', membershipId: 'mem-part-1' };
    mockedParticipantsApi.getParticipantDetail.mockResolvedValue(sampleParticipantDetail);
    mockedParticipantsApi.updateProfile.mockResolvedValue({
      ...sampleParticipantDetail,
      affiliation: 'IIT Bombay',
    });

    const editTree = await renderWithProviders(<StaffParticipantFormScreen />);
    await act(async () => {
      editTree.root
        .findByProps({ testID: 'participant-input-affiliation' })
        .props.onChangeText('IIT Bombay');
    });
    await act(async () => {
      editTree.root.findByProps({ testID: 'participant-form-submit-btn' }).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedParticipantsApi.updateProfile).toHaveBeenCalledWith(
      'ed-1',
      'mem-part-1',
      expect.objectContaining({
        name: 'Dr. Aditi Rao',
        affiliation: 'IIT Bombay',
        categoryId: 'cat-delegate',
        membershipStatus: 'ACTIVE',
      })
    );
  });
});
