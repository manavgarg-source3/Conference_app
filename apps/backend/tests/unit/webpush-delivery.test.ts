import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Messaging } from 'firebase-admin/messaging';
import {
  buildWebPushConfig,
  resolveSafeParticipantWebPath,
} from '../../src/modules/notifications/webpush-payload.js';
import { NotificationDeliveryService } from '../../src/modules/notifications/notification-delivery.service.js';
import * as firebaseAdminModule from '../../src/modules/notifications/firebase-admin.js';

describe('Web Push Payload & Delivery Service (Step 2L)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolves safe internal /app routes and blocks unsafe or admin routes', () => {
    const validId = '550e8400-e29b-41d4-a716-446655440000';

    expect(
      resolveSafeParticipantWebPath({
        notificationId: validId,
        type: 'ANNOUNCEMENT',
        data: { route: `announcements/${validId}` },
      }),
    ).toBe(`/app/announcements/${validId}`);

    expect(
      resolveSafeParticipantWebPath({
        notificationId: validId,
        type: 'SESSION_REMINDER',
        data: { entityType: 'session', entityId: validId },
      }),
    ).toBe(`/app/schedule/${validId}`);

    expect(
      resolveSafeParticipantWebPath({
        notificationId: validId,
        type: 'CERTIFICATE',
        data: {},
      }),
    ).toBe('/app/certificates');

    // Blocks external URLs, JS schemes, and admin/staff dashboard routes
    expect(
      resolveSafeParticipantWebPath({
        notificationId: validId,
        type: 'GENERAL',
        data: { route: 'https://evil.example/phish' },
      }),
    ).toBe(`/app/notifications?notificationId=${validId}`);

    expect(
      resolveSafeParticipantWebPath({
        notificationId: validId,
        type: 'GENERAL',
        data: { route: '/dashboard/admin' },
      }),
    ).toBe(`/app/notifications?notificationId=${validId}`);

    expect(
      resolveSafeParticipantWebPath({
        notificationId: validId,
        type: 'GENERAL',
        data: { route: 'javascript:alert(1)' },
      }),
    ).toBe(`/app/notifications?notificationId=${validId}`);
  });

  it('builds webpush notification config without leaking secrets or insecure fcmOptions links', () => {
    const notificationId = '550e8400-e29b-41d4-a716-446655440000';
    const webpush = buildWebPushConfig({
      notificationId,
      title: 'Session Starting Soon',
      body: 'Hall A keynote starts in 5 minutes.',
      type: 'SESSION_REMINDER',
      priority: 'URGENT',
      webPath: `/app/schedule/${notificationId}`,
      conferenceEditionId: '11111111-1111-4111-8111-111111111111',
    });

    expect(webpush.headers).toEqual({ Urgency: 'high', TTL: '86400' });
    expect(webpush.notification).toMatchObject({
      title: 'Session Starting Soon',
      body: 'Hall A keynote starts in 5 minutes.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: `notif-${notificationId}`,
      requireInteraction: true,
      data: {
        notificationId,
        type: 'SESSION_REMINDER',
        webPath: `/app/schedule/${notificationId}`,
        conferenceEditionId: '11111111-1111-4111-8111-111111111111',
      },
    });
    if (webpush.fcmOptions?.link) {
      expect(webpush.fcmOptions.link.startsWith('https://')).toBe(true);
    }
  });

  it('dispatches webpush payload via FCM multicast and cleans up invalid WEB tokens', async () => {
    const sendEachForMulticast = vi.fn().mockResolvedValue({
      successCount: 1,
      failureCount: 1,
      responses: [
        { success: true, messageId: 'projects/confrence-2dc76/messages/web-msg-1' },
        {
          success: false,
          error: {
            code: 'messaging/registration-token-not-registered',
            message: 'Requested entity was not found.',
          },
        },
      ],
    });

    vi.spyOn(firebaseAdminModule, 'getFirebaseMessaging').mockReturnValue({
      sendEachForMulticast,
    } as unknown as Messaging);

    const createDelivery = vi.fn().mockResolvedValue({});
    const cleanupInvalidTokens = vi.fn().mockResolvedValue(1);

    const service = new NotificationDeliveryService(
      { notificationDelivery: { create: createDelivery } } as never,
      { cleanupInvalidTokens } as never,
    );

    const notificationId = '550e8400-e29b-41d4-a716-446655440000';
    const sessionId = '22222222-2222-4222-8222-222222222222';
    const result = await service.deliverToDevices({
      notificationId,
      title: 'Room Change',
      body: 'Session moved to Hall B.',
      type: 'SCHEDULE_UPDATE',
      priority: 'HIGH',
      data: { route: `sessions/${sessionId}` },
      deviceTokens: [
        { id: 'dev-valid-web', token: 'valid-web-fcm-token-1234567890' },
        { id: 'dev-expired-web', token: 'expired-web-fcm-token-1234567890' },
      ],
    });

    expect(result).toEqual({ successCount: 1, failureCount: 1, invalidTokensCount: 1 });
    expect(sendEachForMulticast).toHaveBeenCalledTimes(1);

    const sentMessage = sendEachForMulticast.mock.calls[0]?.[0];
    expect(sentMessage.data.webPath).toBe(`/app/schedule/${sessionId}`);
    expect(sentMessage.webpush?.notification?.data?.webPath).toBe(`/app/schedule/${sessionId}`);
    expect(sentMessage.android).toBeDefined();
    expect(sentMessage.apns).toBeDefined();

    expect(cleanupInvalidTokens).toHaveBeenCalledWith(['expired-web-fcm-token-1234567890']);
    expect(createDelivery).toHaveBeenCalledTimes(2);
    expect(createDelivery).toHaveBeenNthCalledWith(1, {
      data: expect.objectContaining({
        deviceTokenId: 'dev-valid-web',
        status: 'ACCEPTED_BY_FCM',
        fcmMessageId: 'projects/confrence-2dc76/messages/web-msg-1',
      }),
    });
    expect(createDelivery).toHaveBeenNthCalledWith(2, {
      data: expect.objectContaining({
        deviceTokenId: 'dev-expired-web',
        status: 'TOKEN_INVALID',
        failureCode: 'messaging/registration-token-not-registered',
      }),
    });
  });
});
