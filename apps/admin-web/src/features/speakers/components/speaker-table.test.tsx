import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SpeakerTable } from './speaker-table';
import type { SpeakerRecord } from '../api/speaker-types';

describe('SpeakerTable', () => {
  const mockSpeakers: SpeakerRecord[] = [
    {
      id: 'spk-1',
      membershipId: 'm-1',
      conferenceEditionId: 'conf-1',
      displayName: 'Prof. Ada Lovelace',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+44 20 7946 0001',
      registrationId: 'SPK-ADA',
      membershipStatus: 'ACTIVE',
      accountStatus: 'ACTIVE',
      activationStatus: 'ACTIVATED',
      invitationStatus: 'ACCEPTED',
      assignedSessionsCount: 2,
      bio: 'Pioneer of computing algorithms.',
      designation: 'Chief Mathematician',
      affiliation: 'Analytical Engine Society',
      department: 'Algorithms',
      country: 'UK',
      city: 'London',
      expertise: ['Algorithms', 'Computing'],
      experience: '15 years',
      speakerType: 'KEYNOTE',
      linkedinUrl: null,
      websiteUrl: 'https://ada.example.org',
      photoUrl: null,
      status: 'CONFIRMED',
      internalNotes: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  ];

  it('renders loading state', () => {
    render(
      <SpeakerTable
        speakers={[]}
        isLoading={true}
        isError={false}
        hasFilters={false}
        onRetry={vi.fn()}
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByLabelText('Loading speakers')).toBeInTheDocument();
  });

  it('renders error state and retries on click', () => {
    const onRetry = vi.fn();
    render(
      <SpeakerTable
        speakers={[]}
        isLoading={false}
        isError={true}
        errorMessage="Failed to fetch speakers"
        hasFilters={false}
        onRetry={onRetry}
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/Failed to load speakers/i)).toBeInTheDocument();
    const btn = screen.getByText(/Try Again/i);
    fireEvent.click(btn);
    expect(onRetry).toHaveBeenCalled();
  });

  it('renders empty state when no speakers exist', () => {
    render(
      <SpeakerTable
        speakers={[]}
        isLoading={false}
        isError={false}
        hasFilters={false}
        onRetry={vi.fn()}
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/No speakers added yet/i)).toBeInTheDocument();
  });

  it('renders speaker records in table rows with status and details link', () => {
    render(
      <SpeakerTable
        speakers={mockSpeakers}
        isLoading={false}
        isError={false}
        hasFilters={false}
        onRetry={vi.fn()}
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Prof. Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('SPK-ADA')).toBeInTheDocument();
    expect(screen.getByText('Analytical Engine Society')).toBeInTheDocument();
    expect(screen.getByText('KEYNOTE')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: 'View Ada Lovelace' });
    expect(link).toHaveAttribute('href', '/dashboard/speakers/spk-1');
  });
});
