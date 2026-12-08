'use client';

import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileEdit,
  Layers,
  MapPin,
  XCircle,
} from 'lucide-react';
import type { ProgrammeOverview, PublishJobStatus, SessionStatus } from '../api/programme-types';
import { formatTimeInTimeZone } from '../utils/programme-time';

interface ProgrammeOverviewCardsProps {
  overview?: ProgrammeOverview | null;
  isLoading?: boolean;
  onFilterStatus?: (status: SessionStatus | undefined, publishJobStatus?: PublishJobStatus) => void;
}

export function ProgrammeOverviewCards({ overview, isLoading, onFilterStatus }: ProgrammeOverviewCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3" data-testid="programme-overview-loading">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-20 bg-zinc-100 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (!overview) return null;

  const scheduledPublishCount = overview.scheduledPublishCount ?? 0;
  const failedPublishCount = overview.failedPublishCount ?? 0;
  const needsAttentionCount = overview.needsAttentionCount ?? 0;

  const cards: Array<{
    label: string;
    count: number;
    icon: typeof Calendar;
    color: string;
    tint: string;
    onClick?: () => void;
    highlight?: string;
  }> = [
    {
      label: 'Total Sessions',
      count: overview.totalSessions,
      icon: Calendar,
      color: 'text-[#0b192c]',
      tint: 'bg-slate-100',
      onClick: onFilterStatus ? () => onFilterStatus(undefined, undefined) : undefined,
    },
    {
      label: 'Published',
      count: overview.publishedSessions,
      icon: CheckCircle2,
      color: 'text-emerald-600',
      tint: 'bg-emerald-50',
      onClick: onFilterStatus ? () => onFilterStatus('PUBLISHED', undefined) : undefined,
    },
    {
      label: 'Scheduled Publish',
      count: scheduledPublishCount,
      icon: CalendarClock,
      color: 'text-indigo-600',
      tint: 'bg-indigo-50',
      onClick: onFilterStatus ? () => onFilterStatus(undefined, 'PENDING') : undefined,
      highlight: scheduledPublishCount > 0 ? 'ring-1 ring-indigo-200' : undefined,
    },
    {
      label: 'Draft',
      count: overview.draftSessions,
      icon: FileEdit,
      color: 'text-zinc-600',
      tint: 'bg-zinc-100',
      onClick: onFilterStatus ? () => onFilterStatus('DRAFT', undefined) : undefined,
    },
    {
      label: 'Agenda Slotted',
      count: overview.scheduledSessions,
      icon: Clock,
      color: 'text-amber-600',
      tint: 'bg-amber-50',
      onClick: onFilterStatus ? () => onFilterStatus('SCHEDULED', undefined) : undefined,
    },
    {
      label: 'Needs Attention',
      count: needsAttentionCount,
      icon: AlertTriangle,
      color: failedPublishCount > 0 ? 'text-rose-600' : 'text-amber-600',
      tint: failedPublishCount > 0 ? 'bg-rose-50' : 'bg-amber-50',
      onClick: onFilterStatus && failedPublishCount > 0 ? () => onFilterStatus(undefined, 'FAILED') : undefined,
      highlight: failedPublishCount > 0 ? 'ring-1 ring-rose-300' : undefined,
    },
    {
      label: 'Tracks',
      count: overview.tracksCount,
      icon: Layers,
      color: 'text-[#0b192c]',
      tint: 'bg-slate-100',
    },
    {
      label: 'Venues & Rooms',
      count: overview.roomsCount,
      icon: MapPin,
      color: 'text-purple-600',
      tint: 'bg-purple-50',
    },
  ];

  const byTrack = overview.byTrack ?? [];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3" data-testid="programme-overview-cards">
        {cards.map((card) => {
          const Icon = card.icon;
          const Tag = card.onClick ? 'button' : 'div';
          return (
            <Tag
              key={card.label}
              type={card.onClick ? 'button' : undefined}
              onClick={card.onClick}
              className={`text-left group rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition ${
                card.onClick ? 'hover:-translate-y-0.5 hover:shadow-md cursor-pointer' : ''
              } ${card.highlight ?? ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-500">{card.label}</span>
                <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${card.tint}`}>
                  <Icon className={`h-4 w-4 ${card.color}`} />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">{card.count}</p>
            </Tag>
          );
        })}
      </div>

      {(overview.nextScheduledPublish || byTrack.length > 0 || overview.cancelledSessions > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {overview.nextScheduledPublish ? (
            <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 to-white p-4 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                <CalendarClock className="h-4 w-4" />
                Next Auto-Publish
              </div>
              <p className="mt-2 text-sm font-semibold text-zinc-900 truncate">
                {overview.nextScheduledPublish.title}
              </p>
              <p className="mt-1 text-xs text-zinc-600">
                Scheduled for{' '}
                <span className="font-medium text-zinc-900">
                  {new Date(overview.nextScheduledPublish.scheduledPublishAt).toLocaleDateString(undefined, {
                    timeZone: overview.nextScheduledPublish.timezone,
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  at{' '}
                  {formatTimeInTimeZone(
                    overview.nextScheduledPublish.scheduledPublishAt,
                    overview.nextScheduledPublish.timezone,
                  )}
                </span>{' '}
                ({overview.nextScheduledPublish.timezone})
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-zinc-500">
                <span>Publishing Status</span>
                <XCircle className="h-4 w-4 text-zinc-400" />
              </div>
              <div className="mt-2">
                <p className="text-sm font-medium text-zinc-800">No upcoming scheduled publications</p>
                <p className="mt-0.5 text-xs text-zinc-500">
                  {overview.publishedSessions} of {overview.totalSessions} sessions live ({overview.cancelledSessions} cancelled)
                </p>
              </div>
            </div>
          )}

          {byTrack.length > 0 && (
            <div className="lg:col-span-2 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Track Distribution & Publication Progress
                </h3>
                <span className="text-xs text-zinc-400">{overview.venuesCount} venues</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                {byTrack.slice(0, 6).map((track) => {
                  const pct = track.total > 0 ? Math.round((track.published / track.total) * 100) : 0;
                  return (
                    <div key={track.trackId ?? 'unassigned'} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-700 truncate max-w-[180px]">{track.trackName}</span>
                        <span className="text-zinc-500 tabular-nums">
                          {track.published}/{track.total} live
                          {track.scheduledPublish > 0 ? ` · ${track.scheduledPublish} queued` : ''}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
