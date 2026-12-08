'use client';

import { useState } from 'react';
import { Calendar, CalendarDays, Clock, Layers, MapPin, Plus, ShieldAlert } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { Card } from '@/components/ui/card';
import type { SessionFilters, SessionRecord } from '@/features/programme/api/programme-types';
import { ProgrammeOverviewCards } from '@/features/programme/components/programme-overview-card';
import { SchedulePublishDialog } from '@/features/programme/components/schedule-publish-dialog';
import { ScheduleView } from '@/features/programme/components/schedule-view';
import { SessionCreateDialog } from '@/features/programme/components/session-create-dialog';
import { SessionEditDialog } from '@/features/programme/components/session-edit-dialog';
import { SessionFiltersBar } from '@/features/programme/components/session-filters';
import { SessionPagination } from '@/features/programme/components/session-pagination';
import { SessionSearch } from '@/features/programme/components/session-search';
import { SessionTable } from '@/features/programme/components/session-table';
import { SetDelayDialog } from '@/features/programme/components/set-delay-dialog';
import { TrackManagementView } from '@/features/programme/components/track-management-view';
import { VenueManagementView } from '@/features/programme/components/venue-management-view';
import {
  useProgrammeOverviewQuery,
  useSessionsQuery,
  useTracksQuery,
  useVenuesQuery,
} from '@/features/programme/hooks/use-programme';

