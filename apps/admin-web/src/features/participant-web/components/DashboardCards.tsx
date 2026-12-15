'use client';

import type { ReactNode } from 'react';
import { Calendar, ChevronRight, MapPin, QrCode, Ticket } from 'lucide-react';

export function getParticipantInitials(name?: string | null): string {
  if (!name || !name.trim()) return 'P';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase();
}

function formatHeroDateRange(start?: string, end?: string): string | null {
  if (!start) return null;
  try {
    const s = new Date(start);
    const e = end ? new Date(end) : s;
    const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
    const year = s.getFullYear();
    if (s.toDateString() === e.toDateString()) {
      return `${s.toLocaleDateString(undefined, opts)}, ${year}`;
    }
    return `${s.toLocaleDateString(undefined, opts)} – ${e.toLocaleDateString(undefined, opts)}, ${year}`;
  } catch {
    return start;
  }
}

export function ConferenceHeroCard({
  name,
  editionCode,
  venueName,
  venueAddress,
  startDate,
  endDate,
  status = 'ACTIVE',
  onPress,
}: {
  name: string;
  editionCode: string;
  venueName?: string | null;
  venueAddress?: string | null;
  startDate?: string;
  endDate?: string;
  status?: string;
  onPress: () => void;
}) {
  const datesFormatted = formatHeroDateRange(startDate, endDate);
  const locationText = venueAddress || venueName || 'Official Conference Campus';
  const isLive = status === 'ACTIVE';

  return (
    <button
      type="button"
      onClick={onPress}
      className="group block w-full min-w-0 max-w-full overflow-hidden rounded-[18px] border text-left transition-shadow hover:shadow-md"
      style={{
        backgroundColor: 'var(--p-surface)',
        borderColor: 'var(--p-border)',
        boxShadow: 'var(--p-shadow-card)',
      }}
      aria-label={`${name}, ${locationText}, tap to switch conference`}
    >
      {/* Banner Artwork matching ConferenceHeroCard.tsx */}
      <div className="relative h-[104px] w-full overflow-hidden sm:h-[116px]">
        <img
          src="/images/conference-banner.jpg"
          alt={`${name} banner`}
          className="h-full w-full object-cover"
        />
        <div
          className="absolute inset-x-0 top-0 flex items-center justify-between px-3 py-2.5"
          style={{ background: 'linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0) 100%)' }}
        >
          <span
            className="rounded-md px-2.5 py-1 text-[11px] font-bold tracking-wide text-white"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.78)' }}
          >
            {editionCode}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide text-white"
            style={{ backgroundColor: isLive ? '#059669' : '#d97706' }}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
            {isLive ? 'LIVE NOW' : status}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="min-w-0 px-4 py-3.5">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <h2
            className="min-w-0 flex-1 truncate text-[16px] font-bold leading-snug sm:text-[17px]"
            style={{ color: 'var(--p-text-primary)' }}
          >
            {name}
          </h2>
          <ChevronRight
            className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
            style={{ color: 'var(--p-text-muted)' }}
            aria-hidden="true"
          />
        </div>

        <div className="mt-2 space-y-1">
          <div className="flex items-center gap-2 text-xs">
            <MapPin
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: 'var(--p-error)' }}
              aria-hidden="true"
            />
            <span
              className="truncate font-semibold tracking-wide"
              style={{ color: 'var(--p-text-secondary)' }}
            >
              {locationText.toUpperCase()}
            </span>
          </div>
          {datesFormatted && (
            <div className="flex items-center gap-2 text-xs">
              <Calendar
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--p-text-muted)' }}
                aria-hidden="true"
              />
              <span className="truncate" style={{ color: 'var(--p-text-secondary)' }}>
                {datesFormatted}
              </span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}

