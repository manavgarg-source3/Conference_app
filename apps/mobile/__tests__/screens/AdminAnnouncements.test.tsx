import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, TextInput } from 'react-native';
import { AuthProvider, useAuth } from '../../src/features/auth/AuthContext';
import { PermissionProvider } from '../../src/features/auth/PermissionContext';
import { authApi } from '../../src/api/auth.api';
import { adminAnnouncementsApi } from '../../src/api/admin-announcements.api';
import { adminProgrammeApi } from '../../src/api/admin-programme.api';
import { secureStorage } from '../../src/services/secure-storage.service';
import { AdminAnnouncementsScreen } from '../../src/screens/admin/AdminAnnouncementsScreen';
import { AdminAnnouncementDetailScreen } from '../../src/screens/admin/AdminAnnouncementDetailScreen';
import { AdminAnnouncementFormScreen } from '../../src/screens/admin/AdminAnnouncementFormScreen';
import {
  getAuthorizedStaffNavigationGroups,
  STAFF_ROUTE_REQUIRED_PERMISSIONS,
} from '../../src/navigation/staff-navigation';
import { AppThemeProvider } from '../../src/theme';
import type { AdminAnnouncementRecord } from '../../src/types/announcement';
import type { ConferenceMembership } from '../../src/types/conference';
import type { EffectivePermissionsResponse } from '../../src/types/permissions';

jest.mock('../../src/api/auth.api');
jest.mock('../../src/api/admin-announcements.api');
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

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useNavigation: () => ({
      navigate: mockNavigate,
      replace: mockReplace,
      goBack: mockGoBack,
    }),
  };
});

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;
const mockedAnnApi = adminAnnouncementsApi as jest.Mocked<typeof adminAnnouncementsApi>;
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
  overrides: Partial<ConferenceMembership> = {},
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
  roles: [{ code: 'ORGANIZER', name: 'Organizer' }],
  permissionCodes,
  permissionsVersion: 1,
  isStaff: true,
  staffProfile: {
    firstName: 'Comms',
    lastName: 'Lead',
    designation: 'Lead',
    department: 'Communications',
    staffTier: 'CHAIRPERSON',
    showOnMobileApp: true,
    isActive: true,
  },
  ...overrides,
});

const makePermissionsResponse = (
  permissionCodes: string[],
  conferenceEditionId = 'ed-1',
): EffectivePermissionsResponse => ({
  userId: 'user-staff-1',
  conferenceEditionId,
  membershipId: 'mem-staff-1',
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
    firstName: 'Comms',
    lastName: 'Lead',
    designation: 'Lead',
    department: 'Communications',
    staffTier: 'CHAIRPERSON',
    showOnMobileApp: true,
    isActive: true,
  },
});

const sampleDraft: AdminAnnouncementRecord = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'Shuttle Departure Notice',
  summary: 'Buses leave gate 2 at 08:00',
  body: 'All attendees departing from North Hotel should gather at Gate 2 by 07:45 IST.',
  priority: 'IMPORTANT',
  status: 'DRAFT',
  createdAt: '2027-01-09T10:00:00.000Z',
  updatedAt: '2027-01-09T10:00:00.000Z',
  scheduledAt: null,
  publishedAt: null,
  expiresAt: null,
  archivedAt: null,
  audiences: ['PARTICIPANTS'],
  tracks: [],
  authorName: 'Comms Lead',
  recipientCount: 0,
};

const samplePublished: AdminAnnouncementRecord = {
  ...sampleDraft,
  id: '22222222-2222-2222-2222-222222222222',
  title: 'Keynote Room Update',
  status: 'PUBLISHED',
  priority: 'URGENT',
  publishedAt: '2027-01-10T04:00:00.000Z',
  recipientCount: 250,
};

const collectText = (root: ReactTestRenderer.ReactTestInstance): string => {
  const parts: string[] = [];
  const visit = (node: ReactTestRenderer.ReactTestInstance) => {
    for (const child of node.children) {
      if (typeof child === 'string' || typeof child === 'number') {
        parts.push(String(child));
      } else {
        visit(child);
      }
    }
  };
  visit(root);
  return parts.join(' ');
};

const flushMicrotasks = async () => {
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
  });
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 0));
  });
};