export default function ProgrammeHubPage() {
  const { activeConference, hasPermission } = useSession();

  const canRead =
    hasPermission('programme.read') || hasPermission('agenda.read') || hasPermission('programme.manage');
  const canCreate = hasPermission('programme.session.create') || hasPermission('programme.manage');
  const canSchedule = hasPermission('programme.session.publish') || hasPermission('programme.manage');
  const canEdit = hasPermission('programme.session.update') || hasPermission('programme.manage');
  const canManageTracks = hasPermission('programme.track.manage') || hasPermission('programme.manage');
  const canManageVenues = hasPermission('programme.venue.manage') || hasPermission('programme.manage');

  const [activeTab, setActiveTab] = useState<'sessions' | 'schedule' | 'tracks' | 'venues'>('sessions');
  const [filters, setFilters] = useState<SessionFilters>({ page: 1, limit: 20 });
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDelayOpen, setIsDelayOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<SessionRecord | null>(null);
  const [schedulingSession, setSchedulingSession] = useState<SessionRecord | null>(null);

  const { data: overview, isLoading: isLoadingOverview } = useProgrammeOverviewQuery(activeConference?.id);
  const { data: tracks = [] } = useTracksQuery(activeConference?.id);
  const { data: venues = [] } = useVenuesQuery(activeConference?.id);
  const { data: sessionsData, isLoading: isLoadingSessions, error: sessionsError } = useSessionsQuery(
    activeConference?.id,
    filters,
  );

  if (!canRead) {
    return (
      <div className="p-8 text-center" data-testid="programme-unauthorized">
        <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-zinc-900">Access Restricted</h2>
        <p className="text-sm text-zinc-600 mt-1">
          You lack permission to access Programme & Schedule Management.
        </p>
      </div>
    );
  }

  const allRooms = venues.flatMap((v) => v.rooms);

  return (
    <div className="page-stack" data-testid="programme-hub-page">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">WORKSPACE{activeConference ? <> &middot; {activeConference.editionCode}</> : null}</p>
          <h1>Programme &amp; Schedule</h1>
          <p className="muted" style={{ marginTop: '4px' }}>
            {activeConference ? (
              <>Manage sessions, tracks, venues and speaker assignments for <strong>{activeConference.name}</strong>.</>
            ) : (
              'Manage sessions, tracks, venues and speaker assignments.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canEdit && (
            <button
              type="button"
              onClick={() => setIsDelayOpen(true)}
              className="button button--secondary"
              disabled={!overview?.timezone}
            >
              <Clock className="h-4 w-4" />
              Set Delay
            </button>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="button button--primary"
              disabled={!overview?.timezone}
              title={!overview?.timezone ? 'Loading conference timezone' : undefined}
            >
              <Plus className="h-4 w-4" />
              Add Session
            </button>
          )}
        </div>
      </header>

      {/* Metrics Overview */}
      <ProgrammeOverviewCards
        overview={overview}
        isLoading={isLoadingOverview}
        onFilterStatus={(status, publishJobStatus) => {
          setActiveTab('sessions');
          setFilters((prev) => ({ ...prev, status, publishJobStatus, page: 1 }));
        }}
      />

      {/* Navigation Tabs */}
      <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto border-b border-zinc-200 bg-white px-3">
        <nav className="flex min-w-max gap-5" aria-label="Programme sections">
          <button
            type="button"
            onClick={() => setActiveTab('sessions')}
            className={`flex items-center gap-2 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'sessions'
                ? 'border-b-2 border-[#0b192c] text-[#0b192c]'
                : 'border-b-2 border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-800'
            }`}
          >
            <Calendar className="h-4 w-4" />
            Sessions Directory
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`flex items-center gap-2 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'schedule'
                ? 'border-b-2 border-[#0b192c] text-[#0b192c]'
                : 'border-b-2 border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-800'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            Schedule View
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('tracks')}
            className={`flex items-center gap-2 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'tracks'
                ? 'border-b-2 border-[#0b192c] text-[#0b192c]'
                : 'border-b-2 border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-800'
            }`}
          >
            <Layers className="h-4 w-4" />
            Tracks
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('venues')}
            className={`flex items-center gap-2 py-3 text-sm font-semibold transition-colors ${
              activeTab === 'venues'
                ? 'border-b-2 border-[#0b192c] text-[#0b192c]'
                : 'border-b-2 border-transparent text-zinc-500 hover:border-zinc-300 hover:text-zinc-800'
            }`}
          >
            <MapPin className="h-4 w-4" />
            Venues & Rooms
          </button>
        </nav>
      </div>
      </Card>

      {/* Tab Panels */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900">Sessions directory</h2>
              <p className="mt-0.5 text-sm text-zinc-500">Search and refine the sessions in this programme.</p>
            </div>
            {sessionsData && <span className="shrink-0 rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">{sessionsData.pagination.total} total</span>}
          </div>
          <Card className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between">
            <SessionSearch
              value={filters.q}
              onChange={(q) => setFilters((prev) => ({ ...prev, q, page: 1 }))}
            />
            <SessionFiltersBar
              filters={filters}
              onChange={(updated) => setFilters((prev) => ({ ...prev, ...updated }))}
              tracks={tracks}
              venues={venues}
              rooms={allRooms}
              onReset={() => setFilters({ page: 1, limit: filters.limit ?? 20 })}
            />
          </Card>

          <SessionTable
            sessions={sessionsData?.sessions || []}
            isLoading={isLoadingSessions}
            error={sessionsError}
            onEdit={(session) => setEditingSession(session)}
            onSchedulePublish={(session) => setSchedulingSession(session)}
            canEdit={canEdit}
            canPublish={canSchedule}
          />

          {sessionsData && (
            <SessionPagination
              page={sessionsData.pagination.page}
              totalPages={sessionsData.pagination.totalPages}
              total={sessionsData.pagination.total}
              limit={sessionsData.pagination.limit}
              onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
              onLimitChange={(limit) => setFilters((prev) => ({ ...prev, limit, page: 1 }))}
            />
          )}
        </div>
      )}

      {activeTab === 'schedule' && activeConference?.id && (
        <ScheduleView editionId={activeConference.id} tracks={tracks} />
      )}

      {activeTab === 'tracks' && activeConference?.id && (
        <TrackManagementView editionId={activeConference.id} canManage={canManageTracks} />
      )}

      {activeTab === 'venues' && activeConference?.id && (
        <VenueManagementView editionId={activeConference.id} />
      )}

      {/* Create Session Dialog */}
      {isCreateOpen && activeConference?.id && overview?.timezone && (
        <SessionCreateDialog
          editionId={activeConference.id}
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          tracks={tracks}
          venues={venues}
          timezone={overview.timezone}
          canSchedule={canSchedule}
        />
      )}

      {/* Edit Session Dialog */}
      {editingSession && activeConference?.id && (
        <SessionEditDialog
          editionId={activeConference.id}
          session={editingSession}
          isOpen={Boolean(editingSession)}
          onClose={() => setEditingSession(null)}
          tracks={tracks}
          venues={venues}
        />
      )}

      {/* Schedule Publish Dialog */}
      {schedulingSession && activeConference?.id && (
        <SchedulePublishDialog
          editionId={activeConference.id}
          session={schedulingSession}
          onClose={() => setSchedulingSession(null)}
        />
      )}

      {/* Set Delay Dialog */}
      {isDelayOpen && activeConference?.id && (
        <SetDelayDialog
          editionId={activeConference.id}
          isOpen={isDelayOpen}
          onClose={() => setIsDelayOpen(false)}
          sessions={sessionsData?.sessions ?? []}
        />
      )}
    </div>
  );
}

