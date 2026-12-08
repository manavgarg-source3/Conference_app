import { useState, useEffect, useCallback, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { surveyApi } from '../../../api/survey.api';
import { SurveyOfflineService } from '../services/survey-offline.service';
import { useNetworkStatus } from '../../network/useNetworkStatus';
import { useAuth } from '../../auth/AuthContext';
import type {
  SurveySummary,
  SurveyDetail,
  SurveyResponseSubmission,
  OfflinePendingSubmission,
} from '../../../types/survey';

export const SURVEY_QUERY_KEYS = {
  all: ['surveys'] as const,
  list: (conferenceEditionId: string) => [...SURVEY_QUERY_KEYS.all, 'list', conferenceEditionId] as const,
  detail: (conferenceEditionId: string, surveyId: string) =>
    [...SURVEY_QUERY_KEYS.all, 'detail', conferenceEditionId, surveyId] as const,
  session: (conferenceEditionId: string, sessionId: string) =>
    [...SURVEY_QUERY_KEYS.all, 'session', conferenceEditionId, sessionId] as const,
};

export function useSurveys(conferenceEditionId: string) {
  const queryClient = useQueryClient();
  const { isConnected } = useNetworkStatus();
  const { selectedMembership } = useAuth();
  const membershipId = selectedMembership?.conferenceEditionId === conferenceEditionId
    ? selectedMembership.id
    : '';
  const [offlineQueue, setOfflineQueue] = useState<OfflinePendingSubmission[]>([]);
  const [offlineQueueError, setOfflineQueueError] = useState<string | null>(null);

  // Load offline queue
  const loadOfflineQueue = useCallback(async () => {
    if (!conferenceEditionId || !membershipId) {
      setOfflineQueue([]);
      return;
    }
    try {
      const queue = await SurveyOfflineService.getQueue(conferenceEditionId, membershipId);
      setOfflineQueue(queue);
      setOfflineQueueError(null);
    } catch (error) {
      setOfflineQueueError(error instanceof Error ? error.message : 'Saved survey answers could not be read.');
    }
  }, [conferenceEditionId, membershipId]);

  useEffect(() => {
    loadOfflineQueue();
  }, [loadOfflineQueue]);

  // Sync queue when reconnected
  useEffect(() => {
    if (isConnected && membershipId && offlineQueue.length > 0) {
      SurveyOfflineService.syncQueue(conferenceEditionId, membershipId).then(() => {
        loadOfflineQueue();
        queryClient.invalidateQueries({ queryKey: SURVEY_QUERY_KEYS.list(conferenceEditionId) });
      }).catch((error: unknown) => {
        setOfflineQueueError(error instanceof Error ? error.message : 'Survey answers could not be synchronized.');
      });
    }
  }, [isConnected, membershipId, offlineQueue.length, conferenceEditionId, loadOfflineQueue, queryClient]);

  // Query survey list
  const {
    data: surveys = [],
    isLoading,
    isRefetching,
    refetch,
    error,
  } = useQuery<SurveySummary[]>({
    queryKey: SURVEY_QUERY_KEYS.list(conferenceEditionId),
    queryFn: () => surveyApi.listSurveys(conferenceEditionId),
    enabled: Boolean(conferenceEditionId),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  // Categorize surveys
  const categorized = useMemo(() => {
    const pending: SurveySummary[] = [];
    const completed: SurveySummary[] = [];
    const expired: SurveySummary[] = [];

    const now = new Date().getTime();

    surveys.forEach((s) => {
      const isPast = s.endDate ? new Date(s.endDate).getTime() < now : false;

      if (s.isCompleted) {
        completed.push(s);
      } else if (isPast) {
        expired.push(s);
      } else {
        pending.push(s);
      }
    });

    return {
      pending,
      completed,
      expired,
      total: surveys.length,
    };
  }, [surveys]);

  return {
    surveys,
    categorized,
    isLoading,
    isRefetching,
    refetch,
    error,
    offlineQueue,
    offlineQueueError,
    refreshQueue: loadOfflineQueue,
  };
}

export function useSurveyDetail(conferenceEditionId: string, surveyId: string) {
  const queryClient = useQueryClient();
  const { isConnected } = useNetworkStatus();
  const { selectedMembership } = useAuth();
  const membershipId = selectedMembership?.conferenceEditionId === conferenceEditionId
    ? selectedMembership.id
    : '';

  const {
    data: survey,
    isLoading,
    error,
    refetch,
  } = useQuery<SurveyDetail>({
    queryKey: SURVEY_QUERY_KEYS.detail(conferenceEditionId, surveyId),
    queryFn: () => surveyApi.getSurveyDetail(conferenceEditionId, surveyId),
    enabled: Boolean(conferenceEditionId && surveyId),
    staleTime: 1000 * 60 * 10,
  });

  const submitMutation = useMutation({
    mutationFn: async (payload: SurveyResponseSubmission) => {
      if (!isConnected) {
        if (!membershipId) {
          throw new Error('Select this conference before saving a survey response offline.');
        }
        // Enqueue offline
        const item = await SurveyOfflineService.enqueueSubmission(
          conferenceEditionId,
          membershipId,
          surveyId,
          survey?.title || 'Survey',
          payload
        );
        return {
          responseId: item.queueId,
          submittedAt: item.queuedAt,
          message: 'Saved offline. Submission will synchronize automatically when online.',
          isOfflineQueued: true,
        };
      }

      // Online submission
      const res = await surveyApi.submitSurveyResponse(conferenceEditionId, surveyId, payload);
      return { ...res, isOfflineQueued: false };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SURVEY_QUERY_KEYS.list(conferenceEditionId) });
      queryClient.invalidateQueries({ queryKey: SURVEY_QUERY_KEYS.detail(conferenceEditionId, surveyId) });
    },
  });

  return {
    survey,
    isLoading,
    error,
    refetch,
    submitSurvey: submitMutation.mutateAsync,
    isSubmitting: submitMutation.isPending,
    submitError: submitMutation.error,
  };
}

export function useSessionSurvey(conferenceEditionId: string, sessionId: string) {
  return useQuery<SurveyDetail | null>({
    queryKey: SURVEY_QUERY_KEYS.session(conferenceEditionId, sessionId),
    queryFn: () => surveyApi.getSessionSurvey(conferenceEditionId, sessionId),
    enabled: Boolean(conferenceEditionId && sessionId),
    staleTime: 1000 * 60 * 10,
  });
}
