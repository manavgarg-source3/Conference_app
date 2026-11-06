import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/providers/toast-provider';
import { SessionCreateDialog } from './session-create-dialog';

vi.mock('../hooks/use-programme', () => ({
  useCreateSessionMutation: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

describe('SessionCreateDialog', () => {
  it('renders modal when isOpen is true and validates required title', () => {
    render(
      <ToastProvider>
        <SessionCreateDialog
          editionId="ed-1"
          isOpen={true}
          onClose={() => {}}
          timezone="Asia/Kolkata"
        />
      </ToastProvider>,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Create Programme Session')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: 'Create Session' });
    fireEvent.click(submitBtn);

    expect(screen.getByText('Title is required')).toBeInTheDocument();
  });
});

