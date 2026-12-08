import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AuthProvider, isMembershipStaffEligible } from '../../src/features/auth/AuthContext';
import { PermissionProvider } from '../../src/features/auth/PermissionContext';
import { authApi } from '../../src/api/auth.api';
import { adminSpeakersApi } from '../../src/api/admin-speakers.api';
import { secureStorage } from '../../src/services/secure-storage.service';
import { StaffSpeakersScreen } from '../../src/screens/admin/StaffSpeakersScreen';
import { StaffSpeakerDetailScreen } from '../../src/screens/admin/StaffSpeakerDetailScreen';
import { StaffSpeakerFormScreen } from '../../src/screens/admin/StaffSpeakerFormScreen';
import { getAuthorizedStaffNavigationGroups } from '../../src/navigation/staff-navigation';
import { validateSpeakerForm } from '../../src/features/speakers/speaker-validation';
import { AppThemeProvider } from '../../src/theme';
import type { ConferenceMembership } from '../../src/types/conference';
import type { EffectivePermissionsResponse } from '../../src/types/permissions';
import type { SpeakerDetailRecord, SpeakerOverviewAnalytics, SpeakerRecord } from '../../src/types/speakers';

jest.mock('../../src/api/auth.api');
jest.mock('../../src/api/admin-speakers.api');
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
const mockedSpeakersApi = adminSpeakersApi as jest.Mocked<typeof adminSpeakersApi>;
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
    firstName: 'Meera',
    lastName: 'Nair',
    designation: 'Chair',
    department: 'Programme',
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
    firstName: 'Meera',
    lastName: 'Nair',
    designation: 'Chair',
    department: 'Programme',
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

const sampleSpeaker: SpeakerRecord = {
  id: 'spk-1',
  membershipId: 'mem-spk-1',
  conferenceEditionId: 'ed-1',
  displayName: 'Dr. Elena Rostova',
  name: 'Elena Rostova',
  email: 'elena@eth.ch',
  phone: '+41 44 632 1111',
  registrationId: 'IIIC2027-SPK-001',
  membershipStatus: 'ACTIVE',
  accountStatus: 'ACTIVE',
  activationStatus: 'ACTIVATED',
  invitationStatus: 'ACCEPTED',
  assignedSessionsCount: 2,
  bio: 'Researcher in distributed ML systems.',
  designation: 'Chief AI Scientist',
  affiliation: 'ETH Zurich',
  department: 'Computer Science',
  country: 'Switzerland',
  city: 'Zurich',
  expertise: ['AI Safety', 'Distributed ML'],
  experience: '15 years in academia',
  speakerType: 'KEYNOTE',
  linkedinUrl: 'https://linkedin.com/in/elena',
  websiteUrl: 'https://eth.ch/elena',
  photoUrl: 'https://cdn.example.com/elena.jpg',
  status: 'CONFIRMED',
  internalNotes: 'VIP AV mic check at 8am',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
};

const sampleSpeakerDetail: SpeakerDetailRecord = {
  ...sampleSpeaker,
  joinedAt: '2026-12-01T10:00:00.000Z',
  lastLoginAt: '2026-12-02T12:00:00.000Z',
  invitation: {
    status: 'ACCEPTED',
    sentAt: '2026-12-01T10:05:00.000Z',
    expiresAt: '2026-12-04T10:05:00.000Z',
    lastDeliveryStatus: 'SENT',
  },
  assignedSessions: [
    {
      id: 'sess-keynote-1',
      title: 'Opening Keynote: Scalable AI',
      sessionType: 'KEYNOTE',
      status: 'PUBLISHED',
      startsAt: '2027-01-10T09:00:00.000Z',
      endsAt: '2027-01-10T10:00:00.000Z',
      role: 'KEYNOTE',
    },
  ],
  auditHistory: [
    {
      id: 'audit-1',
      action: 'speaker.confirmed',
      actorName: 'Meera Nair',
      createdAt: '2026-12-02T10:00:00.000Z',
      metadata: null,
    },
  ],
};

