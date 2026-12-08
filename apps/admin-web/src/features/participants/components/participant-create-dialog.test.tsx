import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ParticipantCreateDialog } from './participant-create-dialog';
import {
  useCreateParticipantMutation,
  useNextRegistrationIdQuery,
  useParticipantCategoriesQuery,
} from '../hooks/use-participants';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';

vi.mock('../hooks/use-participants', () => ({
  useCreateParticipantMutation: vi.fn(),
  useNextRegistrationIdQuery: vi.fn(),
  useParticipantCategoriesQuery: vi.fn(),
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
    vi.mocked(useNextRegistrationIdQuery).mockReturnValue({
      data: { prefix: 'IIIC27', previewRegistrationId: 'IIIC27-00001' },
    } as unknown as ReturnType<typeof useNextRegistrationIdQuery>);
    vi.mocked(useParticipantCategoriesQuery).mockReturnValue({
      data: [
        {
          id: 'cat-1',
          conferenceEditionId: conferenceId,
          name: 'Delegate',
          code: 'DELEGATE',
          description: null,
          color: '#2563eb',
          displayOrder: 1,
          isActive: true,
          participantCount: 0,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
        },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof useParticipantCategoriesQuery>);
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
    expect(screen.getByText('Please select a participant category.')).toBeInTheDocument();
    expect(mockMutateAsync).not.toHaveBeenCalled();
  });

  it('switches to direct credential provisioning mode when password is entered', async () => {
    const user = userEvent.setup();
    mockMutateAsync.mockResolvedValue({
      participantId: 'user-1',
      membershipId: 'mem-1',
      registrationId: 'IIIC27-00001',
      name: 'Alice Doe',
      email: 'alice@example.com',
      participantCategory: 'Delegate',
      categoryId: 'cat-1',
      membershipStatus: 'ACTIVE',
      accountStatus: 'ACTIVE',
      creationMethod: 'PASSWORD_CREATED',
      invitationDeliveryStatus: 'NOT_REQUIRED',
    });

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Alice Doe');
    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.click(screen.getByLabelText(/Participant Category/i));
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: /Delegate/i }));

    await user.type(screen.getByLabelText(/Account Password/i), 'AlicePass123');
    expect(screen.getByText(/Direct Credential Provisioning:/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Create Account$/i }));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Alice Doe',
          email: 'alice@example.com',
          categoryId: 'cat-1',
          password: 'AlicePass123',
        }),
      );
    });
    expect(screen.getByText('IIIC27-00001')).toBeInTheDocument();
    expect(screen.getByText('Participant Account Created')).toBeInTheDocument();
  });

  it('submits without password and displays invitation-sent result with generated Registration ID', async () => {
    const user = userEvent.setup();
    mockMutateAsync.mockResolvedValue({
      participantId: 'user-1',
      membershipId: 'mem-1',
      registrationId: 'IIIC27-00001',
      name: 'Alice Doe',
      email: 'alice@example.com',
      participantCategory: 'Delegate',
      categoryId: 'cat-1',
      membershipStatus: 'PENDING',
      accountStatus: 'PENDING',
      creationMethod: 'INVITATION_SENT',
      invitationDeliveryStatus: 'SENT',
    });

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Alice Doe');
    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.click(screen.getByLabelText(/Participant Category/i));
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: /Delegate/i }));

    await user.click(screen.getByRole('button', { name: /Create & Send Invitation/i }));

    await waitFor(() => {
      expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText('Participant Created & Invitation Sent')).toBeInTheDocument();
    expect(screen.getByText('IIIC27-00001')).toBeInTheDocument();
  });

  it('displays conflict message when 409 ACCOUNT_LINK_REQUIRED is returned', async () => {
    const user = userEvent.setup();
    mockMutateAsync.mockRejectedValue(
      new ApiError('Account exists', 409, 'ACCOUNT_LINK_REQUIRED'),
    );

    render(
      <ParticipantCreateDialog
        open={true}
        onClose={mockOnClose}
        conferenceEditionId={conferenceId}
      />,
    );

    await user.type(screen.getByLabelText(/Full Name/i), 'Alice Doe');
    await user.type(screen.getByLabelText(/Email Address/i), 'alice@example.com');
    await user.click(screen.getByLabelText(/Participant Category/i));
    await user.click(within(screen.getByRole('listbox')).getByRole('option', { name: /Delegate/i }));

    await user.click(screen.getByRole('button', { name: /Create & Send Invitation/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/already registered in the platform/i);
    });
  });
});
