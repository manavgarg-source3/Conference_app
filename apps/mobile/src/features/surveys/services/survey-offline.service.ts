import AsyncStorage from '@react-native-async-storage/async-storage';
import { surveyApi } from '../../../api/survey.api';
import type { OfflinePendingSubmission, SurveyResponseSubmission } from '../../../types/survey';

const QUEUE_STORAGE_KEY_PREFIX = '@conference_platform_offline_surveys_';

export class SurveyOfflineService {
  private static getStorageKey(conferenceEditionId: string, membershipId: string): string {
    return `${QUEUE_STORAGE_KEY_PREFIX}${conferenceEditionId}_${membershipId}`;
  }

  /**
   * Get all queued offline submissions for an edition
   */
  static async getQueue(
    conferenceEditionId: string,
    membershipId: string
  ): Promise<OfflinePendingSubmission[]> {
    const raw = await AsyncStorage.getItem(this.getStorageKey(conferenceEditionId, membershipId));
    if (!raw) return [];
    try {
      return JSON.parse(raw) as OfflinePendingSubmission[];
    } catch {
      // Keep the stored value untouched so malformed data cannot silently erase queued answers.
      throw new Error('Saved survey answers could not be read. They remain stored on this device.');
    }
  }

  /**
   * Enqueue a pending survey submission
   */
  static async enqueueSubmission(
    conferenceEditionId: string,
    membershipId: string,
    surveyId: string,
    surveyTitle: string,
    payload: SurveyResponseSubmission
  ): Promise<OfflinePendingSubmission> {
    const queue = await this.getQueue(conferenceEditionId, membershipId);

    // Client submission ID guarantees idempotency
    const clientSubmissionId =
      payload.clientSubmissionId ||
      'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });

    const item: OfflinePendingSubmission = {
      queueId: `queue_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      conferenceEditionId,
      membershipId,
      surveyId,
      surveyTitle,
      payload: {
        ...payload,
        clientSubmissionId,
      },
      queuedAt: new Date().toISOString(),
      retryCount: 0,
      status: 'PENDING',
    };

    queue.push(item);
    await AsyncStorage.setItem(this.getStorageKey(conferenceEditionId, membershipId), JSON.stringify(queue));
    return item;
  }

  /**
   * Process all pending submissions in the queue
   */
  static async syncQueue(
    conferenceEditionId: string,
    membershipId: string
  ): Promise<{ syncedCount: number; failedCount: number }> {
    const queue = await this.getQueue(conferenceEditionId, membershipId);
    if (queue.length === 0) {
      return { syncedCount: 0, failedCount: 0 };
    }

    const remaining: OfflinePendingSubmission[] = [];
    let syncedCount = 0;
    let failedCount = 0;

    for (const item of queue) {
      try {
        if (item.conferenceEditionId !== conferenceEditionId || item.membershipId !== membershipId) {
          throw new Error('Queued answer belongs to a different conference participant.');
        }
        await surveyApi.submitSurveyResponse(
          item.conferenceEditionId,
          item.surveyId,
          item.payload
        );
        syncedCount++;
      } catch (err: any) {
        // A duplicate-submission error does not prove that this queued payload was saved.
        // Retain every non-2xx response for recovery or user review.
        failedCount++;
        remaining.push({
          ...item,
          retryCount: item.retryCount + 1,
          status: 'FAILED',
          errorMessage: err?.response?.data?.message || err?.message || 'Network sync failed',
        });
      }
    }

    await AsyncStorage.setItem(this.getStorageKey(conferenceEditionId, membershipId), JSON.stringify(remaining));
    return { syncedCount, failedCount };
  }

  /**
   * Remove single queue item
   */
  static async removeQueueItem(conferenceEditionId: string, membershipId: string, queueId: string): Promise<void> {
    const queue = await this.getQueue(conferenceEditionId, membershipId);
    const updated = queue.filter((i) => i.queueId !== queueId);
    await AsyncStorage.setItem(this.getStorageKey(conferenceEditionId, membershipId), JSON.stringify(updated));
  }

  /**
   * Clear all pending items for an edition
   */
  static async clearQueue(conferenceEditionId: string, membershipId: string): Promise<void> {
    await AsyncStorage.removeItem(this.getStorageKey(conferenceEditionId, membershipId));
  }

  /**
   * Check if there are any pending submissions for an edition
   */
  static async hasPendingSubmissions(conferenceEditionId: string, membershipId: string): Promise<boolean> {
    const queue = await this.getQueue(conferenceEditionId, membershipId);
    return queue.length > 0;
  }
}
