'use client';

import Link from 'next/link';
import { Clock, MapPin, Users, AlertCircle, CalendarClock } from 'lucide-react';
import type { SessionRecord } from '../api/programme-types';
import { PublishJobBadge, SessionStatusBadge, SessionTypeBadge } from './session-status-badge';
import { formatTimeInTimeZone } from '../utils/programme-time';

interface SessionTableProps {
  sessions: SessionRecord[];
  isLoading?: boolean;
  error?: Error | null;
  onEdit?: (session: SessionRecord) => void;
  onSchedulePublish?: (session: SessionRecord) => void;
  canEdit?: boolean;
  canPublish?: boolean;
}

export function SessionTable({
  sessions,
  isLoading,
  error,
  onEdit,
  onSchedulePublish,
  canEdit = false,
  canPublish = false,
}: SessionTableProps) {
  if (isLoading) {
    return (
      <div className="py-12 text-center text-zinc-500" data-testid="session-table-loading">
        <div className="inline-block w-6 h-6 border-2 border-[#0b192c] border-t-transparent rounded-full animate-spin mb-2" />
        <p>Loading programme sessions...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-rose-50 border border-rose-200 rounded-lg text-center" data-testid="session-table-error">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h3 className="text-sm font-semibold text-rose-900">Unable to load sessions</h3>
        <p className="text-xs text-rose-700 mt-1">{error.message}</p>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="py-12 text-center text-zinc-500 border border-dashed border-zinc-300 rounded-lg" data-testid="session-table-empty">
        <p className="font-medium">No sessions found</p>
        <p className="text-xs mt-1">Try adjusting your filters or search terms, or create a new session.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-zinc-200 rounded-lg">
      <table className="w-full text-left text-sm" data-testid="session-table">
        <thead className="bg-zinc-50 text-zinc-600 text-xs uppercase font-medium border-b border-zinc-200">
          <tr>
            <th scope="col" className="px-4 py-3 sticky left-0 z-10 bg-zinc-50">Session & Type</th>
            <th scope="col" className="px-4 py-3">Track</th>
            <th scope="col" className="px-4 py-3">Room / Venue</th>
            <th scope="col" className="px-4 py-3">Date & Time</th>
            <th scope="col" className="px-4 py-3">Speakers</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-200 bg-white">
          {sessions.map((session) => (
            <tr key={session.id} className="group hover:bg-zinc-50/50 transition-colors">
              <td className="px-4 py-3 max-w-xs sticky left-0 z-10 bg-white group-hover:bg-zinc-50/80">
                <div className="flex flex-col gap-1">
                  <Link
                    href={`/dashboard/programme/${session.id}`}
                    className="font-medium text-zinc-900 hover:text-[#0b192c] transition-colors line-clamp-1"
                  >
                    {session.title}
                  </Link>
                  <div>
                    <SessionTypeBadge sessionType={session.sessionType} />
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-xs text-zinc-600">
                {session.track ? (
                  <span className="font-medium text-zinc-800">{session.track.name}</span>
                ) : (
                  <span className="italic text-zinc-400">No track</span>
                )}
              </td>
              <td className="px-4 py-3 text-xs text-zinc-600">
                {session.room ? (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                    <span>{session.room.name} ({session.room.roomCode})</span>
                  </div>
                ) : (
                  <span className="italic text-zinc-400">Unassigned</span>
                )}
              </td>
              <td className="px-4 py-3 text-xs text-zinc-600 whitespace-nowrap">
                {session.sessionDate || session.startTime ? (
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium text-zinc-800">{session.sessionDate || 'Scheduled'}</span>
                    {session.startTime && (
                      <span className="flex items-center gap-1 text-[11px] text-zinc-500">
                        <Clock className="w-3 h-3" />
                        {formatTimeInTimeZone(session.startTime, session.timezone)}
                        {session.endTime && ` - ${formatTimeInTimeZone(session.endTime, session.timezone)}`}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="italic text-zinc-400">TBD</span>
                )}
              </td>
              <td className="px-4 py-3 text-xs text-zinc-600">
                {session.speakers.length > 0 ? (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Users className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                    <span>
                      {session.speakers.map((s) => s.name).join(', ')}
                    </span>
                  </div>
                ) : (
                  <span className="italic text-zinc-400">None</span>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="flex flex-col items-start gap-1">
                  <SessionStatusBadge status={session.status} />
                  <PublishJobBadge
                    publishJobStatus={session.publishJobStatus}
                    scheduledPublishAt={session.scheduledPublishAt}
                    timezone={session.timezone}
                  />
                </div>
              </td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                <div className="flex items-center justify-end gap-2">
                  <Link
                    href={`/dashboard/programme/${session.id}`}
                    className="text-xs font-medium text-[#0b192c] hover:underline"
                  >
                    Details
                  </Link>
                  {canEdit && onEdit && (
                    <button
                      type="button"
                      onClick={() => onEdit(session)}
                      className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
                    >
                      Edit
                    </button>
                  )}
                  {canPublish && onSchedulePublish && (session.status === 'DRAFT' || session.status === 'SCHEDULED') && (
                    <button
                      type="button"
                      onClick={() => onSchedulePublish(session)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      {session.publishJobStatus === 'PENDING' ? 'Reschedule' : 'Schedule'}
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

