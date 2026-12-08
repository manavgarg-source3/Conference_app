import AsyncStorage from '@react-native-async-storage/async-storage';
import { profileApi } from '../../../api/profile.api';
import type { UpdateProfilePayload, MyProfileResponse } from '../../../types/profile';

const PROFILE_DRAFT_KEY_PREFIX = '@conference_platform_profile_draft_';
const PROFILE_QUEUE_KEY_PREFIX = '@conference_platform_profile_pending_queue_';
const scopeKey = (userId: string, conferenceEditionId?: string) => `${userId}_${conferenceEditionId || 'global'}`;

export class ProfileOfflineService {
  private static getDraftKey(userId: string, conferenceEditionId?: string): string {
    return `${PROFILE_DRAFT_KEY_PREFIX}${scopeKey(userId, conferenceEditionId)}`;
  }

  private static getQueueKey(userId: string, conferenceEditionId?: string): string {
    return `${PROFILE_QUEUE_KEY_PREFIX}${scopeKey(userId, conferenceEditionId)}`;
  }

  /**
   * Save an unsaved local draft form state
   */
  static async saveDraft(userId: string, draft: Partial<UpdateProfilePayload>, conferenceEditionId?: string): Promise<void> {
    try {
      await AsyncStorage.setItem(this.getDraftKey(userId, conferenceEditionId), JSON.stringify(draft));
    } catch {
      // Ignored
    }
  }

  /**
   * Get cached local draft form state
   */
  static async getDraft(userId: string, conferenceEditionId?: string): Promise<Partial<UpdateProfilePayload> | null> {
    try {
      const raw = await AsyncStorage.getItem(this.getDraftKey(userId, conferenceEditionId));
      return raw ? (JSON.parse(raw) as Partial<UpdateProfilePayload>) : null;
    } catch {
      return null;
    }
  }

  /**
   * Clear local draft form state
   */
  static async clearDraft(userId: string, conferenceEditionId?: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getDraftKey(userId, conferenceEditionId));
    } catch {
      // Ignored
    }
  }

  /**
   * Enqueue a pending profile mutation while offline
   */
  static async enqueueUpdate(userId: string, payload: UpdateProfilePayload): Promise<void> {
    try {
      await AsyncStorage.setItem(this.getQueueKey(userId, payload.conferenceEditionId), JSON.stringify(payload));
    } catch {
      // Ignored
    }
  }

  /**
   * Get queued pending update
   */
  static async getQueuedUpdate(userId: string, conferenceEditionId?: string): Promise<UpdateProfilePayload | null> {
    try {
      const raw = await AsyncStorage.getItem(this.getQueueKey(userId, conferenceEditionId));
      return raw ? (JSON.parse(raw) as UpdateProfilePayload) : null;
    } catch {
      return null;
    }
  }

  /**
   * Clear queued pending update
   */
  static async clearQueuedUpdate(userId: string, conferenceEditionId?: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getQueueKey(userId, conferenceEditionId));
    } catch {
      // Ignored
    }
  }

  /**
   * Sync pending update to server if one exists
   */
  static async syncPendingUpdate(userId: string, conferenceEditionId?: string): Promise<MyProfileResponse | null> {
    const queued = await this.getQueuedUpdate(userId, conferenceEditionId);
    if (!queued) return null;

    try {
      const result = await profileApi.updateProfile(queued);
      await this.clearQueuedUpdate(userId, conferenceEditionId);
      await this.clearDraft(userId, conferenceEditionId);
      return result;
    } catch {
      return null;
    }
  }

  /**
   * Clear all profile-related offline data for user (called on logout/account-switch)
   */
  static async purgeUserData(userId: string): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const prefixes = [`${PROFILE_DRAFT_KEY_PREFIX}${userId}_`, `${PROFILE_QUEUE_KEY_PREFIX}${userId}_`, `${PROFILE_DRAFT_KEY_PREFIX}${userId}`, `${PROFILE_QUEUE_KEY_PREFIX}${userId}`];
      const ownedKeys = keys.filter((key) => prefixes.some((prefix) => key.startsWith(prefix)));
      await Promise.all(ownedKeys.map((key) => AsyncStorage.removeItem(key)));
    } catch {
      // Ignored
    }
  }
}
