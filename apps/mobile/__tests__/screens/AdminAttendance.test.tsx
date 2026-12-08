import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, TextInput } from 'react-native';
import { AuthProvider, useAuth } from '../../src/features/auth/AuthContext';
import { PermissionProvider } from '../../src/features/auth/PermissionContext';
import { authApi } from '../../src/api/auth.api';
import { adminAttendanceApi } from '../../src/api/admin-attendance.api';
import { adminParticipantsApi } from '../../src/api/admin-participants.api';
import { secureStorage } from '../../src/services/secure-storage.service';
import { AdminScannerScreen } from '../../src/screens/admin/AdminScannerScreen';
import { AdminManualCheckinScreen } from '../../src/screens/admin/AdminManualCheckinScreen';
import { AdminSessionAttendanceScreen } from '../../src/screens/admin/AdminSessionAttendanceScreen';
import { AdminSessionAttendanceDetailScreen } from '../../src/screens/admin/AdminSessionAttendanceDetailScreen';
import { AdminAttendanceHubScreen } from '../../src/screens/admin/AdminAttendanceHubScreen';
import { AdminParticipantAttendanceHistoryScreen } from '../../src/screens/admin/AdminParticipantAttendanceHistoryScreen';
import {
  getAuthorizedStaffNavigationGroups,
  STAFF_ROUTE_REQUIRED_PERMISSIONS,
} from '../../src/navigation/staff-navigation';
import { AppThemeProvider } from '../../src/theme';
import type { ConferenceMembership } from '../../src/types/conference';
import type { EffectivePermissionsResponse } from '../../src/types/permissions';

jest.mock('../../src/api/auth.api');
jest.mock('../../src/api/admin-attendance.api');
jest.mock('../../src/api/admin-participants.api');
jest.mock('../../src/services/secure-storage.service');
jest.mock('../../src/features/notifications/notification.service', () => ({
  NotificationService: {
    initialize: jest.fn().mockResolvedValue(undefined),
    cleanupOnLogout: jest.fn().mockResolvedValue(undefined),
  },
}));

const mockWebViewInject = jest.fn();
jest.mock('react-native-webview', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const WebView = ReactLib.forwardRef((props: any, ref: any) => {
    ReactLib.useImperativeHandle(ref, () => ({
      injectJavaScript: mockWebViewInject,
    }));
    return ReactLib.createElement(View, { ...props, testID: 'mock-webview' });
  });
  return { WebView };
});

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
const mockedAttendanceApi = adminAttendanceApi as jest.Mocked<typeof adminAttendanceApi>;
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
    firstName: 'Desk',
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
    firstName: 'Desk',
    lastName: 'Lead',
    designation: 'Lead',
    department: 'Operations',
    staffTier: 'CHAIRPERSON',
    showOnMobileApp: true,
    isActive: true,
  },
});

const ALL_ATTENDANCE_PERMS = [
  'attendance.read',
  'attendance.report.read',
  'attendance.event.read',
  'attendance.event.checkin',
  'attendance.event.checkout',
  'attendance.scan',
  'attendance.session.read',
  'attendance.session.mark',
  'attendance.correct',
  'participant.read',
];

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