const sampleOverview: SpeakerOverviewAnalytics = {
  kpis: {
    totalSpeakers: 12,
    activeSpeakers: 8,
    pendingInvitations: 3,
    acceptedInvitations: 7,
    expiredOrFailedInvitations: 1,
    speakersWithSessions: 9,
    speakersWithoutSessions: 3,
    revokedAccounts: 1,
  },
  distribution: { byStatus: [], byType: [], byOrganization: [] },
  sessions: { totalSessionAssignments: 14, upcomingSessionsCount: 10, multiSessionSpeakersCount: 3 },
  needsAttention: {
    pendingInvitationsCount: 3,
    expiredOrFailedInvitationsCount: 1,
    missingProfilesCount: 0,
    unassignedSpeakersCount: 3,
    revokedAccountsCount: 1,
  },
  recentActivity: [],
};

const flushMicrotasks = async () => {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
    });
  }
};

describe('Mobile Speaker Management', () => {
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

  it('registers Speaker Management in staff navigation ONLY for speaker.read / speaker.manage and treats speaker perms as staff-eligible', () => {
    const groupsWithRead = getAuthorizedStaffNavigationGroups((codes) =>
      codes.includes('speaker.read')
    );
    expect(groupsWithRead.map((g) => g.category)).toEqual(['Management']);
    expect(groupsWithRead[0].items.map((i) => i.routeName)).toEqual(['StaffSpeakers']);

    const groupsWithoutSpeaker = getAuthorizedStaffNavigationGroups((codes) =>
      codes.includes('attendance.scan')
    );
    expect(groupsWithoutSpeaker.flatMap((g) => g.items).some((i) => i.id === 'staff-speakers')).toBe(
      false
    );

    const speakerReaderMem = makeStaffMembership(['speaker.read'], { isStaff: undefined });
    expect(isMembershipStaffEligible(speakerReaderMem)).toBe(true);
  });

  it('validates add/edit speaker form rules accurately matching backend Zod schemas', () => {
    const createErrors = validateSpeakerForm(
      {
        name: '',
        email: 'bad-email',
        phone: '12',
        registrationId: 'bad id!',
        displayName: '',
        bio: '',
        designation: '',
        affiliation: '',
        department: '',
        country: '',
        city: '',
        expertiseInput: '',
        experience: '',
        speakerType: '',
        linkedinUrl: 'ftp://bad.link',
        websiteUrl: 'not-a-url',
        photoUrl: 'http://insecure.example.com/a.jpg',
        status: 'INVITED',
        internalNotes: '',
        password: 'weak',
        membershipId: '',
      },
      { mode: 'create-external' }
    );

    expect(createErrors.name).toBeTruthy();
    expect(createErrors.email).toBeTruthy();
    expect(createErrors.phone).toBeTruthy();
    expect(createErrors.registrationId).toBeTruthy();
    expect(createErrors.photoUrl).toContain('HTTPS');
    expect(createErrors.linkedinUrl).toBeTruthy();
    expect(createErrors.websiteUrl).toBeTruthy();
    expect(createErrors.password).toBeTruthy();
  });

  it('lists speakers with search, status/more filters, pagination, and hides Add button for read-only speaker staff', async () => {
    const mem = makeStaffMembership(['speaker.read']);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Meera', email: 'meera@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [mem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(makeEffectivePerms(['speaker.read']));
    mockedSpeakersApi.getOverview.mockResolvedValue(sampleOverview);
    mockedSpeakersApi.listSpeakers.mockResolvedValue({
      speakers: [sampleSpeaker],
      pagination: { page: 1, limit: 20, total: 25, totalPages: 2 },
    });

    const tree = await renderWithProviders(<StaffSpeakersScreen />);

    expect(mockedSpeakersApi.listSpeakers).toHaveBeenCalledWith('ed-1', {
      page: 1,
      limit: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(tree.root.findByProps({ testID: 'speaker-card-spk-1' })).toBeTruthy();
    expect(tree.root.findByProps({ testID: 'speakers-pagination' })).toBeTruthy();
    // Read-only user must NOT see "+ Add" button
    expect(tree.root.findAllByProps({ accessibilityLabel: '+ Add' })).toHaveLength(0);

    // Search triggers filtered query
    const searchInput = tree.root.findByProps({ testID: 'speaker-search-input' });
    await act(async () => {
      searchInput.props.onChangeText('Elena');
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'speaker-search-btn' }).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedSpeakersApi.listSpeakers).toHaveBeenLastCalledWith(
      'ed-1',
      expect.objectContaining({ search: 'Elena', page: 1 })
    );

    // Status filter updates query
    await act(async () => {
      tree.root.findByProps({ testID: 'speaker-status-filter-CONFIRMED' }).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedSpeakersApi.listSpeakers).toHaveBeenLastCalledWith(
      'ed-1',
      expect.objectContaining({ search: 'Elena', status: 'CONFIRMED', page: 1 })
    );
  });

  it('shows empty and error/retry states safely, and handles 403 without logging the user out', async () => {
    const mem = makeStaffMembership(['speaker.read', 'speaker.create']);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Meera', email: 'meera@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [mem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms(['speaker.read', 'speaker.create'])
    );
    mockedSpeakersApi.getOverview.mockResolvedValue(sampleOverview);
    mockedSpeakersApi.listSpeakers.mockRejectedValue({
      response: { status: 403, data: { message: 'Forbidden speaker access' } },
    });

    const tree = await renderWithProviders(<StaffSpeakersScreen />);
    expect(tree.root.findByProps({ testID: 'speakers-error-state' })).toBeTruthy();
    expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();

    // Retry recovers into empty state
    mockedSpeakersApi.listSpeakers.mockResolvedValue({
      speakers: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
    await act(async () => {
      tree.root.findByProps({ testID: 'speakers-retry-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(tree.root.findByProps({ testID: 'speakers-empty-state' })).toBeTruthy();
  });

  it('blocks unauthorized edition context mismatch via StaffAccessGuard without calling speaker APIs', async () => {
    mockRouteParams = { conferenceEditionId: 'ed-other' };
    const mem = makeStaffMembership(['speaker.read', 'speaker.manage'], {
      conferenceEditionId: 'ed-1',
    });
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Meera', email: 'meera@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [mem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms(['speaker.read', 'speaker.manage'], { conferenceEditionId: 'ed-1' })
    );

    const tree = await renderWithProviders(<StaffSpeakersScreen />);
    expect(tree.root.findByProps({ testID: 'staff-guard-denied' })).toBeTruthy();
    expect(mockedSpeakersApi.listSpeakers).not.toHaveBeenCalled();
  });

  it('renders SpeakerDetail with sessions, hides notes & actions for read-only staff, and executes confirmed status/revoke actions when authorized', async () => {
    mockRouteParams = { conferenceEditionId: 'ed-1', speakerId: 'spk-1' };

    // 1) Read-only staff check
    const memReadOnly = makeStaffMembership(['speaker.read']);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Meera', email: 'meera@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [memReadOnly],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(makeEffectivePerms(['speaker.read']));
    mockedSpeakersApi.getSpeakerDetail.mockResolvedValue(sampleSpeakerDetail);

    const readTree = await renderWithProviders(<StaffSpeakerDetailScreen />);
    expect(readTree.root.findByProps({ testID: 'speaker-session-sess-keynote-1' })).toBeTruthy();
    expect(readTree.root.findAllByProps({ testID: 'speaker-internal-notes' })).toHaveLength(0);
    expect(readTree.root.findAllByProps({ testID: 'speaker-edit-btn' })).toHaveLength(0);
    expect(readTree.root.findAllByProps({ testID: 'speaker-revoke-account-btn' })).toHaveLength(0);

    // Unmount first tree before second test setup
    await act(async () => {
      readTree.unmount();
    });
    mountedTrees = [];

    // 2) Full management staff check (revoke confirmation & status transition)
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms(['speaker.read', 'speaker.update', 'speaker.status.manage'])
    );
    mockedSpeakersApi.revokeAccount.mockResolvedValue({
      ...sampleSpeakerDetail,
      accountStatus: 'SUSPENDED',
    });

    const adminTree = await renderWithProviders(<StaffSpeakerDetailScreen />);
    expect(adminTree.root.findByProps({ testID: 'speaker-internal-notes' })).toBeTruthy();
    expect(adminTree.root.findByProps({ testID: 'speaker-edit-btn' })).toBeTruthy();
    expect(adminTree.root.findByProps({ testID: 'speaker-transition-WITHDRAWN' })).toBeTruthy();

    await act(async () => {
      adminTree.root.findByProps({ testID: 'speaker-revoke-account-btn' }).props.onPress();
    });
    const reasonInput = adminTree.root.findByProps({ testID: 'speaker-revoke-reason-input' });
    await act(async () => {
      reasonInput.props.onChangeText('Speaker requested cancellation');
    });
    await act(async () => {
      adminTree.root.findByProps({ testID: 'speaker-revoke-confirm-btn' }).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedSpeakersApi.revokeAccount).toHaveBeenCalledWith(
      'ed-1',
      'spk-1',
      'Speaker requested cancellation'
    );
  });

  it('handles Add External Speaker flow (validation error, duplicate API error, and successful creation) + Edit flow', async () => {
    const mem = makeStaffMembership(['speaker.create', 'speaker.update', 'speaker.status.manage']);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: { id: 'u1', name: 'Meera', email: 'meera@test.com', status: 'ACTIVE', emailVerified: true },
      session: mockSession,
      memberships: [mem],
    });
    mockedAuthApi.getEffectivePermissions.mockResolvedValue(
      makeEffectivePerms(['speaker.create', 'speaker.update', 'speaker.status.manage'])
    );
    mockedSpeakersApi.previewNextSpeakerId.mockResolvedValue({
      prefix: 'IIIC2027-SPK',
      previewSpeakerId: 'IIIC2027-SPK-015',
    });

    // 1) Create external flow
    mockRouteParams = { conferenceEditionId: 'ed-1', mode: 'create' };
    const createTree = await renderWithProviders(<StaffSpeakerFormScreen />);

    // Submit empty -> validation error, API NOT called
    await act(async () => {
      createTree.root.findByProps({ testID: 'speaker-form-submit-btn' }).props.onPress();
    });
    expect(createTree.root.findByProps({ testID: 'speaker-form-error' })).toBeTruthy();
    expect(mockedSpeakersApi.inviteExternal).not.toHaveBeenCalled();

    // Fill fields and test 409 API error, then success
    await act(async () => {
      createTree.root.findByProps({ testID: 'speaker-input-name' }).props.onChangeText('Dr. Vikram Seth');
      createTree.root.findByProps({ testID: 'speaker-input-email' }).props.onChangeText('vikram@inst.org');
      createTree.root.findByProps({ testID: 'speaker-input-affiliation' }).props.onChangeText('IISc Bangalore');
    });

    mockedSpeakersApi.inviteExternal.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: { code: 'SPEAKER_ALREADY_EXISTS' }, message: 'Duplicate' },
      },
    });
    await act(async () => {
      createTree.root.findByProps({ testID: 'speaker-form-submit-btn' }).props.onPress();
    });
    await flushMicrotasks();
    expect(createTree.root.findByProps({ testID: 'speaker-form-error' })).toBeTruthy();

    mockedSpeakersApi.inviteExternal.mockResolvedValueOnce({
      speakerId: 'spk-new-1',
      membershipId: 'mem-new-1',
      userId: 'u-new-1',
      registrationId: 'IIIC2027-SPK-015',
      name: 'Dr. Vikram Seth',
      email: 'vikram@inst.org',
      status: 'INVITED',
      accountStatus: 'PENDING',
      membershipStatus: 'PENDING',
      creationMethod: 'INVITATION_SENT',
      invitationDeliveryStatus: 'SENT',
    });
    await act(async () => {
      createTree.root.findByProps({ testID: 'speaker-form-submit-btn' }).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedSpeakersApi.inviteExternal).toHaveBeenCalledTimes(2);
    expect(createTree.root.findByProps({ testID: 'speaker-created-summary' })).toBeTruthy();

    await act(async () => {
      createTree.unmount();
    });
    mountedTrees = [];

    // 2) Edit speaker flow loads existing data and submits updated fields while preserving unchanged fields
    mockRouteParams = { conferenceEditionId: 'ed-1', mode: 'edit', speakerId: 'spk-1' };
    mockedSpeakersApi.getSpeakerDetail.mockResolvedValue(sampleSpeakerDetail);
    mockedSpeakersApi.updateProfile.mockResolvedValue({
      ...sampleSpeaker,
      designation: 'Director of AI Research',
    });

    const editTree = await renderWithProviders(<StaffSpeakerFormScreen />);
    await act(async () => {
      editTree.root
        .findByProps({ testID: 'speaker-input-designation' })
        .props.onChangeText('Director of AI Research');
    });
    await act(async () => {
      editTree.root.findByProps({ testID: 'speaker-form-submit-btn' }).props.onPress();
    });
    await flushMicrotasks();

    expect(mockedSpeakersApi.updateProfile).toHaveBeenCalledWith(
      'ed-1',
      'spk-1',
      expect.objectContaining({
        name: 'Elena Rostova',
        designation: 'Director of AI Research',
        affiliation: 'ETH Zurich',
        photoUrl: 'https://cdn.example.com/elena.jpg',
        status: 'CONFIRMED',
      })
    );
  });
});
