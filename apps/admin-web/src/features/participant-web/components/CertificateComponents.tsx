'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Award,
  Ban,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  ParticipantCertificateDetail,
  ParticipantCertificateStatus,
  ParticipantCertificateSummary,
} from '../api/participant-certificates';
import { ParticipantBadge, type ParticipantBadgeVariant } from './ParticipantPrimitives';
import { QrSvgCode } from './AttendanceComponents';
import { formatConferenceDate, formatSessionTime } from '../utils/schedule-time';

export function getCertificateStatusMeta(status: ParticipantCertificateStatus): {
  label: string;
  variant: ParticipantBadgeVariant;
} {
  switch (status) {
    case 'REVOKED':
      return { label: 'Revoked', variant: 'error' };
    case 'SUPERSEDED':
      return { label: 'Superseded', variant: 'warning' };
    case 'ISSUED':
    default:
      return { label: 'Valid', variant: 'success' };
  }
}

export function CertificateStatusBadge({ status }: { status: ParticipantCertificateStatus }) {
  const meta = getCertificateStatusMeta(status);
  return <ParticipantBadge label={meta.label} variant={meta.variant} />;
}

export function CertificateListItem({
  certificate,
  timeZone,
}: {
  certificate: ParticipantCertificateSummary;
  timeZone: string;
}) {
  const isRevoked = certificate.status === 'REVOKED';
  const hasFile = certificate.pdfByteSize > 0 && !isRevoked;
  const sizeKb = Math.max(1, Math.round(certificate.pdfByteSize / 1024));

  return (
    <Link
      href={`/app/certificates/${encodeURIComponent(certificate.id)}`}
      className="p-card group flex min-w-0 max-w-full flex-col justify-between gap-3 overflow-hidden p-4 transition-shadow hover:shadow-md"
      style={
        isRevoked
          ? { borderLeftWidth: '4px', borderLeftColor: 'var(--p-error)' }
          : undefined
      }
      aria-label={`${certificate.certificateTypeName}, Certificate ${certificate.certificateNumber}`}
    >
      <div className="space-y-2.5 min-w-0">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-[11px] font-bold uppercase tracking-wider"
              style={{ color: 'var(--p-primary)' }}
            >
              {certificate.editionCode || 'CONFERENCE'}
            </p>
            <h2
              className="line-clamp-2 text-[15px] font-bold leading-snug group-hover:underline"
              style={{ color: 'var(--p-text-primary)' }}
            >
              {certificate.certificateTypeName}
            </h2>
          </div>
          <CertificateStatusBadge status={certificate.status} />
        </div>

        <div className="space-y-1 text-xs" style={{ color: 'var(--p-text-secondary)' }}>
          <p className="truncate">Issued to: {certificate.recipientName}</p>
          <p className="truncate">
            Authority: {certificate.issuingAuthority || certificate.conferenceName || 'Conference Organizer'}
          </p>
          <p className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Issued {formatConferenceDate(certificate.issuedAt, timeZone)}</span>
          </p>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 min-w-0"
        style={{ borderColor: 'var(--p-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="truncate font-mono text-[11px] font-semibold"
            style={{ color: 'var(--p-text-primary)' }}
          >
            {certificate.certificateNumber}
          </span>
          <span className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
            {hasFile ? `· ${sizeKb} KB PDF` : isRevoked ? '· Download disabled' : '· PDF unavailable'}
          </span>
        </div>

        <span
          className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold"
          style={{ color: 'var(--p-primary)' }}
        >
          <span>Details</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export function CertificatePdfPreviewPanel({
  previewUrl,
  filename,
  onDownload,
  onClose,
}: {
  previewUrl: string;
  filename: string;
  onDownload: () => void;
  onClose: () => void;
}) {
  return (
    <section
      className="p-card overflow-hidden"
      aria-label="Certificate PDF Preview"
    >
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3"
        style={{ borderColor: 'var(--p-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="h-4 w-4 shrink-0" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
          <span className="truncate text-xs font-bold" style={{ color: 'var(--p-text-primary)' }}>
            {filename}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDownload}
            className="p-btn-secondary inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save PDF</span>
          </button>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="p-btn-secondary inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1 text-xs font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF preview"
            className="flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{ borderColor: 'var(--p-border)', color: 'var(--p-text-secondary)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="bg-slate-900/5 p-2 sm:p-3">
        <iframe
          src={previewUrl}
          title={`Preview of ${filename}`}
          className="h-[420px] w-full rounded-lg border bg-white sm:h-[560px]"
          style={{ borderColor: 'var(--p-border)' }}
        />
        <p className="mt-2 text-center text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
          If your mobile browser shows only a partial preview inline, tap &ldquo;Open&rdquo; or &ldquo;Save PDF&rdquo;.
        </p>
      </div>
    </section>
  );
}

export function CertificateVerificationSection({
  certificate,
}: {
  certificate: Pick<
    ParticipantCertificateDetail,
    'status' | 'certificateNumber' | 'verificationToken' | 'verificationUrl' | 'pdfByteSize'
  >;
}) {
  const [copied, setCopied] = useState(false);

  const hasVerification = Boolean(
    certificate.verificationToken && certificate.verificationUrl,
  );
  const verifyHref = certificate.verificationToken
    ? `/verify/${encodeURIComponent(certificate.verificationToken)}`
    : null;
  const isRevoked = certificate.status === 'REVOKED';
  const hasFile = certificate.pdfByteSize > 0 && !isRevoked;

  const handleCopy = async () => {
    if (!certificate.verificationUrl || typeof navigator === 'undefined' || !navigator.clipboard) {
      return;
    }
    try {
      await navigator.clipboard.writeText(certificate.verificationUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="p-card space-y-4 p-5" aria-label="Credential verification">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck
            className="h-4 w-4 shrink-0"
            style={{ color: isRevoked ? 'var(--p-error-text)' : 'var(--p-primary)' }}
            aria-hidden="true"
          />
          <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
            Verification &amp; Status
          </h2>
        </div>
        <CertificateStatusBadge status={certificate.status} />
      </div>

      {/* Explicit separation of status dimensions */}
      <div
        className="space-y-2 rounded-xl border p-3 text-xs"
        style={{ backgroundColor: 'var(--p-background)', borderColor: 'var(--p-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--p-text-secondary)' }}>Issuance Status</span>
          <span className="font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {certificate.status}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--p-text-secondary)' }}>PDF Document</span>
          <span className="font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {hasFile ? 'Available' : 'Unavailable'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--p-text-secondary)' }}>Public Verification</span>
          <span className="font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {!hasVerification
              ? 'Unavailable'
              : isRevoked
                ? 'Active (Reports Revoked)'
                : 'Active'}
          </span>
        </div>
      </div>

      {hasVerification ? (
        <div className="space-y-3">
          {certificate.verificationUrl.length <= 400 ? (
            <div className="flex flex-col items-center gap-2 text-center">
              <QrSvgCode value={certificate.verificationUrl} />
              <p className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                Scan to verify credential authenticity online
              </p>
            </div>
          ) : null}

          <div className="space-y-2">
            {verifyHref ? (
              <Link
                href={verifyHref}
                target="_blank"
                rel="noopener noreferrer"
                className="p-btn-secondary flex min-h-[40px] w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Public Verification</span>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="p-btn-secondary flex min-h-[40px] w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" style={{ color: 'var(--p-success-text)' }} aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Verification Link Copied' : 'Copy Verification Link'}</span>
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--p-text-muted)' }}>
          Public verification link is not available for this record.
        </p>
      )}
    </section>
  );
}

export function CertificateActionBar({
  certificate,
  hasPreviewOpen,
  isLoadingPdf,
  pdfActionMode,
  pdfError,
  onTogglePreview,
  onDownloadPdf,
}: {
  certificate: Pick<ParticipantCertificateDetail, 'status' | 'pdfByteSize'>;
  hasPreviewOpen: boolean;
  isLoadingPdf: boolean;
  pdfActionMode: 'preview' | 'download' | null;
  pdfError: string | null;
  onTogglePreview: () => void;
  onDownloadPdf: () => void;
}) {
  const isRevoked = certificate.status === 'REVOKED';
  const canAccessPdf = !isRevoked && certificate.pdfByteSize > 0;

  return (
    <div className="space-y-3">
      {pdfError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--p-error-light)',
            borderColor: 'var(--p-error)',
            color: 'var(--p-error-text)',
          }}
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{pdfError}</span>
        </div>
      ) : null}

      {isRevoked ? (
        <div
          className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--p-surface-subtle)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-secondary)',
          }}
        >
          <Ban className="h-4 w-4 shrink-0" style={{ color: 'var(--p-error-text)' }} aria-hidden="true" />
          <span>PDF preview and download are disabled for revoked certificates.</span>
        </div>
      ) : certificate.pdfByteSize <= 0 ? (
        <div
          className="flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--p-surface-subtle)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-secondary)',
          }}
        >
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>PDF file is currently unavailable on the server.</span>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={!canAccessPdf || isLoadingPdf}
            onClick={onDownloadPdf}
            className="p-btn-primary inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>
              {isLoadingPdf && pdfActionMode === 'download'
                ? 'Downloading PDF...'
                : 'Download PDF'}
            </span>
          </button>

          <button
            type="button"
            disabled={!canAccessPdf || (isLoadingPdf && pdfActionMode !== 'preview')}
            onClick={onTogglePreview}
            className="p-btn-secondary inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {hasPreviewOpen ? (
              <>
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                <span>Hide Preview</span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isLoadingPdf && pdfActionMode === 'preview'
                    ? 'Loading Preview...'
                    : 'Preview PDF'}
                </span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export function CertificateListSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Loading certificates">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="p-card animate-pulse space-y-3 p-4">
          <div className="flex items-start justify-between">
            <div className="space-y-1.5 flex-1">
              <div className="h-3 w-20 rounded bg-[var(--p-border)]" />
              <div className="h-5 w-3/4 rounded bg-[var(--p-border)]" />
            </div>
            <div className="h-5 w-14 rounded bg-[var(--p-border)]" />
          </div>
          <div className="h-3.5 w-2/3 rounded bg-[var(--p-border)]" />
          <div className="h-3.5 w-1/2 rounded bg-[var(--p-border)]" />
        </div>
      ))}
    </div>
  );
}

