'use client';

import { Users, Smartphone, UserX, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { AudiencePreviewResult } from '../api/notification-types';

interface AudiencePreviewPanelProps {
  preview: AudiencePreviewResult | null;
  isLoading: boolean;
  error?: string | null;
}

export function AudiencePreviewPanel({ preview, isLoading, error }: AudiencePreviewPanelProps) {
  if (isLoading) {
    return (
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center">
        <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        <p className="mt-2 text-sm text-zinc-600 font-medium">Resolving target audience authoritatively...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-800">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
        <div className="text-sm">
          <p className="font-semibold">Unable to resolve audience</p>
          <p className="mt-0.5 text-rose-700">{error}</p>
        </div>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-zinc-500">
        <Users className="mx-auto h-8 w-8 text-zinc-400" />
        <p className="mt-2 text-sm font-medium">Configure criteria to preview audience calculation</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
        <h4 className="text-sm font-bold uppercase tracking-wider text-zinc-700">Authoritative Audience Preview</h4>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5" /> Backend Authoritative
        </span>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-zinc-900">{preview.estimatedEligible}</div>
            <div className="text-xs font-medium text-zinc-500">Eligible Recipients</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-emerald-100 bg-emerald-50/60 p-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-zinc-900">{preview.estimatedActiveDevices}</div>
            <div className="text-xs font-medium text-zinc-500">Active Devices Reachable</div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-amber-100 bg-amber-50/60 p-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-600 text-white shadow-sm">
            <UserX className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xl font-extrabold text-zinc-900">{preview.estimatedExcluded}</div>
            <div className="text-xs font-medium text-zinc-500">Filtered & Excluded</div>
          </div>
        </div>
      </div>

      {/* Exclusions Breakdown */}
      {preview.estimatedExcluded > 0 && (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
          <span className="font-semibold text-zinc-800">Filter breakdown:</span>{' '}
          {preview.exclusionBreakdown.optedOut > 0 && (
            <span className="mr-3">Preference Opt-Out: {preview.exclusionBreakdown.optedOut}</span>
          )}
          {preview.exclusionBreakdown.inactiveMembership > 0 && (
            <span className="mr-3">Inactive Status: {preview.exclusionBreakdown.inactiveMembership}</span>
          )}
          {preview.exclusionBreakdown.manuallyExcluded > 0 && (
            <span>Manual Exclusions: {preview.exclusionBreakdown.manuallyExcluded}</span>
          )}
        </div>
      )}

      {/* Sample Recipients */}
      {preview.sampleRecipients.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-2">
            Sample Recipients (Protected Masked View)
          </div>
          <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white overflow-hidden max-h-48 overflow-y-auto">
            {preview.sampleRecipients.map((rec) => (
              <div key={rec.membershipId} className="flex items-center justify-between px-3.5 py-2 text-xs">
                <div>
                  <span className="font-semibold text-zinc-900">{rec.name}</span>{' '}
                  <span className="text-zinc-500">({rec.email})</span>
                  {rec.category && (
                    <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                      {rec.category}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-zinc-500 font-mono text-[11px]">{rec.registrationId}</span>
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                    {rec.activeDeviceCount} {rec.activeDeviceCount === 1 ? 'device' : 'devices'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
