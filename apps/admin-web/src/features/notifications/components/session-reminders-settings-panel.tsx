'use client';

import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  History,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  useSessionReminderSettings,
  useUpdateSessionReminderSettings,
} from '../hooks/use-notifications';
import { useToast } from '@/components/providers/toast-provider';

interface SessionRemindersSettingsPanelProps {
  editionId: string | undefined;
  timezone: string;
  canManage: boolean;
}

function formatDateTime(value: string | null, timezone: string) {
  if (!value) return 'Never recorded';
  return new Intl.DateTimeFormat(undefined, {
    timeZone: timezone,
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date(value));
}

export function SessionRemindersSettingsPanel({
  editionId,
  timezone,
  canManage,
}: SessionRemindersSettingsPanelProps) {
  const { notify } = useToast();
  const [periodDays, setPeriodDays] = useState<1 | 7 | 30>(7);
  const [confirmTargetEnabled, setConfirmTargetEnabled] = useState<boolean | null>(null);
  const [reason, setReason] = useState('');

  const settingsQuery = useSessionReminderSettings(editionId, periodDays);
  const updateMutation = useUpdateSessionReminderSettings(editionId);

  const data = settingsQuery.data;

  const handleConfirmToggle = async () => {
    if (confirmTargetEnabled === null) return;
    try {
      const result = await updateMutation.mutateAsync({
        enabled: confirmTargetEnabled,
        reason: reason.trim() || undefined,
      });
      notify(
        result.newValue
          ? 'Programme Session Reminders enabled.'
          : `Programme Session Reminders disabled${
              result.suppressedPendingCount > 0
                ? ` (${result.suppressedPendingCount} pending unsent reminder(s) suppressed).`
                : '.'
            }`
      );
      setConfirmTargetEnabled(null);
      setReason('');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Failed to update session reminder setting');
    }
  };

  if (settingsQuery.isLoading) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500 shadow-sm">
        Loading Programme Session Reminder settings...
      </div>
    );
  }

  if (settingsQuery.error || !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-6 text-sm text-rose-800 shadow-sm">
        Unable to load Programme Session Reminder settings.
      </div>
    );
  }

  const healthBadge =
    data.schedulerHealth === 'RUNNING'
      ? {
          label: 'Running',
          className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          icon: CheckCircle2,
        }
      : data.schedulerHealth === 'DEGRADED'
        ? {
            label: 'Degraded',
            className: 'bg-amber-50 text-amber-800 border-amber-200',
            icon: AlertTriangle,
          }
        : {
            label: 'Stopped',
            className: 'bg-zinc-100 text-zinc-700 border-zinc-200',
            icon: Activity,
          };

  const HealthIcon = healthBadge.icon;

  return (
    <div className="space-y-5">
      {/* Main Service Control Card */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-bold text-zinc-900">
                Programme Session Reminders
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  data.enabled
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {data.enabled ? (
                  <>
                    <Bell className="h-3.5 w-3.5" />
                    Enabled
                  </>
                ) : (
                  <>
                    <BellOff className="h-3.5 w-3.5" />
                    Disabled
                  </>
                )}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${healthBadge.className}`}
              >
                <HealthIcon className="h-3.5 w-3.5" />
                Scheduler: {healthBadge.label}
              </span>
            </div>

            <p className="text-sm text-zinc-600 max-w-2xl">
              Automatically sends push and in-app reminders to participants{' '}
              <span className="font-semibold text-zinc-800">
                {data.offsetMinutes} minutes before session start
              </span>{' '}
              for their bookmarked published sessions.
            </p>
            <div className="text-xs text-zinc-500 font-mono">
              Setting: {data.settingKey} (Conference Edition Scope)
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void settingsQuery.refetch()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 shadow-sm transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>

            {canManage && (
              <button
                type="button"
                onClick={() => setConfirmTargetEnabled(!data.enabled)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
                  data.enabled
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {data.enabled ? (
                  <>
                    <BellOff className="h-4 w-4" />
                    Disable Reminders
                  </>
                ) : (
                  <>
                    <Bell className="h-4 w-4" />
                    Enable Reminders
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Impact Explanation Box */}
        <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 text-xs text-zinc-700 space-y-1.5">
          <div className="font-semibold text-zinc-900 flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            What disabling this service does
          </div>
          <p>
            Disabling stops new <code className="font-mono text-zinc-900">SESSION_REMINDER</code>{' '}
            events across all backend workers immediately without restarting the server, and
            suppresses any pending unsent session reminders in the outbox.
          </p>
          <p className="text-zinc-600">
            Scheduled programme publishing, conference announcements, Notification Centre campaigns,
            transport alerts, helpdesk updates, and historical notification records remain
            completely unaffected. Already-delivered push notifications cannot be recalled.
          </p>
        </div>

        {/* Fixed Rule & Scheduler Timestamps */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200 p-3.5">
            <div className="text-xs font-medium text-zinc-500 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-zinc-400" />
              Reminder Offset (Fixed)
            </div>
            <div className="mt-1 text-sm font-semibold text-zinc-900">
              {data.offsetMinutes} minutes before session start
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 p-3.5">
            <div className="text-xs font-medium text-zinc-500">
              Last Successful Processing
            </div>
            <div className="mt-1 text-sm font-semibold text-zinc-900">
              {formatDateTime(data.lastSuccessfulProcessingAt, timezone)}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 p-3.5">
            <div className="text-xs font-medium text-zinc-500">
              Last Processing Attempt
            </div>
            <div className="mt-1 text-sm font-semibold text-zinc-900">
              {formatDateTime(data.lastProcessingAttemptAt, timezone)}
            </div>
          </div>
        </div>
      </div>

      {/* Reporting Period & Metrics */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-zinc-900">Reminder Telemetry</h3>
            <p className="text-xs text-zinc-500">
              Delivery and deduplication counters for the selected reporting window.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs font-semibold">
            {([1, 7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setPeriodDays(days)}
                className={`rounded-md px-3 py-1 transition ${
                  periodDays === days
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                {days === 1 ? '24h' : `${days}d`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 p-4">
            <div className="text-xs font-medium text-zinc-500">Reminders Enqueued</div>
            <div className="mt-1 text-2xl font-bold text-zinc-900">
              {data.metrics.enqueuedCount}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 p-4">
            <div className="text-xs font-medium text-zinc-500">Duplicates Prevented</div>
            <div className="mt-1 text-2xl font-bold text-indigo-700">
              {data.metrics.duplicateEventsPreventedCount}
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <div className="text-xs font-medium text-amber-800">Suppressed / Cancelled</div>
            <div className="mt-1 text-2xl font-bold text-amber-800">
              {data.metrics.suppressedOrCancelledCount}
            </div>
          </div>

          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <div className="text-xs font-medium text-rose-800">Failed Deliveries</div>
            <div className="mt-1 text-2xl font-bold text-rose-800">
              {data.metrics.failedDeliveriesCount}
            </div>
          </div>
        </div>
      </div>

      {/* Audit History */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm space-y-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-zinc-500" />
          <h3 className="text-sm font-bold text-zinc-900">Configuration Audit Log</h3>
        </div>

        {data.recentAuditLogs.length === 0 ? (
          <div className="text-xs text-zinc-500 py-3">
            No administrative changes recorded yet (running with default enabled state).
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {data.recentAuditLogs.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-medium text-zinc-900">
                    {entry.actorName || entry.actorEmail || entry.actorUserId || 'Administrator'}{' '}
                    changed status from{' '}
                    <span className="font-semibold">
                      {entry.previousValue ? 'Enabled' : 'Disabled'}
                    </span>{' '}
                    to{' '}
                    <span
                      className={`font-semibold ${
                        entry.newValue ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {entry.newValue ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  {entry.reason && (
                    <div className="text-zinc-500">Reason: {entry.reason}</div>
                  )}
                </div>
                <div className="text-zinc-500 shrink-0">
                  {formatDateTime(entry.createdAt, timezone)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmTargetEnabled !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-bold text-zinc-900">
                {confirmTargetEnabled
                  ? 'Enable Programme Session Reminders?'
                  : 'Disable Programme Session Reminders?'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setConfirmTargetEnabled(null);
                  setReason('');
                }}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-zinc-600">
              {confirmTargetEnabled
                ? 'Workers will immediately resume sending 5-minute reminders for upcoming published bookmarked sessions. No past backlog will be sent.'
                : 'Workers will immediately stop generating new 5-minute session reminders and suppress any pending unsent session reminders in the outbox. Scheduled programme publishing, announcements, and transport alerts will continue normally.'}
            </p>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1">
                Optional reason (recorded in audit log)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                placeholder="e.g. Maintenance window or testing pause"
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => {
                  setConfirmTargetEnabled(null);
                  setReason('');
                }}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => void handleConfirmToggle()}
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm ${
                  confirmTargetEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {updateMutation.isPending
                  ? 'Saving...'
                  : confirmTargetEnabled
                    ? 'Confirm Enable'
                    : 'Confirm Disable'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
