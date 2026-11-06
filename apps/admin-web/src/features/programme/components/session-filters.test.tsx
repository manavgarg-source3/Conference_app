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
});

