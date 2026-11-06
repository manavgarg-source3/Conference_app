import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/providers/toast-provider';
import { SessionLifecycleActions } from './session-lifecycle-actions';

const mockMutateAsync = vi.fn();

vi.mock('../hooks/use-programme', () => ({
  useTransitionSessionStatusMutation: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}));

describe('SessionLifecycleActions', () => {
  it('renders actions for DRAFT session and opens confirmation dialog', () => {
    render(
      <ToastProvider>
        <SessionLifecycleActions
          editionId="ed-1"
          sessionId="s-1"
          currentStatus="DRAFT"
        />
      </ToastProvider>,
    );

    expect(screen.getByRole('button', { name: 'Mark Scheduled' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish Session' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel Session' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mark Scheduled' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Confirm Status Transition to SCHEDULED/)).toBeInTheDocument();
  });

  it('renders actions for SCHEDULED session', () => {
    render(
      <ToastProvider>
        <SessionLifecycleActions
          editionId="ed-1"
          sessionId="s-1"
          currentStatus="SCHEDULED"
        />
      </ToastProvider>,
    );

    expect(screen.getByRole('button', { name: 'Publish Session' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revert to Draft' })).toBeInTheDocument();
  });
});