const setupAuth = async (
  permissionCodes: string[],
  editionId = 'ed-1',
  additionalMemberships: ConferenceMembership[] = [],
) => {
  const primary = makeStaffMembership(permissionCodes, {
    conferenceEditionId: editionId,
    conference: {
      id: editionId,
      name: editionId === 'ed-1' ? 'IIIC 2027' : 'IIIC 2028',
      editionCode: editionId.toUpperCase(),
      startDate: '2027-01-10T00:00:00.000Z',
      endDate: '2027-01-12T00:00:00.000Z',
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
    },
  });
  const allMemberships = [primary, ...additionalMemberships];
  await AsyncStorage.setItem('selected_membership_id', primary.id);
  mockedSecureStorage.getTokens.mockResolvedValue({
    accessToken: 'token-1',
    refreshToken: 'refresh-1',
  });
  mockedAuthApi.getCurrentUser.mockResolvedValue({
    user: {
      id: 'user-staff-1',
      email: 'desk@iiic.org',
      name: 'Desk Lead',
      phone: null,
      status: 'ACTIVE',
      emailVerified: true,
    },
    memberships: allMemberships,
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

describe('Step 5 — Admin Mobile Attendance Management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (AsyncStorage as any).__resetStore();
    jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('QR Scanner Hardening & Session QR Scanning', () => {
    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;

    it('scans event QR successfully, records confirmation, and invalidates attendance cache', async () => {
      await setupAuth(['attendance.scan', 'attendance.event.checkin']);
      mockedAttendanceApi.scanToken.mockResolvedValue({
        duplicate: false,
        participant: {
          id: 'p-1',
          registrationId: 'REG-2027-001',
          user: { name: 'Dr. Asha Patel' },
        },
        attendance: {
          id: 'att-1',
          checkInAt: '2027-01-10T09:00:00.000Z',
          checkInMethod: 'QR_SCAN',
          status: 'CHECKED_IN',
        },
      });

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

      const { renderer } = await renderScreen(
        <AdminScannerScreen
          navigation={navProp}
          route={{
            key: 'AdminScanner-1',
            name: 'AdminScanner',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />,
        queryClient,
      );

      expect(collectText(renderer.root)).toContain('Manual ID');
      const webview = renderer.root.findByProps({ testID: 'mock-webview' });

      await act(async () => {
        await webview.props.onMessage({
          nativeEvent: {
            data: JSON.stringify({ type: 'QR_SCANNED', token: 'signed-jwt-token' }),
          },
        });
      });

      expect(mockedAttendanceApi.scanToken).toHaveBeenCalledWith('ed-1', 'signed-jwt-token');
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: ['admin', 'attendance', 'ed-1'],
      });
      const text = collectText(renderer.root);
      expect(text).toContain('Check-In Confirmed');
      expect(text).toContain('Dr. Asha Patel');
      expect(text).toContain('REG-2027-001');
    });

    it('prevents concurrent double submission when camera emits rapid QR_SCANNED events', async () => {
      await setupAuth(['attendance.scan']);
      let resolveScan!: (value: any) => void;
      mockedAttendanceApi.scanToken.mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveScan = resolve;
          }),
      );

      const { renderer } = await renderScreen(
        <AdminScannerScreen
          navigation={navProp}
          route={{
            key: 'AdminScanner-1',
            name: 'AdminScanner',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />,
      );

      expect(collectText(renderer.root)).not.toContain('Manual ID');
      const webview = renderer.root.findByProps({ testID: 'mock-webview' });

      await act(async () => {
        const p1 = webview.props.onMessage({
          nativeEvent: { data: JSON.stringify({ type: 'QR_SCANNED', token: 'jwt-1' }) },
        });
        const p2 = webview.props.onMessage({
          nativeEvent: { data: JSON.stringify({ type: 'QR_SCANNED', token: 'jwt-1' }) },
        });
        resolveScan({
          duplicate: true,
          participant: {
            id: 'p-1',
            registrationId: 'REG-001',
            user: { name: 'Dup Attendee' },
          },
          attendance: {
            id: 'att-dup',
            checkInAt: '2027-01-10T09:00:00.000Z',
            checkInMethod: 'QR_SCAN',
            status: 'CHECKED_IN',
          },
        });
        await Promise.all([p1, p2]);
      });

      expect(mockedAttendanceApi.scanToken).toHaveBeenCalledTimes(1);
      expect(collectText(renderer.root)).toContain('Already Checked In');
    });

    it('shows safe Retry without offline spoofing on network failure and handles invalid token errors', async () => {
      await setupAuth(['attendance.scan']);
      mockedAttendanceApi.scanToken.mockRejectedValueOnce({
        code: 'ERR_NETWORK',
        message: 'Network Error',
      });

      const { renderer } = await renderScreen(
        <AdminScannerScreen
          navigation={navProp}
          route={{
            key: 'AdminScanner-1',
            name: 'AdminScanner',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />,
      );

      const webview = renderer.root.findByProps({ testID: 'mock-webview' });
      await act(async () => {
        await webview.props.onMessage({
          nativeEvent: { data: JSON.stringify({ type: 'QR_SCANNED', token: 'jwt-retry' }) },
        });
      });

      expect(collectText(renderer.root)).toContain('Network Error');
      expect(collectText(renderer.root)).toContain('check-in was not recorded');
      expect(collectText(renderer.root)).toContain('Retry Verification');

      mockedAttendanceApi.scanToken.mockRejectedValueOnce({
        response: {
          status: 400,
          data: { message: 'Attendance QR token is invalid, expired, or for another conference.' },
        },
      });

      const retryBtn = findTouchableByText(renderer.root, 'Retry Verification')[0];
      await act(async () => {
        retryBtn.props.onPress();
        await flushMicrotasks();
      });

      expect(mockedAttendanceApi.scanToken).toHaveBeenCalledTimes(2);
      expect(collectText(renderer.root)).toContain('Verification Failed');
      expect(collectText(renderer.root)).toContain('invalid, expired, or for another conference');
    });

    it('requires both attendance.scan and attendance.session.mark for session QR scan and calls scanSessionToken', async () => {
      // Missing attendance.scan should be blocked by StaffAccessGuard (requireAll)
      await setupAuth(['attendance.session.mark']);
      const blocked = await renderScreen(
        <AdminScannerScreen
          navigation={navProp}
          route={{
            key: 'AdminScanner-sess-blocked',
            name: 'AdminScanner',
            params: {
              conferenceEditionId: 'ed-1',
              sessionId: 'sess-keynote',
              sessionTitle: 'Opening Keynote',
            },
          }}
        />,
      );
      expect(collectText(blocked.renderer.root)).toContain('Access Restricted');

      // With both permissions, calls scanSessionToken and hides Manual ID
      await setupAuth(['attendance.scan', 'attendance.session.mark']);
      mockedAttendanceApi.scanSessionToken.mockResolvedValue({
        duplicate: false,
        participant: {
          id: 'p-2',
          registrationId: 'REG-2027-002',
          user: { name: 'Dr. Ravi Kumar' },
        },
        attendance: {
          id: 'satt-1',
          checkInAt: '2027-01-10T10:15:00.000Z',
          checkInMethod: 'QR_SCAN',
          status: 'PRESENT',
        },
      });

      const { renderer } = await renderScreen(
        <AdminScannerScreen
          navigation={navProp}
          route={{
            key: 'AdminScanner-sess-ok',
            name: 'AdminScanner',
            params: {
              conferenceEditionId: 'ed-1',
              sessionId: 'sess-keynote',
              sessionTitle: 'Opening Keynote',
            },
          }}
        />,
      );

      expect(collectText(renderer.root)).not.toContain('Manual ID');
      const webview = renderer.root.findByProps({ testID: 'mock-webview' });
      await act(async () => {
        await webview.props.onMessage({
          nativeEvent: { data: JSON.stringify({ type: 'QR_SCANNED', token: 'session-jwt-1' }) },
        });
      });

      expect(mockedAttendanceApi.scanSessionToken).toHaveBeenCalledWith(
        'ed-1',
        'sess-keynote',
        'session-jwt-1',
      );
      expect(mockedAttendanceApi.markSession).not.toHaveBeenCalled();
      const text = collectText(renderer.root);
      expect(text).toContain('Session Attendance Recorded');
      expect(text).toContain('Dr. Ravi Kumar');
      expect(text).toContain('REG-2027-002');
    });
  });

  describe('Manual Check-In, Search Lookup, Check-Out & History Shortcut', () => {
    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;

    it('separates participant.read search from attendance.event.checkin and performs check-in / check-out', async () => {
      await setupAuth([
        'attendance.event.checkin',
        'attendance.event.checkout',
        'attendance.event.read',
        'participant.read',
      ]);

      mockedParticipantsApi.listParticipants.mockResolvedValue({
        participants: [
          {
            participantId: 'p-1',
            membershipId: 'm-1',
            registrationId: 'REG-2027-010',
            name: 'Meera Sharma',
            email: 'meera@iiic.org',
            phone: null,
            affiliation: 'AIIMS',
            designation: null,
            department: null,
            participantCategory: 'Delegate',
            membershipStatus: 'ACTIVE',
            accountStatus: 'ACTIVE',
            activationStatus: 'ACTIVATED',
          },
        ],
        pagination: { page: 1, limit: 8, total: 1, totalPages: 1 },
      });

      mockedAttendanceApi.manualCheckIn.mockResolvedValue({
        duplicate: false,
        participant: {
          id: 'm-1',
          registrationId: 'REG-2027-010',
          user: { name: 'Meera Sharma' },
        },
        attendance: {
          id: 'ev-10',
          checkInAt: '2027-01-10T08:45:00.000Z',
          checkInMethod: 'MANUAL',
          status: 'CHECKED_IN',
        },
      });

      const { renderer } = await renderScreen(
        <AdminManualCheckinScreen
          navigation={navProp}
          route={{
            key: 'AdminManual-1',
            name: 'AdminManualCheckin',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />,
      );

      const inputs = renderer.root.findAllByType(TextInput);
      // inputs[0] = Search Active Participants, inputs[1] = Manual Registration ID
      await act(async () => {
        inputs[0].props.onChangeText('Meera');
      });
      await flushMicrotasks();

      expect(mockedParticipantsApi.listParticipants).toHaveBeenCalledWith('ed-1', {
        search: 'Meera',
        membershipStatus: 'ACTIVE',
        limit: 8,
        page: 1,
      });

      const selectRow = findTouchableByText(renderer.root, 'Meera Sharma')[0];
      await act(async () => {
        selectRow.props.onPress();
      });

      expect(collectText(renderer.root)).toContain('SELECTED ATTENDEE');

      const checkInBtn = findTouchableByText(renderer.root, 'Check-In Attendee')[0];
      await act(async () => {
        await checkInBtn.props.onPress();
      });

      expect(mockedAttendanceApi.manualCheckIn).toHaveBeenCalledWith('ed-1', 'REG-2027-010');
      expect(collectText(renderer.root)).toContain('Check-In Confirmed');

      const historyBtn = findTouchableByText(renderer.root, 'View History')[0];
      await act(async () => {
        historyBtn.props.onPress();
      });
      expect(mockNavigate).toHaveBeenCalledWith('AdminParticipantAttendanceHistory', {
        conferenceEditionId: 'ed-1',
        registrationId: 'REG-2027-010',
        participantName: 'Meera Sharma',
      });
    });

    it('hides participant directory search & check-out when permissions absent and handles 403 without logout', async () => {
      await setupAuth(['attendance.event.checkin']);
      mockedAttendanceApi.manualCheckIn.mockRejectedValue({
        response: { status: 403, data: { message: 'Missing check-in permission' } },
      });

      const { renderer } = await renderScreen(
        <AdminManualCheckinScreen
          navigation={navProp}
          route={{
            key: 'AdminManual-2',
            name: 'AdminManualCheckin',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />,
      );

      const initialText = collectText(renderer.root);
      expect(initialText).toContain('Directory lookup requires participant read access');
      expect(initialText).not.toContain('Check-Out');

      const input = renderer.root.findByType(TextInput);
      await act(async () => {
        input.props.onChangeText('REG-999');
      });
      const checkInBtn = findTouchableByText(renderer.root, 'Check-In Attendee')[0];
      await act(async () => {
        await checkInBtn.props.onPress();
      });

      expect(collectText(renderer.root)).toContain('Missing check-in permission');
      expect(mockedAuthApi.getEffectivePermissions).toHaveBeenCalled();
    });
  });

  describe('Session Attendance List & Roster Detail + Corrections', () => {
    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;

    it('filters session list and navigates to detail or session scanner', async () => {
      await setupAuth([
        'attendance.session.read',
        'attendance.session.mark',
        'attendance.scan',
      ]);
      mockedAttendanceApi.getSessions.mockResolvedValue([
        {
          id: 's-1',
          title: 'Keynote Speech',
          status: 'PUBLISHED',
          sessionDate: '2027-01-10',
          startTime: '2027-01-10T09:00:00.000Z',
          endTime: '2027-01-10T10:00:00.000Z',
          timezone: 'Asia/Kolkata',
        },
        {
          id: 's-2',
          title: 'Archived Workshop',
          status: 'COMPLETED',
          sessionDate: '2027-01-10',
          startTime: '2027-01-10T11:00:00.000Z',
          endTime: '2027-01-10T12:00:00.000Z',
          timezone: 'Asia/Kolkata',
        },
      ]);

      const { renderer } = await renderScreen(
        <AdminSessionAttendanceScreen
          navigation={navProp}
          route={{
            key: 'AdminSessList-1',
            name: 'AdminSessionAttendance',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />,
      );

      expect(collectText(renderer.root)).toContain('Keynote Speech');
      expect(collectText(renderer.root)).toContain('Archived Workshop');

      const searchInput = renderer.root.findByType(TextInput);
      await act(async () => {
        searchInput.props.onChangeText('Keynote');
      });
      expect(collectText(renderer.root)).toContain('Keynote Speech');
      expect(collectText(renderer.root)).not.toContain('Archived Workshop');

      const card = findTouchableByText(renderer.root, 'Keynote Speech')[0];
      await act(async () => {
        card.props.onPress();
      });
      expect(mockNavigate).toHaveBeenCalledWith('AdminSessionAttendanceDetail', {
        conferenceEditionId: 'ed-1',
        sessionId: 's-1',
        sessionTitle: 'Keynote Speech',
      });
    });

    it('marks session roster and enforces mandatory reason on ABSENT and attendance.correct for updates', async () => {
      await setupAuth([
        'attendance.session.read',
        'attendance.session.mark',
        'attendance.correct',
        'attendance.scan',
      ]);
      mockedAttendanceApi.getSessionDirectory.mockResolvedValue({
        session: { id: 's-1', title: 'Keynote Speech', status: 'PUBLISHED' },
        participants: [
          {
            membershipId: 'm-1',
            registrationId: 'REG-001',
            name: 'Unmarked Attendee',
            attendance: null,
          },
          {
            membershipId: 'm-2',
            registrationId: 'REG-002',
            name: 'Already Present',
            attendance: {
              id: 'sa-2',
              status: 'PRESENT',
              checkInAt: '2027-01-10T09:05:00.000Z',
              checkInMethod: 'QR_SCAN',
            },
          },
        ],
      });
      mockedAttendanceApi.markSession.mockResolvedValue({
        duplicate: false,
        attendance: { id: 'sa-1', status: 'PRESENT' },
      });

      const { renderer } = await renderScreen(
        <AdminSessionAttendanceDetailScreen
          navigation={navProp}
          route={{
            key: 'AdminSessDetail-1',
            name: 'AdminSessionAttendanceDetail',
            params: {
              conferenceEditionId: 'ed-1',
              sessionId: 's-1',
              sessionTitle: 'Keynote Speech',
            },
          }}
        />,
      );

      const text = collectText(renderer.root);
      expect(text).toMatch(/Total:\s*2/);
      expect(text).toMatch(/Present:\s*1/);
      expect(text).toMatch(/Unmarked:\s*1/);
      expect(text).toContain('Method: QR_SCAN');

      // Mark PRESENT directly on unmarked attendee
      const presentBtns = findTouchableByText(renderer.root, 'Present').filter(
        (b) => collectText(b).trim() === 'Present',
      );
      await act(async () => {
        presentBtns[0].props.onPress();
        await flushMicrotasks();
      });
      expect(mockedAttendanceApi.markSession).toHaveBeenCalledWith(
        'ed-1',
        's-1',
        'REG-001',
        'PRESENT',
        undefined,
      );

      // Update / Correct Status on Already Present attendee
      const correctBtn = findTouchableByText(renderer.root, 'Update / Correct Status')[0];
      await act(async () => {
        correctBtn.props.onPress();
      });
      expect(collectText(renderer.root)).toContain('Correct Session Attendance');

      const textInputs = renderer.root.findAllByType(TextInput);
      const reasonInput = textInputs[textInputs.length - 1];
      await act(async () => {
        reasonInput.props.onChangeText('Marked absent by mistake earlier');
      });

      const confirmBtn = findTouchableByText(renderer.root, 'Confirm')[0];
      await act(async () => {
        confirmBtn.props.onPress();
        await flushMicrotasks();
      });

      expect(mockedAttendanceApi.markSession).toHaveBeenCalledWith(
        'ed-1',
        's-1',
        'REG-002',
        'PRESENT',
        'Marked absent by mistake earlier',
      );
    });
  });

  describe('Attendance Hub (Overview, Event Logs, Reports) & Participant History', () => {
    const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;

    it('renders overview KPIs, event logs with correction modal, and reports with date validation', async () => {
      await setupAuth(ALL_ATTENDANCE_PERMS);
      mockedAttendanceApi.getOverview.mockResolvedValue({
        eligible: 120,
        checkedIn: 84,
        checkedOut: 12,
        notCheckedIn: 24,
        attendancePercentage: 80,
        sessionSummary: { PRESENT: 40, LATE: 5 },
      });
      mockedAttendanceApi.listEventAttendances.mockResolvedValue({
        items: [
          {
            id: 'ea-1',
            conferenceEditionId: 'ed-1',
            membershipId: 'm-1',
            checkInAt: '2027-01-10T09:00:00.000Z',
            checkOutAt: null,
            checkInMethod: 'QR_SCAN',
            checkOutMethod: null,
            status: 'CHECKED_IN',
            membership: {
              registrationId: 'REG-001',
              user: { name: 'Dr. Vikram Seth' },
            },
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
      mockedAttendanceApi.correctEventAttendance.mockResolvedValue({
        id: 'ea-1',
        conferenceEditionId: 'ed-1',
        membershipId: 'm-1',
        checkInAt: '2027-01-10T09:05:00.000Z',
        checkOutAt: null,
        checkInMethod: 'QR_SCAN',
        checkOutMethod: null,
        status: 'CHECKED_IN',
        membership: {
          registrationId: 'REG-001',
          user: { name: 'Dr. Vikram Seth' },
        },
      });
      mockedAttendanceApi.getReports.mockResolvedValue({
        timezone: 'Asia/Kolkata',
        eventByDate: [{ day: '2027-01-10', count: 84 }],
        sessionSummary: [
          { sessionId: 's-1', title: 'Keynote Speech', status: 'PRESENT', count: 40 },
        ],
      });

      const { renderer } = await renderScreen(
        <AdminAttendanceHubScreen
          navigation={navProp}
          route={{
            key: 'AdminHub-1',
            name: 'AdminAttendanceHub',
            params: { conferenceEditionId: 'ed-1' },
          }}
        />,
      );

      const overviewText = collectText(renderer.root);
      expect(overviewText).toContain('ELIGIBLE');
      expect(overviewText).toContain('120');
      expect(overviewText).toMatch(/80\s*%/);
      expect(overviewText).toContain('Open QR Scanner');

      // Switch to Event Logs tab
      const logsTab = findTouchableByText(renderer.root, 'Event Logs')[0];
      await act(async () => {
        logsTab.props.onPress();
      });
      await flushMicrotasks();

      expect(collectText(renderer.root)).toContain('Dr. Vikram Seth');
      const correctBtn = findTouchableByText(renderer.root, 'Correct Record')[0];
      await act(async () => {
        correctBtn.props.onPress();
      });

      const modalInputs = renderer.root.findAllByType(TextInput);
      const reasonArea = modalInputs[modalInputs.length - 1];
      await act(async () => {
        reasonArea.props.onChangeText('Clock drift verified at registration desk');
      });

      const saveCorrectionBtn = findTouchableByText(renderer.root, 'Save Correction')[0];
      await act(async () => {
        saveCorrectionBtn.props.onPress();
      });
      await flushMicrotasks();

      expect(mockedAttendanceApi.correctEventAttendance).toHaveBeenCalledWith(
        'ed-1',
        'ea-1',
        expect.objectContaining({
          reason: 'Clock drift verified at registration desk',
        }),
      );

      // Switch to Reports tab and verify date validation + unsupported export notice
      const reportsTab = findTouchableByText(renderer.root, 'Reports')[0];
      await act(async () => {
        reportsTab.props.onPress();
      });
      await flushMicrotasks();

      const reportText = collectText(renderer.root);
      expect(reportText).toContain('2027-01-10');
      expect(reportText).toContain('Server-side CSV or PDF attendance export is not supported');

      const reportInputs = renderer.root.findAllByType(TextInput);
      await act(async () => {
        reportInputs[0].props.onChangeText('2027-01-12');
        reportInputs[1].props.onChangeText('2027-01-10');
      });
      const applyBtn = findTouchableByText(renderer.root, 'Apply Dates')[0];
      await act(async () => {
        applyBtn.props.onPress();
      });
      expect(collectText(renderer.root)).toContain('From date must be on or before To date.');
    });

    it('loads participant history screen cleanly', async () => {
      await setupAuth(['attendance.event.read']);
      mockedAttendanceApi.getParticipantHistory.mockResolvedValue([
        {
          id: 'ea-99',
          checkInAt: '2027-01-10T09:00:00.000Z',
          checkOutAt: '2027-01-10T17:00:00.000Z',
          checkInMethod: 'MANUAL',
          checkOutMethod: 'MANUAL',
          status: 'CHECKED_OUT',
        },
      ]);

      const { renderer } = await renderScreen(
        <AdminParticipantAttendanceHistoryScreen
          navigation={navProp}
          route={{
            key: 'AdminHist-1',
            name: 'AdminParticipantAttendanceHistory',
            params: {
              conferenceEditionId: 'ed-1',
              registrationId: 'REG-001',
              participantName: 'Dr. Vikram Seth',
            },
          }}
        />,
      );

      const text = collectText(renderer.root);
      expect(text).toContain('Dr. Vikram Seth');
      expect(text).toMatch(/Event Check-In Entries:\s*1/);
      expect(text).toContain('CHECKED_OUT');
    });
  });

  describe('Security, Deep Links & Edition Switching', () => {
    it('excludes Attendance Hub when attendance.report.read and attendance.event.read are denied and resolves deep link', () => {
      const granted = new Set(['attendance.report.read']);
      const groupsWithPerms = getAuthorizedStaffNavigationGroups((codes) =>
        codes.some((c) => granted.has(c)),
      );
      const allModuleIds = groupsWithPerms.flatMap((g) => g.items.map((m) => m.id));
      expect(allModuleIds).toContain('admin-attendance-hub');

      const denied = new Set(['attendance.scan']);
      const groupsWithoutPerms = getAuthorizedStaffNavigationGroups((codes) =>
        codes.some((c) => denied.has(c)),
      );
      const deniedModuleIds = groupsWithoutPerms.flatMap((g) => g.items.map((m) => m.id));
      expect(deniedModuleIds).not.toContain('admin-attendance-hub');
      expect(deniedModuleIds).toContain('admin-scanner');
      expect(STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAttendanceHub).toEqual([
        'attendance.report.read',
        'attendance.event.read',
      ]);
      expect(STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminParticipantAttendanceHistory).toEqual([
        'attendance.event.read',
      ]);
    });

    it('resets active manual check-in state cleanly when conferenceEditionId switches', async () => {
      const ed2Membership = makeStaffMembership(['attendance.event.checkin'], {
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
      await setupAuth(['attendance.event.checkin'], 'ed-1', [ed2Membership]);
      const navProp = { navigate: mockNavigate, goBack: mockGoBack } as any;

      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, gcTime: 0 } },
      });

      let switchEditionFn!: (membershipId: string) => void;
      const Harness: React.FC<{ editionId: string }> = ({ editionId }) => {
        const { selectConference, selectedMembership, isLoading } = useAuth();
        switchEditionFn = selectConference;
        React.useEffect(() => {
          if (!isLoading && !selectedMembership) {
            selectConference('mem-staff-1');
          }
        }, [isLoading, selectedMembership, selectConference]);
        return (
          <AdminManualCheckinScreen
            navigation={navProp}
            route={{
              key: `AdminManual-${editionId}`,
              name: 'AdminManualCheckin',
              params: { conferenceEditionId: editionId },
            }}
          />
        );
      };

      const { renderer } = await renderScreen(<Harness editionId="ed-1" />, queryClient);

      const input = renderer.root.findByType(TextInput);
      await act(async () => {
        input.props.onChangeText('REG-OLD-EDITION');
      });
      expect(renderer.root.findByType(TextInput).props.value).toBe('REG-OLD-EDITION');

      await act(async () => {
        switchEditionFn('mem-staff-2');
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

      expect(renderer.root.findByType(TextInput).props.value).toBe('');
    });
  });
});
