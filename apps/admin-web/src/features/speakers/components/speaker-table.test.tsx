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
      registrationId: 'SPK-ADA',
      membershipStatus: 'ACTIVE',
      bio: 'Pioneer of computing algorithms.',
      designation: 'Chief Mathematician',
      affiliation: 'Analytical Engine Society',
      department: 'Algorithms',
      country: 'UK',
      expertise: ['Algorithms', 'Computing'],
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
        onRetry={vi.fn()}
        filters={{}}
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/Loading speakers/i)).toBeInTheDocument();
  });

  it('renders error state and retries on click', () => {
    const onRetry = vi.fn();
    render(
      <SpeakerTable
        speakers={[]}
        isLoading={false}
        isError={true}
        error={new Error('Failed to fetch speakers')}
        onRetry={onRetry}
        filters={{}}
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
        onRetry={vi.fn()}
        filters={{}}
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByText(/No speakers registered yet/i)).toBeInTheDocument();
  });

  it('renders speaker records in table rows with status and details link', () => {
    render(
      <SpeakerTable
        speakers={mockSpeakers}
        isLoading={false}
        isError={false}
        onRetry={vi.fn()}
        filters={{}}
        onSortChange={vi.fn()}
      />,
    );

    expect(screen.getByText('Prof. Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('SPK-ADA')).toBeInTheDocument();
    expect(screen.getByText('Analytical Engine Society')).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('Algorithms')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: /View Details/i });
    expect(link).toHaveAttribute('href', '/dashboard/speakers/spk-1');
  });
});

