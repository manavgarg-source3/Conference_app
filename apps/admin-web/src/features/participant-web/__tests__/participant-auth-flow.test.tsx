import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantLoginPage from '@/app/(participant)/app/login/page';
import ParticipantConferencesPage from '@/app/(participant)/app/conferences/page';
import {
  configureParticipantApiAuth,
  ParticipantApiError,
  participantRequest,
} from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';

const replaceMock = vi.fn();
const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: replaceMock,
    push: pushMock,
  }),
}));

function renderWithProviders(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParticipantSessionProvider>{ui}</ParticipantSessionProvider>
    </QueryClientProvider>,
  );
}

describe('Participant Web Step 2A — API Client, Login & Conferences', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses same-origin /api/v1 and refreshes once on 401 without logging out on 403', async () => {
    let token: string | null = 'old-token';
    const onSessionExpired = vi.fn();
    const refreshAccessToken = vi.fn().mockImplementation(async () => {
      token = 'fresh-token';
      return token;
    });

    configureParticipantApiAuth({
      getAccessToken: () => token,
      refreshAccessToken,
      onSessionExpired,
    });

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false, message: 'Expired', error: { code: 'UNAUTHORIZED' } }), {
          status: 401,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true, message: 'ok', data: { ok: true } }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: false, message: 'Denied', error: { code: 'FORBIDDEN' } }), {
          status: 403,
        }),
      );

    const data = await participantRequest<{ ok: boolean }>('/me/profile');
    expect(data).toEqual({ ok: true });
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/v1/me/profile',
      expect.objectContaining({ credentials: 'include' }),
    );

    await expect(participantRequest('/conferences/1/restricted')).rejects.toBeInstanceOf(
      ParticipantApiError,
    );
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it('validates login fields and supports Registration ID edition selection', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(new Error('No session'));
    vi.spyOn(participantAuthApi, 'getAvailableConferenceEditions').mockResolvedValue({
      conferenceEditions: [
        { id: 'ed-1', name: 'IGNOU Conclave 2027', editionCode: 'IIIC-2027' },
      ],
    });
    const loginSpy = vi.spyOn(participantAuthApi, 'login').mockResolvedValue({
      accessToken: 'tok-1',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: { id: 'sess-1', expiresAt: '2027-01-01T00:00:00Z' },
      user: { id: 'u-1', name: 'Uma', email: 'ukanjilal@ignou.ac.in' },
    });
    vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
      user: {
        id: 'u-1',
        email: 'ukanjilal@ignou.ac.in',
        name: 'Uma',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: { id: 'sess-1', expiresAt: '2027-01-01T00:00:00Z' },
      memberships: [],
    });

    renderWithProviders(<ParticipantLoginPage />);

    const signInBtn = await screen.findByRole('button', { name: 'Sign In' });
    fireEvent.click(signInBtn);
    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter your email.');

    fireEvent.click(screen.getByRole('tab', { name: 'Registration ID' }));
    expect(await screen.findByText('IGNOU Conclave 2027')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Registration ID'), {
      target: { value: 'DEMO-UMA-2027' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'uma@12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        identifier: 'DEMO-UMA-2027',
        password: 'uma@12345',
        conferenceEditionId: 'ed-1',
      });
    });
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/conferences');
    });
  });

  it('renders authenticated conference memberships and isolates Staff Portal link by role', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
      accessToken: 'tok-2',
      tokenType: 'Bearer',
      expiresIn: 600,
      session: { id: 'sess-2', expiresAt: '2027-01-01T00:00:00Z' },
    });
    vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
      user: {
        id: 'u-1',
        email: 'ukanjilal@ignou.ac.in',
        name: 'Uma',
        status: 'ACTIVE',
        emailVerified: true,
      },
      session: { id: 'sess-2', expiresAt: '2027-01-01T00:00:00Z' },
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

    renderWithProviders(<ParticipantConferencesPage />);

    expect(
      await screen.findByText('IGNOU Innovation Information Conclave 2027'),
    ).toBeInTheDocument();
    expect(screen.getByText('DEMO-UMA-2027')).toBeInTheDocument();
    expect(screen.queryByText('Staff Portal')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Conference' }));
    expect(pushMock).toHaveBeenCalledWith('/app');
  });
});
