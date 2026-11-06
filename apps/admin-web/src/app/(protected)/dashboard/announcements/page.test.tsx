import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AnnouncementsPage from './page';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { useAnnouncementAnalytics, useAnnouncementDirectory, useAnnouncementMutations, useEligibleAnnouncementAudiences } from '@/features/announcements/hooks/use-announcements';

vi.mock('@/components/providers/session-provider', () => ({ useSession: vi.fn() }));
vi.mock('@/components/providers/toast-provider', () => ({ useToast: vi.fn() }));
vi.mock('@/features/announcements/hooks/use-announcements', () => ({
  useAnnouncementAnalytics: vi.fn(), useAnnouncementDirectory: vi.fn(), useAnnouncementMutations: vi.fn(), useEligibleAnnouncementAudiences: vi.fn(),
}));

const record = {
  id: 'a-1', title: 'Welcome update', summary: 'New event details', body: 'Please read the event details.', priority: 'IMPORTANT' as const,
  status: 'DRAFT' as const, createdAt: '2027-01-01T00:00:00Z', updatedAt: '2027-01-01T00:00:00Z', scheduledAt: null,
  publishedAt: null, expiresAt: null, archivedAt: null, audiences: ['PARTICIPANTS'] as const, tracks: [], authorName: 'Admin', recipientCount: 0,
};
const page = {
  announcements: [record], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  metrics: { total: 4, draft: 1, scheduled: 1, published: 1, archived: 1, unreadRecipients: 12 },
};
const mutation = { mutateAsync: vi.fn(), isPending: false };

describe('AnnouncementsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useSession).mockReturnValue({
      activeConference: { id: 'edition-1', editionCode: 'IIIC-2027', name: 'Innovation Conclave' },
      hasPermission: (permission: string) => permission !== 'announcement.target.admin',
    } as unknown as ReturnType<typeof useSession>);
    vi.mocked(useToast).mockReturnValue({ notify: vi.fn() });
    vi.mocked(useAnnouncementDirectory).mockReturnValue({ data: page, isLoading: false, isError: false, refetch: vi.fn() } as unknown as ReturnType<typeof useAnnouncementDirectory>);
    vi.mocked(useEligibleAnnouncementAudiences).mockReturnValue({
      data: {
        timezone: 'Asia/Kolkata', canTargetOrganizers: false, tracks: [{ id: 'track-1', name: 'Research' }],
        audiences: [
          { code: 'ALL_MEMBERS', name: 'All active members' }, { code: 'PARTICIPANTS', name: 'Participants' },
          { code: 'TRACK_SPECIFIC', name: 'Track-specific' }, { code: 'ORGANIZERS', name: 'Administrators', requiresPermission: 'announcement.target.admin' },
        ],
      }, isLoading: false,
    } as unknown as ReturnType<typeof useEligibleAnnouncementAudiences>);
    vi.mocked(useAnnouncementAnalytics).mockReturnValue({ data: { totalRecipients: 15, readCount: 10, unreadCount: 5, readPercentage: 66.7 }, isLoading: false, isError: false } as unknown as ReturnType<typeof useAnnouncementAnalytics>);
    vi.mocked(useAnnouncementMutations).mockReturnValue({ create: mutation, createAndPublish: mutation, update: mutation, action: mutation } as unknown as ReturnType<typeof useAnnouncementMutations>);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows live dashboard metrics, directory rows, and filters', () => {
    render(<AnnouncementsPage />);
    expect(screen.getByTestId('announcements-page')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('Welcome update')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search announcements' }), { target: { value: 'welcome' } });
    expect(useAnnouncementDirectory).toHaveBeenLastCalledWith('edition-1', expect.objectContaining({ q: 'welcome', page: 1 }));
  });

  it('opens a plain-text preview and excludes administrative audiences without permission', () => {
    render(<AnnouncementsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'New announcement' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(screen.getByText('Announcement body preview')).toBeInTheDocument();
    expect(screen.queryByLabelText('Administrators')).not.toBeInTheDocument();
    expect(screen.getByText('All active members')).toBeInTheDocument();
  });

  it('validates and saves a draft from the form', async () => {
    render(<AnnouncementsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'New announcement' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Updated travel information' } });
    fireEvent.change(screen.getByLabelText('Announcement body'), { target: { value: 'Read the latest travel details.' } });
    fireEvent.click(screen.getByLabelText('Participants'));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Updated travel information', body: 'Read the latest travel details.', audiences: ['PARTICIPANTS'],
    })));
  });

  it('selects track targets and schedules or cancels scheduled announcements', async () => {
    const scheduled = { ...record, status: 'SCHEDULED' as const, scheduledAt: '2027-01-05T06:30:00.000Z' };
    vi.mocked(useAnnouncementDirectory).mockReturnValue({ data: { ...page, announcements: [scheduled] }, isLoading: false, isError: false, refetch: vi.fn() } as unknown as ReturnType<typeof useAnnouncementDirectory>);
    vi.stubGlobal('confirm', vi.fn(() => true));
    render(<AnnouncementsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Reschedule' }));
    fireEvent.change(screen.getByLabelText('Scheduled publication date and time'), { target: { value: '2027-01-06T12:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save schedule' }));
    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ id: 'a-1', action: 'schedule' })));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(mutation.mutateAsync).toHaveBeenCalledWith({ id: 'a-1', action: 'cancel' }));
  });

  it('renders aggregate analytics and permission-denied state', async () => {
    vi.mocked(useAnnouncementDirectory).mockReturnValue({ data: { ...page, announcements: [{ ...record, status: 'PUBLISHED' }] }, isLoading: false, isError: false, refetch: vi.fn() } as unknown as ReturnType<typeof useAnnouncementDirectory>);
    render(<AnnouncementsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Analytics' }));
    expect(await screen.findByTestId('announcement-analytics')).toBeInTheDocument();
    expect(screen.getByText('66.7%')).toBeInTheDocument();
    vi.mocked(useSession).mockReturnValue({
      activeConference: null, hasPermission: () => false,
    } as unknown as ReturnType<typeof useSession>);
    render(<AnnouncementsPage />);
    expect(screen.getByTestId('announcements-unauthorized')).toBeInTheDocument();
  });

  it('provides loading, empty and error states', async () => {
    vi.mocked(useAnnouncementDirectory).mockReturnValue({ data: undefined, isLoading: true, isError: false, refetch: vi.fn() } as unknown as ReturnType<typeof useAnnouncementDirectory>);
    const view = render(<AnnouncementsPage />);
    expect(screen.getByTestId('announcements-loading')).toBeInTheDocument();
    vi.mocked(useAnnouncementDirectory).mockReturnValue({ data: { ...page, announcements: [] }, isLoading: false, isError: false, refetch: vi.fn() } as unknown as ReturnType<typeof useAnnouncementDirectory>);
    view.rerender(<AnnouncementsPage />);
    expect(screen.getByTestId('announcements-empty')).toBeInTheDocument();
    vi.mocked(useAnnouncementDirectory).mockReturnValue({ data: undefined, isLoading: false, isError: true, refetch: vi.fn() } as unknown as ReturnType<typeof useAnnouncementDirectory>);
    view.rerender(<AnnouncementsPage />);
    await waitFor(() => expect(screen.getByTestId('announcements-error')).toBeInTheDocument());
  });
});
