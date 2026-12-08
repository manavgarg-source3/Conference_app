'use client';

import type { PublishJobStatus, SessionStatus, SessionType, SpeakerSessionRole } from '../api/programme-types';

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  const styles: Record<SessionStatus, string> = {
    DRAFT: 'bg-zinc-100 text-zinc-700 border-zinc-300',
    SCHEDULED: 'bg-amber-100 text-amber-800 border-amber-300',
    PUBLISHED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    CANCELLED: 'bg-rose-100 text-rose-800 border-rose-300',
    COMPLETED: 'bg-blue-100 text-blue-800 border-blue-300',
  };

  const labels: Record<SessionStatus, string> = {
    DRAFT: 'Draft',
    SCHEDULED: 'Scheduled',
    PUBLISHED: 'Published',
    CANCELLED: 'Cancelled',
    COMPLETED: 'Completed',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${styles[status] || styles.DRAFT}`}
      data-testid={`session-status-${status.toLowerCase()}`}
    >
      {labels[status] || status}
    </span>
  );
}

export function SessionTypeBadge({ sessionType }: { sessionType: SessionType }) {
  const styles: Record<SessionType, string> = {
    KEYNOTE: 'bg-purple-100 text-purple-800 border-purple-300',
    WORKSHOP: 'bg-blue-100 text-blue-800 border-blue-300',
    PANEL: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    PRESENTATION: 'bg-cyan-100 text-cyan-800 border-cyan-300',
    DISCUSSION: 'bg-teal-100 text-teal-800 border-teal-300',
    BREAK: 'bg-orange-100 text-orange-800 border-orange-300',
    OTHER: 'bg-zinc-100 text-zinc-800 border-zinc-300',
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${styles[sessionType] || styles.OTHER}`}>
      {sessionType}
    </span>
  );
}

export function PublishJobBadge({
  publishJobStatus,
  scheduledPublishAt,
  timezone,
}: {
  publishJobStatus?: PublishJobStatus;
  scheduledPublishAt?: string | null;
  timezone?: string;
}) {
  if (!publishJobStatus || publishJobStatus === 'NONE') return null;

  if (publishJobStatus === 'PENDING' && scheduledPublishAt) {
    const formatted = new Date(scheduledPublishAt).toLocaleString(undefined, {
      timeZone: timezone || undefined,
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border bg-indigo-50 text-indigo-700 border-indigo-200"
        data-testid="session-publish-job-pending"
      >
        Auto-publish: {formatted}
      </span>
    );
  }

  if (publishJobStatus === 'FAILED') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border bg-rose-50 text-rose-700 border-rose-200"
        data-testid="session-publish-job-failed"
      >
        Publish Failed
      </span>
    );
  }

  return null;
}

export function SpeakerRoleBadge({ role, isModerator }: { role: SpeakerSessionRole; isModerator?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-zinc-100 text-zinc-700">
      {role.replace('_', ' ')}
      {isModerator && <span className="text-amber-600 font-bold">(Mod)</span>}
    </span>
  );
}

