'use client';

import { useState } from 'react';
import { Clock, X } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import type { DelayScope, SessionRecord } from '../api/programme-types';
import { useApplySessionDelayMutation } from '../hooks/use-programme';

interface SetDelayDialogProps {
  editionId: string;
  isOpen: boolean;
  onClose: () => void;
  sessions: SessionRecord[];
}

const PRESET_DELAYS = [10, 15, 20, 30, 60] as const;

export function SetDelayDialog({
  editionId,
  isOpen,
  onClose,
  sessions,
}: SetDelayDialogProps) {
  const { notify } = useToast();
  const applyDelayMutation = useApplySessionDelayMutation(editionId);

  const [delayMinutes, setDelayMinutes] = useState<string>('20');
  const [scope, setScope] = useState<DelayScope>('UPCOMING_FROM_NOW');
  const [fromSessionId, setFromSessionId] = useState<string>('');
  const [sessionDate, setSessionDate] = useState<string>('');
  const [reason, setReason] = useState<string>('');

  if (!isOpen) return null;

  const eligibleFromSessions = sessions.filter(
    (s) =>
      s.startTime &&
      (s.status === 'DRAFT' || s.status === 'SCHEDULED' || s.status === 'PUBLISHED')
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(delayMinutes);
    if (!Number.isInteger(mins) || mins < 1 || mins > 720) {
      notify('Please enter a valid delay between 1 and 720 minutes.');
      return;
    }
    if (scope === 'FROM_SESSION' && !fromSessionId) {
      notify('Please select a starting session.');
      return;
    }
    if (scope === 'ALL_ON_DATE' && !sessionDate) {
      notify('Please select a date.');
      return;
    }

    try {
      const result = await applyDelayMutation.mutateAsync({
        delayMinutes: mins,
        scope,
        ...(scope === 'FROM_SESSION' ? { fromSessionId } : {}),
        ...(scope === 'ALL_ON_DATE' ? { sessionDate } : {}),
        ...(reason.trim() ? { reason: reason.trim() } : {}),
      });
      notify(
        result.affectedCount > 0
          ? `Delayed ${result.affectedCount} session(s) by +${result.delayMinutes} minutes.`
          : 'No matching active sessions found to delay.'
      );
      onClose();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Failed to apply session delay.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-zinc-900">Set Programme Delay</h3>
              <p className="text-xs text-zinc-500">
                Shift remaining session start &amp; end timings forward.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Delay Duration (minutes)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={720}
                required
                value={delayMinutes}
                onChange={(e) => setDelayMinutes(e.target.value)}
                className="w-28 rounded-xl border border-zinc-200 px-3 py-2 text-sm font-semibold text-zinc-900 focus:border-indigo-500 focus:outline-none"
                placeholder="20"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESET_DELAYS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDelayMinutes(String(preset))}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      Number(delayMinutes) === preset
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    +{preset}m
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Apply Delay To
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as DelayScope)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="UPCOMING_FROM_NOW">Remaining upcoming sessions (from now)</option>
              <option value="FROM_SESSION">From a specific session onward</option>
              <option value="ALL_ON_DATE">All active sessions on a specific date</option>
              <option value="ALL_ACTIVE">All active sessions in this conference</option>
            </select>
          </div>

          {scope === 'FROM_SESSION' && (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Starting Session
              </label>
              <select
                value={fromSessionId}
                onChange={(e) => setFromSessionId(e.target.value)}
                required
                className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Select a session...</option>
                {eligibleFromSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {scope === 'ALL_ON_DATE' && (
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Session Date
              </label>
              <input
                type="date"
                required
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Optional Reason (Audit Log)
            </label>
            <input
              type="text"
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Keynote session ran 20 mins late"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            Cancelled and completed sessions are not modified. Pending 5-minute session reminders
            for shifted sessions are automatically rescheduled to the new timings.
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={applyDelayMutation.isPending}
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={applyDelayMutation.isPending}
              className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 shadow-sm"
            >
              {applyDelayMutation.isPending
                ? 'Applying...'
                : `Apply +${delayMinutes || 0}m Delay`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
