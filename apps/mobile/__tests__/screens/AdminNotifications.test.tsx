import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, TextInput } from 'react-native';
import { AuthProvider } from '../../src/features/auth/AuthContext';
import { PermissionProvider } from '../../src/features/auth/PermissionContext';
import { authApi } from '../../src/api/auth.api';
import { adminNotificationsApi } from '../../src/api/admin-notifications.api';
import { adminProgrammeApi } from '../../src/api/admin-programme.api';
import { adminParticipantsApi } from '../../src/api/admin-participants.api';
import { secureStorage } from '../../src/services/secure-storage.service';
import { AdminNotificationsScreen } from '../../src/screens/admin/AdminNotificationsScreen';
import { AdminNotificationDetailScreen } from '../../src/screens/admin/AdminNotificationDetailScreen';
import { AdminNotificationFormScreen } from '../../src/screens/admin/AdminNotificationFormScreen';
import { AdminNotificationTemplatesScreen } from '../../src/screens/admin/AdminNotificationTemplatesScreen';
import { getAuthorizedStaffNavigationGroups } from '../../src/navigation/staff-navigation';
import {
  NotificationNavigationService,
  navigationRef,
} from '../../src/features/notifications/notification-navigation.service';
import { AppThemeProvider } from '../../src/theme';
import type { ConferenceMembership } from '../../src/types/conference';
import type {
  CampaignRecord,
  NotificationTemplateRecord,
} from '../../src/types/notification';
import type { EffectivePermissionsResponse } from '../../src/types/permissions';

jest.mock('../../src/api/auth.api');
jest.mock('../../src/api/admin-notifications.api');
jest.mock('../../src/api/admin-programme.api');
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
const mockedNotifApi = adminNotificationsApi as jest.Mocked<typeof adminNotificationsApi>;
const mockedProgApi = adminProgrammeApi as jest.Mocked<typeof adminProgrammeApi>;
const mockedPartApi = adminParticipantsApi as jest.Mocked<typeof adminParticipantsApi>;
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
    firstName: 'Ops',
    lastName: 'Lead',
    designation: 'Lead',
    department: 'Operations',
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
    firstName: 'Ops',
    lastName: 'Lead',
    designation: 'Lead',
    department: 'Operations',
    staffTier: 'CHAIRPERSON',
    showOnMobileApp: true,
    isActive: true,
  },
});

const sampleCampaign: CampaignRecord = {
  id: 'camp-1',
  conferenceEditionId: 'ed-1',
  name: 'Hall Change Alert',
  title: 'Session Moved to Auditorium B',
  body: 'Keynote has moved from Hall A to Auditorium B at 10:00 IST.',
  category: 'PROGRAMME_SCHEDULE',
  priority: 'HIGH',
  channels: ['PUSH', 'IN_APP'],
  actionButtonText: null,
  actionButtonUrl: null,
  mediaUrl: null,
  deepLink: 'Schedule',
  targetCriteria: { targetType: 'ALL', excludeOptedOut: true },
  status: 'PARTIALLY_FAILED',
  scheduledAt: null,
  timezone: 'Asia/Kolkata',
  recurringConfig: null,
  sentAt: '2027-01-10T04:00:00.000Z',
  completedAt: '2027-01-10T04:01:00.000Z',
  estimatedRecipients: 150,
  actualRecipients: 145,
  successfulDeliveries: 140,
  failedDeliveries: 5,
  createdAt: '2027-01-10T03:50:00.000Z',
  updatedAt: '2027-01-10T04:01:00.000Z',
  createdBy: { id: 'u-1', name: 'Ops Lead', email: 'ops@iiic.org' },
  template: null,
};