export function CertificateDetailSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]" aria-label="Loading certificate">
      <div className="p-card animate-pulse space-y-4 p-5">
        <div className="h-6 w-2/3 rounded bg-[var(--p-border)]" />
        <div className="h-4 w-1/2 rounded bg-[var(--p-border)]" />
        <div className="h-24 w-full rounded-xl bg-[var(--p-border)]" />
        <div className="h-10 w-full rounded-xl bg-[var(--p-border)]" />
      </div>
      <div className="p-card animate-pulse space-y-4 p-5">
        <div className="h-5 w-32 rounded bg-[var(--p-border)]" />
        <div className="mx-auto h-40 w-40 rounded-xl bg-[var(--p-border)]" />
      </div>
    </div>
  );
}

export function CertificateDetailMetadata({
  certificate,
  timeZone,
}: {
  certificate: ParticipantCertificateDetail;
  timeZone: string;
}) {
  return (
    <dl
      className="grid grid-cols-1 gap-3 rounded-xl border p-4 text-xs sm:grid-cols-2"
      style={{ backgroundColor: 'var(--p-background)', borderColor: 'var(--p-border)' }}
    >
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
          Recipient
        </dt>
        <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
          {certificate.recipientName}
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
          Issuing Authority
        </dt>
        <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
          {certificate.issuingAuthority || certificate.conferenceName || 'Conference Organizer'}
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
          Certificate Number
        </dt>
        <dd className="mt-0.5 font-mono font-semibold" style={{ color: 'var(--p-text-primary)' }}>
          {certificate.certificateNumber}
        </dd>
      </div>
      <div>
        <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
          Issued Date
        </dt>
        <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
          {formatConferenceDate(certificate.issuedAt, timeZone)} ·{' '}
          {formatSessionTime(certificate.issuedAt, timeZone)}
        </dd>
      </div>
      {certificate.pdfByteSize > 0 ? (
        <div className="sm:col-span-2">
          <dt className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
            File Integrity
          </dt>
          <dd className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--p-text-secondary)' }}>
            {Math.max(1, Math.round(certificate.pdfByteSize / 1024))} KB PDF
            {certificate.pdfSha256 ? ` · SHA-256 ${certificate.pdfSha256.slice(0, 16)}...` : ''}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}
