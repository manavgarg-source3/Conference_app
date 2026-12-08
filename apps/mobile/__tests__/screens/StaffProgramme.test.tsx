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
import { adminProgrammeApi } from '../../src/api/admin-programme.api';
import { secureStorage } from '../../src/services/secure-storage.service';
import { StaffProgrammeScreen } from '../../src/screens/admin/StaffProgrammeScreen';
import { StaffProgrammeSessionDetailScreen } from '../../src/screens/admin/StaffProgrammeSessionDetailScreen';
import { StaffProgrammeSessionFormScreen } from '../../src/screens/admin/StaffProgrammeSessionFormScreen';
import { StaffProgrammeSpeakerAssignScreen } from '../../src/screens/admin/StaffProgrammeSpeakerAssignScreen';
import { getAuthorizedStaffNavigationGroups } from '../../src/navigation/staff-navigation';
import { validateSessionForm } from '../../src/features/programme/programme-validation';
import {
  isoToLocalDateTime,
  localDateTimeToIso,
} from '../../src/features/programme/programme-time';
import { AppThemeProvider } from '../../src/theme';
import type { ConferenceMembership } from '../../src/types/conference';
import type { EffectivePermissionsResponse } from '../../src/types/permissions';
import type {
  EligibleSpeaker,
  ProgrammeOverview,
  ProgrammeTrack,
  ProgrammeVenue,
  PublishingHistoryEntry,
  ScheduleViewResult,
  SessionDetail,
  SessionDirectoryPage,
  SessionRecord,
} from '../../src/types/programme';

jest.mock('../../src/api/auth.api');
jest.mock('../../src/api/admin-programme.api');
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
const mockedProgApi = adminProgrammeApi as jest.Mocked<typeof adminProgrammeApi>;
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
  roles: [{ code: 'ORGANIZER', name: 'Organizer' }],
  permissionCodes,
  permissionsVersion: 1,
  isStaff: true,
  staffProfile: {
    firstName: 'Mohit',
    lastName: 'Garg',
    designation: 'Chair',
    department: 'Programme',
    staffTier: 'CHAIRPERSON',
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
  roles: [{ code: 'ORGANIZER', name: 'Organizer' }],
  permissionCodes,
  permissionsMetadata: [],
  permissionsVersion: 1,
  evaluatedAt: '2026-12-02T00:00:00.000Z',
  staffProfile: {
    firstName: 'Mohit',
    lastName: 'Garg',
    designation: 'Chair',
    department: 'Programme',
    staffTier: 'CHAIRPERSON',
    showOnMobileApp: true,
    isActive: true,
  },
  ...overrides,
});

