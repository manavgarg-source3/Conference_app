'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  AttendanceSkeleton,
  CertificateEligibilityCard,
  DigitalAttendancePass,
  EventAttendanceSection,
  GeofenceCheckInCard,
  SessionAttendanceList,
} from '@/features/participant-web/components/AttendanceComponents';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import {
  useGeofenceCheckIn,
  useParticipantAttendance,
} from '@/features/participant-web/hooks/useParticipantAttendance';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';

function AttendancePageContent() {
  const { user, activeMembership, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const userId = user?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const [activeTab, setActiveTab] = useState<'pass' | 'history'>('pass');

  const {
    token,
    isLiveToken,
    isTokenExpired,
    remainingSeconds,
    tokenQuery,
    attendanceData,
    attendanceQuery,
    refetchAll,
  } = useParticipantAttendance(editionId, userId);

  const geofence = useGeofenceCheckIn(editionId, userId);

  useEffect(() => {
    setActiveTab('pass');
  }, [editionId]);

  const isInitialLoading =
    (attendanceQuery.isLoading || tokenQuery.isLoading) &&
    !attendanceData &&
    !token &&
    !attendanceQuery.isError;

  const historyErrorMessage =
    attendanceQuery.error instanceof ParticipantApiError
      ? attendanceQuery.error.message
      : 'Unable to load your attendance history right now.';

  return (
    <div className="space-y-4">
      {/* Page Heading */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h1
            className="text-xl font-bold tracking-tight sm:text-2xl"
            style={{ color: 'var(--p-text-primary)' }}
          >
            Attendance &amp; Digital Pass
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
            {activeConference?.name} · Times in {timeZone}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetchAll()}
          disabled={attendanceQuery.isFetching || tokenQuery.isFetching}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-[var(--p-surface-subtle)] disabled:opacity-50 sm:min-h-[40px] sm:px-3.5 sm:py-2"
          style={{
            backgroundColor: 'var(--p-surface)',
            borderColor: 'var(--p-border)',
            color: 'var(--p-text-primary)',
          }}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${
              attendanceQuery.isFetching || tokenQuery.isFetching ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Mobile/Tablet Segmented Tabs (desktop shows both columns side-by-side) */}
      <div
        role="tablist"
        aria-label="Attendance views"
        className="grid grid-cols-2 rounded-xl p-1 lg:hidden"
        style={{ backgroundColor: 'var(--p-surface-subtle)', border: '1px solid var(--p-border)' }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pass'}
          onClick={() => setActiveTab('pass')}
          className="min-h-[38px] rounded-[9px] px-3 py-1.5 text-xs font-semibold transition-all"
          style={
            activeTab === 'pass'
              ? {
                  backgroundColor: 'var(--p-surface)',
                  color: 'var(--p-primary)',
                  boxShadow: 'var(--p-shadow-sm)',
                }
              : { color: 'var(--p-text-secondary)' }
          }
        >
          Digital Pass &amp; QR
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          onClick={() => setActiveTab('history')}
          className="min-h-[38px] rounded-[9px] px-3 py-1.5 text-xs font-semibold transition-all"
          style={
            activeTab === 'history'
              ? {
                  backgroundColor: 'var(--p-surface)',
                  color: 'var(--p-primary)',
                  boxShadow: 'var(--p-shadow-sm)',
                }
              : { color: 'var(--p-text-secondary)' }
          }
        >
          Attendance History
        </button>
      </div>

      {isInitialLoading ? (
        <AttendanceSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
          {/* Left Column / Pass Tab */}
          <div className={activeTab === 'pass' ? 'space-y-4 min-w-0' : 'hidden space-y-4 min-w-0 lg:block'}>
            <DigitalAttendancePass
              userName={user?.name}
              conference={activeConference}
              attendanceData={attendanceData}
              fallbackRegistrationId={activeMembership?.registrationId}
              fallbackMembershipType={activeMembership?.membershipType}
              token={token}
              isLiveToken={isLiveToken}
              isTokenExpired={isTokenExpired}
              remainingSeconds={remainingSeconds}
              isTokenLoading={tokenQuery.isLoading}
              isRefreshing={tokenQuery.isFetching}
              tokenError={tokenQuery.error}
              onRefresh={() => void tokenQuery.refetch()}
            />

            <GeofenceCheckInCard
              isCheckedIn={Boolean(
                attendanceData?.eventAttendance &&
                  attendanceData.eventAttendance.status === 'CHECKED_IN',
              )}
              isPending={geofence.isPending}
              outcome={geofence.outcome}
              onStartCheckIn={geofence.startLocationCheckIn}
            />
          </div>

          {/* Right Column / History Tab */}
          <div className={activeTab === 'history' ? 'space-y-4 min-w-0' : 'hidden space-y-4 min-w-0 lg:block'}>
            {attendanceQuery.isError ? (
              <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                <div
                  className="flex h-12 w-12 items-center justify-center rounded-full"
                  style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
                >
                  <AlertCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-sm">
                  <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                    Could not load attendance history
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                    {historyErrorMessage}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void attendanceQuery.refetch()}
                  className="p-btn-primary mt-1 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            ) : (
              <>
                <CertificateEligibilityCard
                  eligibility={attendanceData?.certificateEligibility}
                />
                <EventAttendanceSection
                  eventAttendance={attendanceData?.eventAttendance ?? null}
                  timeZone={timeZone}
                />
                <SessionAttendanceList
                  sessionAttendances={attendanceData?.sessionAttendances ?? []}
                  timeZone={timeZone}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ParticipantAttendancePage() {
  return (
    <ParticipantAppShell activeTab="home">
      <AttendancePageContent />
    </ParticipantAppShell>
  );
}
