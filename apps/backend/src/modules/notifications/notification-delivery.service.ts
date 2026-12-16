import type { PrismaClient } from '../../generated/prisma/client.js';
import { getFirebaseMessaging } from './firebase-admin.js';
import { buildWebPushConfig, resolveSafeParticipantWebPath } from './webpush-payload.js';
import { NOTIFICATION_CHANNELS, NOTIFICATION_LIMITS } from './notification.constants.js';
import type { DeviceTokenService } from './device-token.service.js';
import type { NotificationPriority, NotificationType } from './notification.types.js';
import type { MulticastMessage } from 'firebase-admin/messaging';

interface SendNotificationParams {
  notificationId: string;
  title: string;
  body: string;
  type: NotificationType;
  priority: NotificationPriority;
  data?: Record<string, string>;
  deviceTokens: Array<{ id: string; token: string }>;
}

export class NotificationDeliveryService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly deviceTokenService: DeviceTokenService 
  ) {}

  /**
   * Dispatches push notifications to active devices in chunks of up to 500 tokens.
   * Records individual delivery status in NotificationDelivery and invalidates dead tokens.
   */
  async deliverToDevices(params: SendNotificationParams): Promise<{
    successCount: number;
    failureCount: number;
    invalidTokensCount: number;
  }> {
    const { notificationId, title, body, type, priority, data = {}, deviceTokens } = params;

    if (deviceTokens.length === 0) {
      return { successCount: 0, failureCount: 0, invalidTokensCount: 0 };
    }

    const messaging = getFirebaseMessaging();
    const channelId = this.resolveChannelId(type);

    let totalSuccess = 0;
    let totalFailure = 0;
    const invalidTokens: string[] = [];

    // Chunk devices by MAX_MULTICAST_TOKENS (500)
    for (let i = 0; i < deviceTokens.length; i += NOTIFICATION_LIMITS.MAX_MULTICAST_TOKENS) {
      const chunk = deviceTokens.slice(i, i + NOTIFICATION_LIMITS.MAX_MULTICAST_TOKENS);
      const tokens = chunk.map((c) => c.token);

      // If Firebase Admin SDK is unconfigured/mock fallback
      if (!messaging) {
        const now = new Date();
        for (const item of chunk) {
          await this.prisma.notificationDelivery.create({
            data: {
              notificationId,
              deviceTokenId: item.id,
              status: 'ACCEPTED_BY_FCM',
              attemptCount: 1,
              lastAttemptAt: now,
              deliveredAt: now,
              fcmMessageId: `mock-fcm-${item.id.slice(0, 8)}`,
            },
          });
          totalSuccess++;
        }
        continue;
      }

      // Build real FCM Multicast Message
      const webPath = resolveSafeParticipantWebPath({
        notificationId,
        type,
        data,
      });

      const message: MulticastMessage = {
        tokens,
        notification: {
          title,
          body,
        },
        data: {
          ...data,
          notificationId,
          type,
          priority,
          webPath,
          sentAt: new Date().toISOString(),
          schemaVersion: '1.0',
        },
        android: {
          priority: 'high',
          notification: {
            channelId,
            defaultSound: true,
            priority: 'high',
            visibility: 'public' as const,
          },
        },
        apns: {
          payload: {
            aps: {
              sound: 'default',
              badge: 1,
              contentAvailable: true,
            },
          },
        },
        webpush: buildWebPushConfig({
          notificationId,
          title,
          body,
          type,
          priority,
          webPath,
          conferenceEditionId: data.conferenceEditionId,
        }),
      };

      try {
        const response = await messaging.sendEachForMulticast(message);
        const now = new Date();

        for (let idx = 0; idx < response.responses.length; idx++) {
          const res = response.responses[idx];
          const device = chunk[idx];
          if (!device || !res) continue;

          if (res.success) {
            totalSuccess++;
            await this.prisma.notificationDelivery.create({
              data: {
                notificationId,
                deviceTokenId: device.id,
                status: 'ACCEPTED_BY_FCM',
                attemptCount: 1,
                lastAttemptAt: now,
                deliveredAt: now,
                fcmMessageId: res.messageId ?? null,
              },
            });
          } else {
            totalFailure++;
            const errCode = res.error?.code ?? 'UNKNOWN_ERROR';
            const errMsg = res.error?.message?.slice(0, 510) ?? 'FCM message dispatch failed';

            const isInvalidToken =
              errCode === 'messaging/invalid-registration-token' ||
              errCode === 'messaging/registration-token-not-registered';

            if (isInvalidToken) {
              invalidTokens.push(device.token);
            }

            await this.prisma.notificationDelivery.create({
              data: {
                notificationId,
                deviceTokenId: device.id,
                status: isInvalidToken ? 'TOKEN_INVALID' : 'FAILED',
                attemptCount: 1,
                lastAttemptAt: now,
                failureCode: errCode,
                failureMessage: errMsg,
              },
            });
          }
        }
      } catch (err: any) {
        // FCM network/batch dispatch failed
        const now = new Date();
        const errMessage = err instanceof Error ? err.message : String(err);
        for (const device of chunk) {
          totalFailure++;
          await this.prisma.notificationDelivery.create({
            data: {
              notificationId,
              deviceTokenId: device.id,
              status: 'FAILED',
              attemptCount: 1,
              lastAttemptAt: now,
              failureCode: 'BATCH_DISPATCH_EXCEPTION',
              failureMessage: errMessage.slice(0, 510),
            },
          });
        }
      }
    }

    // Clean up dead/unregistered tokens in background
    let invalidCount = 0;
    if (invalidTokens.length > 0) {
      invalidCount = await this.deviceTokenService.cleanupInvalidTokens(invalidTokens);
    }

    return {
      successCount: totalSuccess,
      failureCount: totalFailure,
      invalidTokensCount: invalidCount,
    };
  }

  private resolveChannelId(type: NotificationType): string {
    switch (type) {
      case 'ANNOUNCEMENT':
        return NOTIFICATION_CHANNELS.ANNOUNCEMENTS;
      case 'SCHEDULE_UPDATE':
        return NOTIFICATION_CHANNELS.SCHEDULE;
      case 'SESSION_REMINDER':
        return NOTIFICATION_CHANNELS.REMINDERS;
      case 'TRANSPORT_ALERT':
        return NOTIFICATION_CHANNELS.TRANSPORT;
      case 'SUPPORT_TICKET':
        return NOTIFICATION_CHANNELS.SUPPORT;
      default:
        return NOTIFICATION_CHANNELS.GENERAL;
    }
  }
}
