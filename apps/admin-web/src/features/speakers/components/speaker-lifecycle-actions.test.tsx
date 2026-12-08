import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeakerLifecycleActions } from './speaker-lifecycle-actions';
import { useResendSpeakerInvitationMutation, useTransitionSpeakerStatusMutation } from '../hooks/use-speakers';
import { useToast } from '@/components/providers/toast-provider';
import type { SpeakerRecord } from '../api/speaker-types';

vi.mock('../hooks/use-speakers', () => ({
  useTransitionSpeakerStatusMutation: vi.fn(),
  useResendSpeakerInvitationMutation: vi.fn(),
  useRevokeSpeakerAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactivateSpeakerAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: vi.fn(),
}));

describe('SpeakerLifecycleActions', () => {
  const notifyMock = vi.fn();
  const mutateTransition = vi.fn();
  const mutateResend = vi.fn();

  const mockSpeaker: SpeakerRecord = {
    id: 'spk-1',
    membershipId: 'm-1',
    conferenceEditionId: 'conf-1',
    displayName: 'Dr. Jane Smith',
    name: 'Jane Smith',
    email: 'jane@example.com',
    phone: null,
    registrationId: 'SPK-1',
    membershipStatus: 'ACTIVE',
    accountStatus: 'ACTIVE',
    activationStatus: 'ACTIVATED',
    invitationStatus: 'ACCEPTED',
    assignedSessionsCount: 0,
    bio: null,
    designation: null,
    affiliation: null,
    department: null,
    country: null,
    city: null,
    expertise: [],
    experience: null,
    speakerType: null,
    linkedinUrl: null,
    websiteUrl: null,
    photoUrl: null,
    status: 'DRAFT',
    internalNotes: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (useToast as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ notify: notifyMock });
    (useTransitionSpeakerStatusMutation as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mutateTransition,
      isPending: false,
    });
    (useResendSpeakerInvitationMutation as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mutateResend,
      isPending: false,
    });
  });

  it('renders only valid transitions for DRAFT status (INVITED, CONFIRMED, WITHDRAWN)', () => {
    render(
      <SpeakerLifecycleActions
        conferenceEditionId="conf-1"
        speaker={mockSpeaker}
        canManageStatus={true}
      />,
    );

    expect(screen.getByText(/Send \/ Mark Invited/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirm Speaker/i)).toBeInTheDocument();
    expect(screen.getByText(/Withdraw Speaker/i)).toBeInTheDocument();
    // Cannot decline from DRAFT
    expect(screen.queryByText(/Mark Declined/i)).not.toBeInTheDocument();
  });

  it('opens confirmation modal and executes status change on confirm', async () => {
    mutateTransition.mockResolvedValue({ id: 'spk-1', status: 'CONFIRMED' });

    render(
      <SpeakerLifecycleActions
        conferenceEditionId="conf-1"
        speaker={mockSpeaker}
        canManageStatus={true}
      />,
    );

    const confirmBtn = screen.getByText(/Confirm Speaker/i);
    fireEvent.click(confirmBtn);

    expect(screen.getByText(/Confirm Status Change/i)).toBeInTheDocument();

    const submitConfirm = screen.getByRole('button', { name: /^Confirm$/i });
    fireEvent.click(submitConfirm);

    await waitFor(() => {
      expect(mutateTransition).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'CONFIRMED' }),
      );
      expect(notifyMock).toHaveBeenCalledWith('Speaker status updated to CONFIRMED.');
    });
  });

  it('renders nothing when canManageStatus is false', () => {
    const { container } = render(
      <SpeakerLifecycleActions
        conferenceEditionId="conf-1"
        speaker={mockSpeaker}
        canManageStatus={false}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('offers a confirmed resend action to authorized staff for pending speaker memberships', async () => {
    mutateResend.mockResolvedValue({ status: 'SENT', expiresAt: '2026-01-04T00:00:00.000Z' });
    render(
      <SpeakerLifecycleActions
        conferenceEditionId="conf-1"
        speaker={{ ...mockSpeaker, membershipStatus: 'PENDING', accountStatus: 'PENDING' }}
        canManageStatus={false}
        canResendInvitation={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Resend Invitation/i }));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Confirm Resend/i }));
    await waitFor(() => {
      expect(mutateResend).toHaveBeenCalledOnce();
      expect(notifyMock).toHaveBeenCalledWith('Speaker activation email sent.');
    });
  });

  it('does not offer activation resend to an activated membership', () => {
    render(
      <SpeakerLifecycleActions
        conferenceEditionId="conf-1"
        speaker={mockSpeaker}
        canManageStatus={false}
        canResendInvitation={true}
      />,
    );
    expect(screen.queryByRole('button', { name: /Resend Invitation/i })).not.toBeInTheDocument();
  });
});

