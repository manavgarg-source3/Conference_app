import { randomUUID } from 'node:crypto';
import { Prisma, type PrismaClient, type NotificationOutbox } from '../../generated/prisma/client.js';
import type { NotificationDeliveryService } from './notification-delivery.service.js';
import { NOTIFICATION_LIMITS } from './notification.constants.js';
import type { NotificationPriority, NotificationType } from './notification.types.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';
import { isSessionRemindersEnabledFromConfig } from '../programme/session-reminder-settings.service.js';

export interface EnqueueNotificationInput {
  eventId: string;
  conferenceEditionId?: string | null;
  campaignId?: string | null;
  recipientUserId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  priority?: NotificationPriority;
}

export class NotificationOutboxService {
  private isProcessing = false;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly deliveryService: NotificationDeliveryService
  ) {}

  /**
   * Transactionally enqueues a notification into the Outbox table.
   * Uses idempotent eventId to prevent duplicate event ingestion.
   */
  async enqueue(
    tx: Prisma.TransactionClient | PrismaClient,
    input: EnqueueNotificationInput
  ): Promise<string> {
    const existing = await tx.notificationOutbox.findUnique({
      where: { eventId: input.eventId },
      select: { id: true },
    });

    if (existing) {
      return existing.id;
    }

    try {
      const created = await tx.notificationOutbox.create({
        data: {
          eventId: input.eventId,
          conferenceEditionId: input.conferenceEditionId ?? null,
          campaignId: input.campaignId ?? null,
          recipientUserId: input.recipientUserId,
          type: input.type,
          title: input.title,
          body: input.body,
          data: input.data ? (input.data as Prisma.InputJsonValue) : Prisma.JsonNull,
          priority: input.priority ?? 'NORMAL',
          status: 'PENDING',
          retryCount: 0,
          maxRetries: NOTIFICATION_LIMITS.MAX_RETRIES,
          nextAttemptAt: new Date(),
        },
      });

      return created.id;
    } catch (err: any) {
      if (err?.code === 'P2002') {
        const raceWinner = await tx.notificationOutbox.findUnique({
          where: { eventId: input.eventId },
          select: { id: true },
        });
        if (raceWinner) return raceWinner.id;
      }
      throw err;
    }
  }

  /**
   * Processes a batch of pending/retryable outbox items with concurrency lease locks.
   */
  async processPendingOutbox(limit = 50): Promise<{
    processed: number;
    delivered: number;
    cancelled: number;
    failed: number;
  }> {
    if (this.isProcessing) {
      return { processed: 0, delivered: 0, cancelled: 0, failed: 0 };
    }

    this.isProcessing = true;
    const workerId = `worker-${process.pid}-${randomUUID().slice(0, 8)}`;
    const now = new Date();
    const leaseExpiration = new Date(now.getTime() - NOTIFICATION_LIMITS.LEASE_DURATION_MS);

    let processedCount = 0;
    let deliveredCount = 0;
    let cancelledCount = 0;
    let failedCount = 0;

    try {
      // Find candidate outbox items (CERTIFICATE notifications are orchestrated by CertificateDeliveryWorker)
      const candidateItems = await this.prisma.notificationOutbox.findMany({
        where: {
          type: { not: 'CERTIFICATE' },
          status: { in: ['PENDING', 'FAILED'] },
          retryCount: { lt: NOTIFICATION_LIMITS.MAX_RETRIES },
          nextAttemptAt: { lte: now },
          OR: [{ lockedAt: null }, { lockedAt: { lt: leaseExpiration } }],
        },
        take: limit,
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
      });

      if (candidateItems.length === 0) {
        return { processed: 0, delivered: 0, cancelled: 0, failed: 0 };
      }

      // Claim items with a lease
      const itemIds = candidateItems.map((c: NotificationOutbox) => c.id);
      await this.prisma.notificationOutbox.updateMany({
        where: {
          id: { in: itemIds },
          OR: [{ lockedAt: null }, { lockedAt: { lt: leaseExpiration } }],
        },
        data: {
          status: 'PROCESSING',
          lockedAt: now,
          lockedBy: workerId,
        },
      });

      // Process each claimed outbox record
      for (const item of candidateItems) {
        processedCount++;
        try {
          // Check recipient existence & active status
          const user = await this.prisma.user.findUnique({
            where: { id: item.recipientUserId },
            select: { id: true, status: true, preferences: true },
          });

          if (!user || user.status !== 'ACTIVE') {
            await this.prisma.notificationOutbox.update({
              where: { id: item.id },
              data: {
                status: 'CANCELLED',
                processedAt: new Date(),
                lockedAt: null,
                lockedBy: null,
                lastError: !user ? 'Recipient user does not exist' : 'Recipient user is not active',
              },
            });
            cancelledCount++;
            continue;
          }

          // Also fetch conference-scoped participant preferences when conferenceEditionId is present
          let membershipPrefsJson: Prisma.JsonValue | null = null;
          let activeMembershipId: string | null = null;
          if (item.conferenceEditionId) {
            const membership = await this.prisma.conferenceMembership.findFirst({
              where: {
                userId: item.recipientUserId,
                conferenceEditionId: item.conferenceEditionId,
                status: 'ACTIVE',
              },
              select: {
                id: true,
                participantProfile: {
                  select: { additionalProfileData: true },
                },
              },
            });
            if (membership) {
              activeMembershipId = membership.id;
              membershipPrefsJson = membership.participantProfile?.additionalProfileData ?? null;
            }
          }

          // Evaluate preference opt-out (user-level or conference-profile-level)
          const isOptedOut =
            this.isUserOptedOut(user.preferences, item.type, item.priority) ||
            this.isUserOptedOut(membershipPrefsJson, item.type, item.priority);
          if (isOptedOut) {
            await this.prisma.notificationOutbox.update({
              where: { id: item.id },
              data: {
                status: 'CANCELLED',
                processedAt: new Date(),
                lockedAt: null,
                lockedBy: null,
                lastError: 'Recipient opted out via notification preferences',
              },
            });
            cancelledCount++;
            continue;
          }

          // Revalidate SESSION_REMINDER eligibility right before notification creation & push delivery
          if (item.type === 'SESSION_REMINDER') {
            const reminderInvalidReason = await this.validateSessionReminderBeforeDelivery(
              item,
              activeMembershipId,
              new Date()
            );
            if (reminderInvalidReason) {
              await this.prisma.notificationOutbox.update({
                where: { id: item.id },
                data: {
                  status: 'CANCELLED',
                  processedAt: new Date(),
                  lockedAt: null,
                  lockedBy: null,
                  lastError: reminderInvalidReason,
                },
              });
              cancelledCount++;
              continue;
            }
          }

          // Create in-app Notification record
          const notification = await this.prisma.notification.create({
            data: {
              conferenceEditionId: item.conferenceEditionId,
              campaignId: item.campaignId,
              recipientUserId: item.recipientUserId,
              type: item.type,
              title: item.title,
              body: item.body,
              data: item.data ?? Prisma.JsonNull,
              priority: item.priority,
            },
          });

          // Fetch recipient's active device tokens
          const activeDevices = await this.prisma.deviceToken.findMany({
            where: {
              userId: item.recipientUserId,
              isActive: true,
            },
            select: { id: true, token: true },
          });

          if (activeDevices.length > 0) {
            // Serialize payload data map as string values for FCM
            const rawData = (item.data as Record<string, unknown>) ?? {};
            const stringData: Record<string, string> = {};
            for (const [k, v] of Object.entries(rawData)) {
              if (v !== undefined && v !== null) {
                stringData[k] = typeof v === 'string' ? v : JSON.stringify(v);
              }
            }

            if (item.conferenceEditionId) {
              stringData.conferenceEditionId = item.conferenceEditionId;
            }
            if (item.campaignId) {
              stringData.campaignId = item.campaignId;
            }

            // Deliver push to active devices
            await this.deliveryService.deliverToDevices({
              notificationId: notification.id,
              title: item.title,
              body: item.body,
              type: item.type,
              priority: item.priority,
              data: stringData,
              deviceTokens: activeDevices,
            });
            deliveredCount++;
          }

          // Mark outbox record as PROCESSED
          await this.prisma.notificationOutbox.update({
            where: { id: item.id },
            data: {
              status: 'PROCESSED',
              processedAt: new Date(),
              lockedAt: null,
              lockedBy: null,
              lastError: null,
            },
          });
        } catch (itemErr: any) {
          failedCount++;
          const errMessage = itemErr instanceof Error ? itemErr.message : String(itemErr);
          const nextRetry = item.retryCount + 1;
          const isExhausted = nextRetry >= item.maxRetries;

          // Exponential backoff with jitter
          const backoffDelay = Math.min(
            NOTIFICATION_LIMITS.BASE_RETRY_DELAY_MS * Math.pow(2, item.retryCount),
            NOTIFICATION_LIMITS.MAX_RETRY_DELAY_MS
          );
          const jitter = Math.floor(Math.random() * 1000);
          const nextAttemptAt = new Date(Date.now() + backoffDelay + jitter);

          await this.prisma.notificationOutbox.update({
            where: { id: item.id },
            data: {
              status: isExhausted ? 'FAILED' : 'PENDING',
              retryCount: nextRetry,
              nextAttemptAt,
              lockedAt: null,
              lockedBy: null,
              lastError: errMessage.slice(0, 500),
            },
          });
        }
      }

      // Emit one aggregate invalidation per affected campaign after the batch has
      // persisted its delivery outcomes; clients refetch authoritative analytics.
      const affectedCampaigns = new Set(candidateItems.flatMap((item) => item.campaignId ? [item.campaignId] : []));
      for (const campaignId of affectedCampaigns) {
        const campaign = await this.prisma.notificationCampaign.findUnique({
          where: { id: campaignId },
          select: { conferenceEditionId: true, status: true },
        });
        if (campaign) {
          publishConferenceEvent('notifications', campaign.conferenceEditionId, 'notification.campaign.progress', campaignId);
          if (campaign.status === 'SENT') {
            publishConferenceEvent('notifications', campaign.conferenceEditionId, 'notification.campaign.completed', campaignId);
          }
        }
      }
    } finally {
      this.isProcessing = false;
    }

    return {
      processed: processedCount,
      delivered: deliveredCount,
      cancelled: cancelledCount,
      failed: failedCount,
    };
  }

  /**
   * Enforces server-side notification preference opt-outs.
   * URGENT announcements always bypass ordinary announcement preferences.
   */
  private isUserOptedOut(
    preferencesJson: Prisma.JsonValue | null,
    type: NotificationType,
    priority: NotificationPriority
  ): boolean {
    if (!preferencesJson || typeof preferencesJson !== 'object' || Array.isArray(preferencesJson)) {
      return false;
    }

    const prefs = preferencesJson as Record<string, any>;
    const notificationPrefs = prefs.notificationPreferences;
    if (!notificationPrefs || typeof notificationPrefs !== 'object') {
      return false;
    }

    if (
      notificationPrefs.pushEnabled === false &&
      !(type === 'ANNOUNCEMENT' && priority === 'URGENT')
    ) {
      return true;
    }

    switch (type) {
      case 'ANNOUNCEMENT':
        // URGENT priority broadcasts always deliver
        if (priority === 'URGENT') return false;
        return notificationPrefs.announcements === false;

      case 'SCHEDULE_UPDATE':
        return notificationPrefs.scheduleUpdates === false;

      case 'SESSION_REMINDER':
        return notificationPrefs.reminders === false;

      case 'TRANSPORT_ALERT':
        return notificationPrefs.transportUpdates === false;

      case 'SUPPORT_TICKET':
        return notificationPrefs.supportUpdates === false;

      default:
        return false;
    }
  }

  /**
   * Revalidates SESSION_REMINDER outbox items immediately prior to delivery
   * so cancelled, unpublished, rescheduled, started, or unbookmarked sessions
   * never send stale reminders.
   */
  private async validateSessionReminderBeforeDelivery(
    item: NotificationOutbox,
    activeMembershipId: string | null,
    now: Date
  ): Promise<string | null> {
    if (!item.conferenceEditionId || !activeMembershipId) {
      return 'Recipient has no active conference membership';
    }

    const rawData =
      item.data && typeof item.data === 'object' && !Array.isArray(item.data)
        ? (item.data as Record<string, unknown>)
        : {};
    const sessionId =
      typeof rawData.sessionId === 'string'
        ? rawData.sessionId
        : typeof rawData.entityId === 'string'
          ? rawData.entityId
          : null;
    const expectedStartUtc =
      typeof rawData.sessionStartUtc === 'string' ? rawData.sessionStartUtc : null;

    if (!sessionId) {
      return 'Missing sessionId on SESSION_REMINDER outbox item';
    }

    const session = await this.prisma.session.findFirst({
      where: {
        id: sessionId,
        conferenceEditionId: item.conferenceEditionId,
      },
      select: {
        status: true,
        startTime: true,
        conferenceEdition: {
          select: { configuration: true },
        },
      },
    });

    if (!session) {
      return 'Session no longer exists';
    }
    if (!isSessionRemindersEnabledFromConfig(session.conferenceEdition?.configuration)) {
      return 'Programme session reminders disabled by administrator';
    }
    if (session.status !== 'PUBLISHED') {
      return `Session status is ${session.status}, not PUBLISHED`;
    }
    if (!session.startTime) {
      return 'Session startTime is missing';
    }
    if (session.startTime <= now) {
      return 'Session already started (reminder expired)';
    }
    if (expectedStartUtc && session.startTime.toISOString() !== expectedStartUtc) {
      return 'Session startTime changed since reminder was queued';
    }

    const bookmark = await this.prisma.sessionBookmark.findUnique({
      where: {
        sessionId_membershipId: {
          sessionId,
          membershipId: activeMembershipId,
        },
      },
      select: { id: true },
    });

    if (!bookmark) {
      return 'Participant removed session bookmark';
    }

    return null;
  }
}
