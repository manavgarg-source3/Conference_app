import AsyncStorage from '@react-native-async-storage/async-storage';
import { HelpdeskOfflineService } from '../../../src/features/helpdesk/services/helpdesk-offline.service';

describe('HelpdeskOfflineService', () => {
  const userId = 'user-test-offline-1';
  const editionId = 'edition-test-1';

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  describe('Draft Tickets', () => {
    it('returns null when no draft ticket exists', async () => {
      const draft = await HelpdeskOfflineService.getDraftTicket(userId, editionId);
      expect(draft).toBeNull();
    });

    it('saves, retrieves, and clears draft ticket data', async () => {
      const draftData = {
        subject: 'WiFi issue in hall B',
        description: 'Connection drops frequently',
        category: 'TECHNICAL_PROBLEM' as const,
        priority: 'HIGH' as const,
      };

      await HelpdeskOfflineService.saveDraftTicket(userId, editionId, draftData);
      const retrieved = await HelpdeskOfflineService.getDraftTicket(userId, editionId);
      expect(retrieved).toEqual(draftData);

      await HelpdeskOfflineService.clearDraftTicket(userId, editionId);
      const cleared = await HelpdeskOfflineService.getDraftTicket(userId, editionId);
      expect(cleared).toBeNull();
    });
  });

  describe('Draft Messages', () => {
    it('saves, retrieves, and clears draft replies for a ticket', async () => {
      const ticketId = 'ticket-123';
      const text = 'Here is the screenshot of the error';

      await HelpdeskOfflineService.saveDraftMessage(userId, ticketId, text);
      const retrieved = await HelpdeskOfflineService.getDraftMessage(userId, ticketId);
      expect(retrieved).toBe(text);

      await HelpdeskOfflineService.clearDraftMessage(userId, ticketId);
      const cleared = await HelpdeskOfflineService.getDraftMessage(userId, ticketId);
      expect(cleared).toBeNull();
    });
  });

  describe('Pending Offline Queue', () => {
    it('enqueues pending tickets and removes them by clientSubmissionId', async () => {
      const payload = {
        subject: 'Badge typo',
        description: 'Please fix my designation',
        category: 'REGISTRATION' as const,
      };

      const item = await HelpdeskOfflineService.enqueuePendingTicket(userId, editionId, payload);
      expect(item.clientSubmissionId).toBeDefined();
      expect(item.status).toBe('PENDING_SYNC');

      const queue = await HelpdeskOfflineService.getPendingTickets(userId, editionId);
      expect(queue).toHaveLength(1);
      expect(queue[0].payload.subject).toBe('Badge typo');

      await HelpdeskOfflineService.removePendingTicket(userId, editionId, item.clientSubmissionId);
      const queueAfter = await HelpdeskOfflineService.getPendingTickets(userId, editionId);
      expect(queueAfter).toHaveLength(0);
    });

    it('enqueues pending replies and removes them', async () => {
      const ticketId = 'tick-456';
      const payload = {
        message: 'Thank you for following up.',
        clientSubmissionId: 'sub-msg-1',
      };

      await HelpdeskOfflineService.enqueuePendingMessage(userId, editionId, ticketId, payload);
      const queue = await HelpdeskOfflineService.getPendingMessages(userId, editionId);
      expect(queue).toHaveLength(1);
      expect(queue[0].payload.message).toBe('Thank you for following up.');

      await HelpdeskOfflineService.removePendingMessage(userId, editionId, 'sub-msg-1');
      const queueAfter = await HelpdeskOfflineService.getPendingMessages(userId, editionId);
      expect(queueAfter).toHaveLength(0);
    });
  });

  describe('Purge User Data on Sign-Out', () => {
    it('purges all user drafts and queues', async () => {
      await HelpdeskOfflineService.saveDraftTicket(userId, editionId, { subject: 'test' });
      await HelpdeskOfflineService.saveDraftMessage(userId, 't-1', 'msg draft');

      await HelpdeskOfflineService.purgeUserData(userId);

      expect(await HelpdeskOfflineService.getDraftTicket(userId, editionId)).toBeNull();
      expect(await HelpdeskOfflineService.getDraftMessage(userId, 't-1')).toBeNull();
    });
  });
});
