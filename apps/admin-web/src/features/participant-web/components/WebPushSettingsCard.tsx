'use client';

import {
  AlertCircle,
  Bell,
  BellOff,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Share,
  ShieldAlert,
} from 'lucide-react';
import { useParticipantWebPush } from '../hooks/useParticipantWebPush';
import { ParticipantBadge, type ParticipantBadgeVariant } from './ParticipantPrimitives';

function getBadgeVariant(status: ReturnType<typeof useParticipantWebPush>['status']): ParticipantBadgeVariant {
  switch (status) {
    case 'enabled':
      return 'success';
    case 'permission-denied':
    case 'error':
      return 'error';
    case 'ios-install-required':
    case 'misconfigured':
    case 'permission-required':
      return 'warning';
    case 'enabling':
    case 'disabling':
      return 'primary';
    case 'unsupported':
    case 'not-enabled':
    case 'loading':
    default:
      return 'neutral';
  }
}

export function WebPushSettingsCard({
  userId,
  compact = false,
}: {
  userId: string | undefined;
  compact?: boolean;
}) {
  const push = useParticipantWebPush(userId);
  const badgeVariant = getBadgeVariant(push.status);

  const renderIcon = () => {
    if (push.isBusy) {
      return <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />;
    }
    switch (push.status) {
      case 'enabled':
        return <CheckCircle2 className="h-4 w-4" aria-hidden="true" />;
      case 'permission-denied':
        return <ShieldAlert className="h-4 w-4" aria-hidden="true" />;
      case 'ios-install-required':
        return <Share className="h-4 w-4" aria-hidden="true" />;
      case 'error':
      case 'misconfigured':
        return <AlertCircle className="h-4 w-4" aria-hidden="true" />;
      case 'unsupported':
        return <BellOff className="h-4 w-4" aria-hidden="true" />;
      default:
        return <Bell className="h-4 w-4" aria-hidden="true" />;
    }
  };

  const iconStyle =
    push.status === 'enabled'
      ? { backgroundColor: 'var(--p-success-light)', color: 'var(--p-success-text)' }
      : push.status === 'permission-denied' || push.status === 'error'
        ? { backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }
        : push.status === 'permission-required' || push.status === 'enabling'
          ? { backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }
          : { backgroundColor: 'var(--p-surface-subtle)', color: 'var(--p-text-secondary)' };

  return (
    <section
      aria-label="Browser push notifications"
      className={
        compact
          ? 'rounded-xl border px-3.5 py-3'
          : 'p-card px-4 py-3.5 sm:px-5 sm:py-4'
      }
      style={{
        backgroundColor: 'var(--p-surface)',
        borderColor: 'var(--p-border)',
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={iconStyle}
          >
            {renderIcon()}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs font-bold sm:text-sm" style={{ color: 'var(--p-text-primary)' }}>
                {push.title}
              </p>
              <ParticipantBadge label={push.statusLabel} variant={badgeVariant} />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {push.description}
            </p>
            {push.status === 'enabled' && push.activeDevice ? (
              <p className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                Device token: <span className="font-mono">{push.activeDevice.maskedToken}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pl-2">
          {push.canEnable ? (
            <button
              type="button"
              disabled={push.isBusy}
              onClick={() => {
                void push.enable();
              }}
              className="p-btn-primary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-semibold"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{push.status === 'error' ? 'Retry Setup' : 'Enable Notifications'}</span>
            </button>
          ) : null}

          {push.canDisable ? (
            <button
              type="button"
              disabled={push.isBusy}
              onClick={() => {
                void push.disable();
              }}
              className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3.5 text-xs font-semibold"
            >
              <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Disable Push</span>
            </button>
          ) : null}

          {(push.status === 'permission-denied' || push.status === 'error') && !push.isBusy ? (
            <button
              type="button"
              onClick={() => {
                void push.refresh();
              }}
              className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Check Again</span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
