'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { ParticipantAppShell, type ParticipantNavTab } from './ParticipantAppShell';
import { ParticipantBadge } from './ParticipantPrimitives';
import { useParticipantSession } from '../providers/participant-session-provider';

export function PlannedModuleScreen({
  title,
  description,
  icon,
  activeTab,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  activeTab?: ParticipantNavTab;
}) {
  const { activeConference } = useParticipantSession();

  return (
    <ParticipantAppShell activeTab={activeTab}>
      <div className="mx-auto max-w-2xl">
        <div className="p-card p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--p-primary-light)',
                color: 'var(--p-primary)',
              }}
            >
              {icon}
            </div>
            {activeConference && (
              <ParticipantBadge label={activeConference.editionCode} variant="primary" />
            )}
          </div>

          <h1
            className="mt-4 text-xl font-bold sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            {title}
          </h1>
          <p className="mt-2 text-sm leading-6" style={{ color: 'var(--p-text-secondary)' }}>
            {description}
          </p>

          <div
            className="mt-5 rounded-[10px] border px-4 py-3 text-xs font-medium"
            style={{
              backgroundColor: 'var(--p-surface-subtle)',
              borderColor: 'var(--p-border)',
              color: 'var(--p-text-secondary)',
            }}
          >
            This module route is ready in the PWA navigation shell and will be implemented in the
            upcoming phase.
          </div>

          <div className="mt-6">
            <Link
              href="/app"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-semibold text-white transition-colors"
              style={{ backgroundColor: 'var(--p-primary)' }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Conference Hub
            </Link>
          </div>
        </div>
      </div>
    </ParticipantAppShell>
  );
}