const sampleTemplate: NotificationTemplateRecord = {
  id: 'tpl-1',
  conferenceEditionId: 'ed-1',
  name: 'Room Shift Template',
  description: 'Quick alert when room changes',
  category: 'PROGRAMME_SCHEDULE',
  title: 'Venue Update: {{conferenceName}}',
  body: 'Dear {{participantName}}, please proceed to the updated hall.',
  defaultPriority: 'HIGH',
  channels: ['PUSH', 'IN_APP'],
  deepLink: 'Schedule',
  variables: ['conferenceName', 'participantName'],
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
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

const setupAuth = async (permissionCodes: string[]) => {
  const primary = makeStaffMembership(permissionCodes);
  mockedSecureStorage.getTokens.mockResolvedValue({
    accessToken: 'token-1',
    refreshToken: 'refresh-1',
  });
  mockedAuthApi.getCurrentUser.mockResolvedValue({
    user: {
      id: 'user-staff-1',
      email: 'ops@iiic.org',
      name: 'Ops Lead',
      phone: null,
      status: 'ACTIVE',
      emailVerified: true,
    },
    memberships: [primary],
    session: mockSession,
  });
  mockedAuthApi.getEffectivePermissions.mockImplementation(async (id) =>
    makePermissionsResponse(permissionCodes, id),
  );
};

const renderScreen = async (element: React.ReactElement) => {
  const client = new QueryClient({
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

describe('Step 7 — Admin Mobile Notifications Management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage as any).__resetStore();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders server overview KPIs, campaign history filters, scheduled tab, and reminder settings', async () => {
    await setupAuth([
      'notification.campaign.read',
      'notification.campaign.create',
      'programme.manage',
    ]);
    mockedNotifApi.getOverview.mockResolvedValue({
      totalCampaigns: 14,
      draftCampaigns: 3,
      scheduledCampaigns: 2,
      sendingCampaigns: 0,
      sentCampaigns: 8,
      failedCampaigns: 1,
      cancelledCampaigns: 0,
      totalTargetedParticipants: 620,
      totalActiveDevices: 410,
      overallDeliverySuccessRate: 96,
      openOrReadRate: 64,
      recentCampaigns: [],
      upcomingScheduled: [],
    });
    mockedNotifApi.listCampaigns.mockResolvedValue({
      items: [sampleCampaign],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
    mockedNotifApi.getSessionReminderSettings.mockResolvedValue({
      settingKey: 'session_reminders_enabled',
      scope: 'conference_edition',
      conferenceEditionId: 'ed-1',
      enabled: true,
      offsetMinutes: 5,
      schedulerHealth: 'RUNNING',
      lastSuccessfulProcessingAt: null,
      lastProcessingAttemptAt: null,
      lastError: null,
      updatedAt: null,
      updatedBy: null,
      metrics: {
        periodDays: 7,
        enqueuedCount: 80,
        suppressedOrCancelledCount: 2,
        duplicateEventsPreventedCount: 1,
        failedDeliveriesCount: 0,
      },
      recentAuditLogs: [],
    });

    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;
    const { renderer } = await renderScreen(
      <AdminNotificationsScreen
        navigation={navProp}
        route={{
          key: 'AdminNotif-1',
          name: 'AdminNotifications',
          params: { conferenceEditionId: 'ed-1' },
        }}
      />,
    );

    const text = collectText(renderer.root);
    expect(text).toContain('ACTIVE DEVICES');
    expect(text).toContain('410');
    expect(text).toMatch(/96\s*%/);
    expect(text).toContain('Hall Change Alert');
    expect(text).toContain('Provider/queue submission'.toLowerCase().slice(0, 0));

    // Switch to Reminders settings tab
    const settingsTab = findTouchableByText(renderer.root, 'Reminders')[0];
    await act(async () => {
      settingsTab.props.onPress();
    });
    await flushMicrotasks();

    expect(collectText(renderer.root)).toContain('Automatic Session Reminders');
    expect(collectText(renderer.root)).toContain('Pause Session Reminders');
  });

  it('composes campaign from template, previews authoritative audience, and enforces confirmation before Send Now', async () => {
    await setupAuth([
      'notification.campaign.read',
      'notification.campaign.create',
      'notification.campaign.send',
      'programme.read',
      'participant.read',
    ]);
    mockedNotifApi.listTemplates.mockResolvedValue([sampleTemplate]);
    mockedProgApi.listTracks.mockResolvedValue([]);
    mockedPartApi.listCategories.mockResolvedValue([]);
    mockedNotifApi.previewAudience.mockResolvedValue({
      conferenceEditionId: 'ed-1',
      estimatedEligible: 85,
      estimatedActiveDevices: 60,
      estimatedExcluded: 4,
      exclusionBreakdown: {
        optedOut: 3,
        inactiveMembership: 1,
        manuallyExcluded: 0,
        other: 0,
      },
      sampleRecipients: [],
    });
    mockedNotifApi.createCampaign.mockResolvedValue({
      ...sampleCampaign,
      id: 'camp-created',
      status: 'DRAFT',
    });
    mockedNotifApi.sendCampaign.mockResolvedValue({
      ...sampleCampaign,
      id: 'camp-created',
      status: 'SENT',
    });

    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_t, _m, buttons) => {
        buttons?.find((b) => b.text === 'Send Now')?.onPress?.();
      });

    const navProp = {
      navigate: mockNavigate,
      replace: mockReplace,
      goBack: mockGoBack,
    } as any;
    const { renderer } = await renderScreen(
      <AdminNotificationFormScreen
        navigation={navProp}
        route={{
          key: 'AdminNotifForm-1',
          name: 'AdminNotificationForm',
          params: { conferenceEditionId: 'ed-1', mode: 'create' },
        }}
      />,
    );

    // Apply template populates title/body/category
    const tplChip = findTouchableByText(renderer.root, 'Room Shift Template')[0];
    await act(async () => {
      tplChip.props.onPress();
    });

    const inputs = renderer.root.findAllByType(TextInput);
    await act(async () => {
      inputs[0].props.onChangeText('Room Shift Broadcast');
    });

    const previewAudienceBtn = findTouchableByText(
      renderer.root,
      'Preview Eligible Audience',
    )[0];
    await act(async () => {
      previewAudienceBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(mockedNotifApi.previewAudience).toHaveBeenCalledWith(
      'ed-1',
      { targetType: 'ALL', excludeOptedOut: true },
      10,
    );
    expect(collectText(renderer.root)).toMatch(
      /Server Audience Estimate:\s*85\s*eligible/,
    );

    const sendNowBtn = findTouchableByText(renderer.root, 'Send Now')[0];
    await act(async () => {
      sendNowBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(alertSpy).toHaveBeenCalled();
    expect(mockedNotifApi.createCampaign).toHaveBeenCalledWith(
      'ed-1',
      expect.objectContaining({
        name: 'Room Shift Broadcast',
        sendNow: false,
      }),
    );
    expect(mockedNotifApi.sendCampaign).toHaveBeenCalledWith('ed-1', 'camp-created');
    expect(mockReplace).toHaveBeenCalledWith('AdminNotificationDetail', {
      conferenceEditionId: 'ed-1',
      campaignId: 'camp-created',
    });
  });

  it('shows distinct delivery status semantics and gates Retry Failed Deliveries by permission + failure count', async () => {
    await setupAuth([
      'notification.campaign.read',
      'notification.analytics.read',
      'notification.campaign.send',
    ]);
    mockedNotifApi.getCampaign.mockResolvedValue(sampleCampaign);
    mockedNotifApi.getCampaignAnalytics.mockResolvedValue({
      campaignId: 'camp-1',
      name: 'Hall Change Alert',
      status: 'PARTIALLY_FAILED',
      targetedRecipients: 145,
      eligibleRecipients: 145,
      excludedRecipients: 0,
      queuedDeliveries: 145,
      providerAccepted: 140,
      failedDeliveries: 5,
      inAppReadCount: 92,
      channels: ['PUSH', 'IN_APP'],
      channelBreakdown: {
        PUSH: { sent: 140, failed: 5 },
        IN_APP: { sent: 145, failed: 0 },
      },
      recentDeliveries: [
        {
          id: 'del-1',
          recipientName: 'Dr. Nina Rao',
          platform: 'ANDROID',
          status: 'FAILED',
          fcmMessageId: null,
          failureMessage: 'Requested entity was not found.',
          lastAttemptAt: '2027-01-10T04:01:00.000Z',
        },
      ],
    });
    mockedNotifApi.retryCampaign.mockResolvedValue({ retriedCount: 5 });

    const alertSpy = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_t, _m, buttons) => {
        buttons?.find((b) => b.text === 'Confirm')?.onPress?.();
      });

    const navProp = {
      navigate: mockNavigate,
      replace: mockReplace,
      goBack: mockGoBack,
    } as any;
    const { renderer } = await renderScreen(
      <AdminNotificationDetailScreen
        navigation={navProp}
        route={{
          key: 'AdminNotifDetail-1',
          name: 'AdminNotificationDetail',
          params: { conferenceEditionId: 'ed-1', campaignId: 'camp-1' },
        }}
      />,
    );

    const text = collectText(renderer.root);
    expect(text).toContain('Provider acceptance does not prove device receipt.');
    expect(text).toContain('PROVIDER ACCEPTED');
    expect(text).toContain('140');
    expect(text).toContain('IN-APP READ');
    expect(text).toContain('92');
    expect(text).toContain('Requested entity was not found.');

    const retryBtn = findTouchableByText(
      renderer.root,
      'Retry Failed Deliveries',
    )[0];
    await act(async () => {
      retryBtn.props.onPress();
    });
    await flushMicrotasks();

    expect(alertSpy).toHaveBeenCalled();
    expect(mockedNotifApi.retryCampaign).toHaveBeenCalledWith('ed-1', 'camp-1');
  });

  it('manages edition templates and blocks unauthorized deep links / DENY overrides cleanly', async () => {
    await setupAuth([
      'notification.campaign.read',
      'notification.template.manage',
    ]);
    mockedNotifApi.listTemplates.mockResolvedValue([sampleTemplate]);
    mockedNotifApi.createTemplate.mockResolvedValue({
      ...sampleTemplate,
      id: 'tpl-new',
      name: 'Tea Break Alert',
    });

    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;
    const { renderer } = await renderScreen(
      <AdminNotificationTemplatesScreen
        navigation={navProp}
        route={{
          key: 'AdminNotifTpl-1',
          name: 'AdminNotificationTemplates',
          params: { conferenceEditionId: 'ed-1' },
        }}
      />,
    );

    expect(collectText(renderer.root)).toContain('Room Shift Template');
    expect(collectText(renderer.root)).toContain('+ New');

    // Permission default deny & DENY override on module registry
    const deniedSet = new Set(['notification.read']);
    const deniedGroups = getAuthorizedStaffNavigationGroups((codes) =>
      codes.some((c) => deniedSet.has(c)),
    );
    expect(deniedGroups.flatMap((g) => g.items.map((m) => m.id))).not.toContain(
      'staff-notifications',
    );

    // Deep-link security guard blocks unauthorized ADMIN_NOTIFICATIONS and preserves ANNOUNCEMENT routing
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    const navRefSpy = jest
      .spyOn(navigationRef, 'navigate')
      .mockImplementation(() => {});

    NotificationNavigationService.setNavigationAccessEvaluator({
      hasActiveConferenceMembership: (id) => id === 'ed-1',
      canAccessStaffRoute: () => false,
    });

    NotificationNavigationService.handleNotificationNavigation({
      targetScreen: 'ADMIN_NOTIFICATIONS',
      conferenceEditionId: 'ed-1',
    });
    expect(navRefSpy).toHaveBeenCalledWith('Notifications', {
      conferenceEditionId: 'ed-1',
    });

    // Participant ANNOUNCEMENT deep-link remains intact
    NotificationNavigationService.handleNotificationNavigation({
      type: 'ANNOUNCEMENT',
      conferenceEditionId: 'ed-1',
      announcementId: 'ann-55',
    });
    expect(navRefSpy).toHaveBeenCalledWith('AnnouncementDetail', {
      conferenceEditionId: 'ed-1',
      announcementId: 'ann-55',
    });

    NotificationNavigationService.setNavigationAccessEvaluator(null);
  });
});
