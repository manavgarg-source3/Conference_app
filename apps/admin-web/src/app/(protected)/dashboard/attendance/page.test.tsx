import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AttendancePage from './page';
import { useSession } from '@/components/providers/session-provider';
import { attendanceApi } from '@/features/attendance/api/attendance-api';

vi.mock('@/components/providers/session-provider', () => ({ useSession: vi.fn() }));
vi.mock('@/features/attendance/api/attendance-api', () => ({ attendanceApi: {
  overview: vi.fn(), reports: vi.fn(), events: vi.fn(), sessions: vi.fn(), session: vi.fn(), checkIn: vi.fn(), checkOut: vi.fn(), markSession: vi.fn(), scan: vi.fn(), correctEvent: vi.fn(),
} }));

const summary = { eligible: 10, checkedIn: 4, checkedOut: 2, notCheckedIn: 4, attendancePercentage: 60, sessionSummary: { PRESENT: 3 } };
const eventPage = { items: [{ id: 'event-1', checkInAt: '2027-01-12T03:00:00Z', checkOutAt: null, checkInMethod: 'MANUAL', status: 'CHECKED_IN', membership: { registrationId: 'REG-1', user: { name: 'Asha Sharma' } } }], pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } };
const permissions = new Set(['attendance.event.read', 'attendance.event.checkin', 'attendance.event.checkout', 'attendance.session.read', 'attendance.session.mark', 'attendance.correct', 'attendance.report.read']);

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><AttendancePage /></QueryClientProvider>);
}

describe('AttendancePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSession).mockReturnValue({ activeConference: { id: 'edition-1', name: 'Innovation Conclave', editionCode: 'IIIC-2027', timezone: 'Asia/Kolkata' }, accessToken: 'access-token', hasPermission: (code: string) => permissions.has(code) } as unknown as ReturnType<typeof useSession>);
    vi.mocked(attendanceApi.overview).mockResolvedValue(summary);
    vi.mocked(attendanceApi.reports).mockResolvedValue({ timezone: 'Asia/Kolkata', eventByDate: [{ day: '2027-01-12', count: 2 }], sessionSummary: [] });
    vi.mocked(attendanceApi.events).mockResolvedValue(eventPage);
    vi.mocked(attendanceApi.sessions).mockResolvedValue([{ id: 'session-1', title: 'Opening keynote', status: 'PUBLISHED', sessionDate: '2027-01-12', startTime: null, endTime: null, timezone: 'Asia/Kolkata' }]);
    vi.mocked(attendanceApi.session).mockResolvedValue({ session: { id: 'session-1', title: 'Opening keynote', status: 'PUBLISHED', sessionDate: '2027-01-12', startTime: null, endTime: null, timezone: 'Asia/Kolkata' }, participants: [{ membershipId: 'membership-1', registrationId: 'REG-1', name: 'Asha Sharma', attendance: null }] });
  });

  it('shows backend overview and event directory data', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Event attendance' }));
    expect(await screen.findByText('Asha Sharma')).toBeInTheDocument();
    expect(screen.getByText('Eligible participants')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
  });

  it('submits manual check-in and refreshes attendance data', async () => {
    vi.mocked(attendanceApi.checkIn).mockResolvedValue({ duplicate: false, participant: { registrationId: 'REG-1', user: { name: 'Asha Sharma' } } });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Event attendance' }));
    fireEvent.change(screen.getByLabelText('Registration ID'), { target: { value: 'REG-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Manual check-in' }));
    await waitFor(() => expect(attendanceApi.checkIn).toHaveBeenCalledWith('edition-1', 'access-token', 'REG-1'));
    expect(await screen.findByText('Asha Sharma checked in successfully.')).toBeInTheDocument();
  });

  it('keeps the dashboard available for authorized read-only operators without exposing manual controls', () => {
    vi.mocked(useSession).mockReturnValue({ activeConference: { id: 'edition-1', name: 'Innovation Conclave', editionCode: 'IIIC-2027', timezone: 'Asia/Kolkata' }, accessToken: 'access-token', hasPermission: (code: string) => code === 'attendance.event.read' } as unknown as ReturnType<typeof useSession>);
    renderPage();
    expect(screen.getByRole('heading', { name: 'Attendance' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Venue scanner' })).not.toBeInTheDocument();
  });

  it('loads eligible participants for a published session and records a manual mark', async () => {
    vi.mocked(attendanceApi.markSession).mockResolvedValue({ duplicate: false });
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Session attendance' }));
    expect(await screen.findByRole('option', { name: 'Opening keynote' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Programme session'), { target: { value: 'session-1' } });
    expect(await screen.findByText('Not marked')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Present' }));
    await waitFor(() => expect(attendanceApi.markSession).toHaveBeenCalledWith('edition-1', 'session-1', 'access-token', 'REG-1', 'PRESENT', undefined));
  });

  it('opens a reason based correction for event attendance', async () => {
    vi.mocked(attendanceApi.correctEvent).mockResolvedValue(eventPage.items[0]);
    vi.stubGlobal('prompt', vi.fn().mockReturnValueOnce('2027-01-12T03:00:00Z').mockReturnValueOnce('').mockReturnValueOnce('Reader clock was incorrect'));
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Event attendance' }));
    await screen.findByText('Asha Sharma');
    fireEvent.click(screen.getByRole('button', { name: 'Correct record' }));
    await waitFor(() => expect(attendanceApi.correctEvent).toHaveBeenCalledWith('edition-1', 'access-token', 'event-1', '2027-01-12T03:00:00Z', null, 'Reader clock was incorrect'));
  });
});
