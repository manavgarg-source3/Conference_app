'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, Globe, Loader2, X, XCircle } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import type { SessionRecord } from '../api/programme-types';
import {
  useCancelScheduledPublishMutation,
  usePublishNowMutation,
  useSchedulePublishMutation,
} from '../hooks/use-programme';
import { isoToLocalDateTime, localDateTimeToIso } from '../utils/programme-time';

interface SchedulePublishDialogProps {
  editionId: string;
  session: SessionRecord | null;
  onClose: () => void;
}

export function SchedulePublishDialog({ editionId, session, onClose }: SchedulePublishDialogProps) {
  const { notify } = useToast();
  const scheduleMutation = useSchedulePublishMutation(editionId);
  const cancelMutation = useCancelScheduledPublishMutation(editionId);
  const publishNowMutation = usePublishNowMutation(editionId);

  const [localDateTime, setLocalDateTime] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    setErrorMsg(null);
    if (session.scheduledPublishAt) {
      setLocalDateTime(isoToLocalDateTime(session.scheduledPublishAt, session.timezone));
    } else {
      const defaultDate = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      setLocalDateTime(isoToLocalDateTime(defaultDate, session.timezone));
    }
  }, [session]);

  if (!session) return null;

  const isPending = session.publishJobStatus === 'PENDING' && Boolean(session.scheduledPublishAt);
  const needsRoomAndSpeaker = session.sessionType !== 'BREAK' && session.sessionType !== 'OTHER';
  const hasTimes = Boolean(session.startTime && session.endTime);
  const hasRoom = !needsRoomAndSpeaker || Boolean(session.room);
  const hasSpeakers = !needsRoomAndSpeaker || session.speakers.length > 0;
  const isReady = hasTimes && hasRoom && hasSpeakers;
  const isBusy = scheduleMutation.isPending || cancelMutation.isPending || publishNowMutation.isPending;

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const iso = localDateTimeToIso(localDateTime, session.timezone);
      if (new Date(iso).getTime() <= Date.now()) {
        setErrorMsg('Scheduled publish time must be in the future.');
        return;
      }
      await scheduleMutation.mutateAsync({ sessionId: session.id, scheduledPublishAt: iso });
      notify(isPending ? 'Scheduled publication updated' : 'Session scheduled for publication');
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to schedule publication');
    }
  };

  const handleCancelSchedule = async () => {
    setErrorMsg(null);
    try {
      await cancelMutation.mutateAsync({ sessionId: session.id });
      notify('Scheduled publication cancelled');
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to cancel scheduled publication');
    }
  };

  const handlePublishNow = async () => {
    setErrorMsg(null);
    try {
      await publishNowMutation.mutateAsync({ sessionId: session.id });
      notify('Session published immediately');
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish session');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      data-testid="schedule-publish-dialog"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-zinc-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 bg-zinc-50">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">
                {isPending ? 'Edit Scheduled Publication' : 'Schedule Session Publication'}
              </h3>
              <p className="text-xs text-zinc-500 truncate max-w-[320px]">{session.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-600"
            aria-label="Close schedule publish dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSchedule} className="p-5 space-y-4">
          {/* Readiness Checklist */}
          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Pre-Publish Readiness
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className={`flex items-center gap-1.5 ${hasTimes ? 'text-emerald-700' : 'text-rose-600'}`}>
                {hasTimes ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <XCircle className="h-3.5 w-3.5 shrink-0" />}
                <span>Start & End Time</span>
              </div>
              <div className={`flex items-center gap-1.5 ${hasRoom ? 'text-emerald-700' : 'text-rose-600'}`}>
                {hasRoom ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <XCircle className="h-3.5 w-3.5 shrink-0" />}
                <span>Room Assigned</span>
              </div>
              <div className={`flex items-center gap-1.5 ${hasSpeakers ? 'text-emerald-700' : 'text-rose-600'}`}>
                {hasSpeakers ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> : <XCircle className="h-3.5 w-3.5 shrink-0" />}
                <span>Speaker Assigned</span>
              </div>
            </div>
          </div>

          {session.publishJobStatus === 'FAILED' && session.publishError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold">Previous auto-publish failed</p>
                <p className="mt-0.5">{session.publishError}</p>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="scheduledPublishAt" className="block text-xs font-medium text-zinc-700 mb-1">
              Publish Date & Time ({session.timezone})
            </label>
            <input
              id="scheduledPublishAt"
              type="datetime-local"
              value={localDateTime}
              onChange={(e) => setLocalDateTime(e.target.value)}
              required
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Participants will not see this session until the scheduled time is reached and it automatically transitions to Published.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200">
            <div className="flex items-center gap-2">
              {isPending && (
                <button
                  type="button"
                  onClick={handleCancelSchedule}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                >
                  Cancel Schedule
                </button>
              )}
              <button
                type="button"
                onClick={handlePublishNow}
                disabled={isBusy || !isReady}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
              >
                <Globe className="h-3.5 w-3.5" />
                Publish Now
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isBusy || !isReady}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b192c] px-4 py-2 text-xs font-medium text-white hover:bg-[#132946] disabled:opacity-50"
              >
                {scheduleMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isPending ? 'Update Schedule' : 'Schedule Publish'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
