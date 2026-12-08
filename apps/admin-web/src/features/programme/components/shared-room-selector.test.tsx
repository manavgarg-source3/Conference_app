import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SharedRoomSelector } from './shared-room-selector';
import type { Venue } from '../api/programme-types';

const sampleVenues: Venue[] = [
  {
    id: 'v1',
    conferenceEditionId: 'ed-1',
    name: 'Central Campus',
    address: 'MG Road',
    description: null,
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    rooms: [
      {
        id: 'r1',
        venueId: 'v1',
        conferenceEditionId: 'ed-1',
        name: 'Main Auditorium',
        roomCode: 'AUD-1',
        capacity: 500,
        description: null,
        isActive: true,
        building: { id: 'b1', name: 'Convention Building', buildingCode: 'CB', isActive: true },
        floor: { id: 'f1', name: 'Ground Floor', floorNumber: 0, isActive: true },
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'r-inactive-bldg',
        venueId: 'v1',
        conferenceEditionId: 'ed-1',
        name: 'Closed Wing Room',
        roomCode: 'CW-1',
        capacity: 50,
        description: null,
        isActive: true,
        building: { id: 'b2', name: 'Closed Wing', buildingCode: 'CW', isActive: false },
        floor: null,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ],
  },
];

describe('SharedRoomSelector', () => {
  it('renders context-rich active hierarchy labels and excludes rooms with inactive parent buildings', () => {
    const onChange = vi.fn();
    render(<SharedRoomSelector venues={sampleVenues} value="" onChange={onChange} />);

    const select = screen.getByLabelText('Select room');
    expect(select).toHaveTextContent('Main Auditorium (AUD-1) — Ground Floor — Convention Building — Central Campus · Cap 500');
    expect(select).not.toHaveTextContent('Closed Wing Room');

    fireEvent.change(select, { target: { value: 'r1' } });
    expect(onChange).toHaveBeenCalledWith('r1');
  });

  it('preserves an existing inactive assignment with a clear warning banner', () => {
    render(<SharedRoomSelector venues={sampleVenues} value="r-inactive-bldg" onChange={vi.fn()} />);
    expect(screen.getByText('Currently assigned room is inactive')).toBeInTheDocument();
    expect(screen.getByLabelText('Select room')).toHaveValue('r-inactive-bldg');
  });

  it('shows empty state with link to Venues & Locations when no active rooms exist', () => {
    render(<SharedRoomSelector venues={[]} value="" onChange={vi.fn()} />);
    const link = screen.getByRole('link', { name: /Create a venue and room in Venues & Locations/i });
    expect(link).toHaveAttribute('href', '/dashboard/venues');
  });
});
