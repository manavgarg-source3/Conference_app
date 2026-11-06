import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SpeakerSearch } from './speaker-search';

describe('SpeakerSearch', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('debounces user input and calls onChange after timeout', () => {
    const onChange = vi.fn();
    render(<SpeakerSearch value="" onChange={onChange} debounceMs={300} />);

    const input = screen.getByPlaceholderText(/Search by name/i);
    fireEvent.change(input, { target: { value: 'Quantum' } });

    expect(onChange).not.toHaveBeenCalled();

    vi.advanceTimersByTime(300);
    expect(onChange).toHaveBeenCalledWith('Quantum');
  });

  it('clears search when clear button is clicked', () => {
    const onChange = vi.fn();
    render(<SpeakerSearch value="Turing" onChange={onChange} />);

    const clearBtn = screen.getByLabelText(/Clear search/i);
    fireEvent.click(clearBtn);

    expect(onChange).toHaveBeenCalledWith('');
  });
});

