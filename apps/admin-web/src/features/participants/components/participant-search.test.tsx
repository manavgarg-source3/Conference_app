import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ParticipantSearch } from './participant-search';

describe('ParticipantSearch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces input changes before calling onChange', () => {
    const handleChange = vi.fn();
    render(<ParticipantSearch value="" onChange={handleChange} debounceMs={300} />);

    const input = screen.getByLabelText('Search participants');
    fireEvent.change(input, { target: { value: 'Dr' } });
    fireEvent.change(input, { target: { value: 'Dr. Jane' } });

    expect(handleChange).not.toHaveBeenCalled();

    vi.advanceTimersByTime(299);
    expect(handleChange).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(handleChange).toHaveBeenCalledTimes(1);
    expect(handleChange).toHaveBeenCalledWith('Dr. Jane');
  });

  it('clears search immediately when clear button is clicked', async () => {
    const handleChange = vi.fn();
    render(<ParticipantSearch value="Alice" onChange={handleChange} />);

    const clearBtn = screen.getByRole('button', { name: 'Clear search' });
    fireEvent.click(clearBtn);

    expect(handleChange).toHaveBeenCalledWith('');
    expect(screen.getByLabelText('Search participants')).toHaveValue('');
  });
});
