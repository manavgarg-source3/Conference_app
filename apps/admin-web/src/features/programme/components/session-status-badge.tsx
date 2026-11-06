'use client';

import type { SessionStatus, SessionType, SpeakerSessionRole } from '../api/programme-types';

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

export function SpeakerRoleBadge({ role, isModerator }: { role: SpeakerSessionRole; isModerator?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-zinc-100 text-zinc-700">
      {role.replace('_', ' ')}
      {isModerator && <span className="text-amber-600 font-bold">(Mod)</span>}
    </span>
  );
}

