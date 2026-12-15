import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantConferenceHubPage from '@/app/(participant)/app/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => '/app',
}));

function renderHub() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParticipantSessionProvider>
        <ParticipantConferenceHubPage />
      </ParticipantSessionProvider>
    </QueryClientProvider>,
  );
}

describe('Participant Web Step 2B — Conference Hub & Responsive Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors from /app to /app/login', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(new Error('No session'));
    renderHub();
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });

  it('renders Conference Hub, 9 module tiles, unread badges, and hides Staff Portal for regular participants', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
      accessToken: 'tok-p1',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: { id: 'sess-p1', expiresAt: '2027-01-01T00:00:00Z' },
    });
    vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
      user: {
        id: 'u-1',
        email: 'ukanjilal@ignou.ac.in',
        name: 'Uma',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: { id: 'sess-p1', expiresAt: '2027-01-01T00:00:00Z' },
      memberships: [
        {
          id: 'm-1',
          conferenceEditionId: 'ed-1',
          registrationId: 'DEMO-UMA-2027',
          membershipType: 'PARTICIPANT',
          status: 'ACTIVE',
          conference: {
            id: 'ed-1',
            name: 'IGNOU Innovation Information Conclave 2027',
            editionCode: 'IIIC-2027',
            startDate: '2027-01-12T00:00:00Z',
            endDate: '2027-01-14T00:00:00Z',
            status: 'ACTIVE',
            timezone: 'Asia/Kolkata',
          },
          roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
          permissionCodes: [],
        },
      ],
    });
    vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(3);
    vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(2);

    renderHub();

    expect(
      await screen.findByRole('heading', { name: 'IGNOU Innovation Information Conclave 2027' }),
    ).toBeInTheDocument();
    expect(screen.getByText('DEMO-UMA-2027')).toBeInTheDocument();
    expect(screen.getByText('Digital Pass is Ready')).toBeInTheDocument();
    expect(screen.getByText('CONFERENCE HUB')).toBeInTheDocument();
    expect(await screen.findByText('3 new')).toBeInTheDocument();

    // All 9 modules present
    for (const label of [
      'Programme & Schedule',
      'Announcements',
      'Attendance & Digital Pass',
      'Venue Map',
      'Feedback & Surveys',
      'Speakers & People',
      'My Certificates',
      'Help & Support',
      'Profile & Settings',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }

    // Tile navigation works
    fireEvent.click(screen.getByRole('button', { name: 'Programme and Schedule' }));
    expect(pushMock).toHaveBeenCalledWith('/app/schedule');

    // Open Menu sheet -> Staff Portal hidden for regular participant
    const menuButtons = screen.getAllByRole('button', { name: /Menu/i });
    fireEvent.click(menuButtons[0]!);
    expect(await screen.findByRole('dialog', { name: 'Conference Menu' })).toBeInTheDocument();
    expect(screen.getByText('Switch Conference')).toBeInTheDocument();
    expect(screen.queryByText('Switch to Staff Portal')).not.toBeInTheDocument();
  });

  it('shows Switch to Staff Portal only for staff-eligible membership and supports Sign Out', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
      accessToken: 'tok-s1',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: { id: 'sess-s1', expiresAt: '2027-01-01T00:00:00Z' },
    });
    vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
      user: {
        id: 'u-2',
        email: 'staff@ignou.ac.in',
        name: 'Conference Organizer',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: { id: 'sess-s1', expiresAt: '2027-01-01T00:00:00Z' },
      memberships: [
        {
          id: 'm-2',
          conferenceEditionId: 'ed-1',
          registrationId: 'STAFF-01',
          membershipType: 'STAFF',
          status: 'ACTIVE',
          conference: {
            id: 'ed-1',
            name: 'IGNOU Innovation Information Conclave 2027',
            editionCode: 'IIIC-2027',
            startDate: '2027-01-12T00:00:00Z',
            endDate: '2027-01-14T00:00:00Z',
            status: 'ACTIVE',
            timezone: 'Asia/Kolkata',
          },
          roles: [{ code: 'STAFF', name: 'Staff' }],
          permissionCodes: ['programme.session.read'],
        },
      ],
    });
    vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
    vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
    const logoutSpy = vi.spyOn(participantAuthApi, 'logout').mockResolvedValue(undefined);

    renderHub();

    await screen.findByText('Conference Organizer');
    const menuButtons = screen.getAllByRole('button', { name: /Menu/i });
    fireEvent.click(menuButtons[0]!);

    expect(await screen.findByText('Switch to Staff Portal')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    await waitFor(() => {
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });
});
