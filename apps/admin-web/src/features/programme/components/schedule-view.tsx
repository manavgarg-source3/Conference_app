'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Clock, MapPin, Users, Calendar, Layers } from 'lucide-react';
import type { ProgrammeTrack } from '../api/programme-types';
import { useScheduleViewQuery } from '../hooks/use-programme';
import { SessionStatusBadge, SessionTypeBadge } from './session-status-badge';
import { formatTimeInTimeZone } from '../utils/programme-time';

interface ScheduleViewProps {
  editionId: string;
  tracks?: ProgrammeTrack[];
}

export function ScheduleView({ editionId, tracks = [] }: ScheduleViewProps) {
  const [groupBy, setGroupBy] = useState<'date' | 'track' | 'room'>('date');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTrackId, setSelectedTrackId] = useState<string>('');

  const { data, isLoading, error } = useScheduleViewQuery(
    editionId,
    groupBy,
    selectedDate || undefined,
    selectedTrackId || undefined,
  );

  return (
    <div className="space-y-4" data-testid="schedule-view">
      {/* Schedule Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-zinc-50 border border-zinc-200 rounded-lg">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">Group By:</span>
          <div className="inline-flex rounded-md shadow-sm">
            <button
              type="button"
              onClick={() => setGroupBy('date')}
              className={`px-3 py-1.5 text-xs font-medium rounded-l-md border ${
                groupBy === 'date'
                  ? 'bg-white text-[#0b192c] border-[#0b192c] shadow-sm'
                  : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 inline mr-1" />
              Date
            </button>
            <button
              type="button"
              onClick={() => setGroupBy('track')}
              className={`px-3 py-1.5 text-xs font-medium border-t border-b ${
                groupBy === 'track'
                  ? 'bg-white text-[#0b192c] border-[#0b192c] shadow-sm'
                  : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
              }`}
            >
              <Layers className="w-3.5 h-3.5 inline mr-1" />
              Track
            </button>
            <button
              type="button"
              onClick={() => setGroupBy('room')}
              className={`px-3 py-1.5 text-xs font-medium rounded-r-md border ${
                groupBy === 'room'
                  ? 'bg-white text-[#0b192c] border-[#0b192c] shadow-sm'
                  : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 inline mr-1" />
              Room
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-md text-zinc-800"
            aria-label="Filter schedule by date"
          />

          {tracks.length > 0 && (
            <select
              value={selectedTrackId}
              onChange={(e) => setSelectedTrackId(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-zinc-300 rounded-md text-zinc-800 max-w-[160px] truncate"
              aria-label="Filter schedule by track"
            >
              <option value="">All Tracks</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          )}

          {(selectedDate || selectedTrackId) && (
            <button
              type="button"
              onClick={() => {
                setSelectedDate('');
                setSelectedTrackId('');
              }}
              className="text-xs text-rose-600 hover:text-rose-700 font-medium"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Schedule Content */}
      {isLoading ? (
        <div className="py-12 text-center text-zinc-500" data-testid="schedule-loading">
          <div className="inline-block w-6 h-6 border-2 border-[#0b192c] border-t-transparent rounded-full animate-spin mb-2" />
          <p>Loading conference schedule...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-rose-50 border border-rose-200 rounded-lg text-center" data-testid="schedule-error">
          <p className="text-sm font-semibold text-rose-800">Failed to load schedule</p>
          <p className="text-xs text-rose-600 mt-1">{error.message}</p>
        </div>
      ) : !data || data.groups.length === 0 ? (
        <div className="py-12 text-center text-zinc-500 border border-dashed border-zinc-300 rounded-lg" data-testid="schedule-empty">
          <p className="font-medium">No scheduled or published sessions found</p>
          <p className="text-xs mt-1">Sessions must be marked as Scheduled or Published to appear on the programme schedule.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {data.groups.map((group) => (
            <div key={group.label} className="border border-zinc-200 rounded-lg overflow-hidden bg-white shadow-sm">
              <div className="px-4 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0b192c]" />
                  {group.label}
                </h3>
                <span className="text-xs font-medium text-zinc-500">{group.sessions.length} sessions</span>
              </div>

              <div className="divide-y divide-zinc-200">
                {group.sessions.map((session) => (
                  <div key={session.id} className="p-4 hover:bg-zinc-50/50 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/dashboard/programme/${session.id}`}
                          className="font-semibold text-zinc-900 hover:text-[#0b192c] transition-colors"
                        >
                          {session.title}
                        </Link>
                        <SessionTypeBadge sessionType={session.sessionType} />
                        <SessionStatusBadge status={session.status} />
                      </div>

                      {session.shortDescription && (
                        <p className="text-xs text-zinc-600 line-clamp-1">{session.shortDescription}</p>
                      )}

                      <div className="flex items-center gap-4 text-xs text-zinc-500 flex-wrap pt-1">
                        {session.startTime && (
                          <span className="flex items-center gap-1 font-medium text-zinc-700">
                            <Clock className="w-3.5 h-3.5 text-zinc-400" />
                            {formatTimeInTimeZone(session.startTime, session.timezone)}
                            {session.endTime && ` - ${formatTimeInTimeZone(session.endTime, session.timezone)}`}
                          </span>
                        )}

                        {session.room && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                            {session.room.name} ({session.room.roomCode})
                          </span>
                        )}

                        {session.track && (
                          <span className="flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5 text-zinc-400" />
                            {session.track.name}
                          </span>
                        )}
                      </div>
                    </div>

                    {session.speakers.length > 0 && (
                      <div className="md:text-right flex-shrink-0">
                        <span className="text-xs font-medium text-zinc-500 flex items-center md:justify-end gap-1 mb-1">
                          <Users className="w-3.5 h-3.5 text-zinc-400" />
                          Speakers
                        </span>
                        <div className="flex flex-col gap-0.5 md:items-end">
                          {session.speakers.map((sp) => (
                            <span key={sp.id} className="text-xs font-medium text-zinc-800">
                              {sp.name} {sp.isModerator && <span className="text-amber-600 font-bold text-[10px]">(Mod)</span>}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

