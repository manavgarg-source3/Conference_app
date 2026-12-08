import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  CreateTicketPayload,
  CreateMessagePayload,
  OfflinePendingTicket,
  OfflinePendingMessage,
} from '../../../types/helpdesk';

const DRAFT_TICKET_PREFIX = 'CONFERENCE_APP_HELPDESK_DRAFT';
const DRAFT_MSG_PREFIX = 'CONFERENCE_APP_HELPDESK_MSG_DRAFT';
const PENDING_TICKETS_PREFIX = 'CONFERENCE_APP_PENDING_TICKETS';
const PENDING_MESSAGES_PREFIX = 'CONFERENCE_APP_PENDING_MESSAGES';

export class HelpdeskOfflineService {
  private static getDraftTicketKey(userId: string, editionId: string): string {
    return `${DRAFT_TICKET_PREFIX}_${userId}_${editionId}`;
  }

  private static getDraftMsgKey(userId: string, ticketId: string): string {
    return `${DRAFT_MSG_PREFIX}_${userId}_${ticketId}`;
  }

  private static getPendingTicketsKey(userId: string, editionId: string): string {
    return `${PENDING_TICKETS_PREFIX}_${userId}_${editionId}`;
  }

  private static getPendingMessagesKey(userId: string, editionId: string): string {
    return `${PENDING_MESSAGES_PREFIX}_${userId}_${editionId}`;
  }

  // --- Draft Tickets ---

  static async getDraftTicket(userId: string, editionId: string): Promise<Partial<CreateTicketPayload> | null> {
    try {
      const data = await AsyncStorage.getItem(this.getDraftTicketKey(userId, editionId));
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  static async saveDraftTicket(userId: string, editionId: string, draft: Partial<CreateTicketPayload>): Promise<void> {
    try {
      await AsyncStorage.setItem(this.getDraftTicketKey(userId, editionId), JSON.stringify(draft));
    } catch {
      // non-fatal
    }
  }

  static async clearDraftTicket(userId: string, editionId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getDraftTicketKey(userId, editionId));
    } catch {
      // non-fatal
    }
  }

  // --- Draft Messages ---

  static async getDraftMessage(userId: string, ticketId: string): Promise<string | null> {
    try {
      return await AsyncStorage.getItem(this.getDraftMsgKey(userId, ticketId));
    } catch {
      return null;
    }
  }

  static async saveDraftMessage(userId: string, ticketId: string, message: string): Promise<void> {
    try {
      await AsyncStorage.setItem(this.getDraftMsgKey(userId, ticketId), message);
    } catch {
      // non-fatal
    }
  }

  static async clearDraftMessage(userId: string, ticketId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getDraftMsgKey(userId, ticketId));
    } catch {
      // non-fatal
    }
  }

  // --- Pending Offline Tickets ---

  static async getPendingTickets(userId: string, editionId: string): Promise<OfflinePendingTicket[]> {
    try {
      const data = await AsyncStorage.getItem(this.getPendingTicketsKey(userId, editionId));
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static async enqueuePendingTicket(
    userId: string,
    editionId: string,
    payload: CreateTicketPayload
  ): Promise<OfflinePendingTicket> {
    const queue = await this.getPendingTickets(userId, editionId);
    const item: OfflinePendingTicket = {
      id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clientSubmissionId: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      conferenceEditionId: editionId,
      payload,
      createdAt: new Date().toISOString(),
      status: 'PENDING_SYNC',
    };
    queue.push(item);
    await AsyncStorage.setItem(this.getPendingTicketsKey(userId, editionId), JSON.stringify(queue));
    return item;
  }

  static async removePendingTicket(userId: string, editionId: string, clientSubmissionId: string): Promise<void> {
    const queue = await this.getPendingTickets(userId, editionId);
    const filtered = queue.filter((item) => item.clientSubmissionId !== clientSubmissionId);
    await AsyncStorage.setItem(this.getPendingTicketsKey(userId, editionId), JSON.stringify(filtered));
  }

  static async clearPendingTickets(userId: string, editionId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getPendingTicketsKey(userId, editionId));
    } catch {
      // non-fatal
    }
  }

  // --- Pending Offline Messages ---

  static async getPendingMessages(userId: string, editionId: string): Promise<OfflinePendingMessage[]> {
    try {
      const data = await AsyncStorage.getItem(this.getPendingMessagesKey(userId, editionId));
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  static async enqueuePendingMessage(
    userId: string,
    editionId: string,
    ticketId: string,
    payload: CreateMessagePayload
  ): Promise<OfflinePendingMessage> {
    const queue = await this.getPendingMessages(userId, editionId);
    const item: OfflinePendingMessage = {
      id: `offline-msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clientSubmissionId: payload.clientSubmissionId || `msg-sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ticketId,
      conferenceEditionId: editionId,
      payload,
      createdAt: new Date().toISOString(),
      status: 'PENDING_SYNC',
    };
    queue.push(item);
    await AsyncStorage.setItem(this.getPendingMessagesKey(userId, editionId), JSON.stringify(queue));
    return item;
  }

  static async removePendingMessage(userId: string, editionId: string, clientSubmissionId: string): Promise<void> {
    const queue = await this.getPendingMessages(userId, editionId);
    const filtered = queue.filter((item) => item.clientSubmissionId !== clientSubmissionId);
    await AsyncStorage.setItem(this.getPendingMessagesKey(userId, editionId), JSON.stringify(filtered));
  }

  static async clearPendingMessages(userId: string, editionId: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(this.getPendingMessagesKey(userId, editionId));
    } catch {
      // non-fatal
    }
  }

  // --- Purge on Logout ---

  static async purgeUserData(userId: string): Promise<void> {
    try {
      if (typeof AsyncStorage.getAllKeys === 'function') {
        const allKeys = await AsyncStorage.getAllKeys();
        const userKeys = allKeys.filter(
          (k) =>
            k.startsWith(`${DRAFT_TICKET_PREFIX}_${userId}`) ||
            k.startsWith(`${DRAFT_MSG_PREFIX}_${userId}`) ||
            k.startsWith(`${PENDING_TICKETS_PREFIX}_${userId}`) ||
            k.startsWith(`${PENDING_MESSAGES_PREFIX}_${userId}`)
        );
        await Promise.all(userKeys.map((k) => AsyncStorage.removeItem(k)));
      }
    } catch {
      // non-fatal
    }
  }
}
