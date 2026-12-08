'use client';

import { useState } from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, Clock, Globe, Undo2, XCircle } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import type { PublishJobStatus, SessionStatus } from '../api/programme-types';
import { useTransitionSessionStatusMutation } from '../hooks/use-programme';

interface SessionLifecycleActionsProps {
  editionId: string;
  sessionId: string;
  currentStatus: SessionStatus;
  publishJobStatus?: PublishJobStatus;
  canPublish?: boolean;
  onSchedulePublish?: () => void;
}

export function SessionLifecycleActions({
  editionId,
  sessionId,
  currentStatus,
  publishJobStatus,
  canPublish = true,
  onSchedulePublish,
}: SessionLifecycleActionsProps) {
  const { notify } = useToast();
  const transitionMutation = useTransitionSessionStatusMutation(editionId);

  const [pendingTarget, setPendingTarget] = useState<SessionStatus | null>(null);
  const [reason, setReason] = useState('');
  const [errorDetails, setErrorDetails] = useState<string | null>(null);

  const handleOpenConfirm = (target: SessionStatus) => {
    setPendingTarget(target);
    setReason('');
    setErrorDetails(null);
  };

  const handleConfirm = async () => {
    if (!pendingTarget) return;
    setErrorDetails(null);

    try {
      await transitionMutation.mutateAsync({
        sessionId,
        status: pendingTarget,
        reason: reason.trim() || undefined,
      });

      notify(`Session status transitioned to ${pendingTarget}`);
      setPendingTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Status transition failed';
      setErrorDetails(msg);
    }
  };

  if (!canPublish) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="session-lifecycle-actions">
      {currentStatus === 'DRAFT' && (
        <>
          <button
            type="button"
            onClick={() => handleOpenConfirm('SCHEDULED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md"
          >
            <Clock className="w-3.5 h-3.5" />
            Mark Scheduled
          </button>
          <button
            type="button"
            onClick={() => handleOpenConfirm('PUBLISHED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"
          >
            <Globe className="w-3.5 h-3.5" />
            Publish Session
          </button>
          {onSchedulePublish && (
            <button
              type="button"
              onClick={onSchedulePublish}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              {publishJobStatus === 'PENDING' ? 'Edit Schedule' : 'Schedule Publish'}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenConfirm('CANCELLED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"
          >
            <XCircle className="w-3.5 h-3.5" />
            Cancel Session
          </button>
        </>
      )}

      {currentStatus === 'SCHEDULED' && (
        <>
          <button
            type="button"
            onClick={() => handleOpenConfirm('PUBLISHED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md"
          >
            <Globe className="w-3.5 h-3.5" />
            Publish Session
          </button>
          {onSchedulePublish && (
            <button
              type="button"
              onClick={onSchedulePublish}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              {publishJobStatus === 'PENDING' ? 'Edit Schedule' : 'Schedule Publish'}
            </button>
          )}
          {onSchedulePublish && (
            <button
              type="button"
              onClick={onSchedulePublish}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              {publishJobStatus === 'PENDING' ? 'Edit Schedule' : 'Schedule Publish'}
            </button>
          )}
          <button
            type="button"
            onClick={() => handleOpenConfirm('DRAFT')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-md"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Revert to Draft
          </button>
          <button
            type="button"
            onClick={() => handleOpenConfirm('CANCELLED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"
          >
            <XCircle className="w-3.5 h-3.5" />
            Cancel Session
          </button>
        </>
      )}

      {currentStatus === 'PUBLISHED' && (
        <>
          <button
            type="button"
            onClick={() => handleOpenConfirm('SCHEDULED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Unpublish (Scheduled)
          </button>
          <button
            type="button"
            onClick={() => handleOpenConfirm('COMPLETED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Mark Completed
          </button>
          <button
            type="button"
            onClick={() => handleOpenConfirm('CANCELLED')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md"
          >
            <XCircle className="w-3.5 h-3.5" />
            Cancel Session
          </button>
        </>
      )}

      {currentStatus === 'CANCELLED' && (
        <button
          type="button"
          onClick={() => handleOpenConfirm('DRAFT')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 rounded-md"
        >
          <Undo2 className="w-3.5 h-3.5" />
          Reopen as Draft
        </button>
      )}

      {/* Confirmation Modal */}
      {pendingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl shadow-xl p-6">
            <h3 className="text-base font-semibold text-zinc-900">
              Confirm Status Transition to {pendingTarget}
            </h3>
            <p className="text-xs text-zinc-500 mt-1">
              Are you sure you want to transition this session from {currentStatus} to {pendingTarget}?
            </p>

            {errorDetails && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-rose-700">{errorDetails}</p>
              </div>
            )}

            <div className="mt-4">
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Reason / Note (optional)
              </label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-md text-zinc-900"
                placeholder="e.g. Verified speaker availability and room booking"
              />
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setPendingTarget(null)}
                className="px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-md"
              >
                Back
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={transitionMutation.isPending}
                className="px-4 py-1.5 text-xs font-medium text-white bg-[#0b192c] hover:bg-[#142b49] disabled:opacity-50 rounded-md"
              >
                {transitionMutation.isPending ? 'Transitioning...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