const findTouchableByText = (
  root: ReactTestRenderer.ReactTestInstance,
  label: string,
) =>
  root.findAll(
    (node) =>
      typeof node.props?.onPress === 'function' &&
      node.findAll(
        (child) =>
          (child.type as unknown) === 'Text' &&
          collectText(child).includes(label),
      ).length > 0,
  );

const setupAuth = async (
  permissionCodes: string[],
  editionId = 'ed-1',
  extraMemberships: ConferenceMembership[] = [],
) => {
  const primary = makeStaffMembership(permissionCodes, {
    conferenceEditionId: editionId,
  });
  mockedSecureStorage.getTokens.mockResolvedValue({
    accessToken: 'token-1',
    refreshToken: 'refresh-1',
  });
  mockedAuthApi.getCurrentUser.mockResolvedValue({
    user: {
      id: 'user-staff-1',
      email: 'comms@iiic.org',
      name: 'Comms Lead',
      phone: null,
      status: 'ACTIVE',
      emailVerified: true,
    },
    memberships: [primary, ...extraMemberships],
    session: mockSession,
  });
  mockedAuthApi.getEffectivePermissions.mockImplementation(async (id) =>
    makePermissionsResponse(permissionCodes, id),
  );
};

const renderScreen = async (element: React.ReactElement, queryClient?: QueryClient) => {
  const client =
    queryClient ||
    new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false },
      },
    });
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <AppThemeProvider>
        <QueryClientProvider client={client}>
          <AuthProvider>
            <PermissionProvider>{element}</PermissionProvider>
          </AuthProvider>
        </QueryClientProvider>
      </AppThemeProvider>,
    );
  });
  await flushMicrotasks();
  return { renderer, queryClient: client };
};

