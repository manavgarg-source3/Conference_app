'use client';

import Link from 'next/link';
import { Check, ChevronRight, Clock, Star } from 'lucide-react';
import {
  ParticipantBadge,
  type ParticipantBadgeVariant,
} from './ParticipantPrimitives';
import {
  SURVEY_TARGET_LABELS,
  type SurveyAnswerSubmission,
  type SurveyQuestion,
  type SurveySummary,
} from '../api/participant-surveys';
import { isSurveyExpired } from '../hooks/useParticipantSurveys';

export function formatSurveyWindowDate(isoDate: string | null, timeZone: string): string | null {
  if (!isoDate) return null;
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone,
    }).format(new Date(isoDate));
  } catch {
    return new Date(isoDate).toLocaleDateString();
  }
}

export function SurveyCard({
  survey,
  timeZone,
}: {
  survey: SurveySummary;
  timeZone: string;
}) {
  const expired = isSurveyExpired(survey);
  const targetLabel = SURVEY_TARGET_LABELS[survey.targetType] || survey.targetType;
  const targetVariant: ParticipantBadgeVariant =
    survey.targetType === 'SESSION' ? 'primary' : 'neutral';

  const statusBadge = survey.isCompleted ? (
    <ParticipantBadge label="Completed" variant="success" />
  ) : expired ? (
    <ParticipantBadge label="Expired" variant="warning" />
  ) : (
    <ParticipantBadge label="Pending" variant="primary" />
  );

  const actionLabel = survey.isCompleted
    ? survey.allowMultipleSubmissions
      ? 'Submit Another'
      : 'View Status'
    : expired
      ? 'View Details'
      : 'Take Survey';

  const endLabel = formatSurveyWindowDate(survey.endDate, timeZone);

  return (
    <Link
      href={`/app/surveys/${encodeURIComponent(survey.id)}`}
      className="p-card block p-4 transition-colors hover:border-indigo-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <ParticipantBadge label={targetLabel} variant={targetVariant} />
          {survey.isAnonymous ? <ParticipantBadge label="Anonymous" variant="neutral" /> : null}
        </div>
        {statusBadge}
      </div>

      <h2
        className="mt-2 line-clamp-2 text-sm font-bold leading-snug sm:text-base"
        style={{ color: 'var(--p-text-primary)' }}
      >
        {survey.title}
      </h2>

      {survey.description ? (
        <p
          className="mt-1 line-clamp-2 text-xs leading-relaxed"
          style={{ color: 'var(--p-text-secondary)' }}
        >
          {survey.description}
        </p>
      ) : null}

      {survey.sessionTitle ? (
        <p className="mt-2 truncate text-xs" style={{ color: 'var(--p-text-secondary)' }}>
          <span className="font-semibold">Session:</span> {survey.sessionTitle}
        </p>
      ) : null}

      {survey.speakerName ? (
        <p className="mt-0.5 truncate text-xs" style={{ color: 'var(--p-text-secondary)' }}>
          <span className="font-semibold">Speaker:</span> {survey.speakerName}
        </p>
      ) : null}

      {endLabel ? (
        <p className="mt-1.5 text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
          {expired ? `Closed: ${endLabel}` : `Closes: ${endLabel}`}
        </p>
      ) : null}

      <div
        className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs"
        style={{ borderColor: 'var(--p-border)', color: 'var(--p-text-secondary)' }}
      >
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            ~{survey.estimatedMinutes} min &middot; {survey.questionCount}{' '}
            {survey.questionCount === 1 ? 'question' : 'questions'}
          </span>
        </span>
        <span
          className="inline-flex items-center gap-0.5 font-semibold"
          style={{ color: 'var(--p-primary)' }}
        >
          <span>{actionLabel}</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export function SurveyQuestionRenderer({
  question,
  index,
  totalQuestions,
  answer,
  onChangeAnswer,
  error,
  readOnly = false,
}: {
  question: SurveyQuestion;
  index: number;
  totalQuestions: number;
  answer: SurveyAnswerSubmission | undefined;
  onChangeAnswer: (answer: SurveyAnswerSubmission) => void;
  error?: string;
  readOnly?: boolean;
}) {
  const minRating = Number.isFinite(question.minRating) ? question.minRating : 1;
  const maxRating = Number.isFinite(question.maxRating) ? question.maxRating : 5;
  const ratingRange: number[] = [];
  for (let r = minRating; r <= maxRating; r += 1) {
    ratingRange.push(r);
  }

  return (
    <section
      className="p-card space-y-3 p-4 sm:p-5"
      style={error ? { borderColor: 'var(--p-error)', borderWidth: '1.5px' } : undefined}
      aria-labelledby={`question-title-${question.id}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[11px] font-bold uppercase tracking-wider"
          style={{ color: 'var(--p-text-muted)' }}
        >
          Question {index + 1} of {totalQuestions}
        </span>
        <ParticipantBadge
          label={question.isRequired ? 'Required' : 'Optional'}
          variant={question.isRequired ? 'warning' : 'neutral'}
        />
      </div>

      <h2
        id={`question-title-${question.id}`}
        className="text-sm font-bold leading-snug sm:text-base"
        style={{ color: 'var(--p-text-primary)' }}
      >
        {question.questionText}
      </h2>

      {question.helpText ? (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
          {question.helpText}
        </p>
      ) : null}

      {/* Question Input */}
      <div className="pt-1">
        {question.questionType === 'RATING_5' ? (
          <div
            role="radiogroup"
            aria-label={question.questionText}
            className="grid grid-cols-5 gap-2"
          >
            {ratingRange.map((rate) => {
              const selected = answer?.ratingValue === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={readOnly}
                  onClick={() =>
                    onChangeAnswer({ questionId: question.id, ratingValue: rate })
                  }
                  className="flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-bold transition-colors disabled:opacity-60"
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
                          color: 'var(--p-text-primary)',
                        }
                  }
                >
                  <Star
                    className="mb-0.5 h-3.5 w-3.5"
                    fill={selected ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span>{rate}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {question.questionType === 'SINGLE_CHOICE' ? (
          <div role="radiogroup" aria-label={question.questionText} className="space-y-2">
            {question.options.map((option) => {
              const selected = answer?.selectedOptions?.[0] === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={readOnly}
                  onClick={() =>
                    onChangeAnswer({ questionId: question.id, selectedOptions: [option] })
                  }
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors disabled:opacity-60"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--p-primary-light)',
                          borderColor: 'var(--p-primary)',
                          color: 'var(--p-text-primary)',
                        }
                      : {
                          backgroundColor: 'var(--p-surface)',
                          borderColor: 'var(--p-border)',
                          color: 'var(--p-text-primary)',
                        }
                  }
                >
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
                    style={{
                      borderColor: selected ? 'var(--p-primary)' : 'var(--p-text-muted)',
                    }}
                  >
                    {selected ? (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: 'var(--p-primary)' }}
                      />
                    ) : null}
                  </span>
                  <span className="font-medium leading-snug">{option}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {question.questionType === 'MULTIPLE_CHOICE' ? (
          <div role="group" aria-label={question.questionText} className="space-y-2">
            {question.options.map((option) => {
              const current = answer?.selectedOptions ?? [];
              const selected = current.includes(option);
              const toggle = () => {
                const next = selected
                  ? current.filter((item) => item !== option)
                  : [...current, option];
                onChangeAnswer({ questionId: question.id, selectedOptions: next });
              };
              return (
                <button
                  key={option}
                  type="button"
                  role="checkbox"
                  aria-checked={selected}
                  disabled={readOnly}
                  onClick={toggle}
                  className="flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors disabled:opacity-60"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--p-primary-light)',
                          borderColor: 'var(--p-primary)',
                          color: 'var(--p-text-primary)',
                        }
                      : {
                          backgroundColor: 'var(--p-surface)',
                          borderColor: 'var(--p-border)',
                          color: 'var(--p-text-primary)',
                        }
                  }
                >
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--p-primary)',
                            borderColor: 'var(--p-primary)',
                            color: '#ffffff',
                          }
                        : {
                            borderColor: 'var(--p-text-muted)',
                          }
                    }
                  >
                    {selected ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                  </span>
                  <span className="font-medium leading-snug">{option}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {question.questionType === 'BOOLEAN' ? (
          <div role="radiogroup" aria-label={question.questionText} className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Yes', value: true },
              { label: 'No', value: false },
            ].map((item) => {
              const selected = answer?.booleanValue === item.value;
              return (
                <button
                  key={item.label}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={readOnly}
                  onClick={() =>
                    onChangeAnswer({ questionId: question.id, booleanValue: item.value })
                  }
                  className="min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60"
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
                          color: 'var(--p-text-primary)',
                        }
                  }
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : null}

        {question.questionType === 'TEXT' ? (
          <div className="space-y-1">
            <textarea
              rows={4}
              maxLength={2000}
              disabled={readOnly}
              aria-label={question.questionText}
              value={answer?.textValue ?? ''}
              onChange={(e) =>
                onChangeAnswer({ questionId: question.id, textValue: e.target.value })
              }
              placeholder="Share your feedback or comments..."
              className="p-input min-h-[104px] resize-y text-sm disabled:opacity-65"
            />
            <div className="flex justify-end">
              <span className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                {(answer?.textValue ?? '').length}/2000
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--p-error-text)' }}>
          {error}
        </p>
      ) : null}
    </section>
  );
}

export function SurveysListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading surveys">
      {[0, 1, 2].map((i) => (
        <div key={i} className="p-card animate-pulse space-y-3 p-4">
          <div className="flex justify-between">
            <div className="h-5 w-24 rounded bg-[var(--p-border)]" />
            <div className="h-5 w-20 rounded bg-[var(--p-border)]" />
          </div>
          <div className="h-4 w-3/4 rounded bg-[var(--p-border)]" />
          <div className="h-3.5 w-1/2 rounded bg-[var(--p-border)]" />
        </div>
      ))}
    </div>
  );
}
