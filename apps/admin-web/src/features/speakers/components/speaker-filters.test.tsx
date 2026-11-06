import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SpeakerFilters } from './speaker-filters';

describe('SpeakerFilters', () => {
  it('triggers onFilterChange when status dropdown is changed', () => {
    const onFilterChange = vi.fn();
    const onReset = vi.fn();

    render(<SpeakerFilters filters={{}} onFilterChange={onFilterChange} onReset={onReset} />);

    const select = screen.getByLabelText(/Filter by speaker status/i);
    fireEvent.change(select, { target: { value: 'CONFIRMED' } });

    expect(onFilterChange).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'CONFIRMED', page: 1 }),
    );
  });

  it('triggers onReset when Reset filters button is clicked', () => {
    const onFilterChange = vi.fn();
    const onReset = vi.fn();

    render(
      <SpeakerFilters
        filters={{ status: 'INVITED' }}
        onFilterChange={onFilterChange}
        onReset={onReset}
      />,
    );

    const resetBtn = screen.getByText(/Reset filters/i);
    fireEvent.click(resetBtn);

    expect(onReset).toHaveBeenCalled();
  });
});