const sampleTrack: ProgrammeTrack = {
  id: 'trk-1',
  conferenceEditionId: 'ed-1',
  name: 'AI & Robotics',
  description: 'Cutting edge AI sessions',
  displayOrder: 1,
  isActive: true,
  sessionCount: 2,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleVenues: ProgrammeVenue[] = [
  {
    id: 'ven-1',
    conferenceEditionId: 'ed-1',
    name: 'Main Convention Center',
    address: '100 Science Way',
    description: null,
    isActive: true,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    rooms: [
      {
        id: 'room-1',
        venueId: 'ven-1',
        conferenceEditionId: 'ed-1',
        name: 'Grand Hall A',
        roomCode: 'GHA-101',
        capacity: 300,
        description: null,
        isActive: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
  },
];

const sampleOverview: ProgrammeOverview = {
  timezone: 'Asia/Kolkata',
  totalSessions: 2,
  draftSessions: 1,
  scheduledSessions: 0,
  publishedSessions: 1,
  cancelledSessions: 0,
  completedSessions: 0,
  tracksCount: 1,
  venuesCount: 1,
  roomsCount: 1,
  byDay: [{ date: '2027-01-10', total: 2, published: 1 }],
};

const sampleSessionRecord: SessionRecord = {
  id: 'sess-rec-1',
  conferenceEditionId: 'ed-1',
  title: 'Opening AI Keynote',
  shortDescription: 'Future of clinical AI',
  description: 'Comprehensive opening keynote addressing diagnostic AI workflows.',
  sessionType: 'KEYNOTE',
  sessionDate: '2027-01-10',
  startTime: '2027-01-10T04:00:00.000Z',
  endTime: '2027-01-10T05:30:00.000Z',
  timezone: 'Asia/Kolkata',
  status: 'DRAFT',
  publishJobStatus: 'NONE',
  displayOrder: 0,
  track: { id: 'trk-1', name: 'AI & Robotics' },
  room: {
    id: 'room-1',
    name: 'Grand Hall A',
    roomCode: 'GHA-101',
    venueName: 'Main Convention Center',
    capacity: 300,
  },
  speakers: [
    {
      assignmentId: 'asg-1',
      speakerProfileId: 'spk-1',
      role: 'KEYNOTE_SPEAKER',
      displayOrder: 0,
      isModerator: false,
      name: 'Dr. Kavita Rao',
      affiliation: 'AIIMS',
      designation: 'Professor',
      photoUrl: null,
      speakerStatus: 'CONFIRMED',
    },
  ],
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const sampleSessionDetail: SessionDetail = {
  ...sampleSessionRecord,
  track: sampleTrack,
  room: {
    id: 'room-1',
    name: 'Grand Hall A',
    roomCode: 'GHA-101',
    venueName: 'Main Convention Center',
    capacity: 300,
    venue: sampleVenues[0],
  },
  speakers: [
    {
      ...sampleSessionRecord.speakers[0],
      speaker: {
        id: 'spk-1',
        name: 'Dr. Kavita Rao',
        affiliation: 'AIIMS',
        designation: 'Professor',
        bio: 'Leading AI researcher',
        photoUrl: null,
        status: 'CONFIRMED',
      },
    },
  ],
};

const sampleDirectoryPage: SessionDirectoryPage = {
  sessions: [sampleSessionRecord],
  pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

const sampleScheduleResult: ScheduleViewResult = {
  groupBy: 'date',
  groups: [
    {
      label: '2027-01-10',
      sessions: [
        {
          id: 'sess-rec-1',
          title: 'Opening AI Keynote',
          shortDescription: null,
          sessionType: 'KEYNOTE',
          sessionDate: '2027-01-10',
          startTime: '2027-01-10T04:00:00.000Z',
          endTime: '2027-01-10T05:30:00.000Z',
          timezone: 'Asia/Kolkata',
          status: 'PUBLISHED',
          track: { id: 'trk-1', name: 'AI & Robotics' },
          room: {
            id: 'room-1',
            name: 'Grand Hall A',
            roomCode: 'GHA-101',
            venueName: 'Main Convention Center',
          },
          speakers: [
            {
              id: 'spk-1',
              name: 'Dr. Kavita Rao',
              role: 'KEYNOTE_SPEAKER',
              isModerator: false,
              affiliation: 'AIIMS',
              photoUrl: null,
            },
          ],
        },
        {
          id: 'sess-rec-2',
          title: 'Parallel Ethics Panel',
          shortDescription: null,
          sessionType: 'PANEL',
          sessionDate: '2027-01-10',
          startTime: '2027-01-10T04:30:00.000Z',
          endTime: '2027-01-10T06:00:00.000Z',
          timezone: 'Asia/Kolkata',
          status: 'SCHEDULED',
          track: { id: 'trk-2', name: 'Ethics' },
          room: {
            id: 'room-2',
            name: 'Hall B',
            roomCode: 'HB-102',
            venueName: 'Main Convention Center',
          },
          speakers: [],
        },
      ],
    },
  ],
};

const sampleEligibleSpeakers: EligibleSpeaker[] = [
  {
    id: 'spk-1',
    name: 'Dr. Kavita Rao',
    affiliation: 'AIIMS',
    designation: 'Professor',
    status: 'CONFIRMED',
    photoUrl: null,
  },
  {
    id: 'spk-2',
    name: 'Dr. Arjun Sethi',
    affiliation: 'IIT Delhi',
    designation: 'Associate Professor',
    status: 'CONFIRMED',
    photoUrl: null,
  },
];

const sampleHistory: PublishingHistoryEntry[] = [
  {
    id: 'hist-1',
    action: 'programme.session.created',
    metadata: { status: 'DRAFT' },
    createdAt: '2026-12-01T10:00:00.000Z',
    actor: { id: 'user-actor-1', name: 'Mohit Garg', email: 'mohit@conf.org' },
  },
];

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

describe('Mobile Programme Management', () => {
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

  const setupAuthSession = (permissions: string[]) => {
    const membership = makeStaffMembership(permissions);
    const effective = makeEffectivePerms(permissions);
    mockedAuthApi.getCurrentUser.mockResolvedValue({
      user: {
        id: 'user-actor-1',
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

  describe('Navigation, Timezone Conversion & Validation', () => {
    it('exposes Programme & Schedule in Management nav only with programme permissions', () => {
      const authorized = getAuthorizedStaffNavigationGroups((codes) =>
        codes.includes('programme.read')
      );
      expect(
        authorized.find((g) => g.category === 'Management')?.items.map((i) => i.routeName)
      ).toContain('StaffProgramme');

      const denied = getAuthorizedStaffNavigationGroups((codes) =>
        codes.includes('speaker.read')
      );
      expect(
        denied.find((g) => g.category === 'Management')?.items.map((i) => i.routeName) ?? []
      ).not.toContain('StaffProgramme');
    });

    it('grants staff mode eligibility for granular programme permissions and converts conference timezone accurately', () => {
      expect(
        isMembershipStaffEligible(makeStaffMembership(['programme.session.update']))
      ).toBe(true);

      const iso = localDateTimeToIso('2027-01-10T09:30', 'Asia/Kolkata');
      expect(iso).toBe('2027-01-10T04:00:00.000Z');
      expect(isoToLocalDateTime(iso, 'Asia/Kolkata')).toBe('2027-01-10T09:30');
    });

    it('validates required title, date/time ordering, and scheduled requirements', () => {
      const errors = validateSessionForm(
        {
          title: '',
          shortDescription: '',
          description: '',
          sessionType: 'PRESENTATION',
          trackId: '',
          roomId: '',
          sessionDate: '2027-02-31',
          startTimeText: '14:00',
          endTimeText: '13:00',
          status: 'SCHEDULED',
          displayOrder: '-1',
        },
        { mode: 'create' }
      );
      expect(errors.title).toBeDefined();
      expect(errors.sessionDate).toBeDefined();
      expect(errors.endTimeText).toContain('after start time');
      expect(errors.displayOrder).toBeDefined();
    });
  });

  describe('StaffProgrammeScreen Overview, Filters, Schedule & Tracks', () => {
    it('blocks unauthorized users missing programme.read / agenda.read', async () => {
      setupAuthSession(['speaker.read']);
      const tree = await renderWithProviders(<StaffProgrammeScreen />);
      expect(extractAllText(tree)).toContain('Access Restricted');
      expect(mockedProgApi.listSessions).not.toHaveBeenCalled();
    });

    it('renders overview KPIs, sessions list, search/filters, schedule overlapping slots, and tracks management', async () => {
      setupAuthSession([
        'programme.read',
        'programme.session.create',
        'programme.track.manage',
      ]);
      mockedProgApi.getOverview.mockResolvedValue(sampleOverview);
      mockedProgApi.listTracks.mockResolvedValue([sampleTrack]);
      mockedProgApi.listVenues.mockResolvedValue(sampleVenues);
      mockedProgApi.listSessions.mockResolvedValue(sampleDirectoryPage);
      mockedProgApi.getSchedule.mockResolvedValue(sampleScheduleResult);
      mockedProgApi.createTrack.mockResolvedValue(sampleTrack);

      const tree = await renderWithProviders(<StaffProgrammeScreen />);
      const text = extractAllText(tree);
      expect(text).toContain('Opening AI Keynote');
      expect(text).toContain('AI & Robotics');
      expect(text).toContain('Main Convention Center • Grand Hall A (Cap 300)');
      expect(text).toContain('Dr. Kavita Rao');
      expect(text).toContain('+ Add');

      // Search & status filter
      await act(async () => {
        tree.root
          .findByProps({ testID: 'programme-search-input' })
          .props.onChangeText('keynote');
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'programme-search-submit' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedProgApi.listSessions).toHaveBeenLastCalledWith(
        'ed-1',
        expect.objectContaining({ q: 'keynote', page: 1 })
      );

      // Select venue filter -> sends server-side venueId without client-side truncation
      await act(async () => {
        tree.root.findByProps({ testID: 'programme-more-filters-toggle' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'programme-venue-filter-ven-1' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedProgApi.listSessions).toHaveBeenLastCalledWith(
        'ed-1',
        expect.objectContaining({ venueId: 'ven-1', page: 1 })
      );

      // Switch to Schedule tab and verify overlapping sessions are both shown & flagged
      await act(async () => {
        tree.root.findByProps({ testID: 'programme-tab-schedule' }).props.onPress();
      });
      await flushMicrotasks();

      const scheduleText = extractAllText(tree);
      expect(scheduleText).toContain('Opening AI Keynote');
      expect(scheduleText).toContain('Parallel Ethics Panel');
      expect(scheduleText).toContain('Overlapping Slot');

      // Switch to Tracks tab & create a track
      await act(async () => {
        tree.root.findByProps({ testID: 'programme-tab-tracks' }).props.onPress();
      });
      await flushMicrotasks();

      await act(async () => {
        tree.root.findByProps({ testID: 'programme-create-track-btn' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'track-name-input' }).props.onChangeText('Digital Health');
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'track-save-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedProgApi.createTrack).toHaveBeenCalledWith(
        'ed-1',
        expect.objectContaining({ name: 'Digital Health' })
      );
    });

    it('refreshes permissions without logging out on 403 error', async () => {
      setupAuthSession(['programme.read']);
      mockedProgApi.getOverview.mockResolvedValue(sampleOverview);
      mockedProgApi.listTracks.mockResolvedValue([]);
      mockedProgApi.listVenues.mockResolvedValue([]);
      mockedProgApi.listSessions.mockRejectedValue({
        response: { status: 403, data: { error: { message: 'Forbidden programme' } } },
      });

      const tree = await renderWithProviders(<StaffProgrammeScreen />);
      expect(extractAllText(tree)).toContain('Access Denied');
      expect(mockedAuthApi.getEffectivePermissions).toHaveBeenCalledTimes(2);
      expect(mockedAuthApi.logout).not.toHaveBeenCalled();
      expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();
    });

    it('gates Set Delay button by update/manage permission, validates inputs, confirms & applies bulk delay cleanly', async () => {
      // Read-only user must NOT see Set Delay trigger
      setupAuthSession(['programme.read']);
      mockedProgApi.getOverview.mockResolvedValue(sampleOverview);
      mockedProgApi.listTracks.mockResolvedValue([sampleTrack]);
      mockedProgApi.listVenues.mockResolvedValue(sampleVenues);
      mockedProgApi.listSessions.mockResolvedValue(sampleDirectoryPage);

      const readOnlyTree = await renderWithProviders(<StaffProgrammeScreen />);
      expect(
        readOnlyTree.root.findAllByProps({ testID: 'programme-set-delay-btn' })
      ).toHaveLength(0);

      // Authorized update user sees Set Delay, validates 0 / invalid date, submits with confirmation & refreshes caches
      queryClient.clear();
      setupAuthSession(['programme.read', 'programme.session.update']);
      mockedProgApi.applySessionDelay.mockResolvedValue({
        affectedCount: 2,
        delayMinutes: 30,
        scope: 'ALL_ON_DATE',
        updatedSessions: [
          {
            id: 'sess-rec-1',
            title: 'Opening AI Keynote',
            startTime: '2027-01-10T04:30:00.000Z',
            endTime: '2027-01-10T06:00:00.000Z',
          },
        ],
      });

      const tree = await renderWithProviders(<StaffProgrammeScreen />);
      await act(async () => {
        tree.root.findByProps({ testID: 'programme-set-delay-btn' }).props.onPress();
      });
      await flushMicrotasks();

      // Test validation failure for delay=0 and ALL_ON_DATE missing date
      await act(async () => {
        tree.root.findByProps({ testID: 'delay-minutes-input' }).props.onChangeText('0');
        tree.root.findByProps({ testID: 'delay-scope-ALL_ON_DATE' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'delay-review-btn' }).props.onPress();
      });
      expect(extractAllText(tree)).toContain('between 1 and 720 minutes');
      expect(extractAllText(tree)).toContain('YYYY-MM-DD');

      // Enter valid delay + date + reason, proceed to confirmation step
      await act(async () => {
        tree.root.findByProps({ testID: 'delay-preset-30' }).props.onPress();
        tree.root.findByProps({ testID: 'delay-date-input' }).props.onChangeText('2027-01-10');
        tree.root.findByProps({ testID: 'delay-reason-input' }).props.onChangeText('Keynote ran long');
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'delay-review-btn' }).props.onPress();
      });
      expect(extractAllText(tree)).toContain('Confirm Schedule Shift');

      const callsBeforeSubmit = mockedProgApi.listSessions.mock.calls.length;
      // Trigger twice in same turn to verify duplicate submission protection
      await act(async () => {
        const submitBtn = tree.root.findByProps({ testID: 'delay-confirm-submit-btn' });
        submitBtn.props.onPress();
        submitBtn.props.onPress();
      });
      await flushMicrotasks();

      expect(mockedProgApi.applySessionDelay).toHaveBeenCalledTimes(1);
      expect(mockedProgApi.applySessionDelay).toHaveBeenCalledWith('ed-1', {
        delayMinutes: 30,
        scope: 'ALL_ON_DATE',
        sessionDate: '2027-01-10',
        reason: 'Keynote ran long',
      });
      expect(mockedProgApi.listSessions.mock.calls.length).toBeGreaterThan(callsBeforeSubmit);

      // Re-open and test API error / conflict preserves user input
      mockedProgApi.applySessionDelay.mockRejectedValueOnce({
        response: {
          status: 409,
          data: { error: { code: 'SCHEDULE_CONFLICT', message: 'Conflicting booking detected' } },
        },
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'programme-set-delay-btn' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'delay-review-btn' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'delay-confirm-submit-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(
        tree.root.findByProps({ testID: 'delay-modal-error' }).props.children
      ).toContain('Conflicting booking detected');
      expect(
        tree.root.findByProps({ testID: 'delay-date-input' }).props.value
      ).toBe('2027-01-10');
    });
  });

  describe('StaffProgrammeSessionDetailScreen & Publish Authorization Separation', () => {
    it('DENIES publish UI controls to update-only staff (`programme.session.update` without `programme.session.publish`)', async () => {
      setupAuthSession(['programme.read', 'programme.session.update']);
      mockRouteParams = { conferenceEditionId: 'ed-1', sessionId: 'sess-rec-1' };
      mockedProgApi.getSession.mockResolvedValue(sampleSessionDetail);
      mockedProgApi.getPublishingHistory.mockResolvedValue(sampleHistory);

      const tree = await renderWithProviders(<StaffProgrammeSessionDetailScreen />);
      expect(
        tree.root.findByProps({ testID: 'session-detail-edit-btn' })
      ).toBeTruthy();
      expect(
        tree.root.findByProps({ testID: 'session-detail-mark-scheduled-btn' })
      ).toBeTruthy();
      // MUST NOT show Publish / Schedule Publish / Unpublish buttons
      expect(
        tree.root.findAllByProps({ testID: 'session-detail-publish-btn' })
      ).toHaveLength(0);
      expect(
        tree.root.findAllByProps({ testID: 'session-detail-schedule-publish-btn' })
      ).toHaveLength(0);
      expect(
        tree.root.findAllByProps({ testID: 'session-detail-unpublish-btn' })
      ).toHaveLength(0);
    });

    it('handles backend 403 publish denial without logging out and allows authorized publish + unpublish', async () => {
      setupAuthSession([
        'programme.read',
        'programme.session.publish',
        'programme.speaker.assign',
        'speaker.read',
      ]);
      mockRouteParams = { conferenceEditionId: 'ed-1', sessionId: 'sess-rec-1' };
      mockedProgApi.getSession.mockResolvedValue(sampleSessionDetail);
      mockedProgApi.getPublishingHistory.mockResolvedValue(sampleHistory);
      mockedProgApi.publishNow.mockResolvedValue({
        ...sampleSessionRecord,
        status: 'PUBLISHED',
      });

      const tree = await renderWithProviders(<StaffProgrammeSessionDetailScreen />);
      const text = extractAllText(tree);
      expect(text).toContain('Grand Hall A (GHA-101)');
      expect(text).toContain('300 seats');
      expect(text).toContain('Dr. Kavita Rao');

      await act(async () => {
        tree.root.findByProps({ testID: 'session-speaker-item-spk-1' }).props.onPress();
      });
      expect(mockNavigate).toHaveBeenCalledWith('StaffSpeakerDetail', {
        conferenceEditionId: 'ed-1',
        speakerId: 'spk-1',
      });

      await act(async () => {
        tree.root.findByProps({ testID: 'session-detail-publish-btn' }).props.onPress();
      });
      await act(async () => {
        tree.root.findByProps({ testID: 'lifecycle-confirm-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedProgApi.publishNow).toHaveBeenCalledWith('ed-1', 'sess-rec-1');

      // Now verify backend 403 denial on unpublish refreshes permissions without logout
      queryClient.clear();
      mockedProgApi.getSession.mockResolvedValue({
        ...sampleSessionDetail,
        status: 'PUBLISHED',
      });
      mockedProgApi.unpublishSession.mockRejectedValue({
        response: {
          status: 403,
          data: { error: { message: 'Publishing permission required' } },
        },
      });
      const deniedTree = await renderWithProviders(<StaffProgrammeSessionDetailScreen />);
      await act(async () => {
        deniedTree.root.findByProps({ testID: 'session-detail-unpublish-btn' }).props.onPress();
      });
      await act(async () => {
        deniedTree.root.findByProps({ testID: 'lifecycle-confirm-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(
        deniedTree.root.findByProps({ testID: 'session-detail-action-error' }).props.children
      ).toContain('Publishing permission required');
      expect(mockedAuthApi.logout).not.toHaveBeenCalled();
      expect(mockedSecureStorage.clearTokens).not.toHaveBeenCalled();
    });
  });

  describe('StaffProgrammeSessionFormScreen & StaffProgrammeSpeakerAssignScreen', () => {
    it('creates and edits sessions converting local conference timezone and surfacing 409 conflicts', async () => {
      setupAuthSession([
        'programme.read',
        'programme.session.create',
        'programme.session.update',
      ]);
      mockRouteParams = { conferenceEditionId: 'ed-1', mode: 'create' };
      mockedProgApi.getOverview.mockResolvedValue(sampleOverview);
      mockedProgApi.listTracks.mockResolvedValue([sampleTrack]);
      mockedProgApi.listVenues.mockResolvedValue(sampleVenues);
      mockedProgApi.createSession.mockResolvedValue(sampleSessionRecord);

      const tree = await renderWithProviders(<StaffProgrammeSessionFormScreen />);
      await act(async () => {
        tree.root
          .findByProps({ testID: 'session-title-input' })
          .props.onChangeText('Clinical Genomics');
        tree.root.findByProps({ testID: 'session-type-WORKSHOP' }).props.onPress();
        tree.root
          .findByProps({ testID: 'session-date-input' })
          .props.onChangeText('2027-01-10');
        tree.root
          .findByProps({ testID: 'session-start-time-input' })
          .props.onChangeText('09:30');
        tree.root
          .findByProps({ testID: 'session-end-time-input' })
          .props.onChangeText('11:00');
        tree.root.findByProps({ testID: 'session-track-trk-1' }).props.onPress();
        tree.root.findByProps({ testID: 'session-room-room-1' }).props.onPress();
      });

      await act(async () => {
        tree.root.findByProps({ testID: 'session-form-submit-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedProgApi.createSession).toHaveBeenCalledWith(
        'ed-1',
        expect.objectContaining({
          title: 'Clinical Genomics',
          sessionType: 'WORKSHOP',
          trackId: 'trk-1',
          roomId: 'room-1',
          sessionDate: '2027-01-10',
          startTime: '2027-01-10T04:00:00.000Z',
          endTime: '2027-01-10T05:30:00.000Z',
          timezone: 'Asia/Kolkata',
          status: 'DRAFT',
        })
      );

      // Edit mode 409 room/speaker conflict
      mockRouteParams = {
        conferenceEditionId: 'ed-1',
        mode: 'edit',
        sessionId: 'sess-rec-1',
      };
      mockedProgApi.getSession.mockResolvedValue(sampleSessionDetail);
      mockedProgApi.updateSession.mockRejectedValue({
        response: {
          status: 409,
          data: {
            error: {
              code: 'SCHEDULE_CONFLICT',
              message: 'Room Grand Hall A is already booked for this slot',
            },
          },
        },
      });

      const editTree = await renderWithProviders(<StaffProgrammeSessionFormScreen />);
      await act(async () => {
        editTree.root.findByProps({ testID: 'session-form-submit-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(
        editTree.root.findByProps({ testID: 'session-form-banner-error' }).props.children
      ).toContain('Room Grand Hall A is already booked');
    });

    it('shows SCHEDULED initial status when publish OR manage permission is held, and hides it for update-only staff', async () => {
      setupAuthSession(['programme.read', 'programme.session.create', 'programme.session.update']);
      mockRouteParams = { conferenceEditionId: 'ed-1', mode: 'create' };
      mockedProgApi.getOverview.mockResolvedValue(sampleOverview);
      mockedProgApi.listTracks.mockResolvedValue([sampleTrack]);
      mockedProgApi.listVenues.mockResolvedValue(sampleVenues);

      const updateOnlyTree = await renderWithProviders(<StaffProgrammeSessionFormScreen />);
      expect(
        updateOnlyTree.root.findAllByProps({ testID: 'session-init-status-SCHEDULED' })
      ).toHaveLength(0);

      queryClient.clear();
      setupAuthSession(['programme.read', 'programme.session.create', 'programme.session.publish']);
      const publishTree = await renderWithProviders(<StaffProgrammeSessionFormScreen />);
      expect(
        publishTree.root.findByProps({ testID: 'session-init-status-SCHEDULED' })
      ).toBeTruthy();

      queryClient.clear();
      setupAuthSession(['programme.manage']);
      const manageTree = await renderWithProviders(<StaffProgrammeSessionFormScreen />);
      expect(
        manageTree.root.findByProps({ testID: 'session-init-status-SCHEDULED' })
      ).toBeTruthy();
    });

    it('filters already-assigned speakers, prevents duplicates, and assigns eligible speaker', async () => {
      setupAuthSession(['programme.read', 'programme.speaker.assign']);
      mockRouteParams = { conferenceEditionId: 'ed-1', sessionId: 'sess-rec-1' };
      mockedProgApi.getSession.mockResolvedValue(sampleSessionDetail);
      mockedProgApi.listEligibleSpeakers.mockResolvedValue(sampleEligibleSpeakers);
      mockedProgApi.assignSpeaker.mockResolvedValue({ id: 'asg-2' });

      const tree = await renderWithProviders(<StaffProgrammeSpeakerAssignScreen />);
      // spk-1 is already assigned, so only spk-2 should appear as eligible option
      expect(
        tree.root.findAllByProps({ testID: 'eligible-speaker-option-spk-1' })
      ).toHaveLength(0);
      const spk2Option = tree.root.findByProps({
        testID: 'eligible-speaker-option-spk-2',
      });

      await act(async () => {
        spk2Option.props.onPress();
        tree.root.findByProps({ testID: 'assign-role-MODERATOR' }).props.onPress();
        tree.root.findByProps({ testID: 'assign-moderator-switch' }).props.onValueChange(true);
      });

      await act(async () => {
        tree.root.findByProps({ testID: 'assign-speaker-submit-btn' }).props.onPress();
      });
      await flushMicrotasks();

      expect(mockedProgApi.assignSpeaker).toHaveBeenCalledWith('ed-1', 'sess-rec-1', {
        speakerProfileId: 'spk-2',
        role: 'MODERATOR',
        isModerator: true,
        displayOrder: 0,
      });
    });
  });
});
