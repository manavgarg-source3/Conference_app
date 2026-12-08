import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SessionFiltersBar } from './session-filters';

describe('SessionFiltersBar', () => {
  it('triggers onChange when status selection changes', () => {
    const handleChange = vi.fn();
    render(<SessionFiltersBar filters={{}} onChange={handleChange} onReset={() => {}} />);

    const select = screen.getByLabelText('Filter by session status');
    fireEvent.change(select, { target: { value: 'SCHEDULED' } });
    expect(handleChange).toHaveBeenCalledWith({ status: 'SCHEDULED', page: 1 });
  });

  it('shows reset button when filters are active and calls onReset', () => {
    const handleReset = vi.fn();
    render(
      <SessionFiltersBar
        filters={{ status: 'PUBLISHED' }}
        onChange={() => {}}
        onReset={handleReset}
      />,
    );

    const resetBtn = screen.getByRole('button', { name: 'Reset Filters' });
    fireEvent.click(resetBtn);
    expect(handleReset).toHaveBeenCalled();
  });

  it('triggers venueId update and clears mismatched roomId when venue changes', () => {
    const handleChange = vi.fn();
    render(
      <SessionFiltersBar
        filters={{ venueId: 'ven-1', roomId: 'room-1' }}
        venues={[
          {
            id: 'ven-1',
            conferenceEditionId: 'ed-1',
            name: 'Venue One',
            address: null,
            description: null,
            isActive: true,
            createdAt: '',
            updatedAt: '',
            rooms: [],
          },
          {
            id: 'ven-2',
            conferenceEditionId: 'ed-1',
            name: 'Venue Two',
            address: null,
            description: null,
            isActive: true,
            createdAt: '',
            updatedAt: '',
            rooms: [],
          },
        ]}
        rooms={[
          {
            id: 'room-1',
            venueId: 'ven-1',
            conferenceEditionId: 'ed-1',
            name: 'Room One',
            roomCode: 'R1',
            capacity: 100,
            description: null,
            isActive: true,
            createdAt: '',
            updatedAt: '',
          },
        ]}
        onChange={handleChange}
        onReset={() => {}}
      />,
    );

    const venueSelect = screen.getByLabelText('Filter by venue');
    fireEvent.change(venueSelect, { target: { value: 'ven-2' } });
    expect(handleChange).toHaveBeenCalledWith({
      venueId: 'ven-2',
      roomId: undefined,
      page: 1,
    });
  });
});

