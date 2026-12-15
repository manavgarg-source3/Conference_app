import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantAttendancePage from '@/app/(participant)/app/attendance/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import {
  participantAttendanceApi,
  type ParticipantAttendanceResponse,
} from '@/features/participant-web/api/participant-attendance';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';
import { encodeQRCode } from '@/features/participant-web/utils/qr-encoder';

const pushMock = vi.fn();
const replaceMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => '/app/attendance',
}));

const BASE_ATTENDANCE_RESPONSE: ParticipantAttendanceResponse = {
  membership: {
    id: 'mem-1',
    registrationId: 'IIIC-REG-1042',
    membershipType: 'PARTICIPANT',
    status: 'ACTIVE',
    roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
  },
  participantProfile: {
    affiliation: 'IGNOU New Delhi',
    designation: 'Research Fellow',
    department: 'Library Science',
    country: 'India',
    participantCategory: 'Delegate',
  },
  eventAttendance: {
    id: 'evt-1',
    checkInAt: '2026-11-26T04:00:00.000Z',
    checkOutAt: null,
    checkInMethod: 'GEOFENCE',
    status: 'CHECKED_IN',
  },
  sessionAttendances: [
    {
      id: 'sa-1',
      sessionId: 'sess-opening',
      sessionTitle: 'Inaugural Session',
      sessionDate: '2026-11-26',
      startTime: '2026-11-26T04:30:00.000Z',
      endTime: '2026-11-26T06:00:00.000Z',
      roomName: 'Main Convention Hall',
      status: 'PRESENT',
      checkInAt: '2026-11-26T04:35:00.000Z',
    },
    {
      id: 'sa-2',
      sessionId: 'sess-panel',
      sessionTitle: 'Digital Repositories Roundtable',
      sessionDate: '2026-11-26',
      startTime: '2026-11-26T07:00:00.000Z',
      endTime: '2026-11-26T08:00:00.000Z',
      roomName: 'Seminar Room B',
      status: 'LATE',
      checkInAt: '2026-11-26T07:20:00.000Z',
    },
  ],
  certificateEligibility: {
    isEligible: true,
    eventCheckedIn: true,
    sessionsAttended: 2,
    totalSessions: 10,
    statusMessage: 'Certificate criteria met: Conclave check-in verified',
  },
};

function setupAuthenticatedUser(editionId = 'ed-2027') {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-participant',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-u1', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-u1', expiresAt: '2027-03-01T00:00:00Z' },
    memberships: [
      {
        id: 'mem-1',
        conferenceEditionId: editionId,
        registrationId: 'IIIC-REG-1042',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: editionId,
          name: 'IGNOU Innovation Information Conclave 2027',
          editionCode: 'IIIC-2027',
          startDate: '2026-11-26T00:00:00Z',
          endDate: '2026-11-27T00:00:00Z',
          status: 'ACTIVE',
          timezone: 'Asia/Kolkata',
        },
        roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
        permissionCodes: [],
      },
    ],
  });
  vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
}

function renderAttendancePage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParticipantSessionProvider>
        <ParticipantAttendancePage />
      </ParticipantSessionProvider>
    </QueryClientProvider>,
  );
}

