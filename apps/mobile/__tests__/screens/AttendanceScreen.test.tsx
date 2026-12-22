import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AttendanceScreen } from '../../src/screens/attendance/AttendanceScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as AttendanceHookModule from '../../src/features/attendance/hooks/useAttendance';
import type { ConferenceMembership } from '../../src/types/conference';
import type { ParticipantAttendanceData } from '../../src/types/attendance';

jest.mock('../../src/components/OfflineBanner', () => ({
  OfflineBanner: () => null,
}));

const mockMembership: ConferenceMembership = {
  id: 'mem-101',
  conferenceEditionId: 'ed-1',
  registrationId: 'REG-1001-A',
  membershipType: 'PARTICIPANT',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Innovation Conclave 2027',
    editionCode: 'IIIC-2027',
    startDate: '2027-02-15T09:00:00Z',
    endDate: '2027-02-16T18:00:00Z',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
  },
  roles: [{ code: 'ATTENDEE', name: 'Attendee' }],
  permissionCodes: ['attendance.token.read'],
};

const mockAttendanceData: ParticipantAttendanceData = {
  membership: {
    id: 'mem-101',
    registrationId: 'REG-1001-A',
    membershipType: 'PARTICIPANT',
    status: 'ACTIVE',
    roles: [{ code: 'ATTENDEE', name: 'Attendee' }],
  },
  participantProfile: {
    affiliation: 'National Research Center',
    designation: 'Senior Scientist',
    department: 'AI & Robotics',
    country: 'India',
    participantCategory: 'DELEGATE',
  },
  eventAttendance: {
    id: 'att-1',
    checkInAt: '2027-02-15T03:30:00.000Z',
    checkOutAt: null,
    checkInMethod: 'QR_SCAN',
    status: 'CHECKED_IN',
  },
  sessionAttendances: [
    {
      id: 'sa-1',
      sessionId: 's-1',
      sessionTitle: 'Opening Keynote on Quantum AI',
      sessionDate: '2027-02-15',
      startTime: '2027-02-15T04:00:00.000Z',
      endTime: '2027-02-15T05:30:00.000Z',
      roomName: 'Main Auditorium',
      status: 'PRESENT',
      checkInAt: '2027-02-15T03:55:00.000Z',
    },
  ],
  certificateEligibility: {
    isEligible: true,
    eventCheckedIn: true,
    sessionsAttended: 1,
    totalSessions: 12,
    statusMessage: 'Certificate criteria met: Conclave check-in verified',
  },
};

describe('AttendanceScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof AttendanceScreen>[0]['navigation'];

  const mockRoute = {
    key: 'attendance-key',
    name: 'Attendance',
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof AttendanceScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'u-1', email: 'alex@example.com', name: 'Alex Rivera', status: 'ACTIVE', emailVerified: true },
      memberships: [mockMembership],
      selectedMembership: mockMembership,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });
  });

  it('renders digital pass with live QR badge and participant details', () => {
    jest.spyOn(AttendanceHookModule, 'useAttendance').mockReturnValue({
      qrValue: 'jwt.token.sample',
      isLiveToken: true,
      passType: 'WORKSHOP_ONLY',
      expiresIn: 120,
      attendanceData: mockAttendanceData,
      membership: mockMembership,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AttendanceScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Header and Tab Controls
    expect(root.findByProps({ title: 'Attendance & Pass' })).toBeTruthy();
    expect(root.findByProps({ children: 'Digital Pass & QR' })).toBeTruthy();
    expect(root.findByProps({ children: 'Attendance & Certificate' })).toBeTruthy();

    // Participant info on badge
    expect(root.findByProps({ children: 'Alex Rivera' })).toBeTruthy();
    expect(root.findByProps({ children: 'National Research Center' })).toBeTruthy();
    expect(root.findByProps({ children: 'REG-1001-A' })).toBeTruthy();
    expect(root.findByProps({ children: 'PARTICIPANT' })).toBeTruthy();
    expect(root.findByProps({ children: 'Workshop Only' })).toBeTruthy();

    // Live token indicator
    expect(root.findByProps({ children: '● Live Secure QR Token' })).toBeTruthy();

    // High contrast switch
    const switchEl = root.findByProps({ accessibilityLabel: 'Toggle high-contrast scanner mode' });
    expect(switchEl).toBeTruthy();
    ReactTestRenderer.act(() => {
      switchEl.props.onValueChange(true);
    });
    expect(switchEl.props.value).toBe(true);
  });

  it('switches to attendance history and displays certificate eligibility', () => {
    jest.spyOn(AttendanceHookModule, 'useAttendance').mockReturnValue({
      qrValue: 'jwt.token.sample',
      isLiveToken: true,
      passType: 'BOTH',
      expiresIn: 120,
      attendanceData: mockAttendanceData,
      membership: mockMembership,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AttendanceScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Switch to history tab
    const historyTab = root.findByProps({ accessibilityLabel: 'Show attendance history and certificate eligibility' });
    ReactTestRenderer.act(() => {
      historyTab.props.onPress();
    });

    // Certificate eligibility card
    expect(root.findByProps({ children: 'Certificate Eligibility' })).toBeTruthy();
    expect(root.findByProps({ children: 'QUALIFIED' })).toBeTruthy();
    expect(root.findByProps({ children: 'Certificate criteria met: Conclave check-in verified' })).toBeTruthy();

    // Main check-in record
    expect(root.findByProps({ children: 'Conference Check-in Verified' })).toBeTruthy();
    expect(root.findByProps({ children: 'Method: Digital QR Scan' })).toBeTruthy();

    // Session log
    expect(root.findByProps({ children: 'Opening Keynote on Quantum AI' })).toBeTruthy();
    expect(root.findByProps({ children: 'PRESENT' })).toBeTruthy();
  });

  it('renders offline pass when live token is not available', () => {
    jest.spyOn(AttendanceHookModule, 'useAttendance').mockReturnValue({
      qrValue: 'OFFLINE_PASS:ed-1:REG-1001-A:mem-101:BOTH',
      isLiveToken: false,
      passType: 'BOTH',
      expiresIn: 0,
      attendanceData: undefined,
      membership: mockMembership,
      isLoading: false,
      isRefetching: false,
      refetch: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <AttendanceScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: '○ Offline Pass (Manual Verification)' })).toBeTruthy();
    expect(root.findByProps({ children: 'If scanner is offline, staff will verify by Registration Code.' })).toBeTruthy();
  });
});
