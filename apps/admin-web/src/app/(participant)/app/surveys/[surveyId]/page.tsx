'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Send,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import { ParticipantBadge } from '@/features/participant-web/components/ParticipantPrimitives';
import {
  SurveyQuestionRenderer,
  formatSurveyWindowDate,
} from '@/features/participant-web/components/SurveyComponents';
import {
  SURVEY_TARGET_LABELS,
  type SurveyAnswerSubmission,
} from '@/features/participant-web/api/participant-surveys';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  isSurveyExpired,
  isSurveyNotStarted,
  useParticipantSurveyDetail,
  useSubmitParticipantSurvey,
} from '@/features/participant-web/hooks/useParticipantSurveys';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

function createSurveySubmissionUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return '00000000-0000-4000-8000-000000000000';
}

export default function ParticipantSurveyDetailPage() {
  const params = useParams<{ surveyId: string }>();
  const surveyId = typeof params?.surveyId === 'string' ? params.surveyId : '';
  const { user, activeConference } = useParticipantSession();
  const editionId = activeConference?.id;
  const timeZone = activeConference?.timezone || 'UTC';

  const surveyQuery = useParticipantSurveyDetail(editionId, user?.id, surveyId);
  const submitMutation = useSubmitParticipantSurvey(editionId, user?.id, surveyId);

  const [answers, setAnswers] = useState<Record<string, SurveyAnswerSubmission>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submissionResult, setSubmissionResult] = useState<{
    responseId: string;
    submittedAt: string;
    message: string;
  } | null>(null);
  const clientSubmissionIdRef = useRef<string>(createSurveySubmissionUuid());

  const survey = surveyQuery.data;
  const expired = survey ? isSurveyExpired(survey) : false;
  const notStarted = survey ? isSurveyNotStarted(survey) : false;
  const lockedPreviousSingleSubmission = Boolean(
    survey?.isCompleted && !survey?.allowMultipleSubmissions,
  );
  const isReadOnly = Boolean(
    lockedPreviousSingleSubmission || expired || notStarted || submissionResult,
  );

  const handleAnswerChange = (nextAnswer: SurveyAnswerSubmission) => {
    setAnswers((prev) => ({
      ...prev,
      [nextAnswer.questionId]: nextAnswer,
    }));
    setSubmitError(null);
    if (validationErrors[nextAnswer.questionId]) {
      setValidationErrors((prev) => {
        const updated = { ...prev };
        delete updated[nextAnswer.questionId];
        return updated;
      });
    }
  };

  const buildCleanedAnswers = (): SurveyAnswerSubmission[] => {
    if (!survey) return [];
    const cleaned: SurveyAnswerSubmission[] = [];
    for (const q of survey.questions) {
      const ans = answers[q.id];
      if (!ans) continue;
      if (q.questionType === 'RATING_5' && typeof ans.ratingValue === 'number') {
        cleaned.push({ questionId: q.id, ratingValue: ans.ratingValue });
      } else if (
        (q.questionType === 'SINGLE_CHOICE' || q.questionType === 'MULTIPLE_CHOICE') &&
        ans.selectedOptions &&
        ans.selectedOptions.length > 0
      ) {
        cleaned.push({ questionId: q.id, selectedOptions: ans.selectedOptions });
      } else if (q.questionType === 'BOOLEAN' && typeof ans.booleanValue === 'boolean') {
        cleaned.push({ questionId: q.id, booleanValue: ans.booleanValue });
      } else if (q.questionType === 'TEXT' && ans.textValue && ans.textValue.trim().length > 0) {
        cleaned.push({ questionId: q.id, textValue: ans.textValue.trim() });
      }
    }
    return cleaned;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!survey || isReadOnly || submitMutation.isPending) return;

    const fieldErrors: Record<string, string> = {};
    for (const q of survey.questions) {
      if (!q.isRequired) continue;
      const ans = answers[q.id];
      let hasValue = false;
      if (q.questionType === 'RATING_5') {
        hasValue = typeof ans?.ratingValue === 'number';
      } else if (q.questionType === 'SINGLE_CHOICE' || q.questionType === 'MULTIPLE_CHOICE') {
        hasValue = Boolean(ans?.selectedOptions && ans.selectedOptions.length > 0);
      } else if (q.questionType === 'BOOLEAN') {
        hasValue = typeof ans?.booleanValue === 'boolean';
      } else if (q.questionType === 'TEXT') {
        hasValue = Boolean(ans?.textValue && ans.textValue.trim().length > 0);
      }
      if (!hasValue) {
        fieldErrors[q.id] = 'This question is required.';
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      setValidationErrors(fieldErrors);
      setSubmitError('Please complete all required questions before submitting.');
      return;
    }

    const cleanedAnswers = buildCleanedAnswers();
    if (cleanedAnswers.length === 0) {
      setSubmitError('Please answer at least one question before submitting.');
      return;
    }

    setSubmitError(null);
    try {
      const res = await submitMutation.mutateAsync({
        clientSubmissionId: clientSubmissionIdRef.current,
        answers: cleanedAnswers,
      });
      setSubmissionResult(res);
      clientSubmissionIdRef.current = createSurveySubmissionUuid();
    } catch (err) {
      setSubmitError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Failed to submit survey response. Please try again.',
      );
    }
  };

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="mx-auto max-w-2xl space-y-4">
        <Link
          href="/app/surveys"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold hover:underline"
          style={{ color: 'var(--p-primary)' }}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Surveys</span>
        </Link>

        {surveyQuery.isLoading ? (
          <div className="p-card animate-pulse space-y-3 p-5">
            <div className="h-5 w-1/3 rounded bg-[var(--p-border)]" />
            <div className="h-6 w-2/3 rounded bg-[var(--p-border)]" />
            <div className="h-24 w-full rounded bg-[var(--p-border)]" />
          </div>
        ) : surveyQuery.isError || !survey ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--p-error-light)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h1 className="text-base font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Survey Unavailable
              </h1>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {surveyQuery.error instanceof ParticipantApiError &&
                surveyQuery.error.status !== 404 &&
                surveyQuery.error.status !== 403
                  ? surveyQuery.error.message
                  : 'This survey could not be found, is not published yet, or does not belong to the selected conference edition.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {surveyQuery.error instanceof ParticipantApiError &&
              surveyQuery.error.status !== 404 &&
              surveyQuery.error.status !== 403 ? (
                <button
                  type="button"
                  onClick={() => surveyQuery.refetch()}
                  className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              ) : null}
              <Link
                href="/app/surveys"
                className="p-btn-primary inline-flex min-h-[40px] items-center px-4 text-xs font-semibold"
              >
                Return to Surveys
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Metadata Header Card */}
            <section className="p-card space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-1.5">
                <ParticipantBadge
                  label={SURVEY_TARGET_LABELS[survey.targetType] || survey.targetType}
                  variant={survey.targetType === 'SESSION' ? 'primary' : 'neutral'}
                />
                {survey.isCompleted ? (
                  <ParticipantBadge label="Completed" variant="success" />
                ) : null}
                {expired && !survey.isCompleted ? (
                  <ParticipantBadge label="Expired" variant="warning" />
                ) : null}
                {survey.isAnonymous ? (
                  <ParticipantBadge label="Anonymous" variant="neutral" />
                ) : null}
              </div>

              <h1
                className="text-lg font-bold leading-snug sm:text-xl"
                style={{ color: 'var(--p-text-primary)' }}
              >
                {survey.title}
              </h1>

              {survey.description ? (
                <p
                  className="whitespace-pre-line text-sm leading-relaxed"
                  style={{ color: 'var(--p-text-secondary)' }}
                >
                  {survey.description}
                </p>
              ) : null}

              <div
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs"
                style={{ color: 'var(--p-text-secondary)' }}
              >
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    ~{survey.estimatedMinutes} min &middot; {survey.questions.length}{' '}
                    {survey.questions.length === 1 ? 'question' : 'questions'}
                  </span>
                </span>
                {survey.startDate ? (
                  <span>Opens: {formatSurveyWindowDate(survey.startDate, timeZone)}</span>
                ) : null}
                {survey.endDate ? (
                  <span>Closes: {formatSurveyWindowDate(survey.endDate, timeZone)}</span>
                ) : null}
              </div>

              {survey.sessionTitle && survey.sessionId ? (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                  style={{
                    backgroundColor: 'var(--p-surface-subtle)',
                    borderColor: 'var(--p-border)',
                  }}
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Calendar
                      className="h-3.5 w-3.5"
                      style={{ color: 'var(--p-primary)' }}
                      aria-hidden="true"
                    />
                    <span>Session: {survey.sessionTitle}</span>
                  </span>
                  <Link
                    href={`/app/schedule/${encodeURIComponent(survey.sessionId)}`}
                    className="font-semibold hover:underline"
                    style={{ color: 'var(--p-primary)' }}
                  >
                    View Session
                  </Link>
                </div>
              ) : null}

              {survey.speakerName ? (
                <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                  <span className="font-semibold">Speaker:</span> {survey.speakerName}
                </p>
              ) : null}
            </section>

            {/* Submission Success Banner */}
            {submissionResult ? (
              <section
                role="status"
                className="p-card space-y-3 border p-5 text-center"
                style={{
                  backgroundColor: 'var(--p-success-light)',
                  borderColor: 'var(--p-success)',
                }}
              >
                <CheckCircle2
                  className="mx-auto h-8 w-8"
                  style={{ color: 'var(--p-success-text)' }}
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold" style={{ color: 'var(--p-success-text)' }}>
                  Thank You!
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-primary)' }}>
                  {submissionResult.message || 'Your survey response has been recorded.'}
                </p>
                <div className="pt-1">
                  <Link
                    href="/app/surveys"
                    className="p-btn-primary inline-flex min-h-[40px] items-center px-4 text-xs font-semibold"
                  >
                    Return to Feedback Hub
                  </Link>
                </div>
              </section>
            ) : null}

            {/* Already Completed Notice */}
            {lockedPreviousSingleSubmission && !submissionResult ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                style={{
                  backgroundColor: 'var(--p-success-light)',
                  borderColor: 'var(--p-success)',
                  color: 'var(--p-success-text)',
                }}
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-bold">Already Submitted</p>
                  <p>
                    You submitted feedback for this survey
                    {survey.completedAt
                      ? ` on ${formatSurveyWindowDate(survey.completedAt, timeZone)}`
                      : ''}
                    . Duplicate responses are disabled for this form.
                  </p>
                </div>
              </div>
            ) : null}

            {/* Expired / Not Started Notice */}
            {expired && !lockedPreviousSingleSubmission && !submissionResult ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                style={{
                  backgroundColor: 'var(--p-warning-light)',
                  borderColor: 'var(--p-warning)',
                  color: 'var(--p-warning-text)',
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="font-medium">
                  This survey closed on {formatSurveyWindowDate(survey.endDate, timeZone)}.
                  Responses are no longer accepted.
                </p>
              </div>
            ) : null}

            {notStarted && !submissionResult ? (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border p-3.5 text-xs"
                style={{
                  backgroundColor: 'var(--p-warning-light)',
                  borderColor: 'var(--p-warning)',
                  color: 'var(--p-warning-text)',
                }}
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="font-medium">
                  This survey opens on {formatSurveyWindowDate(survey.startDate, timeZone)}.
                </p>
              </div>
            ) : null}

            {/* Survey Questions Form */}
            {!submissionResult ? (
              <form onSubmit={handleSubmit} noValidate className="space-y-3">
                {submitError ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
                    style={{
                      backgroundColor: 'var(--p-error-light)',
                      borderColor: 'var(--p-error)',
                      color: 'var(--p-error-text)',
                    }}
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <p className="font-medium">{submitError}</p>
                  </div>
                ) : null}

                {survey.questions.map((question, idx) => (
                  <SurveyQuestionRenderer
                    key={question.id}
                    question={question}
                    index={idx}
                    totalQuestions={survey.questions.length}
                    answer={answers[question.id]}
                    onChangeAnswer={handleAnswerChange}
                    error={validationErrors[question.id]}
                    readOnly={isReadOnly || submitMutation.isPending}
                  />
                ))}

                {!isReadOnly && survey.questions.length > 0 ? (
                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={submitMutation.isPending}
                      className="p-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-6 text-sm font-semibold disabled:opacity-60 sm:w-auto"
                    >
                      {submitMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {submitMutation.isPending ? 'Submitting...' : 'Submit Feedback'}
                      </span>
                    </button>
                  </div>
                ) : null}
              </form>
            ) : null}
          </>
        )}
      </div>
    </ParticipantAppShell>
  );
}