describe('Step 6 — Admin Mobile Announcements Management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage as any).__resetStore();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('displays server metrics, applies filters/date validation, and handles pagination', async () => {
    await setupAuth(['announcement.admin.read', 'announcement.create']);
    mockedAnnApi.list.mockResolvedValue({
      announcements: [sampleDraft, samplePublished],
      pagination: { page: 1, limit: 20, total: 25, totalPages: 2 },
      metrics: {
        total: 25,
        draft: 4,
        scheduled: 3,
        published: 16,
        archived: 2,
        unreadRecipients: 42,
      },
    });

    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;
    const { renderer } = await renderScreen(
      <AdminAnnouncementsScreen
        navigation={navProp}
        route={{
          key: 'AdminAnn-1',
          name: 'AdminAnnouncements',
          params: { conferenceEditionId: 'ed-1' },
        }}
      />,
    );

    const text = collectText(renderer.root);
    expect(text).toContain('TOTAL');
    expect(text).toContain('25');
    expect(text).toContain('UNREAD');
    expect(text).toContain('42');
    expect(text).toContain('Shuttle Departure Notice');
    expect(text).toContain('Keynote Room Update');
    expect(text).toContain('+ New');

    // Date validation: From > To
    const inputs = renderer.root.findAllByType(TextInput);
    await act(async () => {
      inputs[1].props.onChangeText('2027-01-12');
      inputs[2].props.onChangeText('2027-01-10');
    });
    const applyDatesBtn = findTouchableByText(renderer.root, 'Apply Dates')[0];
    await act(async () => {
      applyDatesBtn.props.onPress();
    });
    expect(collectText(renderer.root)).toContain(
      'Published From must be on or before Published To.',
    );

    // Status filter updates query params cleanly
    const draftChip = findTouchableByText(renderer.root, 'DRAFT').find(
      (b) => collectText(b).trim() === 'DRAFT',
    )!;
    await act(async () => {
      draftChip.props.onPress();
    });
    await flushMicrotasks();

    expect(mockedAnnApi.list).toHaveBeenLastCalledWith(
      'ed-1',
      expect.objectContaining({ status: 'DRAFT', page: 1 }),
    );
  });

  it('creates draft, validates required fields, hides ORGANIZERS without announcement.target.admin, and previews plain text', async () => {
    await setupAuth(['announcement.create', 'announcement.publish']);
    mockedAnnApi.eligibleAudiences.mockResolvedValue({
      audiences: [
        { code: 'ALL_MEMBERS', name: 'All active members' },
        { code: 'PARTICIPANTS', name: 'Participants' },
        { code: 'SPEAKERS', name: 'Speakers' },
        {
          code: 'ORGANIZERS',
          name: 'Organizers and administrators',
          requiresPermission: 'announcement.target.admin',
        },
        { code: 'TRACK_SPECIFIC', name: 'Track chairs and assigned speakers' },
      ],
      canTargetOrganizers: false,
      timezone: 'Asia/Kolkata',
      tracks: [{ id: '33333333-3333-3333-3333-333333333333', name: 'AI Systems' }],
    });
    mockedAnnApi.create.mockResolvedValue(sampleDraft);

    const navProp = {
      navigate: mockNavigate,
      replace: mockReplace,
      goBack: mockGoBack,
    } as any;
    const { renderer } = await renderScreen(
      <AdminAnnouncementFormScreen
        navigation={navProp}
        route={{
          key: 'AdminAnnForm-1',
          name: 'AdminAnnouncementForm',
          params: { conferenceEditionId: 'ed-1', mode: 'create' },
        }}
      />,
    );

    const initialText = collectText(renderer.root);
    expect(initialText).not.toContain('Organizers and administrators');

    // Validation error when submitting empty form
    const saveDraftBtn = findTouchableByText(renderer.root, 'Save Draft')[0];
    await act(async () => {
      saveDraftBtn.props.onPress();
    });
    expect(collectText(renderer.root)).toContain(
      'Title must be between 3 and 180 characters.',
    );

    // Populate fields cleanly
    const inputs = renderer.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Shuttle Departure Notice');
      inputs[1].props.onChangeText('Gate 2 departure');
      inputs[2].props.onChangeText('Shuttles leave at 08:00 sharp.');
    });

    const participantsRow = findTouchableByText(renderer.root, 'Participants')[0];
    await act(async () => {
      participantsRow.props.onPress();
    });

    // Open mobile preview modal
    const previewBtn = findTouchableByText(renderer.root, 'Preview Notice')[0];
    await act(async () => {
      previewBtn.props.onPress();
    });
    expect(collectText(renderer.root)).toContain('Mobile Notice Preview');
    expect(collectText(renderer.root)).toContain('Shuttles leave at 08:00 sharp.');

    await act(async () => {
      saveDraftBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(mockedAnnApi.create).toHaveBeenCalledWith(
      'ed-1',
      expect.objectContaining({
        title: 'Shuttle Departure Notice',
        body: 'Shuttles leave at 08:00 sharp.',
        audiences: ['PARTICIPANTS'],
        trackIds: [],
      }),
    );
    expect(mockReplace).toHaveBeenCalledWith('AdminAnnouncementDetail', {
      conferenceEditionId: 'ed-1',
      announcementId: sampleDraft.id,
    });
  });

  it('prevents editing non-DRAFT announcement and runs publish/archive lifecycle with confirmation & analytics', async () => {
    await setupAuth([
      'announcement.admin.read',
      'announcement.update',
      'announcement.publish',
      'announcement.archive',
      'announcement.analytics.read',
    ]);
    mockedProgApi.listTracks.mockResolvedValue([]);

    // Trying to open edit form on PUBLISHED announcement shows lifecycle restriction
    mockedAnnApi.get.mockResolvedValue(samplePublished);
    const navProp = {
      navigate: mockNavigate,
      replace: mockReplace,
      goBack: mockGoBack,
    } as any;
    const lockedForm = await renderScreen(
      <AdminAnnouncementFormScreen
        navigation={navProp}
        route={{
          key: 'AdminAnnForm-locked',
          name: 'AdminAnnouncementForm',
          params: {
            conferenceEditionId: 'ed-1',
            mode: 'edit',
            announcementId: samplePublished.id,
          },
        }}
      />,
    );
    expect(collectText(lockedForm.renderer.root)).toContain(
      'Only DRAFT announcements can be edited',
    );

    // Viewing detail on PUBLISHED announcement shows analytics + Archive confirmation
    mockedAnnApi.analytics.mockResolvedValue({
      totalRecipients: 250,
      readCount: 180,
      unreadCount: 70,
      readPercentage: 72,
    });
    mockedAnnApi.archive.mockResolvedValue({
      ...samplePublished,
      status: 'ARCHIVED',
      archivedAt: '2027-01-10T12:00:00.000Z',
    });
    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_t, _m, buttons) => {
        buttons?.find((b) => b.text === 'Confirm')?.onPress?.();
      });

    const detail = await renderScreen(
      <AdminAnnouncementDetailScreen
        navigation={navProp}
        route={{
          key: 'AdminAnnDetail-pub',
          name: 'AdminAnnouncementDetail',
          params: { conferenceEditionId: 'ed-1', announcementId: samplePublished.id },
        }}
      />,
    );

    const detailText = collectText(detail.renderer.root);
    expect(detailText).toContain('Readership Analytics');
    expect(detailText).toContain('250');
    expect(detailText).toContain('180');
    expect(detailText).toMatch(/72\s*%/);

    const archiveBtn = findTouchableByText(
      detail.renderer.root,
      'Archive Announcement',
    )[0];
    await act(async () => {
      archiveBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(alertSpy).toHaveBeenCalled();
    expect(mockedAnnApi.archive).toHaveBeenCalledWith('ed-1', samplePublished.id);
  });

  it('enforces default-deny RBAC and resets filters on conference edition switch', async () => {
    const granted = new Set(['announcement.admin.read']);
    const groupsWith = getAuthorizedStaffNavigationGroups((codes) =>
      codes.some((c) => granted.has(c)),
    );
    expect(groupsWith.flatMap((g) => g.items.map((m) => m.id))).toContain(
      'staff-announcements',
    );

    const without = new Set(['announcement.read']);
    const groupsWithout = getAuthorizedStaffNavigationGroups((codes) =>
      codes.some((c) => without.has(c)),
    );
    expect(groupsWithout.flatMap((g) => g.items.map((m) => m.id))).not.toContain(
      'staff-announcements',
    );
    expect(STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncements).toEqual([
      'announcement.admin.read',
      'announcement.manage',
    ]);

    const ed2Membership = makeStaffMembership(['announcement.admin.read'], {
      id: 'mem-staff-2',
      conferenceEditionId: 'ed-2',
      conference: {
        id: 'ed-2',
        name: 'IIIC 2028',
        editionCode: 'IIIC2028',
        startDate: '2028-01-10T00:00:00.000Z',
        endDate: '2028-01-12T00:00:00.000Z',
        timezone: 'Asia/Kolkata',
        status: 'ACTIVE',
      },
    });
    await setupAuth(['announcement.admin.read'], 'ed-1', [ed2Membership]);
    mockedAnnApi.list.mockResolvedValue({
      announcements: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      metrics: {
        total: 0,
        draft: 0,
        scheduled: 0,
        published: 0,
        archived: 0,
        unreadRecipients: 0,
      },
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;
    let switchEdition!: (id: string) => void;
    const Harness: React.FC<{ editionId: string }> = ({ editionId }) => {
      const { selectConference, selectedMembership, isLoading } = useAuth();
      switchEdition = selectConference;
      React.useEffect(() => {
        if (!isLoading && !selectedMembership) {
          selectConference('mem-staff-1');
        }
      }, [isLoading, selectedMembership, selectConference]);
      return (
        <AdminAnnouncementsScreen
          navigation={navProp}
          route={{
            key: `Ann-${editionId}`,
            name: 'AdminAnnouncements',
            params: { conferenceEditionId: editionId },
          }}
        />
      );
    };

    const { renderer } = await renderScreen(<Harness editionId="ed-1" />, queryClient);
    const searchInput = renderer.root.findAllByType(TextInput)[0];
    await act(async () => {
      searchInput.props.onChangeText('Shuttle');
    });
    expect(renderer.root.findAllByType(TextInput)[0].props.value).toBe('Shuttle');

    await act(async () => {
      switchEdition('mem-staff-2');
      renderer.update(
        <AppThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <PermissionProvider>
                <Harness editionId="ed-2" />
              </PermissionProvider>
            </AuthProvider>
          </QueryClientProvider>
        </AppThemeProvider>,
      );
    });
    await flushMicrotasks();

    expect(renderer.root.findAllByType(TextInput)[0].props.value).toBe('');
  });
});