export function ParticipantIdentityCard({
  name,
  registrationId,
  roleName = 'Participant',
  onPressBadge,
}: {
  name: string;
  registrationId: string;
  roleName?: string;
  onPressBadge: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPressBadge}
      className="group block w-full min-w-0 max-w-full overflow-hidden rounded-[18px] border px-4 pb-3.5 pt-4 text-left transition-shadow hover:shadow-md"
      style={{
        backgroundColor: 'var(--p-surface)',
        borderColor: 'var(--p-border)',
        boxShadow: 'var(--p-shadow-card)',
      }}
      aria-label={`Participant ${name}, Registration ID ${registrationId}, view digital pass`}
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold"
          style={{
            backgroundColor: 'var(--p-primary-light)',
            color: 'var(--p-primary)',
          }}
        >
          {getParticipantInitials(name)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="truncate text-[15px] font-bold"
              style={{ color: 'var(--p-text-primary)' }}
            >
              {name}
            </span>
            <span
              className="rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wider"
              style={{
                backgroundColor: 'var(--p-primary-light)',
                color: 'var(--p-primary)',
              }}
            >
              {roleName.toUpperCase()}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-xs">
            <span className="font-semibold tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
              REG ID
            </span>
            <span className="truncate font-semibold" style={{ color: 'var(--p-text-secondary)' }}>
              {registrationId}
            </span>
          </div>
        </div>
      </div>

      <div className="my-3 border-t" style={{ borderColor: 'var(--p-border)' }} />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
            style={{ backgroundColor: 'var(--p-success-light)', color: 'var(--p-success-text)' }}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[13px] font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Digital pass
            </p>
            <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
              Ready for event check-in
            </p>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-0.5 text-xs font-bold"
          style={{ color: 'var(--p-primary)' }}
        >
          View pass
          <ChevronRight
            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </button>
  );
}

export function QuickPassBanner({ onPress }: { onPress: () => void }) {
  return (
    <button
      type="button"
      onClick={onPress}
      className="flex w-full min-w-0 max-w-full items-center gap-3 overflow-hidden rounded-[12px] px-3.5 py-2.5 text-left text-white transition-opacity hover:opacity-95"
      style={{
        backgroundColor: '#059669',
        boxShadow: '0 2px 8px rgba(5, 150, 105, 0.2)',
      }}
      aria-label="Digital Pass is Ready. Tap to present at venue checkpoint"
    >
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.2)' }}
      >
        <Ticket className="h-4 w-4 text-white" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold leading-tight text-white">
          Digital Pass is Ready
        </p>
        <p className="mt-0.5 truncate text-[11px] text-white/85">
          Tap to present at venue checkpoint
        </p>
      </div>

      <span
        className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
        style={{ backgroundColor: 'rgba(255, 255, 255, 0.22)' }}
      >
        Show QR
        <ChevronRight className="h-3 w-3" aria-hidden="true" />
      </span>
    </button>
  );
}

export type HubModuleItem = {
  id: string;
  title: string;
  icon: ReactNode;
  iconTintBg: string;
  badge?: string | number | null;
  badgeVariant?: 'primary' | 'success' | 'warning' | 'error' | 'neutral';
  onPress: () => void;
  accessibilityLabel: string;
};

export function ModuleGrid({ items }: { items: HubModuleItem[] }) {
  return (
    <section aria-label="Conference Hub" className="min-w-0 w-full">
      <h3
        className="mb-2.5 pl-0.5 text-[11px] font-extrabold uppercase tracking-[0.08em]"
        style={{ color: 'var(--p-text-muted)' }}
      >
        CONFERENCE HUB
      </h3>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onPress}
            aria-label={item.accessibilityLabel}
            className="relative flex min-h-[104px] flex-col items-center justify-center rounded-[14px] border px-2 py-3 text-center transition-all hover:border-[var(--p-border-focus)] sm:min-h-[120px] sm:px-3"
            style={{
              backgroundColor: 'var(--p-surface)',
              borderColor: 'var(--p-border)',
              boxShadow: 'var(--p-shadow-card)',
            }}
          >
            {item.badge !== undefined && item.badge !== null && (
              <span
                className="absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
                style={{
                  backgroundColor:
                    item.badgeVariant === 'error'
                      ? 'var(--p-error)'
                      : item.badgeVariant === 'success'
                        ? 'var(--p-success)'
                        : item.badgeVariant === 'warning'
                          ? 'var(--p-warning)'
                          : 'var(--p-primary)',
                }}
              >
                {item.badge}
              </span>
            )}

            <div
              className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl sm:h-12 sm:w-12"
              style={{ backgroundColor: item.iconTintBg }}
            >
              {item.icon}
            </div>

            <span
              className="line-clamp-2 text-[12px] font-semibold leading-[16px] sm:text-[13px]"
              style={{ color: 'var(--p-text-primary)' }}
            >
              {item.title}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
