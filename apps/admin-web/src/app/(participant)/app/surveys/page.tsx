'use client';

import { useMemo, useState } from 'react';
import { AlertCircle, ClipboardCheck, RefreshCw } from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  SurveyCard,
  SurveysListSkeleton,
} from '@/features/participant-web/components/SurveyComponents';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  SURVEY_TARGET_LABELS,
  type SurveyTargetType,
} from '@/features/participant-web/api/participant-surveys';
import { useParticipantSurveys } from '@/features/participant-web/hooks/useParticipantSurveys';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

type SurveyTab = 'PENDING' | 'COMPLETED' | 'ALL';

export default function ParticipantSurveysPage() {
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const [activeTab, setActiveTab] = useState<SurveyTab>('PENDING');
  const [targetFilter, setTargetFilter] = useState<SurveyTargetType | 'ALL'>('ALL');

  const surveysQuery = useParticipantSurveys(
    editionId,
    user?.id,
    targetFilter === 'ALL' ? undefined : targetFilter,
  );

  const displayedSurveys = useMemo(() => {
    switch (activeTab) {
      case 'PENDING':
        return surveysQuery.categorized.pending;
      case 'COMPLETED':
        return surveysQuery.categorized.completed;
      case 'ALL':
      default:
        return surveysQuery.surveys;
    }
  }, [activeTab, surveysQuery.categorized, surveysQuery.surveys]);

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className="text-xl font-bold tracking-tight sm:text-2xl"
              style={{ color: 'var(--p-text-primary)' }}
            >
              Feedback &amp; Surveys
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
              Share conference and session feedback for {activeConference?.name ?? 'this event'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => surveysQuery.refetch()}
            disabled={surveysQuery.isFetching}
            className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-3 text-xs font-semibold"
            aria-label="Refresh surveys"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${surveysQuery.isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        {/* Segmented Status Tabs & Target Filter */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Survey completion status"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                {
                  id: 'PENDING' as const,
                  label: `Pending (${surveysQuery.categorized.pending.length})`,
                },
                {
                  id: 'COMPLETED' as const,
                  label: `Completed (${surveysQuery.categorized.completed.length})`,
                },
                {
                  id: 'ALL' as const,
                  label: `All (${surveysQuery.surveys.length})`,
                },
              ]
            ).map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className="min-h-[36px] rounded-lg border px-3 text-xs font-semibold transition-colors"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--p-primary)',
                          borderColor: 'var(--p-primary)',
                          color: 'var(--p-text-inverse)',
                        }
                      : {
                          backgroundColor: 'var(--p-surface)',
                          borderColor: 'var(--p-border)',
                          color: 'var(--p-text-secondary)',
                        }
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <select
            value={targetFilter}
            onChange={(e) => setTargetFilter(e.target.value as SurveyTargetType | 'ALL')}
            aria-label="Filter by survey target"
            className="p-input w-full text-sm sm:w-48"
          >
            <option value="ALL">All Types</option>
            {(['CONFERENCE', 'SESSION', 'SPEAKER'] as SurveyTargetType[]).map((target) => (
              <option key={target} value={target}>
                {SURVEY_TARGET_LABELS[target]}
              </option>
            ))}
          </select>
        </div>

        {/* Content */}
        {surveysQuery.isLoading ? (
          <SurveysListSkeleton />
        ) : surveysQuery.isError ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--p-error-light)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Could not load surveys
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {surveysQuery.error instanceof ParticipantApiError
                  ? surveysQuery.error.message
                  : 'Please check your connection and try again.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => surveysQuery.refetch()}
              className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : displayedSurveys.length === 0 ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--p-primary-light)',
                color: 'var(--p-primary)',
              }}
            >
              <ClipboardCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                {activeTab === 'PENDING'
                  ? 'All Caught Up!'
                  : activeTab === 'COMPLETED'
                    ? 'No Completed Surveys'
                    : 'No Surveys Available'}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {activeTab === 'PENDING'
                  ? 'You have completed all open feedback forms for this conference edition.'
                  : activeTab === 'COMPLETED'
                    ? 'Surveys you submit will appear here with completion confirmation.'
                    : 'There are currently no published surveys for this conference edition.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {displayedSurveys.map((survey) => (
              <SurveyCard key={survey.id} survey={survey} timeZone={timeZone} />
            ))}
          </div>
        )}
      </div>
    </ParticipantAppShell>
  );
}
