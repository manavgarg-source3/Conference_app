import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SpeakerDetailView } from './speaker-detail-view';
import type { SpeakerDetailRecord } from '../api/speaker-types';

vi.mock('@/components/providers/toast-provider', () => ({
  useToast: () => ({ notify: vi.fn() }),
}));

vi.mock('../hooks/use-speakers', () => ({
  useTransitionSpeakerStatusMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useResendSpeakerInvitationMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRevokeSpeakerAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReactivateSpeakerAccountMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSpeakerProfileMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('SpeakerDetailView', () => {
  const mockSpeaker: SpeakerDetailRecord = {
    id: 'spk-1',
    membershipId: 'm-1',
    conferenceEditionId: 'conf-1',
    displayName: 'Prof. Turing',
    name: 'Alan Turing',
    email: 'turing@example.com',
    phone: '+44 20 7946 0000',
    registrationId: 'SPK-TURING',
    membershipStatus: 'ACTIVE',
    accountStatus: 'ACTIVE',
    activationStatus: 'ACTIVATED',
    invitationStatus: 'ACCEPTED',
    assignedSessionsCount: 1,
    bio: 'Founder of computer science.',
    designation: 'Director of Computing',
    affiliation: 'National Physical Laboratory',
    department: 'Mathematics',
    country: 'United Kingdom',
    city: 'London',
    expertise: ['Cryptanalysis', 'Algorithms'],
    experience: '10 years',
    speakerType: 'KEYNOTE',
    linkedinUrl: null,
    websiteUrl: 'https://turing.example.org',
    photoUrl: null,
    status: 'CONFIRMED',
    internalNotes: 'Needs high security clearance for symposium presentation.',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    joinedAt: '2026-01-01T00:00:00.000Z',
    lastLoginAt: null,
    invitation: {
      status: 'ACCEPTED',
      sentAt: '2026-01-01T00:00:00.000Z',
      expiresAt: null,
      lastDeliveryStatus: 'SENT',
    },
    assignedSessions: [
      {
        id: 'sess-1',
        title: 'Computing Machinery and Intelligence',
        sessionType: 'KEYNOTE',
        status: 'PUBLISHED',
        startsAt: '2026-04-01T10:00:00.000Z',
        endsAt: '2026-04-01T11:00:00.000Z',
        role: 'KEYNOTE_SPEAKER',
      },
    ],
    auditHistory: [],
  };

  it('renders speaker header, biography, expertise, and assigned sessions', () => {
    render(
      <SpeakerDetailView
        conferenceEditionId="conf-1"
        speaker={mockSpeaker}
        canUpdate={true}
        canManageStatus={true}
        canManageNotes={true}
      />,
    );

    expect(screen.getByText('Prof. Turing')).toBeInTheDocument();
    expect(screen.getByText('Alan Turing')).toBeInTheDocument();
    expect(screen.getByText('turing@example.com')).toBeInTheDocument();
    expect(screen.getAllByText('SPK-TURING').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('National Physical Laboratory').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Founder of computer science.')).toBeInTheDocument();
    expect(screen.getByText('Cryptanalysis')).toBeInTheDocument();
    expect(screen.getByText('Algorithms')).toBeInTheDocument();
    expect(screen.getByText('Computing Machinery and Intelligence')).toBeInTheDocument();
    expect(screen.getByText('Edit Profile')).toBeInTheDocument();
    expect(screen.getByText(/Needs high security clearance/i)).toBeInTheDocument();
  });

  it('hides internal notes and edit button when not authorized', () => {
    const speakerWithoutNotes: SpeakerDetailRecord = {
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

    expect(screen.queryByText(/Internal Notes/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Edit Profile')).not.toBeInTheDocument();
  });
});
