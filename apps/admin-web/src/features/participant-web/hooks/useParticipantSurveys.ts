'use client';

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ParticipantApiError } from '../api/participant-client';
import {
  participantSurveysApi,
  type SubmitSurveyResult,
  type SurveyDetail,
  type SurveyResponseSubmission,
  type SurveySummary,
  type SurveyTargetType,
} from '../api/participant-surveys';

export const participantSurveyQueryKeys = {
  all: (editionId?: string, userId?: string) =>
    ['participant', 'surveys', editionId, userId] as const,
  list: (editionId?: string, userId?: string, targetType?: SurveyTargetType | 'ALL') =>
    ['participant', 'surveys', editionId, userId, 'list', targetType ?? 'ALL'] as const,
  detail: (editionId?: string, surveyId?: string, userId?: string) =>
    ['participant', 'surveys', editionId, userId, 'detail', surveyId] as const,
};

function shouldRetrySurveyQuery(failureCount: number, err: unknown): boolean {
  if (
    err instanceof ParticipantApiError &&
    (err.status === 401 || err.status === 403 || err.status === 404)
  ) {
    return false;
  }
  return failureCount < 1;
}

export function isSurveyExpired(survey: Pick<SurveySummary, 'endDate'>): boolean {
  if (!survey.endDate) return false;
  return new Date(survey.endDate).getTime() < Date.now();
}

export function isSurveyNotStarted(survey: Pick<SurveySummary, 'startDate'>): boolean {
  if (!survey.startDate) return false;
  return new Date(survey.startDate).getTime() > Date.now();
}

export function useParticipantSurveys(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  targetType?: SurveyTargetType,
) {
  const query = useQuery<SurveySummary[]>({
    queryKey: participantSurveyQueryKeys.list(
      conferenceEditionId,
      userId,
      targetType ?? 'ALL',
    ),
    queryFn: ({ signal }) =>
      participantSurveysApi.listSurveys(
        conferenceEditionId!,
        targetType ? { targetType } : undefined,
        signal,
      ),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 60_000,
    retry: shouldRetrySurveyQuery,
  });

  const categorized = useMemo(() => {
    const list = query.data ?? [];
    const pending = list.filter((s) => !s.isCompleted && !isSurveyExpired(s));
    const completed = list.filter((s) => s.isCompleted);
    return { pending, completed };
  }, [query.data]);

  return {
    ...query,
    surveys: query.data ?? [],
    categorized,
  };
}

export function useParticipantSurveyDetail(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  surveyId: string,
) {
  return useQuery<SurveyDetail>({
    queryKey: participantSurveyQueryKeys.detail(conferenceEditionId, surveyId, userId),
    queryFn: ({ signal }) =>
      participantSurveysApi.getSurveyDetail(conferenceEditionId!, surveyId, signal),
    enabled: Boolean(conferenceEditionId && userId && surveyId),
    staleTime: 60_000,
    retry: shouldRetrySurveyQuery,
  });
}

export function useSubmitParticipantSurvey(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
  surveyId: string,
) {
  const queryClient = useQueryClient();
  return useMutation<SubmitSurveyResult, unknown, SurveyResponseSubmission>({
    mutationFn: (submission) => {
      if (!conferenceEditionId) {
        throw new Error('Select a conference edition first.');
      }
      return participantSurveysApi.submitSurveyResponse(
        conferenceEditionId,
        surveyId,
        submission,
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: participantSurveyQueryKeys.all(conferenceEditionId, userId),
      });
    },
  });
}
