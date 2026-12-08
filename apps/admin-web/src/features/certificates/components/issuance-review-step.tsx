'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSearch,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type {
  DiscoveredRecipientRecord,
  SelectionSnapshotResult,
} from '../api/certificate-types';

interface IssuanceReviewStepProps {
  snapshot: SelectionSnapshotResult;
  canReissuePermission: boolean;
  isSubmitting: boolean;
  onPreviewRecipient: (recipient: DiscoveredRecipientRecord) => void;
  onConfirmIssue: (options: {
    allowReissueForDuplicates: boolean;
    reissueReason: string | null;
    enableInAppAvailability: boolean;
    enablePushNotification: boolean;
    enableEmailDelivery: boolean;
  }) => void;
  onBack: () => void;
}

export function IssuanceReviewStep({
  snapshot,
  canReissuePermission,
  isSubmitting,
  onPreviewRecipient,
  onConfirmIssue,
  onBack,
}: IssuanceReviewStepProps) {
  const [allowReissue, setAllowReissue] = useState(false);
  const [reissueReason, setReissueReason] = useState('');
  const [enableInAppAvailability, setEnableInAppAvailability] = useState(true);
  const [enablePushNotification, setEnablePushNotification] = useState(true);
  const [enableEmailDelivery, setEnableEmailDelivery] = useState(true);

  const { summary, certificateType, template, previewSample } = snapshot;

  const canUseReissue =
    canReissuePermission &&
    certificateType.allowReissue &&
    summary.reissuableDuplicateCount > 0;

  const expectedPdfCount =
    summary.readyCount + (allowReissue ? summary.reissuableDuplicateCount : 0);

  const reissueNeedsReason = allowReissue && reissueReason.trim().length < 3;

  return (
    <div className="space-y-6" data-testid="issuance-review-step">
      {/* Configuration Summary */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
              Preflight Verification & Server Snapshot
            </p>
            <h2 className="mt-1 text-lg font-bold text-zinc-900">
              {certificateType.name} — {template.title} (v{template.versionNumber})
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Snapshot ID: <span className="font-mono">{snapshot.snapshotId}</span> • Expires{' '}
              {new Date(snapshot.expiresAt).toLocaleTimeString()}
            </p>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-right">
            <div className="text-[11px] font-medium uppercase text-indigo-700">
              Expected PDFs to Generate
            </div>
            <div className="text-2xl font-bold text-indigo-900">{expectedPdfCount}</div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-[11px] font-medium text-zinc-500">Total Selected</div>
            <div className="mt-1 text-xl font-bold text-zinc-900">{summary.totalSelected}</div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <div className="text-[11px] font-medium text-emerald-700">Ready (New)</div>
            <div className="mt-1 text-xl font-bold text-emerald-900">{summary.readyCount}</div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
            <div className="text-[11px] font-medium text-rose-700">Ineligible (Skip)</div>
            <div className="mt-1 text-xl font-bold text-rose-900">{summary.ineligibleCount}</div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
            <div className="text-[11px] font-medium text-amber-700">Needs Review (Skip)</div>
            <div className="mt-1 text-xl font-bold text-amber-900">{summary.needsReviewCount}</div>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
            <div className="text-[11px] font-medium text-indigo-700">Already Issued</div>
            <div className="mt-1 text-xl font-bold text-indigo-900">{summary.duplicateCount}</div>
          </div>
          <div className="rounded-xl border border-orange-200 bg-orange-50 p-3">
            <div className="text-[11px] font-medium text-orange-700">Missing Data</div>
            <div className="mt-1 text-xl font-bold text-orange-900">{summary.missingDataCount}</div>
          </div>
        </div>
      </div>

      {/* Delivery Channels & Preflight Capabilities */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">
            Delivery Channel Preferences & Recipient Reachability
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Delivery channels run independently. If Push or Email fails, issued certificates remain accessible via in-app availability.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-zinc-500">Registered App Accounts</div>
            <div className="mt-1 text-lg font-bold text-zinc-900">
              {summary.appAccountCount ?? summary.totalSelected}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-zinc-500">Active Push Devices</div>
            <div className="mt-1 text-lg font-bold text-zinc-900">
              {summary.activePushDeviceCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-zinc-500">Email Addresses Present</div>
            <div className="mt-1 text-lg font-bold text-zinc-900">
              {summary.verifiedEmailCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-zinc-500">No Delivery Channel</div>
            <div className="mt-1 text-lg font-bold text-zinc-900">
              {summary.noDeliveryChannelCount ?? 0}
            </div>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3 pt-1 text-xs">
          <label className="flex items-start gap-2.5 rounded-xl border border-zinc-200 p-3 cursor-pointer hover:bg-zinc-50">
            <input
              type="checkbox"
              checked={enableInAppAvailability}
              onChange={(e) => setEnableInAppAvailability(e.target.checked)}
              className="mt-0.5 rounded border-zinc-300 text-indigo-600"
            />
            <div>
              <div className="font-semibold text-zinc-900">In-App Account Availability</div>
              <div className="text-zinc-500">Make certificates accessible in Participant Mobile & web account immediately on PDF persistence.</div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-zinc-200 p-3 cursor-pointer hover:bg-zinc-50">
            <input
              type="checkbox"
              checked={enablePushNotification}
              onChange={(e) => setEnablePushNotification(e.target.checked)}
              className="mt-0.5 rounded border-zinc-300 text-indigo-600"
            />
            <div>
              <div className="font-semibold text-zinc-900">FCM Push Notification</div>
              <div className="text-zinc-500">Dispatch notification via NotificationOutbox & FCM to active devices.</div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-xl border border-zinc-200 p-3 cursor-pointer hover:bg-zinc-50">
            <input
              type="checkbox"
              checked={enableEmailDelivery}
              onChange={(e) => setEnableEmailDelivery(e.target.checked)}
              className="mt-0.5 rounded border-zinc-300 text-indigo-600"
            />
            <div>
              <div className="font-semibold text-zinc-900">Email a Certificate Copy</div>
              <div className="text-zinc-500">Submit PDF email using edition Certificate Settings template & verification link.</div>
            </div>
          </label>
        </div>

        {!enableInAppAvailability && !enablePushNotification && !enableEmailDelivery ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            All delivery channels are unchecked. Certificates will still be issued and stored for admin download only, with channel states recorded as <code>NOT_REQUESTED</code>.
          </div>
        ) : null}
      </div>

      {/* Explicit Reissue Controls */}
      {summary.duplicateCount > 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <RotateCcw className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-amber-900">
                {summary.duplicateCount} recipient{summary.duplicateCount === 1 ? ' already has' : 's already have'} an active certificate
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                By default, already-issued recipients are safely skipped as duplicates.
                {!certificateType.allowReissue
                  ? ' This certificate type does not allow reissue.'
                  : !canReissuePermission
                    ? ' You need the certificate.reissue permission to supersede existing certificates.'
                    : ''}
              </p>
            </div>
          </div>

          {canUseReissue ? (
            <div className="pl-7 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowReissue}
                  onChange={(e) => setAllowReissue(e.target.checked)}
                  className="rounded border-amber-400 text-indigo-600"
                />
                Reissue {summary.reissuableDuplicateCount} eligible duplicate
                {summary.reissuableDuplicateCount === 1 ? '' : 's'} (supersedes prior active certificate)
              </label>

              {allowReissue ? (
                <div>
                  <input
                    type="text"
                    value={reissueReason}
                    onChange={(e) => setReissueReason(e.target.value)}
                    placeholder="Required audit reason for reissue (e.g., Updated participant name spelling)..."
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none"
                  />
                  {reissueNeedsReason ? (
                    <p className="mt-1 text-[11px] text-rose-700">
                      Please enter at least 3 characters explaining why these certificates are being reissued.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Sample Recipients & PDF Preflight Inspection */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              Recipient Sample & Actual PDF Rendering Check
            </h3>
            <p className="text-xs text-zinc-500">
              Showing first {previewSample.length} of {summary.totalSelected} selected recipients. Test real PDF rendering before queuing the batch.
            </p>
          </div>
        </div>

        <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
          {previewSample.map((recipient) => (
            <div
              key={recipient.recipientKey}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
            >
              <div>
                <span className="font-semibold text-zinc-900">{recipient.name}</span>
                <span className="mx-2 text-zinc-300">•</span>
                <span className="text-zinc-500">{recipient.email}</span>
                <span className="mx-2 text-zinc-300">•</span>
                <span className="font-mono text-zinc-500">{recipient.registrationId}</span>
              </div>

              <div className="flex items-center gap-2">
                {recipient.eligibility.status === 'ELIGIBLE' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                    <CheckCircle2 className="h-3 w-3" />
                    Eligible
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                    <AlertTriangle className="h-3 w-3" />
                    {recipient.eligibility.status}
                  </span>
                )}

                {recipient.duplicateStatus.outcome === 'ALREADY_ISSUED' ? (
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                    {allowReissue && recipient.duplicateStatus.canReissue
                      ? 'Will Reissue'
                      : 'Duplicate (Skip)'}
                  </span>
                ) : null}

                <button
                  type="button"
                  onClick={() => onPreviewRecipient(recipient)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <FileSearch className="h-3.5 w-3.5 text-indigo-600" />
                  Preview PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Warning if 0 PDFs expected */}
      {expectedPdfCount === 0 ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          No recipients in this selection qualify for PDF generation (all are ineligible, missing required fields, or un-reissuable duplicates). Confirming will create an audit-recorded batch of skipped items.
        </div>
      ) : null}

      {/* Actions */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
        >
          Back to Discovery
        </button>

        <button
          type="button"
          disabled={isSubmitting || reissueNeedsReason}
          onClick={() =>
            onConfirmIssue({
              allowReissueForDuplicates: allowReissue,
              reissueReason: allowReissue ? reissueReason.trim() : null,
              enableInAppAvailability,
              enablePushNotification,
              enableEmailDelivery,
            })
          }
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {isSubmitting
            ? 'Queuing Issuance Batch...'
            : `Confirm & Queue Batch (${expectedPdfCount} PDF${expectedPdfCount === 1 ? '' : 's'})`}
        </button>
      </div>
    </div>
  );
}
