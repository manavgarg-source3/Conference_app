import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginForm } from './login-form';
import { ApiError } from '@/lib/api/client';

const mockLogin = vi.fn();
const mockReplace = vi.fn();
const mockConferenceEditions = vi.fn();

vi.mock('@/lib/api/auth', () => ({
  authApi: { conferenceEditions: (...args: unknown[]) => mockConferenceEditions(...args) },
}));

vi.mock('@/components/providers/session-provider', () => ({
  useSession: () => ({
    login: mockLogin,
    status: 'unauthenticated',
    accessToken: null,
  }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

describe('LoginForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockConferenceEditions.mockResolvedValue({ conferenceEditions: [
      { id: '11111111-1111-4111-8111-111111111111', name: 'Conclave 2027', editionCode: 'C-2027' },
    ] });
    delete (window as unknown as { location: unknown }).location;
    (window as unknown as { location: { search: string } }).location = { search: '' };
  });

  it('lets registration-ID users select a listed conference edition instead of entering a UUID', async () => {
    mockLogin.mockResolvedValueOnce(true);
    const user = userEvent.setup();
    render(<LoginForm />);
    await user.type(screen.getByLabelText(/Email or registration ID/i), 'REG-001');
    const edition = await screen.findByLabelText('Conference edition');
    await user.selectOptions(edition, '11111111-1111-4111-8111-111111111111');
    await user.type(screen.getByLabelText(/^Password/i), 'valid-secret-password');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));
    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith({
      identifier: 'REG-001',
      password: 'valid-secret-password',
      conferenceEditionId: '11111111-1111-4111-8111-111111111111',
    }));
  });

  it('submits valid email credentials and redirects to /dashboard', async () => {
    mockLogin.mockResolvedValueOnce(true);
    const user = userEvent.setup();

    render(<LoginForm />);

    const identifierInput = screen.getByLabelText(/Email or registration ID/i);
    const passwordInput = screen.getByLabelText(/^Password/i);
    const submitBtn = screen.getByRole('button', { name: /Sign in/i });

    await user.type(identifierInput, 'admin@conference.org');
    await user.type(passwordInput, 'valid-secret-password');
    await user.click(submitBtn);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        identifier: 'admin@conference.org',
        password: 'valid-secret-password',
      });
      expect(mockReplace).toHaveBeenCalledWith('/dashboard');
    });

    // Password field should be cleared
    expect(passwordInput).toHaveValue('');
  });

  it('preserves and redirects to a safe return path (?next=...)', async () => {
    window.location.search = '?next=%2Fdashboard%2Fparticipants%3Fpage%3D2';
    mockLogin.mockResolvedValueOnce(true);
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email or registration ID/i), 'admin@conference.org');
    await user.type(screen.getByLabelText(/^Password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/dashboard/participants?page=2');
    });
  });

  it('rejects malicious open redirect attempts in next param and defaults to /dashboard', async () => {
    window.location.search = '?next=%2F%2Fevil.com%2Fsteal';
    mockLogin.mockResolvedValueOnce(true);
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email or registration ID/i), 'admin@conference.org');
    await user.type(screen.getByLabelText(/^Password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('shows generic invalid credentials error on 401 AUTHENTICATION_FAILED', async () => {
    mockLogin.mockRejectedValueOnce(new ApiError('Backend error detail', 401, 'AUTHENTICATION_FAILED'));
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email or registration ID/i), 'admin@conference.org');
    await user.type(screen.getByLabelText(/^Password/i), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('We could not sign you in. Check your details and try again.');
    });

    // Password must be cleared
    expect(screen.getByLabelText(/^Password/i)).toHaveValue('');
  });

  it('shows network error message when backend is unreachable', async () => {
    mockLogin.mockRejectedValueOnce(new ApiError('Unreachable', 0, 'NETWORK_ERROR'));
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email or registration ID/i), 'admin@conference.org');
    await user.type(screen.getByLabelText(/^Password/i), 'password');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('The backend API could not be reached.');
    });
  });

  it('shows rate limit error when 429 RATE_LIMITED is returned', async () => {
    mockLogin.mockRejectedValueOnce(new ApiError('Too many', 429, 'RATE_LIMITED'));
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email or registration ID/i), 'admin@conference.org');
    await user.type(screen.getByLabelText(/^Password/i), 'password');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Too many login attempts. Please wait a few minutes and try again.');
    });
  });

  it('requires a listed conference edition when signing in with a registration ID', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    const identifierInput = screen.getByLabelText(/Email or registration ID/i);
    await user.type(identifierInput, 'REG-2027-001');

    // Edition field should automatically appear for non-email identifier
    const editionSelect = await screen.findByLabelText('Conference edition');
    expect(editionSelect).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Conference edition ID is required when signing in with a registration ID.')).toBeInTheDocument();
      expect(mockLogin).not.toHaveBeenCalled();
    });
  });

  it('submits a registration ID with the selected listed conference edition', async () => {
    const validUuid = '11111111-1111-4111-8111-111111111111';
    mockLogin.mockResolvedValueOnce(true);
    const user = userEvent.setup();

    render(<LoginForm />);

    await user.type(screen.getByLabelText(/Email or registration ID/i), 'REG-2027-001');
    const editionSelect = await screen.findByLabelText('Conference edition');
    await user.selectOptions(editionSelect, validUuid);
    await user.type(screen.getByLabelText(/^Password/i), 'password123');
    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        identifier: 'REG-2027-001',
        password: 'password123',
        conferenceEditionId: validUuid,
      });
      expect(mockReplace).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('toggles password visibility with accessible button', async () => {
    render(<LoginForm />);
    const passwordInput = screen.getByLabelText(/^Password/i);
    const toggleBtn = screen.getByRole('button', { name: 'Show password' });

    expect(passwordInput).toHaveAttribute('type', 'password');
    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();
  });
});

