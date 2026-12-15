'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Ban,
  RefreshCw,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  CertificateActionBar,
  CertificateDetailMetadata,
  CertificateDetailSkeleton,
  CertificatePdfPreviewPanel,
  CertificateStatusBadge,
  CertificateVerificationSection,
} from '@/features/participant-web/components/CertificateComponents';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import { useParticipantCertificateDetail } from '@/features/participant-web/hooks/useParticipantCertificates';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

function CertificateDetailContent({ certificateId }: { certificateId: string }) {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const userId = user?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const {
    certificate,
    isLoading,
    isError,
    error,
    refetch,
    previewUrl,
    previewFilename,
    isLoadingPdf,
    pdfActionMode,
    pdfError,
    togglePreview,
    closePreview,
    downloadPdf,
  } = useParticipantCertificateDetail(editionId, userId, certificateId);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Link
          href="/app/certificates"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Certificates</span>
        </Link>
        <CertificateDetailSkeleton />
      </div>
    );
  }

  if (isError || !certificate) {
    const isUnavailable =
      error instanceof ParticipantApiError &&
      (error.status === 404 || error.status === 403);
    const errorText =
      error instanceof ParticipantApiError
        ? error.message
        : 'This certificate could not be loaded or does not belong to your account.';

    return (
      <div className="space-y-4">
        <Link
          href="/app/certificates"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Certificates</span>
        </Link>

        <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full"
            style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
          >
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1 max-w-md">
            <h1 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Certificate Unavailable
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              {isUnavailable
                ? 'This certificate does not exist, has not been made available in-app, or belongs to a different account or conference edition.'
                : errorText}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {!isUnavailable ? (
              <button
                type="button"
                onClick={() => void refetch()}
                className="p-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            ) : null}
            <Link
              href="/app/certificates"
              className="p-btn-primary px-4 py-2 text-xs font-semibold"
            >
              Return to Certificates
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/app/certificates"
          className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Certificates</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="space-y-4 min-w-0">
          <section className="p-card space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p
                  className="text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--p-primary)' }}
                >
                  {certificate.conferenceName} ({certificate.editionCode})
                </p>
                <h1
                  className="mt-1 text-xl font-bold leading-snug tracking-tight sm:text-2xl"
                  style={{ color: 'var(--p-text-primary)' }}
                >
                  {certificate.certificateTypeName}
                </h1>
              </div>
              <CertificateStatusBadge status={certificate.status} />
            </div>

            {certificate.certificateTypeDescription ? (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {certificate.certificateTypeDescription}
              </p>
            ) : null}

            {certificate.status === 'REVOKED' ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--p-error-light)',
                  borderColor: 'var(--p-error)',
                }}
              >
                <Ban
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-error-text)' }}
                  aria-hidden="true"
                />
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color: 'var(--p-error-text)' }}>
                    This certificate has been revoked
                  </p>
                  <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                    {certificate.revocationReason ||
                      'Contact the conference organizer for details regarding this revocation.'}
                  </p>
                </div>
              </div>
            ) : certificate.status === 'SUPERSEDED' ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--p-warning-light)',
                  borderColor: 'var(--p-warning)',
                }}
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-warning-text)' }}
                  aria-hidden="true"
                />
                <p className="text-xs" style={{ color: 'var(--p-warning-text)' }}>
                  This certificate was superseded by a newer reissued credential. Check your certificates list for the latest valid version.
                </p>
              </div>
            ) : null}

            <CertificateDetailMetadata certificate={certificate} timeZone={timeZone} />

            <CertificateActionBar
              certificate={certificate}
              hasPreviewOpen={Boolean(previewUrl)}
              isLoadingPdf={isLoadingPdf}
              pdfActionMode={pdfActionMode}
              pdfError={pdfError}
              onTogglePreview={() => void togglePreview()}
              onDownloadPdf={() => void downloadPdf()}
            />
          </section>

          {previewUrl ? (
            <CertificatePdfPreviewPanel
              previewUrl={previewUrl}
              filename={previewFilename || `${certificate.certificateNumber}.pdf`}
              onDownload={() => void downloadPdf()}
              onClose={closePreview}
            />
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-6">
          <CertificateVerificationSection certificate={certificate} />
        </aside>
      </div>
    </div>
  );
}

export default function ParticipantCertificateDetailPage() {
  const params = useParams<{ certificateId: string }>();
  const rawId = params?.certificateId;
  const certificateId = Array.isArray(rawId) ? rawId[0] : (rawId ?? '');

  return (
    <ParticipantAppShell activeTab="home">
      <CertificateDetailContent certificateId={decodeURIComponent(certificateId)} />
    </ParticipantAppShell>
  );
}
