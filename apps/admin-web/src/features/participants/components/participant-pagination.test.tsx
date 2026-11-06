import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ParticipantPaginationControls } from './participant-pagination';

describe('ParticipantPaginationControls', () => {
  it('renders pagination counts and handles next and prev page clicks', () => {
    const handlePageChange = vi.fn();
    const handleLimitChange = vi.fn();

    render(
      <ParticipantPaginationControls
        pagination={{ page: 2, limit: 10, total: 35, totalPages: 4 }}
        onPageChange={handlePageChange}
        onLimitChange={handleLimitChange}
      />,
    );

    expect(screen.getByText(/Showing/)).toBeInTheDocument();
    expect(screen.getByText('11')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('35')).toBeInTheDocument();
    expect(screen.getByText(/Page/)).toBeInTheDocument();

    const prevBtn = screen.getByRole('button', { name: 'Previous page' });
    const nextBtn = screen.getByRole('button', { name: 'Next page' });

    expect(prevBtn).not.toBeDisabled();
    expect(nextBtn).not.toBeDisabled();

    fireEvent.click(prevBtn);
    expect(handlePageChange).toHaveBeenCalledWith(1);

    fireEvent.click(nextBtn);
    expect(handlePageChange).toHaveBeenCalledWith(3);
  });

  it('disables previous button on first page and next button on last page', () => {
    const { rerender } = render(
      <ParticipantPaginationControls
        pagination={{ page: 1, limit: 10, total: 10, totalPages: 1 }}
        onPageChange={vi.fn()}
        onLimitChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();

    rerender(
      <ParticipantPaginationControls
        pagination={{ page: 3, limit: 10, total: 30, totalPages: 3 }}
        onPageChange={vi.fn()}
        onLimitChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Previous page' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('triggers onLimitChange when page size dropdown changes', () => {
    const handleLimitChange = vi.fn();

    render(
      <ParticipantPaginationControls
        pagination={{ page: 1, limit: 25, total: 50, totalPages: 2 }}
        onPageChange={vi.fn()}
        onLimitChange={handleLimitChange}
      />,
    );

    const select = screen.getByLabelText('Participants per page');
    fireEvent.change(select, { target: { value: '50' } });

    expect(handleLimitChange).toHaveBeenCalledWith(50);
  });
});
