'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  LocateFixed,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type {
  AttendanceCheckInMethod,
  CertificateEligibilitySummary,
  EventAttendanceRecord,
  ParticipantAttendanceResponse,
  ParticipantPassType,
  SessionAttendanceRecord,
} from '../api/participant-attendance';
import type { ParticipantConferenceEdition } from '../api/participant-auth';
import type { GeofenceOutcome } from '../hooks/useParticipantAttendance';
import { ParticipantApiError } from '../api/participant-client';
import { ParticipantBadge, type ParticipantBadgeVariant } from './ParticipantPrimitives';
import { encodeQRCode } from '../utils/qr-encoder';
import {
  formatConferenceDate,
  formatSessionTime,
  formatSessionTimeRange,
} from '../utils/schedule-time';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatCheckInMethod(method: AttendanceCheckInMethod | string): string {
  switch (method) {
    case 'QR_SCAN':
      return 'Digital QR Scan';
    case 'GEOFENCE':
      return 'GPS Geofence';
    case 'MANUAL':
      return 'Manual Registry';
    default:
      return method;
  }
}

function getSessionStatusVariant(
  status: SessionAttendanceRecord['status'],
): ParticipantBadgeVariant {
  switch (status) {
    case 'PRESENT':
      return 'success';
    case 'LATE':
      return 'warning';
    case 'ABSENT':
      return 'error';
    case 'EXCUSED':
    default:
      return 'neutral';
  }
}

export function QrSvgCode({
  value,
  highContrast = false,
}: {
  value: string;
  highContrast?: boolean;
}) {
  const { viewBoxSize, pathData } = useMemo(() => {
    try {
      const matrix = encodeQRCode(value);
      const size = matrix.length;
      const quietZone = 4; // ISO/IEC 18004 standard 4-module quiet zone
      const segments: string[] = [];

      for (let r = 0; r < size; r++) {
        const row = matrix[r]!;
        let c = 0;
        while (c < size) {
          if (!row[c]) {
            c++;
            continue;
          }
          const startC = c;
          while (c < size && row[c]) {
            c++;
          }
          const runLen = c - startC;
          segments.push(`M${startC + quietZone},${r + quietZone}h${runLen}v1h-${runLen}z`);
        }
      }

      return {
        viewBoxSize: size + quietZone * 2,
        pathData: segments.join(''),
      };
    } catch {
      return { viewBoxSize: 0, pathData: '' };
    }
  }, [value]);

  if (!viewBoxSize || !pathData) {
    return (
      <div
        className="flex h-[220px] w-[220px] flex-col items-center justify-center rounded-xl border p-4 text-center"
        style={{
          backgroundColor: 'var(--p-error-light)',
          borderColor: 'var(--p-error)',
          color: 'var(--p-error-text)',
        }}
      >
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
        <p className="mt-2 text-xs font-semibold">Credential could not be encoded.</p>
      </div>
    );
  }

  return (
    <div
      className="mx-auto inline-flex items-center justify-center rounded-xl bg-white p-2"
      style={{
        border: highContrast ? '3px solid #000000' : '1px solid var(--p-border)',
      }}
    >
      <svg
        viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
        className="block h-[220px] w-[220px] max-w-full sm:h-[240px] sm:w-[240px]"
        shapeRendering="crispEdges"
        role="img"
        aria-label="Signed conference attendance QR credential"
      >
        <rect x="0" y="0" width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
        <path d={pathData} fill={highContrast ? '#000000' : '#0f172a'} />
      </svg>
    </div>
  );
}

