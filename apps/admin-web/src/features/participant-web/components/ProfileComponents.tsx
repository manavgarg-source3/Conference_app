'use client';

import { useEffect, useState } from 'react';
import { getParticipantInitials } from './DashboardCards';
import { sanitizeExternalHttpUrl } from '../utils/safe-links';

export function sanitizeAvatarUrl(avatarUrl: string | null | undefined): string | null {
  if (!avatarUrl || typeof avatarUrl !== 'string') return null;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return null;
  if (/^\/api\/v1\/profile-photos\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(trimmed)) {
    return trimmed;
  }
  const external = sanitizeExternalHttpUrl(trimmed);
  if (external && external.startsWith('https://')) {
    return external;
  }
  return null;
}

export function ProfileAvatar({
  name,
  avatarUrl,
  size = 'lg',
}: {
  name: string | null | undefined;
  avatarUrl?: string | null;
  size?: 'md' | 'lg' | 'xl';
}) {
  const safeSrc = sanitizeAvatarUrl(avatarUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [safeSrc]);

  const sizeClass =
    size === 'xl'
      ? 'h-20 w-20 text-2xl'
      : size === 'lg'
        ? 'h-16 w-16 text-xl'
        : 'h-12 w-12 text-base';

  if (safeSrc && !imgFailed) {
    return (
      <img
        src={safeSrc}
        alt={`${name || 'Participant'} profile photo`}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border object-cover`}
        style={{ borderColor: 'var(--p-border)' }}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full font-bold`}
      style={{
        backgroundColor: 'var(--p-primary-light)',
        color: 'var(--p-primary)',
      }}
      aria-label={`${name || 'Participant'} avatar initials`}
    >
      {getParticipantInitials(name)}
    </div>
  );
}

export function ProfileCompletionCard({ percentage }: { percentage: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));

  return (
    <section className="p-card space-y-2 p-4" aria-label="Profile completion">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-bold" style={{ color: 'var(--p-text-primary)' }}>
          Profile Completion
        </span>
        <span className="font-bold" style={{ color: 'var(--p-primary)' }}>
          {clamped}%
        </span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--p-surface-subtle)' }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full transition-[width] duration-200"
          style={{
            width: `${clamped}%`,
            backgroundColor: clamped === 100 ? 'var(--p-success)' : 'var(--p-primary)',
          }}
        />
      </div>
      <p className="text-[11px]" style={{ color: 'var(--p-text-secondary)' }}>
        {clamped === 100
          ? 'Your participant profile is complete.'
          : 'Add your photo, phone number, affiliation, designation, and country to reach 100%.'}
      </p>
    </section>
  );
}

export function PreferenceSwitchRow({
  id,
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (nextValue: boolean) => void;
}) {
  return (
    <div
      className="flex items-center justify-between gap-4 border-t py-3 first:border-t-0 first:pt-0 last:pb-0"
      style={{ borderColor: 'var(--p-border)' }}
    >
      <div className="min-w-0 flex-1">
        <label
          htmlFor={id}
          className="block cursor-pointer text-sm font-semibold"
          style={{ color: 'var(--p-text-primary)' }}
        >
          {label}
        </label>
        <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
          {description}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-55"
        style={{
          backgroundColor: checked ? 'var(--p-primary)' : 'var(--p-surface-subtle)',
          borderColor: checked ? 'var(--p-primary)' : 'var(--p-border)',
        }}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

export function ProfilePageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading participant profile">
      <div className="p-card flex items-center gap-4 animate-pulse p-5">
        <div className="h-16 w-16 shrink-0 rounded-full bg-[var(--p-border)]" />
        <div className="flex-1 space-y-2">
          <div className="h-5 w-44 rounded bg-[var(--p-border)]" />
          <div className="h-3.5 w-56 rounded bg-[var(--p-border)]" />
        </div>
      </div>
      <div className="p-card animate-pulse space-y-3 p-5">
        <div className="h-4 w-36 rounded bg-[var(--p-border)]" />
        <div className="h-24 w-full rounded bg-[var(--p-border)]" />
      </div>
    </div>
  );
}
