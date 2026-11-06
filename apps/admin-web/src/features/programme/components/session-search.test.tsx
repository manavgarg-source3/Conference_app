import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SessionSearch } from './session-search';

describe('SessionSearch', () => {
  it('renders with initial search query', () => {
    render(<SessionSearch value="Deep Learning" onChange={() => {}} />);
    expect(screen.getByTestId('session-search-input')).toHaveValue('Deep Learning');
  });

  it('clears query when clicking clear button', () => {
    const handleChange = vi.fn();
    render(<SessionSearch value="Protocols" onChange={handleChange} />);
    const clearBtn = screen.getByRole('button', { name: 'Clear search' });
    fireEvent.click(clearBtn);
    expect(handleChange).toHaveBeenCalledWith('');
  });
});

