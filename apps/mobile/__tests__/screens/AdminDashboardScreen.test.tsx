import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminDashboardScreen } from '../../src/screens/admin/AdminDashboardScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as AdminAttendanceApiModule from '../../src/api/admin-attendance.api';
import type { ConferenceMembership } from '../../src/types/conference';

const mockAdminMembership: ConferenceMembership = {
  id: 'mem-admin-1',
  conferenceEditionId: 'ed-1',
  registrationId: 'STAFF-1001',
  membershipType: 'ADMINISTRATOR',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Global Tech Summit 2026',
    editionCode: 'GTS-2026',
    startDate: '2026-11-10T09:00:00Z',
    endDate: '2026-11-12T18:00:00Z',
    status: 'ACTIVE',
    timezone: 'UTC',
  },
  roles: [{ code: 'ADMINISTRATOR', name: 'Conference Administrator' }],
  permissionCodes: [
    'attendance.scan',
    'attendance.event.checkin',
    'attendance.event.checkout',
    'attendance.session.read',
    'attendance.session.mark',
    'attendance.report.read',
  ],
};

describe('AdminDashboardScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
  } as unknown as Parameters<typeof AdminDashboardScreen>[0]['navigation'];

  const mockRoute = {
    key: 'admin-dashboard-key',
    name: 'AdminDashboard',
    params: {
      membershipId: 'mem-admin-1',
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof AdminDashboardScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AdminAttendanceApiModule.adminAttendanceApi, 'getOverview').mockResolvedValue({
      eligible: 500,
      checkedIn: 250,
      checkedOut: 20,
      notCheckedIn: 230,
      attendancePercentage: 54,
      sessionSummary: { PRESENT: 120 },
    });
  });

  it('renders operational admin portal with scanner CTA, attendance overview, and actions', () => {
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 'u-admin-1',
        email: 'staff@example.com',
        name: 'Sarah Connor',
        status: 'ACTIVE',
        emailVerified: true,
      },
      memberships: [mockAdminMembership],
      selectedMembership: mockAdminMembership,
      isAuthenticated: true,
      isLoading: false,
      isStaffOrAdmin: true,
      interfaceMode: 'admin',
      hasPermission: (perm: string) => mockAdminMembership.permissionCodes.includes(perm),
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    const testQueryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <QueryClientProvider client={testQueryClient}>
          <AdminDashboardScreen
            navigation={mockNavigation}
            route={mockRoute}
          />
        </QueryClientProvider>
      );
    });

    const root = renderer!.root;

    // 1. Staff top badge & conference context
    expect(root.findByProps({ children: 'STAFF' })).toBeTruthy();
    expect(root.findAllByProps({ children: 'GTS-2026' }).length).toBeGreaterThanOrEqual(1);

    // 2. Operator details
    expect(root.findByProps({ children: 'Sarah Connor' })).toBeTruthy();
    expect(root.findByProps({ children: 'Conference Administrator' })).toBeTruthy();

    // 3. Primary action: QR Attendance Scanner
    expect(root.findByProps({ children: 'QR Attendance Scanner' })).toBeTruthy();

    // 4. Metrics overview
    expect(root.findByProps({ children: 'EVENT CHECK-IN PROGRESS' })).toBeTruthy();
    expect(root.findByProps({ children: 'Checked In' })).toBeTruthy();
    expect(root.findByProps({ children: 'Total Registered' })).toBeTruthy();

    // 5. Test QR Scanner Navigation
    const scannerTitleNode = root.findByProps({ children: 'QR Attendance Scanner' });
    let scannerTouchable: any = scannerTitleNode;
    while (scannerTouchable && scannerTouchable.props?.onPress === undefined && scannerTouchable.parent) {
      scannerTouchable = scannerTouchable.parent;
    }
    expect(scannerTouchable).toBeTruthy();
    ReactTestRenderer.act(() => scannerTouchable.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('AdminScanner', {
      conferenceEditionId: 'ed-1',
    });

    // 6. Test Manual Check-in Navigation
    const manualNode = root.findByProps({ children: 'Manual Check-In' });
    let manualTouchable: any = manualNode;
    while (manualTouchable && manualTouchable.props?.onPress === undefined && manualTouchable.parent) {
      manualTouchable = manualTouchable.parent;
    }
    expect(manualTouchable).toBeTruthy();
    ReactTestRenderer.act(() => manualTouchable.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('AdminManualCheckin', {
      conferenceEditionId: 'ed-1',
    });

    // 7. Test Session Attendance Navigation
    const sessionNode = root.findByProps({ children: 'Session Attendance' });
    let sessionTouchable: any = sessionNode;
    while (sessionTouchable && sessionTouchable.props?.onPress === undefined && sessionTouchable.parent) {
      sessionTouchable = sessionTouchable.parent;
    }
    expect(sessionTouchable).toBeTruthy();
    ReactTestRenderer.act(() => sessionTouchable.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenCalledWith('AdminSessionAttendance', {
      conferenceEditionId: 'ed-1',
    });

    ReactTestRenderer.act(() => renderer!.unmount());
    testQueryClient.clear();
  });
});
