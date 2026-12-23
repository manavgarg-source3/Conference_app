'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import { CertificateEligibilityCard } from '@/features/participant-web/components/AttendanceComponents';
import {
  CertificateListItem,
  CertificateListSkeleton,
} from '@/features/participant-web/components/CertificateComponents';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import { useParticipantCertificates } from '@/features/participant-web/hooks/useParticipantCertificates';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

function CertificatesPageContent() {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const userId = user?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSearchInput('');
    setPage(1);
  }, [editionId]);

  const queryParams = useMemo(
    () => ({
      page,
      limit: 20,
      ...(searchInput.trim() ? { q: searchInput.trim() } : {}),
    }),
    [page, searchInput],
  );

  const {
    certificatesQuery,
    eligibilityQuery,
    items,
    pagination,
    eligibility,
  } = useParticipantCertificates(editionId, userId, queryParams);

  const handleRefresh = async () => {
    await Promise.all([certificatesQuery.refetch(), eligibilityQuery.refetch()]);
  };

  const errorMessage =
    certificatesQuery.error instanceof ParticipantApiError
      ? certificatesQuery.error.message
      : 'Unable to load your certificates right now. Please try again.';

  const hasSearch = Boolean(searchInput.trim());

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1
            className="text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            My Certificates
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            {activeConference?.name} · Times in {timeZone}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleRefresh()}
          disabled={certificatesQuery.isFetching || eligibilityQuery.isFetching}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--p-surface-subtle)] disabled:opacity-50 sm:min-h-[40px] sm:px-3.5 sm:py-2"
          style={{
            backgroundColor: 'var(--p-surface)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-primary)',
          }}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${certificatesQuery.isFetching ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        {/* Main Issued Certificates Column */}
        <div className="space-y-4 min-w-0">
          {/* Backend-powered Search */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--p-text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search certificate type or number..."
              aria-label="Search certificates"
              className="p-input"
              style={{ paddingLeft: '2.625rem', paddingRight: '2.625rem' }}
            />
            {searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setPage(1);
                }}
                aria-label="Clear certificate search"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full"
                style={{ color: 'var(--p-text-muted)' }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {pagination && pagination.total > 0 ? (
            <p className="text-xs font-medium" style={{ color: 'var(--p-text-muted)' }}>
              {pagination.total}{' '}
              {pagination.total === 1 ? 'issued certificate' : 'issued certificates'}
            </p>
          ) : null}

          {certificatesQuery.isLoading ? (
            <CertificateListSkeleton />
          ) : certificatesQuery.isError ? (
            <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
              >
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  Could not load certificates
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                  {errorMessage}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void certificatesQuery.refetch()}
                className="p-btn-primary mt-1 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-full"
                style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
              >
                <Award className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  {hasSearch ? 'No Matching Certificates' : 'No Certificates Issued Yet'}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                  {hasSearch
                    ? 'No issued certificates matched your search query.'
                    : 'Issued certificates for your registration in this conference will appear here once published by organizers.'}
                </p>
              </div>
              {hasSearch ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setPage(1);
                  }}
                  className="p-btn-secondary mt-1 px-4 py-2 text-xs font-semibold"
                >
                  Clear Search
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {items.map((cert) => (
                  <CertificateListItem
                    key={cert.id}
                    certificate={cert}
                    timeZone={timeZone}
                  />
                ))}
              </div>

              {pagination && pagination.totalPages > 1 ? (
                <nav
                  aria-label="Certificates pagination"
                  className="flex items-center justify-between gap-3 border-t pt-3"
                  style={{ borderColor: 'var(--p-border)' }}
                >
                  <button
                    type="button"
                    disabled={page <= 1 || certificatesQuery.isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <span className="text-xs font-medium" style={{ color: 'var(--p-text-secondary)' }}>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={page >= pagination.totalPages || certificatesQuery.isFetching}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1 px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </nav>
              ) : null}
            </>
          )}
        </div>

        {/* Separate Eligibility Sidebar */}
        <aside className="space-y-3 lg:sticky lg:top-6" aria-label="Attendance eligibility status">
          {eligibilityQuery.isLoading ? (
            <div className="p-card animate-pulse space-y-3 p-4">
              <div className="h-4 w-36 rounded bg-[var(--p-border)]" />
              <div className="h-14 w-full rounded-xl bg-[var(--p-border)]" />
            </div>
          ) : eligibilityQuery.isError ? (
            <div className="p-card space-y-2 p-4">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Certificate Eligibility
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                Attendance-based eligibility criteria could not be loaded right now.
              </p>
            </div>
          ) : (
            <CertificateEligibilityCard eligibility={eligibility} />
          )}

          <p className="px-1 text-[11px] leading-relaxed" style={{ color: 'var(--p-text-muted)' }}>
            Attendance eligibility tracks your check-in criteria separately from official certificate issuance by conference organizers.
          </p>
        </aside>
      </div>
    </div>
  );
}

export default function ParticipantCertificatesPage() {
  return (
    <ParticipantAppShell activeTab="home">
      <CertificatesPageContent />
    </ParticipantAppShell>
  );
}
