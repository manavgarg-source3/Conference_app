import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ReportsPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { participantApi } from '@/features/participants/api/participant-api';
import { speakerApi } from '@/features/speakers/api/speaker-api';
import { programmeApi } from '@/features/programme/api/programme-api';
import { attendanceApi } from '@/features/attendance/api/attendance-api';
import { transportApi } from '@/features/transport/api/transport-api';
import { announcementApi } from '@/features/announcements/api/announcement-api';

vi.mock('@/components/providers/session-provider', () => ({ useSession: vi.fn() }));
vi.mock('@/features/participants/api/participant-api', () => ({ participantApi: { list: vi.fn() } }));
vi.mock('@/features/speakers/api/speaker-api', () => ({ speakerApi: { list: vi.fn() } }));
vi.mock('@/features/programme/api/programme-api', () => ({ programmeApi: { listSessions: vi.fn() } }));
vi.mock('@/features/attendance/api/attendance-api', () => ({ attendanceApi: { overview: vi.fn(), reports: vi.fn() } }));
vi.mock('@/features/transport/api/transport-api', () => ({ transportApi: { report: vi.fn() } }));
vi.mock('@/features/announcements/api/announcement-api', () => ({ announcementApi: { list: vi.fn() } }));

const permissions = new Set(['report.read', 'participant.read']);
const participants = (page: number, limit: number) => ({
  participants: [{ registrationId: `REG-${page}`, name: 'Asha Sharma', email: 'asha@example.test', participantCategory: 'Delegate', membershipStatus: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' }],
  pagination: { page, limit, total: 26, totalPages: 2 },
});

beforeEach(() => {
  vi.clearAllMocks();
  permissions.clear(); permissions.add('report.read'); permissions.add('participant.read');
  vi.mocked(useSession).mockReturnValue({
    accessToken: 'access-token', activeConference: { id: 'edition-a', editionCode: 'ED-A', name: 'Conference A' }, permissions,
  } as unknown as ReturnType<typeof useSession>);
  vi.mocked(participantApi.list).mockImplementation(async (_token, _edition, filters = {}) => participants(filters.page ?? 1, filters.limit ?? 25) as never);
  vi.mocked(speakerApi.list).mockResolvedValue({ speakers: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } });
  vi.mocked(programmeApi.listSessions).mockResolvedValue({ sessions: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } });
  vi.mocked(attendanceApi.reports).mockResolvedValue({ timezone: 'Asia/Kolkata', eventByDate: [], sessionSummary: [] });
  vi.mocked(attendanceApi.overview).mockResolvedValue({ eligible: 0, checkedIn: 0, checkedOut: 0, notCheckedIn: 0, attendancePercentage: 0, sessionSummary: {} });
  vi.mocked(transportApi.report).mockResolvedValue({ items: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 }, timezone: 'Asia/Kolkata', report: { allocationCounts: {}, noShowPassengers: 0, cancelledPassengers: 0, passengerDetails: [] } });
  vi.mocked(announcementApi.list).mockResolvedValue({ announcements: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 }, metrics: { total: 0, draft: 0, scheduled: 0, published: 0, archived: 0, unreadRecipients: 0 } });
});

describe('ReportsPage', () => {
  it('shows only category permissions and loads authorized data for the active edition', async () => {
    render(<ReportsPage />);
    expect(screen.getByRole('button', { name: 'Participants' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Speakers' })).not.toBeInTheDocument();
    await waitFor(() => expect(participantApi.list).toHaveBeenCalledWith('access-token', 'edition-a', expect.objectContaining({ page: 1, limit: 25 })));
    expect(speakerApi.list).not.toHaveBeenCalled();
  });

  it('passes date filters and pagination to the authorized source API', async () => {
    render(<ReportsPage />);
    await screen.findByText('Asha Sharma');
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-02-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-02-28' } });
    await waitFor(() => expect(participantApi.list).toHaveBeenLastCalledWith('access-token', 'edition-a', expect.objectContaining({ page: 1, registeredFrom: '2026-02-01', registeredTo: '2026-02-28' })));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(participantApi.list).toHaveBeenLastCalledWith('access-token', 'edition-a', expect.objectContaining({ page: 2, registeredFrom: '2026-02-01', registeredTo: '2026-02-28' })));
  });

  it('exports only the displayed current-page rows', async () => {
    permissions.add('report.export');
    permissions.add('participant.export');
    const createObjectURL = vi.fn(() => 'blob:report');
    const revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revokeObjectURL });
    render(<ReportsPage />);
    await screen.findByText('Asha Sharma');
    fireEvent.click(screen.getByRole('button', { name: /Export current page CSV/ }));
    expect(createObjectURL).toHaveBeenCalledWith(expect.objectContaining({ type: 'text/csv;charset=utf-8' }));
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:report');
    click.mockRestore();
  });

  it('hides previous-category rows and disables export while the new report is loading', async () => {
    permissions.add('speaker.read');
    permissions.add('report.export');
    let finishLoad!: (data: { speakers: never[]; pagination: { page: number; limit: number; total: number; totalPages: number } }) => void;
    vi.mocked(speakerApi.list).mockReturnValue(new Promise((resolve) => { finishLoad = resolve; }) as never);
    render(<ReportsPage />);
    await screen.findByText('Asha Sharma');
    fireEvent.click(screen.getByRole('button', { name: 'Speakers' }));
    expect(screen.queryByText('Asha Sharma')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Export current page CSV/ })).toBeDisabled();
    finishLoad({ speakers: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } });
  });

  it('keeps volunteer reporting unavailable and does not request volunteer data', async () => {
    permissions.add('volunteer.manage');
    render(<ReportsPage />);
    await waitFor(() => expect(participantApi.list).toHaveBeenCalledOnce());
    vi.mocked(participantApi.list).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Volunteers' }));
    expect(await screen.findByText(/not connected to a backend endpoint yet/i)).toBeInTheDocument();
    expect(participantApi.list).not.toHaveBeenCalled();
  });

  it('requires report.export and participant.export to download participant records', async () => {
    permissions.add('report.export');
    const { rerender } = render(<ReportsPage />);
    await screen.findByText('Asha Sharma');
    expect(screen.queryByRole('button', { name: /Export current page CSV/ })).not.toBeInTheDocument();
    permissions.add('participant.export');
    // A permission change rerenders through the live session context in the app.
    // Re-render with the updated permission set to verify the actual control contract.
    rerender(<ReportsPage />);
    expect(await screen.findByRole('button', { name: /Export current page CSV/ })).toBeInTheDocument();
  });

  it('does not offer report export to read-only users', async () => {
    render(<ReportsPage />);
    await screen.findByText('Asha Sharma');
    expect(screen.queryByRole('button', { name: /Export current page CSV/ })).not.toBeInTheDocument();
  });

  it('does not render report categories when report access is absent', () => {
    permissions.delete('report.read');
    render(<ReportsPage />);
    expect(screen.getByText('You do not have access to reports.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Participants' })).not.toBeInTheDocument();
    expect(participantApi.list).not.toHaveBeenCalled();
  });
});
