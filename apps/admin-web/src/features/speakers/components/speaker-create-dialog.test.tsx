import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeakerCreateDialog } from './speaker-create-dialog';
import {
  useInviteExternalSpeakerMutation,
  useNextSpeakerIdQuery,
} from '../hooks/use-speakers';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';

vi.mock('../hooks/use-speakers', () => ({
  useInviteExternalSpeakerMutation: vi.fn(),
  useNextSpeakerIdQuery: vi.fn(),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: vi.fn(),
}));

describe('SpeakerCreateDialog (Invite Speaker Only)', () => {
  const conferenceId = 'conf-1';
  const notifyMock = vi.fn();
  const mutateInvite = vi.fn();
  const onClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useToast).mockReturnValue({ notify: notifyMock });
    vi.mocked(useInviteExternalSpeakerMutation).mockReturnValue({
      mutateAsync: mutateInvite,
      isPending: false,
    } as unknown as ReturnType<typeof useInviteExternalSpeakerMutation>);
    vi.mocked(useNextSpeakerIdQuery).mockReturnValue({
      data: { prefix: 'IIIC27-SPK', previewSpeakerId: 'IIIC27-SPK-00001' },
    } as unknown as ReturnType<typeof useNextSpeakerIdQuery>);
  });

  it('renders only Invite Speaker workflow without Select from Existing option', () => {
    render(
      <SpeakerCreateDialog
        conferenceEditionId={conferenceId}
        isOpen={true}
        onClose={onClose}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Invite Speaker' })).toBeInTheDocument();
    expect(screen.queryByText(/Select from Existing/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Add from Existing/i)).not.toBeInTheDocument();
  });

  it('validates required fields before submission', async () => {
    const user = userEvent.setup();
    render(
      <SpeakerCreateDialog
        conferenceEditionId={conferenceId}
        isOpen={true}
        onClose={onClose}
      />,
    );

    await user.click(screen.getByRole('button', { name: /^Invite Speaker$/i }));

    expect(screen.getByText('Full name is required')).toBeInTheDocument();
    expect(screen.getByText('A valid email address is required')).toBeInTheDocument();
    expect(mutateInvite).not.toHaveBeenCalled();
  });

  it('switches to direct credential provisioning when password is entered and creates account without invitation', async () => {
    const user = userEvent.setup();
    mutateInvite.mockResolvedValue({
      speakerId: 'spk-1',
      membershipId: 'mem-1',
      userId: 'usr-1',
      registrationId: 'IIIC27-SPK-00001',
      name: 'Dr. Ada Lovelace',
      email: 'ada@example.com',
      status: 'CONFIRMED',
      accountStatus: 'ACTIVE',
      membershipStatus: 'ACTIVE',
      creationMethod: 'PASSWORD_CREATED',
      invitationDeliveryStatus: 'NOT_REQUIRED',
    });

    render(
      <SpeakerCreateDialog
        conferenceEditionId={conferenceId}
        isOpen={true}
        onClose={onClose}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Dr. Ada Lovelace');
    await user.type(screen.getByLabelText(/Email Address/i), 'ada@example.com');
    await user.type(screen.getByLabelText(/Account Password/i), 'AdaPassword123');

    expect(screen.getByText(/Direct Credential Provisioning:/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Create Speaker Account/i }));

    await waitFor(() => {
      expect(mutateInvite).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Dr. Ada Lovelace',
          email: 'ada@example.com',
          password: 'AdaPassword123',
        }),
      );
    });
    expect(screen.getByText('Speaker Account Created')).toBeInTheDocument();
    expect(screen.getByText('IIIC27-SPK-00001')).toBeInTheDocument();
  });

  it('invites external speaker without password and handles delivery failure safely', async () => {
    const user = userEvent.setup();
    mutateInvite.mockResolvedValue({
      speakerId: 'spk-2',
      membershipId: 'mem-2',
      userId: 'usr-2',
      registrationId: 'IIIC27-SPK-00002',
      name: 'Dr. Alan Turing',
      email: 'alan@example.com',
      status: 'INVITED',
      accountStatus: 'PENDING',
      membershipStatus: 'PENDING',
      creationMethod: 'INVITATION_SENT',
      invitationDeliveryStatus: 'FAILED',
    });

    render(
      <SpeakerCreateDialog
        conferenceEditionId={conferenceId}
        isOpen={true}
        onClose={onClose}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Dr. Alan Turing');
    await user.type(screen.getByLabelText(/Email Address/i), 'alan@example.com');
    await user.click(screen.getByRole('button', { name: /^Invite Speaker$/i }));

    await waitFor(() => {
      expect(mutateInvite).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Speaker Registered (Email Delivery Failed)')).toBeInTheDocument();
    expect(screen.getByText('IIIC27-SPK-00002')).toBeInTheDocument();
  });

  it('displays conflict message when 409 ACCOUNT_LINK_REQUIRED is returned', async () => {
    const user = userEvent.setup();
    mutateInvite.mockRejectedValue(
      new ApiError('Account exists on platform', 409, 'ACCOUNT_LINK_REQUIRED'),
    );

    render(
      <SpeakerCreateDialog
        conferenceEditionId={conferenceId}
        isOpen={true}
        onClose={onClose}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Grace Hopper');
    await user.type(screen.getByLabelText(/Email Address/i), 'grace@example.com');
    await user.click(screen.getByRole('button', { name: /^Invite Speaker$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Account exists on platform/i);
    });
  });
});