export function DigitalAttendancePass({
  userName,
  conference,
  attendanceData,
  fallbackRegistrationId,
  fallbackMembershipType,
  token,
  isLiveToken,
  isTokenExpired,
  remainingSeconds,
  isTokenLoading,
  isRefreshing,
  tokenError,
  onRefresh,
}: {
  userName?: string | null;
  conference?: ParticipantConferenceEdition | null;
  attendanceData: ParticipantAttendanceResponse | null;
  fallbackRegistrationId?: string | null;
  fallbackMembershipType?: string | null;
  token: string | null;
  isLiveToken: boolean;
  isTokenExpired: boolean;
  remainingSeconds: number;
  isTokenLoading: boolean;
  isRefreshing: boolean;
  tokenError: unknown;
  onRefresh: () => void;
}) {
  const [highContrast, setHighContrast] = useState(false);

  const registrationId =
    attendanceData?.membership?.registrationId ?? fallbackRegistrationId ?? null;
  const membershipType =
    attendanceData?.membership?.membershipType ?? fallbackMembershipType ?? 'PARTICIPANT';
  const passType: ParticipantPassType =
    attendanceData?.participantProfile?.passType ?? 'BOTH';
  const passTypeLabel =
    passType === 'WORKSHOP_ONLY'
      ? 'Workshop Only'
      : passType === 'CONFERENCE_ONLY'
        ? 'Conference Only'
        : 'Conference + Workshop';
  const passTypeVariant: ParticipantBadgeVariant =
    passType === 'WORKSHOP_ONLY'
      ? 'warning'
      : passType === 'CONFERENCE_ONLY'
        ? 'primary'
        : 'success';
  const affiliation = attendanceData?.participantProfile?.affiliation ?? null;
  const designation = attendanceData?.participantProfile?.designation ?? null;

  const isUnavailableNotFound =
    tokenError instanceof ParticipantApiError && tokenError.status === 404;

  const tokenErrorMessage =
    tokenError instanceof ParticipantApiError
      ? isUnavailableNotFound
        ? 'Digital QR passes are issued only for active participant registrations in this conference.'
        : tokenError.message
      : tokenError
        ? 'Unable to retrieve a signed attendance credential. Check your connection and retry.'
        : null;

  return (
    <section
      className="p-card overflow-hidden p-5"
      style={
        highContrast
          ? {
              backgroundColor: '#ffffff',
              borderColor: '#000000',
              borderWidth: '2px',
              color: '#000000',
            }
          : undefined
      }
      aria-label="Digital attendance pass"
    >
      {/* Conference Top Header + High Contrast Toggle */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: highContrast ? '#000000' : 'var(--p-primary)' }}
          >
            {conference?.editionCode ?? 'CONCLAVE'}
          </p>
          <h2
            className="truncate text-sm font-bold"
            style={{ color: highContrast ? '#000000' : 'var(--p-text-primary)' }}
          >
            {conference?.name ?? 'Conference Pass'}
          </h2>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={highContrast}
          aria-label="Toggle high-contrast scanner mode"
          onClick={() => setHighContrast((prev) => !prev)}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors"
          style={
            highContrast
              ? {
                  backgroundColor: '#000000',
                  borderColor: '#000000',
                  color: '#ffffff',
                }
              : {
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--p-border)',
                  color: 'var(--p-text-secondary)',
                }
          }
        >
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
          <span>High Contrast</span>
        </button>
      </div>

      <div
        className="my-4 border-t"
        style={{ borderColor: highContrast ? '#000000' : 'var(--p-border)' }}
      />

      {/* Participant Identity */}
      <div className="space-y-1.5 text-center">
        <h3
          className="text-lg font-bold tracking-tight"
          style={{ color: highContrast ? '#000000' : 'var(--p-text-primary)' }}
        >
          {userName || 'Conference Participant'}
        </h3>
        {designation || affiliation ? (
          <p
            className="text-xs"
            style={{ color: highContrast ? '#111827' : 'var(--p-text-secondary)' }}
          >
            {[designation, affiliation].filter(Boolean).join(' · ')}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {registrationId ? (
            <span
              className="rounded-md border px-2.5 py-1 font-mono text-xs font-semibold tracking-wider"
              style={
                highContrast
                  ? { backgroundColor: '#ffffff', borderColor: '#000000', color: '#000000' }
                  : {
                      backgroundColor: 'var(--p-surface-subtle)',
                      borderColor: 'var(--p-border)',
                      color: 'var(--p-text-primary)',
                    }
              }
            >
              {registrationId}
            </span>
          ) : null}
          <ParticipantBadge
            label={membershipType}
            variant={highContrast ? 'neutral' : 'primary'}
          />
          <ParticipantBadge
            label={passTypeLabel}
            variant={highContrast ? 'neutral' : passTypeVariant}
          />
        </div>
      </div>

      {/* Real QR Code Container */}
      <div className="mt-5 flex flex-col items-center">
        {isTokenLoading && !token ? (
          <div
            className="flex h-[240px] w-[240px] flex-col items-center justify-center gap-2 rounded-xl border"
            style={{
              backgroundColor: 'var(--p-surface-subtle)',
              borderColor: 'var(--p-border)',
            }}
            role="status"
            aria-label="Generating live QR pass"
          >
            <div
              className="h-7 w-7 animate-spin rounded-full border-[3px] border-t-transparent"
              style={{ borderColor: 'var(--p-primary)', borderTopColor: 'transparent' }}
            />
            <span className="text-xs font-medium" style={{ color: 'var(--p-text-secondary)' }}>
              Fetching live credential...
            </span>
          </div>
        ) : isLiveToken && token ? (
          <div className="space-y-3 text-center">
            <QrSvgCode value={token} highContrast={highContrast} />
            <div className="flex items-center justify-center gap-2 text-xs font-semibold">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: 'var(--p-success)' }}
                aria-hidden="true"
              />
              <span style={{ color: highContrast ? '#000000' : 'var(--p-text-primary)' }}>
                Live Signed QR · Expires in {formatCountdown(remainingSeconds)}
              </span>
            </div>
            <p
              className="mx-auto max-w-[260px] text-[11px] leading-relaxed"
              style={{ color: highContrast ? '#111827' : 'var(--p-text-muted)' }}
            >
              Present at registration or session scanners. Short-lived tokens refresh automatically.
            </p>
          </div>
        ) : isTokenExpired ? (
          <div
            className="flex min-h-[220px] w-full max-w-[280px] flex-col items-center justify-center gap-3 rounded-xl border p-5 text-center"
            style={{
              backgroundColor: 'var(--p-warning-light)',
              borderColor: 'var(--p-warning)',
            }}
          >
            <Clock className="h-7 w-7" style={{ color: 'var(--p-warning-text)' }} aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-bold" style={{ color: 'var(--p-warning-text)' }}>
                QR Credential Expired
              </p>
              <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                Refresh to issue a new short-lived check-in QR code.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-semibold"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{isRefreshing ? 'Refreshing...' : 'Generate Fresh QR'}</span>
            </button>
          </div>
        ) : (
          <div
            className="flex min-h-[220px] w-full max-w-[280px] flex-col items-center justify-center gap-3 rounded-xl border p-5 text-center"
            style={{
              backgroundColor: 'var(--p-surface-subtle)',
              borderColor: 'var(--p-border)',
            }}
          >
            <QrCode
              className="h-8 w-8"
              style={{ color: 'var(--p-text-muted)' }}
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-xs font-bold" style={{ color: 'var(--p-text-primary)' }}>
                {isUnavailableNotFound ? 'QR Pass Not Issued' : 'QR Pass Unavailable'}
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {tokenErrorMessage ??
                  'Unable to load live QR credential. Check your connection and retry.'}
              </p>
            </div>
            {!isUnavailableNotFound ? (
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isRefreshing ? 'Retrying...' : 'Retry Pass'}</span>
              </button>
            ) : null}
          </div>
        )}
      </div>

      <div
        className="my-4 border-t"
        style={{ borderColor: highContrast ? '#000000' : 'var(--p-border)' }}
      />

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-3">
        <span
          className="truncate text-xs font-medium"
          style={{ color: highContrast ? '#111827' : 'var(--p-text-secondary)' }}
        >
          {registrationId ? `Code: ${registrationId}` : 'Registration pending'}
        </span>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50"
          style={
            highContrast
              ? { backgroundColor: '#ffffff', borderColor: '#000000', color: '#000000' }
              : {
                  backgroundColor: 'var(--p-surface)',
                  borderColor: 'var(--p-border)',
                  color: 'var(--p-text-primary)',
                }
          }
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isRefreshing ? 'Refreshing...' : 'Refresh Pass'}</span>
        </button>
      </div>
    </section>
  );
}

