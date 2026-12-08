import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeakerEditDialog } from './speaker-edit-dialog';
import { useUpdateSpeakerProfileMutation } from '../hooks/use-speakers';
import { useToast } from '@/components/providers/toast-provider';
import type { SpeakerRecord } from '../api/speaker-types';

vi.mock('../hooks/use-speakers', () => ({
  useUpdateSpeakerProfileMutation: vi.fn(),
}));

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: vi.fn(),
}));

describe('SpeakerEditDialog', () => {
  const notifyMock = vi.fn();
  const mutateUpdate = vi.fn();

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
    bio: 'Original biography.',
    designation: 'Fellow',
    affiliation: 'MIT',
    department: 'CS',
    country: 'USA',
    city: null,
    expertise: ['AI'],
    experience: null,
    speakerType: null,
    linkedinUrl: null,
    websiteUrl: 'https://jane.example.org',
    photoUrl: null,
    status: 'CONFIRMED',
    internalNotes: 'Original notes',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (useToast as unknown as ReturnType<typeof vi.fn>).mockReturnValue({ notify: notifyMock });
    (useUpdateSpeakerProfileMutation as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      mutateAsync: mutateUpdate,
      isPending: false,
    });
  });

  it('populates fields and submits profile updates', async () => {
    mutateUpdate.mockResolvedValue({ id: 'spk-1' });
    const onClose = vi.fn();

    render(
      <SpeakerEditDialog
        conferenceEditionId="conf-1"
        speaker={mockSpeaker}
        isOpen={true}
        onClose={onClose}
      />,
    );

    const bioInput = screen.getByLabelText(/Biography/i);
    expect(bioInput).toHaveValue('Original biography.');

    fireEvent.change(bioInput, { target: { value: 'Updated biography with new publications.' } });

    const submitBtn = screen.getByRole('button', { name: /Save Changes/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(mutateUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          bio: 'Updated biography with new publications.',
        }),
      );
      expect(notifyMock).toHaveBeenCalledWith('Speaker profile updated.');
      expect(onClose).toHaveBeenCalled();
    });
  });
});

