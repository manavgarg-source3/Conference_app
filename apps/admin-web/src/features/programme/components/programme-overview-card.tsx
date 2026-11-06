'use client';

import { Calendar, CheckCircle2, Clock, MapPin, Layers, XCircle, FileEdit } from 'lucide-react';
import type { ProgrammeOverview } from '../api/programme-types';

interface ProgrammeOverviewCardsProps {
  overview?: ProgrammeOverview | null;
  isLoading?: boolean;
}

export function ProgrammeOverviewCards({ overview, isLoading }: ProgrammeOverviewCardsProps) {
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

  const cards = [
    { label: 'Total Sessions', count: overview.totalSessions, icon: Calendar, color: 'text-[#0b192c]', tint: 'bg-slate-100' },
    { label: 'Draft', count: overview.draftSessions, icon: FileEdit, color: 'text-zinc-600', tint: 'bg-zinc-100' },
    { label: 'Scheduled', count: overview.scheduledSessions, icon: Clock, color: 'text-amber-600', tint: 'bg-amber-50' },
    { label: 'Published', count: overview.publishedSessions, icon: CheckCircle2, color: 'text-emerald-600', tint: 'bg-emerald-50' },
    { label: 'Cancelled', count: overview.cancelledSessions, icon: XCircle, color: 'text-rose-600', tint: 'bg-rose-50' },
    { label: 'Tracks', count: overview.tracksCount, icon: Layers, color: 'text-[#0b192c]', tint: 'bg-slate-100' },
    { label: 'Venues', count: overview.venuesCount, icon: MapPin, color: 'text-indigo-600', tint: 'bg-indigo-50' },
    { label: 'Rooms', count: overview.roomsCount, icon: MapPin, color: 'text-purple-600', tint: 'bg-purple-50' },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3" data-testid="programme-overview-cards">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="group rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-500">{card.label}</span>
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${card.tint}`}>
                <Icon className={`h-4 w-4 ${card.color}`} />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">{card.count}</p>
          </div>
        );
      })}
    </div>
  );
}

