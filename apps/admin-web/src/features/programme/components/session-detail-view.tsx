'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, CalendarClock, Clock, Edit2, History, Layers, MapPin, UserPlus, Users } from 'lucide-react';
import type { ProgrammeTrack, SessionDetail, Venue } from '../api/programme-types';
import { PublishJobBadge, SessionStatusBadge, SessionTypeBadge, SpeakerRoleBadge } from './session-status-badge';
import { SessionEditDialog } from './session-edit-dialog';
import { SessionSpeakerAssignmentModal } from './session-speaker-assignment-modal';
import { SessionLifecycleActions } from './session-lifecycle-actions';
import { SchedulePublishDialog } from './schedule-publish-dialog';
import { useSessionPublishingHistoryQuery } from '../hooks/use-programme';
import { formatTimeInTimeZone } from '../utils/programme-time';

interface SessionDetailViewProps {
  editionId: string;
  session: SessionDetail;
  tracks?: ProgrammeTrack[];
  venues?: Venue[];
  canEdit?: boolean;
  canManageSpeakers?: boolean;
  canPublish?: boolean;
}

export function SessionDetailView({
  editionId,
  session,
  tracks = [],
  venues = [],
  canEdit = true,
  canManageSpeakers = true,
  canPublish = true,
}: SessionDetailViewProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isSpeakerModalOpen, setIsSpeakerModalOpen] = useState(false);
  const [isSchedulePublishOpen, setIsSchedulePublishOpen] = useState(false);
  const { data: publishingHistory = [], isLoading: isLoadingHistory } = useSessionPublishingHistoryQuery(editionId, session.id);

  return (
    <div className="space-y-6" data-testid="session-detail-view">
      {/* Header & Breadcrumb */}
      <div>
        <Link
          href="/dashboard/programme"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-800 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Programme Hub
        </Link>

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <SessionTypeBadge sessionType={session.sessionType} />
              <SessionStatusBadge status={session.status} />
              <PublishJobBadge
                publishJobStatus={session.publishJobStatus}
                scheduledPublishAt={session.scheduledPublishAt}
                timezone={session.timezone}
              />
              {session.track && (
                <span className="text-xs px-2 py-0.5 rounded bg-zinc-100 text-zinc-700 font-medium">
                  {session.track.name}
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold text-zinc-900">{session.title}</h1>
            {session.shortDescription && (
              <p className="text-sm text-zinc-600">{session.shortDescription}</p>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {canEdit && (
              <button
                type="button"
                onClick={() => setIsEditOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-300 hover:bg-zinc-50 rounded-md shadow-sm"
              >
                <Edit2 className="w-3.5 h-3.5" />
                Edit Session
              </button>
            )}
            <SessionLifecycleActions
              editionId={editionId}
              sessionId={session.id}
              currentStatus={session.status}
              publishJobStatus={session.publishJobStatus}
              canPublish={canPublish}
              onSchedulePublish={() => setIsSchedulePublishOpen(true)}
            />
          </div>
        </div>
      </div>

      {/* Schedule & Location Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-zinc-200 rounded-lg">
          <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#0b192c]" />
            Date
          </span>
          <p className="mt-1.5 text-sm font-semibold text-zinc-900">
            {session.sessionDate || 'Not yet scheduled'}
          </p>
        </div>

        <div className="p-4 bg-white border border-zinc-200 rounded-lg">
          <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#0b192c]" />
            Time Slot
          </span>
          <p className="mt-1.5 text-sm font-semibold text-zinc-900">
            {session.startTime ? (
              <>
                {formatTimeInTimeZone(session.startTime, session.timezone)}
                {session.endTime && ` - ${formatTimeInTimeZone(session.endTime, session.timezone)}`}
              </>
            ) : (
              'Pending schedule'
            )}
          </p>
          <span className="text-[11px] text-zinc-400">{session.timezone}</span>
        </div>

        <div className="p-4 bg-white border border-zinc-200 rounded-lg">
          <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#0b192c]" />
            Room / Venue
          </span>
          <p className="mt-1.5 text-sm font-semibold text-zinc-900">
            {session.room ? `${session.room.name} (${session.room.roomCode})` : 'Unassigned'}
          </p>
          {session.room?.venue && (
            <span className="text-[11px] text-zinc-400">{session.room.venue.name}</span>
          )}
        </div>

        <div className="p-4 bg-white border border-zinc-200 rounded-lg">
          <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#0b192c]" />
            Track & Order
          </span>
          <p className="mt-1.5 text-sm font-semibold text-zinc-900">
            {session.track?.name || 'General Programme'}
          </p>
          <span className="text-[11px] text-zinc-400">Display order: {session.displayOrder}</span>
        </div>
      </div>

      {/* Description */}
      {session.description && (
        <div className="p-6 bg-white border border-zinc-200 rounded-lg space-y-2">
          <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Session Abstract / Description</h3>
          <p className="text-sm text-zinc-700 whitespace-pre-line leading-relaxed">
            {session.description}
          </p>
        </div>
      )}

      {/* Assigned Speakers */}
      <div className="bg-white border border-zinc-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[#0b192c]" />
            <h3 className="text-base font-bold text-zinc-900">
              Assigned Speakers ({session.speakers.length})
            </h3>
          </div>
          {canManageSpeakers && (
            <button
              type="button"
              onClick={() => setIsSpeakerModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0b192c] hover:bg-slate-100 rounded border border-slate-300"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Manage Speakers
            </button>
          )}
        </div>

        {session.speakers.length === 0 ? (
          <div className="py-8 text-center text-zinc-500 text-xs italic border border-dashed border-zinc-200 rounded-lg">
            No speakers have been assigned to this session yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {session.speakers.map((sp) => (
              <div
                key={sp.assignmentId}
                className="p-4 border border-zinc-200 rounded-lg flex items-start gap-3 bg-zinc-50/50"
              >
                <div className="w-10 h-10 rounded-full bg-slate-100 text-[#0b192c] flex items-center justify-center font-bold text-sm flex-shrink-0">
                  {sp.speaker.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-zinc-900">{sp.speaker.name}</span>
                    <SpeakerRoleBadge role={sp.role} isModerator={sp.isModerator} />
                  </div>
                  {sp.speaker.affiliation && (
                    <p className="text-xs text-zinc-600">{sp.speaker.affiliation}</p>
                  )}
                  {sp.speaker.designation && (
                    <p className="text-[11px] text-zinc-500">{sp.speaker.designation}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Publishing History */}
      <div className="bg-white border border-zinc-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#0b192c]" />
            <h3 className="text-base font-bold text-zinc-900">Publishing History</h3>
          </div>
          {canPublish && (session.status === 'DRAFT' || session.status === 'SCHEDULED') && (
            <button
              type="button"
              onClick={() => setIsSchedulePublishOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              {session.publishJobStatus === 'PENDING' ? 'Manage Schedule' : 'Schedule Publish'}
            </button>
          )}
        </div>

        {isLoadingHistory ? (
          <p className="text-xs text-zinc-500">Loading publishing history...</p>
        ) : publishingHistory.length === 0 ? (
          <p className="text-xs text-zinc-500 italic">No publishing events recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {publishingHistory.map((entry) => (
              <div key={entry.id} className="flex items-start justify-between gap-4 border-l-2 border-zinc-200 pl-3 py-1 text-xs">
                <div>
                  <p className="font-medium text-zinc-800">{entry.action.replace('programme.session.', '').replace(/_/g, ' ')}</p>
                  {entry.actor && (
                    <p className="text-zinc-500">by {entry.actor.name} ({entry.actor.email})</p>
                  )}
                </div>
                <span className="text-zinc-400 whitespace-nowrap">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      {isEditOpen && (
        <SessionEditDialog
          editionId={editionId}
          session={session}
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          tracks={tracks}
          venues={venues}
        />
      )}

      {/* Speaker Assignment Modal */}
      {isSpeakerModalOpen && (
        <SessionSpeakerAssignmentModal
          editionId={editionId}
          session={session}
          isOpen={isSpeakerModalOpen}
          onClose={() => setIsSpeakerModalOpen(false)}
        />
      )}

      {/* Schedule Publish Dialog */}
      {isSchedulePublishOpen && (
        <SchedulePublishDialog
          editionId={editionId}
          session={session}
          onClose={() => setIsSchedulePublishOpen(false)}
        />
      )}
    </div>
  );
}

