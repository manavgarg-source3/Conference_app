'use client';

export type ParticipantBadgeVariant = 'primary' | 'success' | 'warning' | 'error' | 'neutral';

const VARIANT_STYLES: Record<
  ParticipantBadgeVariant,
  { backgroundColor: string; color: string; borderColor?: string }
> = {
  primary: { backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' },
  success: { backgroundColor: 'var(--p-success-light)', color: 'var(--p-success-text)' },
  warning: { backgroundColor: 'var(--p-warning-light)', color: 'var(--p-warning-text)' },
  error: { backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' },
  neutral: { backgroundColor: 'var(--p-surface-subtle)', color: 'var(--p-text-secondary)' },
};

export function ParticipantBadge({
  label,
  variant = 'neutral',
}: {
  label: string;
  variant?: ParticipantBadgeVariant;
}) {
  const style = VARIANT_STYLES[variant];
  return (
    <span
      className="inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold tracking-wide"
      style={style}
    >
      {label}
    </span>
  );
}

export function ParticipantLoadingScreen({ message = 'Restoring session...' }: { message?: string }) {
  return (
    <div
      className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 px-6"
      style={{ backgroundColor: 'var(--p-background)' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="h-8 w-8 animate-spin rounded-full border-[3px] border-t-transparent"
        style={{ borderColor: 'var(--p-primary)', borderTopColor: 'transparent' }}
      />
      <p className="text-sm font-medium" style={{ color: 'var(--p-text-secondary)' }}>
        {message}
      </p>
    </div>
  );
}
