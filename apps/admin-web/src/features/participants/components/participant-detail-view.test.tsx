import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ParticipantDetailView } from './participant-detail-view';
import type { ParticipantDetailRecord } from '../api/participant-types';

const sampleParticipant: ParticipantDetailRecord = {
  participantId: 'user-uuid-42',
  membershipId: 'mem-uuid-42',
  registrationId: 'REG-2027-042',
  name: 'Dr. Jane Smith',
  email: 'jane.smith@mit.edu',
  phone: '+1 617 555 0100',
  affiliation: 'Massachusetts Institute of Technology',
  designation: 'Principal Researcher',
  department: 'Computer Science & AI',
  country: 'United States',
  city: 'Cambridge',
  gender: 'Female',
  participantCategory: 'RESEARCHER',
  categoryId: null,
  categoryColor: null,
  registrationType: 'PARTICIPANT',
  membershipStatus: 'ACTIVE',
  accountStatus: 'ACTIVE',
  activationStatus: 'ACTIVATED',
  invitationStatus: 'SENT',
  createdAt: '2026-03-01T12:00:00.000Z',
  avatarUrl: null,
  joinedAt: '2026-03-01T12:00:00.000Z',
  lastLoginAt: null,
  invitation: { status: 'SENT', expiresAt: '2026-03-04T12:00:00.000Z', sentAt: '2026-03-01T12:00:00.000Z', lastDeliveryStatus: 'SENT' },
  attendance: { eventCheckedIn: false, eventCheckedInAt: null, sessionsAttendedCount: 0 },
};

describe('ParticipantDetailView', () => {
  it('renders participant personal info, membership, profile, and back link', () => {
    render(
      <ParticipantDetailView
        participant={sampleParticipant}
        conferenceName="IIIC 2027"
        conferenceEditionCode="IIIC-2027"
      />,
    );

    expect(screen.getByRole('link', { name: /Back to Participants/i })).toHaveAttribute(
      'href',
      '/dashboard/participants',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Dr. Jane Smith' })).toBeInTheDocument();
    expect(screen.getAllByText('REG-2027-042').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('jane.smith@mit.edu')).toBeInTheDocument();

    expect(screen.getByText('IIIC 2027 (IIIC-2027)')).toBeInTheDocument();
    expect(screen.getByText('Massachusetts Institute of Technology')).toBeInTheDocument();
    expect(screen.getByText('Principal Researcher')).toBeInTheDocument();
    expect(screen.getByText('Computer Science & AI')).toBeInTheDocument();
    expect(screen.getByText('United States')).toBeInTheDocument();

    // Badges
    expect(screen.getAllByText('ACTIVE').length).toBeGreaterThanOrEqual(2); // membership + account
    expect(screen.getAllByText('Activated').length).toBeGreaterThanOrEqual(1);
  });

  it('renders appropriate invitation note when activation is pending', () => {
    const pendingParticipant: ParticipantDetailRecord = {
      ...sampleParticipant,
      activationStatus: 'PENDING',
      accountStatus: 'PENDING',
      membershipStatus: 'PENDING',
    };

    render(
      <ParticipantDetailView
        participant={pendingParticipant}
        conferenceName="IIIC 2027"
        conferenceEditionCode="IIIC-2027"
      />,
    );

    expect(screen.getAllByText('Pending').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Invitation Status')?.parentElement).toHaveTextContent('SENT');
  });
});
