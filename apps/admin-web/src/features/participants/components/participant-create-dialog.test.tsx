import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ParticipantCreateDialog } from './participant-create-dialog';
import { useCreateParticipantMutation } from '../hooks/use-participants';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';

vi.mock('../hooks/use-participants', () => ({
  useCreateParticipantMutation: vi.fn(),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: vi.fn(),
}));

describe('ParticipantCreateDialog', () => {
  const conferenceId = '550e8400-e29b-41d4-a716-446655440000';
  const mockMutateAsync = vi.fn();
  const mockNotify = vi.fn();
  const mockOnClose = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useToast).mockReturnValue({ notify: mockNotify });
    vi.mocked(useCreateParticipantMutation).mockReturnValue({
      mutateAsync: mockMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof useCreateParticipantMutation>);
  });

  it('validates required fields and shows inline errors without submitting', async () => {
    const user = userEvent.setup();

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
        conferenceName="IIIC 2027"
        conferenceEditionCode="IIIC-2027"
      />,
    );

    const submitBtn = screen.getByRole('button', { name: /Create & Send Invitation/i });
    await user.click(submitBtn);

    expect(screen.getByText('Full name is required.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Registration ID is required.')).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('validates registration ID format according to backend rules', async () => {
    const user = userEvent.setup();

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Alice Doe');
    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/Registration ID/i), '_INVALID'); // must start with alphanumeric
    await user.click(screen.getByRole('button', { name: /Create & Send Invitation/i }));

    expect(screen.getByText(/Registration ID must start with an alphanumeric character/i)).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('submits valid form data and notifies success when invitation is sent', async () => {
    const user = userEvent.setup();
    mockMutateAsync.mockResolvedValueOnce({
      participantId: 'user-new',
      membershipId: 'mem-new',
      registrationId: 'REG-2027-100',
      name: 'Dr. Alice Doe',
      email: 'alice@example.com',
      participantCategory: 'DELEGATE',
      membershipStatus: 'PENDING',
      invitationDeliveryStatus: 'SENT',
    });

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Dr. Alice Doe');
    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/Registration ID/i), 'REG-2027-100');
    await user.type(screen.getByLabelText(/Affiliation/i), 'Stanford University');
    await user.click(screen.getByRole('button', { name: /Create & Send Invitation/i }));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Dr. Alice Doe',
          email: 'alice@example.com',
          registrationId: 'REG-2027-100',
          participantCategory: 'DELEGATE',
          affiliation: 'Stanford University',
        }),
      );
      expect(mockNotify).toHaveBeenCalledWith(
        expect.stringContaining('created and invitation sent successfully'),
      );
      expect(mockOnClose).toHaveBeenCalled();
    });
  });

  it('handles invitation delivery failure safely: alerts user, warns against resubmission, and does not retry', async () => {
    const user = userEvent.setup();
    mockMutateAsync.mockResolvedValueOnce({
      participantId: 'user-created',
      membershipId: 'mem-created-123',
      registrationId: 'REG-2027-999',
      name: 'Professor Bob',
      email: 'bob@example.com',
      participantCategory: 'RESEARCHER',
      membershipStatus: 'PENDING',
      invitationDeliveryStatus: 'FAILED',
    });

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Professor Bob');
    await user.type(screen.getByLabelText(/Email Address/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/Registration ID/i), 'REG-2027-999');
    await user.click(screen.getByRole('button', { name: /Create & Send Invitation/i }));

    await waitFor(() => {
      // Must display the failure warning
      expect(screen.getByText('Participant Created; Invitation Delivery Failed')).toBeInTheDocument();
      expect(screen.getByText(/Do not resubmit this form/i)).toBeInTheDocument();
      expect(screen.getByText(/Invitation resend is not currently supported/i)).toBeInTheDocument();

      // Form submit button must no longer be present
      expect(screen.queryByRole('button', { name: /Create & Send Invitation/i })).not.toBeInTheDocument();

      // Must link directly to participant details
      const detailLink = screen.getByRole('link', { name: /View Participant Details/i });
      expect(detailLink).toHaveAttribute('href', '/dashboard/participants/mem-created-123');
    });

    // Verify onClose was NOT called so user can review the warning
    expect(mockOnClose).not.toHaveBeenCalled();
  });

  it('displays conflict message when 409 ACCOUNT_LINK_REQUIRED is returned', async () => {
    const user = userEvent.setup();
    mockMutateAsync.mockRejectedValueOnce(
      new ApiError('Account linking required', 409, 'ACCOUNT_LINK_REQUIRED'),
    );

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Existing User');
    await user.type(screen.getByLabelText(/Email Address/i), 'existing@example.com');
    await user.type(screen.getByLabelText(/Registration ID/i), 'REG-2027-888');
    await user.click(screen.getByRole('button', { name: /Create & Send Invitation/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /This email address is already registered in the platform/i,
      );
    });
  });

  it('displays conflict message when 409 REGISTRATION_ID_CONFLICT is returned', async () => {
    const user = userEvent.setup();
    mockMutateAsync.mockRejectedValueOnce(
      new ApiError('Registration conflict', 409, 'REGISTRATION_ID_CONFLICT'),
    );

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Duplicate User');
    await user.type(screen.getByLabelText(/Email Address/i), 'dup@example.com');
    await user.type(screen.getByLabelText(/Registration ID/i), 'DUP-REG-01');
    await user.click(screen.getByRole('button', { name: /Create & Send Invitation/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /That registration ID is already used by another participant/i,
      );
    });
  });
});
