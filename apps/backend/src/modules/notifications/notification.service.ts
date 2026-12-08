import type { Prisma, PrismaClient, Notification } from '../../generated/prisma/client.js';
import type { DeviceTokenService } from './device-token.service.js';
import type { NotificationOutboxService } from './notification-outbox.service.js';
import type {
  ListNotificationsQuery,
  NotificationItem,
  PaginatedNotifications,
  NotificationPriority,
  NotificationType,
} from './notification.types.js';

export class NotificationService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly deviceTokenService: DeviceTokenService,
    private readonly outboxService: NotificationOutboxService
  ) {}

  // ---------------------------------------------------------------------------
  // NOTIFICATION CENTRE (In-App Inbox)
  // ---------------------------------------------------------------------------

  /**
   * Retrieves paginated notifications for the authenticated participant.
   */
  async listUserNotifications(
    userId: string,
    query: ListNotificationsQuery
  ): Promise<PaginatedNotifications> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = {
      recipientUserId: userId,
      ...(query.type ? { type: query.type } : {}),
      ...(query.unreadOnly ? { readAt: null } : {}),
      ...(query.conferenceEditionId ? { conferenceEditionId: query.conferenceEditionId } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({
        where: {
          recipientUserId: userId,
          readAt: null,
          ...(query.conferenceEditionId ? { conferenceEditionId: query.conferenceEditionId } : {}),
        },
      }),
    ]);

    const formattedItems: NotificationItem[] = items.map((item: Notification) => ({
      id: item.id,
      conferenceEditionId: item.conferenceEditionId,
      type: item.type,
      title: item.title,
      body: item.body,
      data: item.data as Record<string, unknown> | null,
      priority: item.priority,
      readAt: item.readAt ? item.readAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
    }));

    return {
      items: formattedItems,
      total,
      unreadCount,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Returns unread notifications count for the authenticated participant.
   */
  async getUnreadCount(userId: string, conferenceEditionId?: string): Promise<{ unreadCount: number }> {
    const count = await this.prisma.notification.count({
      where: {
        recipientUserId: userId,
        readAt: null,
        ...(conferenceEditionId ? { conferenceEditionId } : {}),
      },
    });

    return { unreadCount: count };
  }

  /**
   * Marks a specific notification as read.
   */
  async markAsRead(userId: string, notificationId: string): Promise<NotificationItem> {
    const notification = await this.prisma.notification.findFirst({
      where: {
        id: notificationId,
        recipientUserId: userId,
      },
    });

    if (!notification) {
      throw new Error('Notification not found or access denied');
    }

    if (notification.readAt) {
      return this.serializeNotification(notification);
    }

    const updated = await this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });

    return this.serializeNotification(updated);
  }

  /**
   * Marks all unread notifications as read for the authenticated participant.
   */
  async markAllAsRead(userId: string, conferenceEditionId?: string): Promise<{ updatedCount: number }> {
    const result = await this.prisma.notification.updateMany({
      where: {
        recipientUserId: userId,
        readAt: null,
        ...(conferenceEditionId ? { conferenceEditionId } : {}),
      },
      data: {
        readAt: new Date(),
      },
    });

    return { updatedCount: result.count };
  }

  // ---------------------------------------------------------------------------
  // BUSINESS EVENT INTEGRATIONS (Phase 8)
  // ---------------------------------------------------------------------------

  /**
   * Triggered when an announcement is published.
   * Enqueues outbox records for all eligible recipient users.
   */
  async notifyAnnouncementPublished(
    announcement: {
      id: string;
      conferenceEditionId: string;
      title: string;
      summary?: string | null;
      priority: 'NORMAL' | 'IMPORTANT' | 'URGENT';
    },
    recipientUserIds: string[]
  ): Promise<number> {
    if (recipientUserIds.length === 0) return 0;

    const priorityMap: Record<string, NotificationPriority> = {
      NORMAL: 'NORMAL',
      IMPORTANT: 'HIGH',
      URGENT: 'URGENT',
    };
    const priority = priorityMap[announcement.priority] ?? 'NORMAL';
    const body = announcement.summary || 'A new announcement has been published.';

    let enqueued = 0;
    for (const userId of recipientUserIds) {
      const eventId = `announcement_${announcement.id}_${userId}`;
      await this.outboxService.enqueue(this.prisma, {
        eventId,
        conferenceEditionId: announcement.conferenceEditionId,
        recipientUserId: userId,
        type: 'ANNOUNCEMENT',
        title: announcement.title,
        body,
        priority,
        data: {
          entityType: 'announcement',
          entityId: announcement.id,
          route: `announcements/${announcement.id}`,
        },
      });
      enqueued++;
    }

    // Trigger asynchronous outbox dispatch
    void this.outboxService.processPendingOutbox().catch(() => {});
    return enqueued;
  }

  /**
   * Triggered when a session time, room, or status changes.
   * Enqueues outbox notifications for users who bookmarked the session.
   */
  async notifyScheduleUpdate(
    session: {
      id: string;
      conferenceEditionId: string;
      title: string;
    },
    changeSummary: string,
    bookmarkedUserIds: string[]
  ): Promise<number> {
    if (bookmarkedUserIds.length === 0) return 0;

    let enqueued = 0;
    const timestamp = Date.now();
    for (const userId of bookmarkedUserIds) {
      const eventId = `schedule_update_${session.id}_${userId}_${timestamp}`;
      await this.outboxService.enqueue(this.prisma, {
        eventId,
        conferenceEditionId: session.conferenceEditionId,
        recipientUserId: userId,
        type: 'SCHEDULE_UPDATE',
        title: `Schedule Update: ${session.title}`,
        body: changeSummary,
        priority: 'HIGH',
        data: {
          entityType: 'session',
          entityId: session.id,
          route: `sessions/${session.id}`,
        },
      });
      enqueued++;
    }

    void this.outboxService.processPendingOutbox().catch(() => {});
    return enqueued;
  }

  /**
   * Triggered for bookmarked sessions starting in 5 minutes.
   */
  async notifySessionReminder(
    session: {
      id: string;
      conferenceEditionId: string;
      title: string;
      roomName?: string | null;
      startTime: string;
      formattedLocalTime?: string | null;
      timezone?: string | null;
    },
    bookmarkedUserIds: string[]
  ): Promise<number> {
    if (bookmarkedUserIds.length === 0) return 0;

    const locationText = session.roomName ? ` in ${session.roomName}` : '';
    const timeText = session.formattedLocalTime ? ` at ${session.formattedLocalTime}` : '';
    const body = `"${session.title}" starts in 5 minutes${timeText}${locationText}.`;

    let enqueued = 0;
    for (const userId of bookmarkedUserIds) {
      const eventId = `SESSION_REMINDER:${session.id}:${userId}:${session.startTime}`;
      await this.outboxService.enqueue(this.prisma, {
        eventId,
        conferenceEditionId: session.conferenceEditionId,
        recipientUserId: userId,
        type: 'SESSION_REMINDER',
        title: `Starts in 5 minutes: ${session.title}`,
        body,
        priority: 'HIGH',
        data: {
          entityType: 'session',
          entityId: session.id,
          sessionId: session.id,
          sessionTitle: session.title,
          conferenceEditionId: session.conferenceEditionId,
          sessionStartUtc: session.startTime,
          ...(session.timezone ? { timezone: session.timezone } : {}),
          route: `sessions/${session.id}`,
        },
      });
      enqueued++;
    }

    void this.outboxService.processPendingOutbox().catch(() => {});
    return enqueued;
  }

  /**
   * Triggered when a transport request status changes or trip allocation is assigned.
   */
  async notifyTransportAlert(
    transportRequest: {
      id: string;
      conferenceEditionId: string;
      pickupLocation: string;
      dropoffLocation: string;
      status: string;
    },
    updateSummary: string,
    recipientUserId: string
  ): Promise<boolean> {
    const timestamp = Date.now();
    const eventId = `transport_${transportRequest.id}_${recipientUserId}_${timestamp}`;

    await this.outboxService.enqueue(this.prisma, {
      eventId,
      conferenceEditionId: transportRequest.conferenceEditionId,
      recipientUserId,
      type: 'TRANSPORT_ALERT',
      title: `Transport Alert: ${transportRequest.status}`,
      body: updateSummary,
      priority: 'HIGH',
      data: {
        entityType: 'transport',
        entityId: transportRequest.id,
        route: `transport/${transportRequest.id}`,
      },
    });

    void this.outboxService.processPendingOutbox().catch(() => {});
    return true;
  }

  /**
   * Triggered when support staff replies or ticket status changes.
   * Strips all internal notes and provides sanitized participant notification.
   */
  async notifySupportTicketUpdate(
    ticket: {
      id: string;
      ticketNumber: string;
      conferenceEditionId: string;
      subject: string;
      status: string;
    },
    updateSummary: string,
    recipientUserId: string
  ): Promise<boolean> {
    const timestamp = Date.now();
    const eventId = `support_${ticket.id}_${recipientUserId}_${timestamp}`;

    await this.outboxService.enqueue(this.prisma, {
      eventId,
      conferenceEditionId: ticket.conferenceEditionId,
      recipientUserId,
      type: 'SUPPORT_TICKET',
      title: `Support Update [${ticket.ticketNumber}]`,
      body: updateSummary,
      priority: 'NORMAL',
      data: {
        entityType: 'support',
        entityId: ticket.id,
        route: `helpdesk/${ticket.id}`,
      },
    });

    void this.outboxService.processPendingOutbox().catch(() => {});
    return true;
  }

  private serializeNotification(item: {
    id: string;
    conferenceEditionId: string | null;
    type: NotificationType;
    title: string;
    body: string;
    data: any;
    priority: NotificationPriority;
    readAt: Date | null;
    createdAt: Date;
  }): NotificationItem {
    return {
      id: item.id,
      conferenceEditionId: item.conferenceEditionId,
      type: item.type,
      title: item.title,
      body: item.body,
      data: item.data as Record<string, unknown> | null,
      priority: item.priority,
      readAt: item.readAt ? item.readAt.toISOString() : null,
      createdAt: item.createdAt.toISOString(),
    };
  }
}