describe('Participant Web Step 2D — Attendance & Digital QR Pass', () => {
  const originalGeolocation = navigator.geolocation;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeolocation,
    });
  });

  it('redirects unauthenticated visitors to /app/login', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(new Error('Unauthorized'));
    renderAttendancePage();
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });

  it('encodes valid QR matrix cleanly and rejects empty payload', () => {
    expect(() => encodeQRCode('')).toThrow();
    const matrix = encodeQRCode('sample.jwt.credential');
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    expect(matrix.length).toBe(matrix[0]!.length);
  });

  it('renders live signed QR credential without storing or logging the token, and supports High Contrast', async () => {
    setupAuthenticatedUser('ed-2027');
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const secretJwtToken = 'eyJhbGciOiJIUzI1NiJ9.eyJtaWQiOiJtZW0tMSJ9.signaturepart';

    vi.spyOn(participantAttendanceApi, 'getToken').mockResolvedValue({
      token: secretJwtToken,
      expiresIn: 120,
    });
    vi.spyOn(participantAttendanceApi, 'getMyAttendance').mockResolvedValue(
      BASE_ATTENDANCE_RESPONSE,
    );

    renderAttendancePage();

    const qrImg = await screen.findByRole('img', {
      name: 'Signed conference attendance QR credential',
    });
    expect(qrImg).toBeInTheDocument();
    expect(screen.getByText(/Live Signed QR · Expires in/i)).toBeInTheDocument();
    expect(screen.getByText('IIIC-REG-1042')).toBeInTheDocument();
    expect(screen.getByText('Research Fellow · IGNOU New Delhi')).toBeInTheDocument();

    // High Contrast toggle
    const hcSwitch = screen.getByRole('switch', {
      name: 'Toggle high-contrast scanner mode',
    });
    expect(hcSwitch).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(hcSwitch);
    expect(hcSwitch).toHaveAttribute('aria-checked', 'true');

    // Security assertions: no storage persistence, no URL leak, no log leak
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.getItem('attendance-token')).toBeNull();
    expect(window.location.href).not.toContain(secretJwtToken);
    expect(logSpy).not.toHaveBeenCalled();
  });

  it('shows unavailable/expired states with retry and never fabricates a fallback QR credential', async () => {
    setupAuthenticatedUser('ed-2027');

    // First: 404 (e.g. non-participant account)
    vi.spyOn(participantAttendanceApi, 'getToken').mockRejectedValueOnce(
      new ParticipantApiError('Attendance record was not found.', 404, 'NOT_FOUND'),
    );
    vi.spyOn(participantAttendanceApi, 'getMyAttendance').mockResolvedValue(
      BASE_ATTENDANCE_RESPONSE,
    );

    const { unmount } = renderAttendancePage();
    expect(await screen.findByText('QR Pass Not Issued')).toBeInTheDocument();
    expect(
      screen.queryByRole('img', { name: 'Signed conference attendance QR credential' }),
    ).not.toBeInTheDocument();
    unmount();

    // Next: transient 503 failure -> retry button recovers live QR
    const tokenSpy = vi
      .spyOn(participantAttendanceApi, 'getToken')
      .mockRejectedValueOnce(new ParticipantApiError('Service unavailable', 503, 'UPSTREAM_DOWN'))
      .mockRejectedValueOnce(new ParticipantApiError('Service unavailable', 503, 'UPSTREAM_DOWN'))
      .mockResolvedValueOnce({ token: 'recovered.jwt.token', expiresIn: 120 });
    tokenSpy.mockClear();

    const secondRender = renderAttendancePage();
    expect(
      await screen.findByText('QR Pass Unavailable', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('img', { name: 'Signed conference attendance QR credential' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry Pass' }));
    expect(
      await screen.findByRole('img', { name: 'Signed conference attendance QR credential' }),
    ).toBeInTheDocument();
    expect(tokenSpy).toHaveBeenCalledTimes(3);
    secondRender.unmount();

    // Next: expired credential (expiresIn <= 0) must show expired UI, not QR SVG
    vi.spyOn(participantAttendanceApi, 'getToken').mockResolvedValueOnce({
      token: 'expired.jwt.token',
      expiresIn: 0,
    });
    renderAttendancePage();
    expect(await screen.findByText('QR Credential Expired')).toBeInTheDocument();
    expect(
      screen.queryByRole('img', { name: 'Signed conference attendance QR credential' }),
    ).not.toBeInTheDocument();
  });

  it('separates event attendance from session attendance, sorts records, links to session details, and handles empty/error states', async () => {
    setupAuthenticatedUser('ed-2027');
    vi.spyOn(participantAttendanceApi, 'getToken').mockResolvedValue({
      token: 'live.jwt.token',
      expiresIn: 120,
    });

    // Event attendance is null EVEN THOUGH sessionAttendances has 1 record -> must NOT infer event check-in!
    vi.spyOn(participantAttendanceApi, 'getMyAttendance').mockResolvedValue({
      ...BASE_ATTENDANCE_RESPONSE,
      eventAttendance: null,
      certificateEligibility: {
        isEligible: false,
        eventCheckedIn: false,
        sessionsAttended: 2,
        totalSessions: 10,
        statusMessage: 'Pending event check-in at registration desk',
      },
    });

    const { unmount } = renderAttendancePage();

    fireEvent.click(await screen.findByRole('tab', { name: 'Attendance History' }));
    expect(await screen.findByText('Not Checked In Yet')).toBeInTheDocument();
    expect(screen.getByText('Pending event check-in at registration desk')).toBeInTheDocument();
    expect(screen.getByText('Inaugural Session')).toBeInTheDocument();
    expect(screen.getByText('Digital Repositories Roundtable')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Inaugural Session/i }),
    ).toHaveAttribute('href', '/app/schedule/sess-opening');
    unmount();

    // Checked-in event + empty session log
    vi.spyOn(participantAttendanceApi, 'getMyAttendance').mockResolvedValue({
      ...BASE_ATTENDANCE_RESPONSE,
      sessionAttendances: [],
    });

    const secondRender = renderAttendancePage();
    expect(await screen.findByText('Conference Check-in Verified')).toBeInTheDocument();
    expect(screen.getByText('Method: GPS Geofence')).toBeInTheDocument();
    expect(screen.getByText('No Sessions Scanned')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse Programme' })).toHaveAttribute(
      'href',
      '/app/schedule',
    );
    secondRender.unmount();

    // Attendance history API error + retry
    const myAttSpy = vi
      .spyOn(participantAttendanceApi, 'getMyAttendance')
      .mockRejectedValueOnce(new ParticipantApiError('Database busy', 503, 'DB_ERROR'))
      .mockRejectedValueOnce(new ParticipantApiError('Database busy', 503, 'DB_ERROR'))
      .mockResolvedValueOnce(BASE_ATTENDANCE_RESPONSE);
    myAttSpy.mockClear();

    renderAttendancePage();
    expect(
      await screen.findByText('Could not load attendance history', {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Database busy')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Inaugural Session')).toBeInTheDocument();
    expect(myAttSpy).toHaveBeenCalledTimes(3);
  });

  it('handles geofence permission consent, error states, backend rejection, success, and blocks concurrent duplicate calls', async () => {
    setupAuthenticatedUser('ed-99');
    vi.spyOn(participantAttendanceApi, 'getToken').mockResolvedValue({
      token: 'live.jwt.token',
      expiresIn: 120,
    });
    vi.spyOn(participantAttendanceApi, 'getMyAttendance').mockResolvedValue({
      ...BASE_ATTENDANCE_RESPONSE,
      eventAttendance: null,
    });

    const getCurrentPositionMock = vi.fn();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition: getCurrentPositionMock },
    });

    renderAttendancePage();
    await screen.findByText('Venue Location Check-in');

    // Never triggers geolocation automatically on page load!
    expect(getCurrentPositionMock).not.toHaveBeenCalled();

    const checkInBtn = screen.getByRole('button', { name: 'Check In via GPS Location' });

    // 1. Permission denied (code 1)
    getCurrentPositionMock.mockImplementationOnce((_ok, err) => {
      err({ code: 1, message: 'User denied Geolocation' });
    });
    fireEvent.click(checkInBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Location access was denied/i);

    // 2. Timeout (code 3)
    getCurrentPositionMock.mockImplementationOnce((_ok, err) => {
      err({ code: 3, message: 'Timeout expired' });
    });
    fireEvent.click(checkInBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent(/Location request timed out/i);

    // 3. Backend rejection (OUTSIDE_GEOFENCE) -> must NOT report success
    const geoApiSpy = vi
      .spyOn(participantAttendanceApi, 'geofenceCheckIn')
      .mockRejectedValueOnce(
        new ParticipantApiError('Outside check-in perimeter (240m away).', 400, 'OUTSIDE_GEOFENCE'),
      )
      .mockResolvedValueOnce({
        type: 'EVENT',
        geofenceName: 'Convention Centre Gate',
        distanceMeters: 22,
        attendanceId: 'att-new-1',
        checkInAt: '2026-11-26T04:10:00.000Z',
      });

    getCurrentPositionMock.mockImplementationOnce((ok) => {
      ok({ coords: { latitude: 28.5, longitude: 77.2, accuracy: 18 } });
    });
    fireEvent.click(checkInBtn);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Outside check-in perimeter/i);
    expect(geoApiSpy).toHaveBeenCalledWith('ed-99', {
      latitude: 28.5,
      longitude: 77.2,
      accuracyMeters: 18,
    });

    // 4. Duplicate concurrent submission while waiting for geolocation callback
    let delayedSuccess: ((pos: unknown) => void) | null = null;
    getCurrentPositionMock.mockImplementationOnce((ok) => {
      delayedSuccess = ok;
    });
    fireEvent.click(checkInBtn);
    expect(checkInBtn).toBeDisabled();
    fireEvent.click(checkInBtn);
    expect(getCurrentPositionMock).toHaveBeenCalledTimes(4); // Did NOT trigger a 5th call while pending

    delayedSuccess!({ coords: { latitude: 28.5001, longitude: 77.2001, accuracy: 12 } });
    expect(await screen.findByText(/Checked in at Convention Centre Gate \(22m from checkpoint\)/i)).toBeInTheDocument();
  });
});