export function GeofenceCheckInCard({
  isCheckedIn,
  isPending,
  outcome,
  onStartCheckIn,
}: {
  isCheckedIn: boolean;
  isPending: boolean;
  outcome: GeofenceOutcome | null;
  onStartCheckIn: () => void;
}) {
  return (
    <section className="p-card space-y-3 p-4" aria-label="Venue location check-in">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
          >
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Venue Location Check-in
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              Requests a one-time GPS reading only when tapped to verify conference perimeter entry on the server. Location is never stored or tracked continuously.
            </p>
          </div>
        </div>
        {isCheckedIn ? <ParticipantBadge label="Checked In" variant="success" /> : null}
      </div>

      {outcome ? (
        <div
          role={outcome.status === 'error' ? 'alert' : 'status'}
          className="flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs"
          style={
            outcome.status === 'success'
              ? {
                  backgroundColor: 'var(--p-success-light)',
                  borderColor: 'var(--p-success)',
                  color: 'var(--p-success-text)',
                }
              : {
                  backgroundColor: 'var(--p-error-light)',
                  borderColor: 'var(--p-error)',
                  color: 'var(--p-error-text)',
                }
          }
        >
          {outcome.status === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className="min-w-0 font-medium leading-relaxed">{outcome.message}</span>
        </div>
      ) : null}

      <button
        type="button"
        onClick={onStartCheckIn}
        disabled={isPending}
        className="p-btn-secondary flex min-h-[44px] w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold disabled:opacity-55"
      >
        <LocateFixed className="h-4 w-4" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />
        <span>
          {isPending ? 'Verifying Location Coordinates...' : 'Check In via GPS Location'}
        </span>
      </button>
    </section>
  );
}

export function CertificateEligibilityCard({
  eligibility,
}: {
  eligibility?: CertificateEligibilitySummary | null;
}) {
  if (!eligibility) return null;

  return (
    <section className="p-card space-y-3 p-4" aria-label="Certificate eligibility">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
          >
            <Award className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Certificate Eligibility
            </h2>
            <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
              Conclave participation criteria
            </p>
          </div>
        </div>
        <ParticipantBadge
          label={eligibility.isEligible ? 'QUALIFIED' : 'IN PROGRESS'}
          variant={eligibility.isEligible ? 'success' : 'warning'}
        />
      </div>

      <div
        className="grid grid-cols-1 gap-2 rounded-xl border p-3 sm:grid-cols-2"
        style={{ backgroundColor: 'var(--p-background)', borderColor: 'var(--p-border)' }}
      >
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
            Event Check-in
          </p>
          <p className="mt-0.5 text-xs font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {eligibility.eventCheckedIn ? 'Verified' : 'Pending desk check-in'}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--p-text-muted)' }}>
            Verified Sessions
          </p>
          <p className="mt-0.5 text-xs font-semibold" style={{ color: 'var(--p-text-primary)' }}>
            {eligibility.sessionsAttended} attended
            {eligibility.totalSessions > 0 ? ` (${eligibility.totalSessions} scheduled)` : ''}
          </p>
        </div>
      </div>

      <p className="text-xs font-medium" style={{ color: 'var(--p-text-secondary)' }}>
        {eligibility.statusMessage}
      </p>
    </section>
  );
}

export function EventAttendanceSection({
  eventAttendance,
  timeZone,
}: {
  eventAttendance: EventAttendanceRecord | null;
  timeZone: string;
}) {
  const isCheckedOut = Boolean(eventAttendance?.checkOutAt || eventAttendance?.status === 'CHECKED_OUT');

  return (
    <section className="space-y-2" aria-label="Main event attendance">
      <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
        Main Event Check-in
      </h2>
      <div className="p-card p-4">
        {eventAttendance ? (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                  {isCheckedOut ? 'Conference Check-out Recorded' : 'Conference Check-in Verified'}
                </p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                  Method: {formatCheckInMethod(eventAttendance.checkInMethod)}
                </p>
              </div>
              <ParticipantBadge
                label={isCheckedOut ? 'CHECKED OUT' : 'CHECKED IN'}
                variant={isCheckedOut ? 'neutral' : 'success'}
              />
            </div>

            <div
              className="space-y-1 border-t pt-2.5 text-xs"
              style={{ borderColor: 'var(--p-border)', color: 'var(--p-text-secondary)' }}
            >
              <p>
                Checked in: {formatConferenceDate(eventAttendance.checkInAt, timeZone)} at{' '}
                {formatSessionTime(eventAttendance.checkInAt, timeZone)}
              </p>
              {eventAttendance.checkOutAt ? (
                <p>
                  Checked out: {formatConferenceDate(eventAttendance.checkOutAt, timeZone)} at{' '}
                  {formatSessionTime(eventAttendance.checkOutAt, timeZone)}
                </p>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center py-4 text-center">
            <ShieldCheck className="h-7 w-7" style={{ color: 'var(--p-text-muted)' }} aria-hidden="true" />
            <p className="mt-2 text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
              Not Checked In Yet
            </p>
            <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
              Present your live digital QR pass at the venue registration desk or complete GPS venue check-in if enabled.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

export function SessionAttendanceList({
  sessionAttendances,
  timeZone,
}: {
  sessionAttendances: SessionAttendanceRecord[];
  timeZone: string;
}) {
  const sorted = useMemo(
    () =>
      [...sessionAttendances].sort((a, b) => {
        const aTime = a.checkInAt ? new Date(a.checkInAt).getTime() : a.startTime ? new Date(a.startTime).getTime() : 0;
        const bTime = b.checkInAt ? new Date(b.checkInAt).getTime() : b.startTime ? new Date(b.startTime).getTime() : 0;
        return bTime - aTime;
      }),
    [sessionAttendances],
  );

  return (
    <section className="space-y-2" aria-label="Session attendance history">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
          Session Attendance Log
        </h2>
        <span className="text-xs font-medium" style={{ color: 'var(--p-text-muted)' }}>
          {sorted.length} {sorted.length === 1 ? 'record' : 'records'}
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="p-card flex flex-col items-center px-5 py-8 text-center">
          <Calendar className="h-7 w-7" style={{ color: 'var(--p-text-muted)' }} aria-hidden="true" />
          <p className="mt-2 text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
            No Sessions Scanned
          </p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
            When staff record your attendance at auditorium sessions or workshops, those logs appear here.
          </p>
          <Link href="/app/schedule" className="p-btn-secondary mt-3 px-4 py-2 text-xs font-semibold">
            Browse Programme
          </Link>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sorted.map((sa) => {
            const formattedDate = sa.sessionDate
              ? formatConferenceDate(sa.sessionDate, timeZone)
              : null;
            const formattedRange =
              sa.startTime ? formatSessionTimeRange(sa.startTime, sa.endTime, timeZone) : null;

            return (
              <Link
                key={sa.id}
                href={`/app/schedule/${encodeURIComponent(sa.sessionId)}`}
                className="p-card flex min-w-0 items-start justify-between gap-3 p-4 transition-shadow hover:shadow-md"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ParticipantBadge
                      label={sa.status}
                      variant={getSessionStatusVariant(sa.status)}
                    />
                    {sa.checkInAt ? (
                      <span className="text-[11px] font-medium" style={{ color: 'var(--p-text-secondary)' }}>
                        Checked in at {formatSessionTime(sa.checkInAt, timeZone)}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm font-bold leading-snug" style={{ color: 'var(--p-text-primary)' }}>
                    {sa.sessionTitle}
                  </p>
                  <div
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
                    style={{ color: 'var(--p-text-secondary)' }}
                  >
                    {formattedDate || formattedRange ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {[formattedDate, formattedRange].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    ) : null}
                    {sa.roomName ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{sa.roomName}</span>
                      </span>
                    ) : null}
                  </div>
                </div>
                <ChevronRight
                  className="mt-1 h-4 w-4 shrink-0"
                  style={{ color: 'var(--p-text-muted)' }}
                  aria-hidden="true"
                />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function AttendanceSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_minmax(0,1fr)]" aria-label="Loading attendance">
      <div className="p-card animate-pulse space-y-4 p-5">
        <div className="h-4 w-32 rounded bg-slate-200" />
        <div className="mx-auto h-5 w-40 rounded bg-slate-200" />
        <div className="mx-auto h-[220px] w-[220px] rounded-xl bg-slate-200" />
        <div className="h-9 w-full rounded-xl bg-slate-200" />
      </div>
      <div className="space-y-3">
        <div className="p-card animate-pulse space-y-3 p-4">
          <div className="h-4 w-44 rounded bg-slate-200" />
          <div className="h-14 w-full rounded-xl bg-slate-200" />
        </div>
        <div className="p-card animate-pulse space-y-3 p-4">
          <div className="h-4 w-40 rounded bg-slate-200" />
          <div className="h-16 w-full rounded-xl bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
