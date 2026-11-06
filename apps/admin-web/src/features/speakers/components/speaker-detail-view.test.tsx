import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SpeakerDetailView } from './speaker-detail-view';
import type { SpeakerRecord } from '../api/speaker-types';

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: vi.fn() }),
}));

vi.mock('../hooks/use-speakers', () => ({
  useTransitionSpeakerStatusMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useResendSpeakerInvitationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('SpeakerDetailView', () => {
  const mockSpeaker: SpeakerRecord = {
    id: 'spk-1',
    membershipId: 'm-1',
    conferenceEditionId: 'conf-1',
    displayName: 'Prof. Turing',
    name: 'Alan Turing',
    email: 'turing@example.com',
    registrationId: 'SPK-TURING',
    membershipStatus: 'ACTIVE',
    bio: 'Founder of computer science.',
    designation: 'Director of Computing',
    affiliation: 'National Physical Laboratory',
    department: 'Mathematics',
    country: 'United Kingdom',
    expertise: ['Cryptanalysis', 'Algorithms'],
    websiteUrl: 'https://turing.example.org',
    photoUrl: null,
    status: 'CONFIRMED',
    internalNotes: 'Needs high security clearance for symposium presentation.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  it('renders speaker header, biography, expertise, and membership metadata', () => {
    render(
      <SpeakerDetailView
        conferenceEditionId="conf-1"
        speaker={mockSpeaker}
        canUpdate={true}
        canManageStatus={true}
      />,
    );

    expect(screen.getByText('Prof. Turing')).toBeInTheDocument();
    expect(screen.getByText('Account Name: Alan Turing')).toBeInTheDocument();
    expect(screen.getByText('turing@example.com')).toBeInTheDocument();
    expect(screen.getAllByText('SPK-TURING').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('National Physical Laboratory').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Founder of computer science.')).toBeInTheDocument();
    expect(screen.getByText('Cryptanalysis')).toBeInTheDocument();
    expect(screen.getByText('Algorithms')).toBeInTheDocument();
    expect(screen.getByText('Edit Profile')).toBeInTheDocument();
    expect(screen.getByText(/Needs high security clearance/i)).toBeInTheDocument();
  });

  it('hides internal coordination notes when null', () => {
    const speakerWithoutNotes: SpeakerRecord = {
      ...mockSpeaker,
      internalNotes: null,
    };

    render(
      <SpeakerDetailView
        conferenceEditionId="conf-1"
        speaker={speakerWithoutNotes}
        canUpdate={false}
        canManageStatus={false}
      />,
    );

    expect(screen.queryByText(/Internal Coordination Notes/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Edit Profile')).not.toBeInTheDocument();
  });
});
