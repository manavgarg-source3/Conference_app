import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { SessionRecord } from '../api/programme-types';
import { SessionTable } from './session-table';

describe('SessionTable', () => {
  const sampleSessions: SessionRecord[] = [
    {
      id: 'sess-1',
      conferenceEditionId: 'ed-1',
      title: 'Architectures of Tomorrow',
      shortDescription: 'Keynote exploration',
      description: 'Full abstract text',
      sessionType: 'KEYNOTE',
      sessionDate: '2027-04-10',
      startTime: '2027-04-10T09:00:00.000Z',
      endTime: '2027-04-10T10:30:00.000Z',
      timezone: 'Asia/Kolkata',
      status: 'PUBLISHED',
      displayOrder: 1,
      track: { id: 'track-1', name: 'Main Track' },
      room: { id: 'room-1', name: 'Auditorium Hall', roomCode: 'AUD-1', venueName: 'Convention Center' },
      speakers: [
        {
          assignmentId: 'as-1',
          speakerProfileId: 'spk-1',
          role: 'KEYNOTE_SPEAKER',
          displayOrder: 1,
          isModerator: false,
          name: 'Dr. Ada Lovelace',
          affiliation: 'Pioneers Lab',
          designation: 'Fellow',
          photoUrl: null,
          speakerStatus: 'CONFIRMED',
        },
      ],
      createdAt: '2027-01-01T00:00:00.000Z',
      updatedAt: '2027-01-01T00:00:00.000Z',
    },
  ];

  it('renders loading state when isLoading is true', () => {
    render(<SessionTable sessions={[]} isLoading={true} />);
    expect(screen.getByTestId('session-table-loading')).toBeInTheDocument();
  });

  it('renders error state when error is provided', () => {
    render(<SessionTable sessions={[]} error={new Error('Failed to load')} />);
    expect(screen.getByTestId('session-table-error')).toBeInTheDocument();
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
  });

  it('renders empty state when sessions array is empty', () => {
    render(<SessionTable sessions={[]} />);
    expect(screen.getByTestId('session-table-empty')).toBeInTheDocument();
  });

  it('renders session rows with titles, badges, tracks, and speakers', () => {
    render(<SessionTable sessions={sampleSessions} canEdit={true} onEdit={() => {}} />);
    expect(screen.getByText('Architectures of Tomorrow')).toBeInTheDocument();
    expect(screen.getByText('KEYNOTE')).toBeInTheDocument();
    expect(screen.getByText('Published')).toBeInTheDocument();
    expect(screen.getByText('Main Track')).toBeInTheDocument();
    expect(screen.getByText('Auditorium Hall (AUD-1)')).toBeInTheDocument();
    expect(screen.getByText('Dr. Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute('href', '/dashboard/programme/sess-1');
  });
});

