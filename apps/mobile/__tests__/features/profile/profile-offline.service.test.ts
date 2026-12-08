import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProfileOfflineService } from '../../../src/features/profile/services/profile-offline.service';
import { profileApi } from '../../../src/api/profile.api';
import type { UpdateProfilePayload } from '../../../src/types/profile';

jest.mock('../../../src/api/profile.api', () => ({
  profileApi: {
    updateProfile: jest.fn(),
  },
}));

describe('ProfileOfflineService', () => {
  const userId = 'user-123';
  const mockPayload: UpdateProfilePayload = {
    name: 'Dr. Jane Smith',
    phone: '+91 9876543210',
    affiliation: 'Stanford AI Lab',
    designation: 'Research Fellow',
    city: 'Palo Alto',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    if ((AsyncStorage as any).__resetStore) {
      (AsyncStorage as any).__resetStore();
    } else {
      await AsyncStorage.clear();
    }
  });

  describe('Draft Form Management', () => {
    it('returns null when no draft exists', async () => {
      const draft = await ProfileOfflineService.getDraft(userId);
      expect(draft).toBeNull();
    });

    it('saves and retrieves local draft form state', async () => {
      await ProfileOfflineService.saveDraft(userId, mockPayload);
      const retrieved = await ProfileOfflineService.getDraft(userId);
      expect(retrieved).toEqual(mockPayload);
    });

    it('clears draft form state', async () => {
      await ProfileOfflineService.saveDraft(userId, mockPayload);
      await ProfileOfflineService.clearDraft(userId);
      const retrieved = await ProfileOfflineService.getDraft(userId);
      expect(retrieved).toBeNull();
    });
  });

  describe('Pending Mutation Queue', () => {
    it('enqueues pending offline updates', async () => {
      await ProfileOfflineService.enqueueUpdate(userId, mockPayload);
      const queued = await ProfileOfflineService.getQueuedUpdate(userId);
      expect(queued).toEqual(mockPayload);
    });

    it('clears queued pending update', async () => {
      await ProfileOfflineService.enqueueUpdate(userId, mockPayload);
      await ProfileOfflineService.clearQueuedUpdate(userId);
      const queued = await ProfileOfflineService.getQueuedUpdate(userId);
      expect(queued).toBeNull();
    });

    it('keeps queued profile updates separate by conference edition', async () => {
      await ProfileOfflineService.enqueueUpdate(userId, { ...mockPayload, conferenceEditionId: 'edition-a' });
      await ProfileOfflineService.enqueueUpdate(userId, { ...mockPayload, conferenceEditionId: 'edition-b' });
      expect((await ProfileOfflineService.getQueuedUpdate(userId, 'edition-a'))?.conferenceEditionId).toBe('edition-a');
      expect((await ProfileOfflineService.getQueuedUpdate(userId, 'edition-b'))?.conferenceEditionId).toBe('edition-b');
    });

    it('syncs pending update successfully and clears queue and draft', async () => {
      (profileApi.updateProfile as jest.Mock).mockResolvedValue({
        user: { id: userId, name: 'Dr. Jane Smith' },
        memberships: [],
      });

      await ProfileOfflineService.saveDraft(userId, mockPayload);
      await ProfileOfflineService.enqueueUpdate(userId, mockPayload);

      const result = await ProfileOfflineService.syncPendingUpdate(userId);
      expect(result).not.toBeNull();
      expect(profileApi.updateProfile).toHaveBeenCalledWith(mockPayload);

      const queuedAfter = await ProfileOfflineService.getQueuedUpdate(userId);
      const draftAfter = await ProfileOfflineService.getDraft(userId);
      expect(queuedAfter).toBeNull();
      expect(draftAfter).toBeNull();
    });
  });

  describe('User Data Purging', () => {
    it('purges all draft and queue data for user on logout/account-switch', async () => {
      await ProfileOfflineService.saveDraft(userId, mockPayload);
      await ProfileOfflineService.enqueueUpdate(userId, mockPayload);

      await ProfileOfflineService.purgeUserData(userId);

      const draft = await ProfileOfflineService.getDraft(userId);
      const queued = await ProfileOfflineService.getQueuedUpdate(userId);
      expect(draft).toBeNull();
      expect(queued).toBeNull();
    });
  });
});
