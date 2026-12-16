import type { PrismaClient, DeviceToken } from '../../generated/prisma/client.js';
import type { RegisterDeviceInput, DeviceTokenSummary } from './notification.types.js';

export class DeviceTokenService {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Registers or updates an FCM device token for an authenticated user.
   * Handles device reassignment if an account switches on the same device.
   */
  async registerDeviceToken(userId: string, input: RegisterDeviceInput): Promise<DeviceTokenSummary> {
    const now = new Date();
    const targetPlatform = input.platform ?? 'ANDROID';

    // Deactivate older active WEB tokens bound to the same browser installation ID
    // (handles FCM token rotation and account switches cleanly on shared browsers).
    if (targetPlatform === 'WEB' && input.deviceId) {
      await this.prisma.deviceToken.updateMany({
        where: {
          platform: 'WEB',
          deviceId: input.deviceId,
          isActive: true,
          token: { not: input.token },
        },
        data: { isActive: false },
      });
    }

    // Check if this token was previously associated with another user or device
    const existing = await this.prisma.deviceToken.findUnique({
      where: { token: input.token },
    });

    let record: DeviceToken;
    if (existing) {
      // Reassign or update token
      record = await this.prisma.deviceToken.update({
        where: { id: existing.id },
        data: {
          userId,
          platform: input.platform ?? existing.platform,
          deviceId: input.deviceId ?? existing.deviceId,
          deviceName: input.deviceName ?? existing.deviceName,
          appVersion: input.appVersion ?? existing.appVersion,
          isActive: true,
          lastSeenAt: now,
          lastRegisteredAt: now,
        },
      });
    } else {
      record = await this.prisma.deviceToken.create({
        data: {
          userId,
          token: input.token,
          platform: targetPlatform,
          deviceId: input.deviceId ?? null,
          deviceName: input.deviceName ?? null,
          appVersion: input.appVersion ?? null,
          isActive: true,
          lastSeenAt: now,
          lastRegisteredAt: now,
        },
      });
    }

    return this.serializeTokenSummary(record);
  }

  /**
   * Deactivates a device association for a user upon logout.
   * Prevents subsequent account switches from inheriting notifications.
   */
  async unregisterDevice(userId: string, deviceIdOrToken: string): Promise<{ count: number }> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(deviceIdOrToken);
    const orConditions: any[] = [{ deviceId: deviceIdOrToken }, { token: deviceIdOrToken }];
    if (isUuid) {
      orConditions.push({ id: deviceIdOrToken });
    }

    const result = await this.prisma.deviceToken.updateMany({
      where: {
        userId,
        isActive: true,
        OR: orConditions,
      },
      data: {
        isActive: false,
      },
    });

    return { count: result.count };
  }

  /**
   * Revokes an active device by its ID or deviceId.
   */
  async revokeDevice(userId: string, deviceId: string): Promise<boolean> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(deviceId);
    const orConditions: any[] = [{ deviceId }];
    if (isUuid) {
      orConditions.push({ id: deviceId });
    }

    const result = await this.prisma.deviceToken.updateMany({
      where: {
        userId,
        isActive: true,
        OR: orConditions,
      },
      data: {
        isActive: false,
      },
    });

    return result.count > 0;
  }

  /**
   * Lists all active registered devices for a user with masked tokens.
   */
  async listUserDevices(userId: string): Promise<DeviceTokenSummary[]> {
    const devices = await this.prisma.deviceToken.findMany({
      where: {
        userId,
        isActive: true,
      },
      orderBy: { lastSeenAt: 'desc' },
    });

    return devices.map((d: DeviceToken) => this.serializeTokenSummary(d));
  }

  /**
   * Marks tokens as inactive when FCM reports them as unregistered or invalid.
   */
  async cleanupInvalidTokens(tokens: string[]): Promise<number> {
    if (tokens.length === 0) return 0;

    const result = await this.prisma.deviceToken.updateMany({
      where: {
        token: { in: tokens },
        isActive: true,
      },
      data: {
        isActive: false,
      },
    });

    return result.count;
  }

  /**
   * Safely masks the full FCM token for display in participant-facing APIs.
   */
  private serializeTokenSummary(record: DeviceToken): DeviceTokenSummary {
    const masked =
      record.token.length > 12
        ? `fcm-${record.token.slice(0, 4)}...${record.token.slice(-6)}`
        : 'fcm-***';

    return {
      id: record.id,
      platform: record.platform,
      deviceId: record.deviceId,
      deviceName: record.deviceName,
      appVersion: record.appVersion,
      isActive: record.isActive,
      lastSeenAt: record.lastSeenAt.toISOString(),
      maskedToken: masked,
    };
  }
}
