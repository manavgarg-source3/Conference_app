import AsyncStorage from '@react-native-async-storage/async-storage';
import { SurveyOfflineService } from '../../../src/features/surveys/services/survey-offline.service';
import { surveyApi } from '../../../src/api/survey.api';
import type { SurveyResponseSubmission } from '../../../src/types/survey';

jest.mock('../../../src/api/survey.api', () => ({
  surveyApi: {
    submitSurveyResponse: jest.fn(),
  },
}));

describe('SurveyOfflineService', () => {
  const editionId = 'conf-ed-101';
  const membershipId = 'membership-101';
  const otherMembershipId = 'membership-202';
  const otherEditionId = 'conf-ed-202';
  const surveyId = 'survey-abc';
  const surveyTitle = 'Keynote Feedback';
  const mockSubmission: SurveyResponseSubmission = {
    clientSubmissionId: 'client-sub-1',
    answers: [
      { questionId: 'q1', ratingValue: 5 },
      { questionId: 'q2', textValue: 'Great presentation!' },
    ],
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    if ((AsyncStorage as any).__resetStore) {
      (AsyncStorage as any).__resetStore();
    } else {
      await AsyncStorage.clear();
    }
  });

  it('starts with an empty queue', async () => {
    const queue = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queue).toEqual([]);
    const hasPending = await SurveyOfflineService.hasPendingSubmissions(editionId, membershipId);
    expect(hasPending).toBe(false);
  });

  it('enqueues pending submissions accurately', async () => {
    await SurveyOfflineService.enqueueSubmission(
      editionId,
      membershipId,
      surveyId,
      surveyTitle,
      mockSubmission
    );

    const queue = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queue).toHaveLength(1);
    expect(queue[0].surveyId).toBe(surveyId);
    expect(queue[0].surveyTitle).toBe(surveyTitle);
    expect(queue[0].payload.clientSubmissionId).toBe('client-sub-1');
    expect(queue[0].retryCount).toBe(0);
    expect(queue[0].payload.answers).toEqual(mockSubmission.answers);

    const hasPending = await SurveyOfflineService.hasPendingSubmissions(editionId, membershipId);
    expect(hasPending).toBe(true);
  });

  it('removes a specific submission from queue by queueId', async () => {
    const item1 = await SurveyOfflineService.enqueueSubmission(
      editionId,
      membershipId,
      surveyId,
      surveyTitle,
      mockSubmission
    );
    const item2 = await SurveyOfflineService.enqueueSubmission(
      editionId,
      membershipId,
      'survey-xyz',
      'Workshop Feedback',
      {
        clientSubmissionId: 'client-sub-2',
        answers: [{ questionId: 'q3', booleanValue: true }],
      }
    );

    let queue = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queue).toHaveLength(2);

    await SurveyOfflineService.removeQueueItem(editionId, membershipId, item1.queueId);
    queue = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queue).toHaveLength(1);
    expect(queue[0].queueId).toBe(item2.queueId);
  });

  it('clears all queued submissions', async () => {
    await SurveyOfflineService.enqueueSubmission(
      editionId,
      membershipId,
      surveyId,
      surveyTitle,
      mockSubmission
    );
    await SurveyOfflineService.clearQueue(editionId, membershipId);

    const queue = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queue).toHaveLength(0);
  });

  it('syncs pending submissions successfully and purges from queue', async () => {
    (surveyApi.submitSurveyResponse as jest.Mock).mockResolvedValue({
      id: 'resp-server-1',
      surveyId,
      submittedAt: new Date().toISOString(),
      clientSubmissionId: 'client-sub-1',
    });

    await SurveyOfflineService.enqueueSubmission(
      editionId,
      membershipId,
      surveyId,
      surveyTitle,
      mockSubmission
    );

    const result = await SurveyOfflineService.syncQueue(editionId, membershipId);
    expect(result.syncedCount).toBe(1);
    expect(result.failedCount).toBe(0);
    expect(surveyApi.submitSurveyResponse).toHaveBeenCalledWith(
      editionId,
      surveyId,
      expect.objectContaining({
        clientSubmissionId: 'client-sub-1',
        answers: mockSubmission.answers,
      })
    );

    const queueAfter = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queueAfter).toHaveLength(0);
  });

  it('increments retry count on transient network failure during sync', async () => {
    (surveyApi.submitSurveyResponse as jest.Mock).mockRejectedValue(new Error('Network error'));

    await SurveyOfflineService.enqueueSubmission(
      editionId,
      membershipId,
      surveyId,
      surveyTitle,
      mockSubmission
    );

    const result = await SurveyOfflineService.syncQueue(editionId, membershipId);
    expect(result.syncedCount).toBe(0);
    expect(result.failedCount).toBe(1);

    const queueAfter = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queueAfter).toHaveLength(1);
    expect(queueAfter[0].retryCount).toBe(1);
    expect(queueAfter[0].status).toBe('FAILED');
  });

  it('keeps answers isolated by conference and participant across account switches', async () => {
    await SurveyOfflineService.enqueueSubmission(editionId, membershipId, surveyId, surveyTitle, mockSubmission);
    await SurveyOfflineService.enqueueSubmission(otherEditionId, otherMembershipId, surveyId, surveyTitle, mockSubmission);

    expect(await SurveyOfflineService.getQueue(editionId, otherMembershipId)).toEqual([]);
    expect(await SurveyOfflineService.getQueue(otherEditionId, membershipId)).toEqual([]);
    expect(await SurveyOfflineService.getQueue(editionId, membershipId)).toHaveLength(1);
    expect(await SurveyOfflineService.getQueue(otherEditionId, otherMembershipId)).toHaveLength(1);
  });

  it('retains a queued answer when the server rejects it as already submitted', async () => {
    (surveyApi.submitSurveyResponse as jest.Mock).mockRejectedValue({
      response: { status: 409, data: { error: { code: 'ALREADY_SUBMITTED' }, message: 'Already submitted' } },
    });
    await SurveyOfflineService.enqueueSubmission(editionId, membershipId, surveyId, surveyTitle, mockSubmission);

    const result = await SurveyOfflineService.syncQueue(editionId, membershipId);
    expect(result).toEqual({ syncedCount: 0, failedCount: 1 });
    expect(await SurveyOfflineService.getQueue(editionId, membershipId)).toHaveLength(1);
  });

  it('recovers a lost response by retrying with the same idempotency key', async () => {
    (surveyApi.submitSurveyResponse as jest.Mock)
      .mockRejectedValueOnce(new Error('Connection lost after server accepted submission'))
      .mockResolvedValueOnce({ responseId: 'server-response', submittedAt: new Date().toISOString(), message: 'Survey response already processed' });
    await SurveyOfflineService.enqueueSubmission(editionId, membershipId, surveyId, surveyTitle, mockSubmission);

    await SurveyOfflineService.syncQueue(editionId, membershipId);
    const queuedAfterLostResponse = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(queuedAfterLostResponse).toHaveLength(1);
    const originalSubmissionId = queuedAfterLostResponse[0]!.payload.clientSubmissionId;

    const retry = await SurveyOfflineService.syncQueue(editionId, membershipId);
    expect(retry).toEqual({ syncedCount: 1, failedCount: 0 });
    expect(surveyApi.submitSurveyResponse).toHaveBeenLastCalledWith(
      editionId,
      surveyId,
      expect.objectContaining({ clientSubmissionId: originalSubmissionId })
    );
    expect(await SurveyOfflineService.getQueue(editionId, membershipId)).toEqual([]);
  });

  it('uses the same idempotency key when duplicate synchronization attempts overlap', async () => {
    (surveyApi.submitSurveyResponse as jest.Mock).mockResolvedValue({
      responseId: 'server-response',
      submittedAt: new Date().toISOString(),
      message: 'Survey response submitted successfully',
    });
    await SurveyOfflineService.enqueueSubmission(editionId, membershipId, surveyId, surveyTitle, mockSubmission);

    await Promise.all([
      SurveyOfflineService.syncQueue(editionId, membershipId),
      SurveyOfflineService.syncQueue(editionId, membershipId),
    ]);

    const submittedPayloads = (surveyApi.submitSurveyResponse as jest.Mock).mock.calls.map((call) => call[2]);
    expect(submittedPayloads).toHaveLength(2);
    expect(submittedPayloads[0].clientSubmissionId).toBe(submittedPayloads[1].clientSubmissionId);
  });

  it.each([
    ['survey expired before synchronization', 'Survey has expired'],
    ['survey questions changed before synchronization', 'Question no longer belongs to survey'],
  ])('retains answers when %s', async (_scenario, message) => {
    (surveyApi.submitSurveyResponse as jest.Mock).mockRejectedValue({
      response: { status: 400, data: { message } },
    });
    await SurveyOfflineService.enqueueSubmission(editionId, membershipId, surveyId, surveyTitle, mockSubmission);

    const result = await SurveyOfflineService.syncQueue(editionId, membershipId);
    const remaining = await SurveyOfflineService.getQueue(editionId, membershipId);
    expect(result).toEqual({ syncedCount: 0, failedCount: 1 });
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.status).toBe('FAILED');
    expect(remaining[0]?.payload.answers).toEqual(mockSubmission.answers);
  });

  it('preserves malformed stored queue data instead of presenting it as empty', async () => {
    const key = '@conference_platform_offline_surveys_conf-ed-101_membership-101';
    await AsyncStorage.setItem(key, '{not-json');

    await expect(SurveyOfflineService.getQueue(editionId, membershipId)).rejects.toThrow('remain stored');
    expect(await AsyncStorage.getItem(key)).toBe('{not-json');
  });
});
