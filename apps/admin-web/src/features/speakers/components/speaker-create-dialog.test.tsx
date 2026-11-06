import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeakerCreateDialog } from './speaker-create-dialog';
import {
  useCreateSpeakerFromMemberMutation,
  useEligibleMembersQuery,
  useInviteExternalSpeakerMutation,
} from '../hooks/use-speakers';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';

vi.mock('../hooks/use-speakers', () => ({
  useCreateSpeakerFromMemberMutation: vi.fn(),
  useInviteExternalSpeakerMutation: vi.fn(),
  useEligibleMembersQuery: vi.fn(),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: vi.fn(),
}));

describe('SpeakerCreateDialog', () => {
  const notifyMock = vi.fn();
  const mutateCreateFromMember = vi.fn();
  const mutateInviteExternal = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useToast as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ notify: notifyMock });
    (useCreateSpeakerFromMemberMutation as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mutateCreateFromMember,
      isPending: false,
    });
    (useInviteExternalSpeakerMutation as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mutateInviteExternal,
      isPending: false,
    });
    (useEligibleMembersQuery as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      data: [
        {
          membershipId: '660e8400-e29b-41d4-a716-446655440001',
          userId: 'u-1',
          name: 'Eligible Member',
          email: 'eligible@example.com',
          registrationId: 'REG-123',
          membershipStatus: 'ACTIVE',
          affiliation: 'Test University',
          designation: 'Professor',
        },
      ],
      isLoading: false,
    });
  });

  it('validates member selection before submission in existing member mode', async () => {
    render(
      <SpeakerCreateDialog
        conferenceEditionId="conf-1"
        isOpen={true}
        onClose={vi.fn()}
      />,
    );

    const submitBtn = screen.getByRole('button', { name: /Create Speaker Profile/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/Please search and select an eligible conference member/i),
    ).toBeInTheDocument();
    expect(mutateCreateFromMember).not.toHaveBeenCalled();
  });

  it('selects an eligible member and submits speaker creation', async () => {
    mutateCreateFromMember.mockResolvedValue({ id: 'spk-created' });
    const onClose = vi.fn();

    render(
      <SpeakerCreateDialog
        conferenceEditionId="conf-1"
        isOpen={true}
        onClose={onClose}
      />,
    );

    const selectBtn = screen.getByText('Select');
    fireEvent.click(selectBtn);

    const submitBtn = screen.getByRole('button', { name: /Create Speaker Profile/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mutateCreateFromMember).toHaveBeenCalledWith(
        expect.objectContaining({
          membershipId: '660e8400-e29b-41d4-a716-446655440001',
        }),
      );
      expect(notifyMock).toHaveBeenCalledWith(expect.stringContaining('Eligible Member'));
    });
  });

  it('displays conflict message when 409 SPEAKER_ALREADY_EXISTS is returned', async () => {
    mutateCreateFromMember.mockRejectedValue(
      new ApiError('Speaker already exists', 409, 'SPEAKER_ALREADY_EXISTS'),
    );

    render(
      <SpeakerCreateDialog
        conferenceEditionId="conf-1"
        isOpen={true}
        onClose={vi.fn()}
      />,
    );

    const selectBtn = screen.getByText('Select');
    fireEvent.click(selectBtn);

    const submitBtn = screen.getByRole('button', { name: /Create Speaker Profile/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/This member is already registered as a speaker/i),
    ).toBeInTheDocument();
  });

  it('handles external speaker invitation and displays account link conflict when 409 ACCOUNT_LINK_REQUIRED', async () => {
    mutateInviteExternal.mockRejectedValue(
      new ApiError('Account link required', 409, 'ACCOUNT_LINK_REQUIRED'),
    );

    render(
      <SpeakerCreateDialog
        conferenceEditionId="conf-1"
        isOpen={true}
        onClose={vi.fn()}
        canInviteExternal={true}
      />,
    );

    // Switch to External Speaker tab
    const externalTab = screen.getByText(/Invite External Speaker/i);
    fireEvent.click(externalTab);

    // Fill form
    fireEvent.change(screen.getByPlaceholderText(/e.g. Dr. Alan Turing/i), {
      target: { value: 'Dr. External' },
    });
    fireEvent.change(screen.getByPlaceholderText(/alan@cambridge.edu/i), {
      target: { value: 'external@example.com' },
    });

    const submitBtn = screen.getByRole('button', { name: /Send Speaker Invitation/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/This email belongs to an existing user across the platform/i),
    ).toBeInTheDocument();
  });

  it('handles external speaker invitation delivery failure safely: alerts user and warns against duplicate resubmission', async () => {
    mutateInviteExternal.mockResolvedValue({
      speakerId: 'spk-99',
      invitationDeliveryStatus: 'FAILED',
    });

    render(
      <SpeakerCreateDialog
        conferenceEditionId="conf-1"
        isOpen={true}
        onClose={vi.fn()}
        canInviteExternal={true}
      />,
    );

    const externalTab = screen.getByText(/Invite External Speaker/i);
    fireEvent.click(externalTab);

    fireEvent.change(screen.getByPlaceholderText(/e.g. Dr. Alan Turing/i), {
      target: { value: 'Dr. Failed Email' },
    });
    fireEvent.change(screen.getByPlaceholderText(/alan@cambridge.edu/i), {
      target: { value: 'failed@example.com' },
    });

    const submitBtn = screen.getByRole('button', { name: /Send Speaker Invitation/i });
    fireEvent.click(submitBtn);

    expect(
      await screen.findByText(/activation email delivery failed/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Do NOT resubmit/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open speaker profile to retry/i })).toHaveAttribute('href', '/dashboard/speakers/spk-99');
  });
});
