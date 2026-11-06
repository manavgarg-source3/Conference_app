import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ScheduleView } from './schedule-view';

vi.mock('../hooks/use-programme', () => ({
  useScheduleViewQuery: () => ({
    data: {
      groupBy: 'date',
      groups: [
        {
          label: '2027-04-10',
          sessions: [
            {
              id: 'sess-1',
              title: 'Opening Ceremony & Keynote',
              shortDescription: 'Welcome addresses',
              sessionType: 'KEYNOTE',
              sessionDate: '2027-04-10',
              startTime: '2027-04-10T09:00:00.000Z',
              endTime: '2027-04-10T10:30:00.000Z',
              timezone: 'Asia/Kolkata',
              status: 'PUBLISHED',
              track: { id: 't-1', name: 'Plenary Track' },
              room: { id: 'r-1', name: 'Grand Ballroom', roomCode: 'GB-1', venueName: 'Main Center' },
              speakers: [{ id: 'sp-1', name: 'Dr. Turing', role: 'KEYNOTE_SPEAKER', isModerator: false }],
            },
          ],
        },
      ],
    },
    isLoading: false,
    error: null,
  }),
}));

describe('ScheduleView', () => {
  it('renders grouped schedule items with titles and metadata', () => {
    render(<ScheduleView editionId="ed-1" />);

    expect(screen.getByTestId('schedule-view')).toBeInTheDocument();
    expect(screen.getByText('2027-04-10')).toBeInTheDocument();
    expect(screen.getByText('Opening Ceremony & Keynote')).toBeInTheDocument();
    expect(screen.getByText('Grand Ballroom (GB-1)')).toBeInTheDocument();
    expect(screen.getByText('Plenary Track')).toBeInTheDocument();
    expect(screen.getByText('Dr. Turing')).toBeInTheDocument();
  });
});

