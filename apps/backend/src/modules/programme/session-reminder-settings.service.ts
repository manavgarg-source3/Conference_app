import { Prisma, type PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { logger } from '../../common/logger/logger.js';

export const SESSION_REMINDER_SETTING_KEY = 'programme.session_reminders.enabled';
export const DEFAULT_SESSION_REMINDERS_ENABLED = true;
export const SESSION_REMINDER_FIXED_OFFSET_MINUTES = 5;

export type SchedulerHealthStatus = 'RUNNING' | 'STOPPED' | 'DEGRADED';

export interface SessionReminderAuditEntry {
  id: string;
  actorUserId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  previousValue: boolean;
  newValue: boolean;
  reason: string | null;
  createdAt: string;
}

export interface SessionReminderSettingsSnapshot {
  settingKey: string;
  scope: 'conference_edition';
  conferenceEditionId: string;
  enabled: boolean;
  offsetMinutes: number;
  schedulerHealth: SchedulerHealthStatus;
  lastSuccessfulProcessingAt: string | null;
  lastProcessingAttemptAt: string | null;
  lastError: string | null;
  updatedAt: string | null;
  updatedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
  metrics: {
    periodDays: number;
    enqueuedCount: number;
    suppressedOrCancelledCount: number;
    duplicateEventsPreventedCount: number;
    failedDeliveriesCount: number;
  };
  recentAuditLogs: SessionReminderAuditEntry[];
}

interface StoredReminderConfig {
  enabled?: unknown;
  updatedAt?: unknown;
  updatedByUserId?: unknown;
  reason?: unknown;
}

interface StoredReminderTelemetry {
  lastSuccessfulProcessingAt?: unknown;
  lastProcessingAttemptAt?: unknown;
  lastError?: unknown;
  duplicatesPrevented?: unknown;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
}

export function isSessionRemindersEnabledFromConfig(
  configuration: Prisma.JsonValue | null | undefined
): boolean {
  const root = asRecord(configuration);
  const programme = asRecord(root.programme);
  const sessionReminders = asRecord(programme.sessionReminders) as StoredReminderConfig;
  if (typeof sessionReminders.enabled === 'boolean') {
    return sessionReminders.enabled;
  }
  return DEFAULT_SESSION_REMINDERS_ENABLED;
}

function extractTelemetry(configuration: Prisma.JsonValue | null | undefined): {
  lastSuccessfulProcessingAt: string | null;
  lastProcessingAttemptAt: string | null;
  lastError: string | null;
  duplicatesPrevented: number;
  updatedAt: string | null;
  updatedByUserId: string | null;
} {
  const root = asRecord(configuration);
  const programme = asRecord(root.programme);
  const sr = asRecord(programme.sessionReminders) as StoredReminderConfig;
  const telemetry = asRecord(programme.sessionRemindersTelemetry) as StoredReminderTelemetry;

  return {
    lastSuccessfulProcessingAt:
      typeof telemetry.lastSuccessfulProcessingAt === 'string'
        ? telemetry.lastSuccessfulProcessingAt
        : null,
    lastProcessingAttemptAt:
      typeof telemetry.lastProcessingAttemptAt === 'string'
        ? telemetry.lastProcessingAttemptAt
        : null,
    lastError: typeof telemetry.lastError === 'string' ? telemetry.lastError : null,
    duplicatesPrevented:
      typeof telemetry.duplicatesPrevented === 'number' && Number.isFinite(telemetry.duplicatesPrevented)
        ? telemetry.duplicatesPrevented
        : 0,
    updatedAt: typeof sr.updatedAt === 'string' ? sr.updatedAt : null,
    updatedByUserId: typeof sr.updatedByUserId === 'string' ? sr.updatedByUserId : null,
  };
}

function computeSchedulerHealth(
  lastAttemptIso: string | null,
  lastSuccessIso: string | null,
  lastError: string | null
): SchedulerHealthStatus {
  const nowMs = Date.now();
  const attemptMs = lastAttemptIso ? Date.parse(lastAttemptIso) : NaN;
  const successMs = lastSuccessIso ? Date.parse(lastSuccessIso) : NaN;

  if (lastError && (!Number.isFinite(successMs) || (Number.isFinite(attemptMs) && attemptMs > successMs))) {
    return 'DEGRADED';
  }
  if (Number.isFinite(attemptMs) && nowMs - attemptMs <= 2 * 60 * 1000) {
    return 'RUNNING';
  }
  return 'STOPPED';
}

export class SessionReminderSettingsService {
  constructor(private readonly prisma: PrismaClient) {}

  async isEnabledForEdition(conferenceEditionId: string): Promise<boolean> {
    const edition = await this.prisma.conferenceEdition.findUnique({
      where: { id: conferenceEditionId },
      select: { configuration: true },
    });
    if (!edition) return DEFAULT_SESSION_REMINDERS_ENABLED;
    return isSessionRemindersEnabledFromConfig(edition.configuration);
  }

  async getSettingsAndMetrics(
    conferenceEditionId: string,
    periodDays = 7
  ): Promise<SessionReminderSettingsSnapshot> {
    const safePeriodDays = [1, 7, 30].includes(periodDays) ? periodDays : 7;
    const since = new Date(Date.now() - safePeriodDays * 24 * 60 * 60 * 1000);

    const edition = await this.prisma.conferenceEdition.findUnique({
      where: { id: conferenceEditionId },
      select: { id: true, configuration: true },
    });
    if (!edition) {
      throw new AppError('Conference edition not found', 404, 'EDITION_NOT_FOUND');
    }

    const enabled = isSessionRemindersEnabledFromConfig(edition.configuration);
    const telemetry = extractTelemetry(edition.configuration);

    const [
      updatedByUser,
      enqueuedCount,
      suppressedOrCancelledCount,
      failedDeliveriesCount,
      auditLogs,
    ] = await Promise.all([
      telemetry.updatedByUserId
        ? this.prisma.user.findUnique({
            where: { id: telemetry.updatedByUserId },
            select: { id: true, name: true, email: true },
          })
        : Promise.resolve(null),
      this.prisma.notificationOutbox.count({
        where: {
          conferenceEditionId,
          type: 'SESSION_REMINDER',
          createdAt: { gte: since },
        },
      }),
      this.prisma.notificationOutbox.count({
        where: {
          conferenceEditionId,
          type: 'SESSION_REMINDER',
          status: 'CANCELLED',
          createdAt: { gte: since },
        },
      }),
      this.prisma.notificationDelivery.count({
        where: {
          status: { in: ['FAILED', 'TOKEN_INVALID'] },
          createdAt: { gte: since },
          notification: {
            conferenceEditionId,
            type: 'SESSION_REMINDER',
          },
        },
      }),
      this.prisma.auditLog.findMany({
        where: {
          conferenceEditionId,
          action: 'programme.session_reminders.setting_updated',
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          actorUser: {
            select: { id: true, name: true, email: true },
          },
        },
      }),
    ]);

    return {
      settingKey: SESSION_REMINDER_SETTING_KEY,
      scope: 'conference_edition',
      conferenceEditionId,
      enabled,
      offsetMinutes: SESSION_REMINDER_FIXED_OFFSET_MINUTES,
      schedulerHealth: computeSchedulerHealth(
        telemetry.lastProcessingAttemptAt,
        telemetry.lastSuccessfulProcessingAt,
        telemetry.lastError
      ),
      lastSuccessfulProcessingAt: telemetry.lastSuccessfulProcessingAt,
      lastProcessingAttemptAt: telemetry.lastProcessingAttemptAt,
      lastError: telemetry.lastError,
      updatedAt: telemetry.updatedAt,
      updatedBy: updatedByUser,
      metrics: {
        periodDays: safePeriodDays,
        enqueuedCount,
        suppressedOrCancelledCount,
        duplicateEventsPreventedCount: telemetry.duplicatesPrevented,
        failedDeliveriesCount,
      },
      recentAuditLogs: auditLogs.map((log) => {
        const meta = asRecord(log.metadata);
        return {
          id: log.id,
          actorUserId: log.actorUserId,
          actorName: log.actorUser?.name ?? null,
          actorEmail: log.actorUser?.email ?? null,
          previousValue:
            typeof meta.previousValue === 'boolean'
              ? meta.previousValue
              : DEFAULT_SESSION_REMINDERS_ENABLED,
          newValue: typeof meta.newValue === 'boolean' ? meta.newValue : enabled,
          reason: typeof meta.reason === 'string' ? meta.reason : null,
          createdAt: log.createdAt.toISOString(),
        };
      }),
    };
  }

  async updateEnabledSetting(
    conferenceEditionId: string,
    actorUserId: string,
    enabled: boolean,
    reason?: string
  ): Promise<{
    previousValue: boolean;
    newValue: boolean;
    suppressedPendingCount: number;
    snapshot: SessionReminderSettingsSnapshot;
  }> {
    const now = new Date();
    const trimmedReason = reason?.trim() ? reason.trim() : null;

    const txResult = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`edition_config:${conferenceEditionId}`}))`;

      const edition = await tx.conferenceEdition.findUnique({
        where: { id: conferenceEditionId },
        select: { id: true, organizationId: true, configuration: true },
      });

      if (!edition) {
        throw new AppError('Conference edition not found', 404, 'EDITION_NOT_FOUND');
      }

      const previousValue = isSessionRemindersEnabledFromConfig(edition.configuration);
      const rootConfig = asRecord(edition.configuration);
      const programmeConfig = asRecord(rootConfig.programme);

      const nextConfig: Record<string, unknown> = {
        ...rootConfig,
        programme: {
          ...programmeConfig,
          sessionReminders: {
            enabled,
            updatedAt: now.toISOString(),
            updatedByUserId: actorUserId,
            reason: trimmedReason,
          },
        },
      };

      await tx.conferenceEdition.update({
        where: { id: conferenceEditionId },
        data: {
          configuration: nextConfig as Prisma.InputJsonValue,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: edition.organizationId,
          conferenceEditionId,
          actorUserId,
          action: 'programme.session_reminders.setting_updated',
          entityType: 'ConferenceEdition',
          entityId: conferenceEditionId,
          metadata: {
            settingKey: SESSION_REMINDER_SETTING_KEY,
            scope: 'conference_edition',
            previousValue,
            newValue: enabled,
            reason: trimmedReason,
          },
        },
      });

      let suppressedPendingCount = 0;
      if (!enabled) {
        const suppressed = await tx.notificationOutbox.updateMany({
          where: {
            conferenceEditionId,
            type: 'SESSION_REMINDER',
            status: { in: ['PENDING', 'FAILED'] },
          },
          data: {
            status: 'CANCELLED',
            processedAt: now,
            lockedAt: null,
            lockedBy: null,
            lastError: 'Programme session reminders disabled by administrator',
          },
        });
        suppressedPendingCount = suppressed.count;
      }

      return { previousValue, suppressedPendingCount };
    });

    logger.info(
      {
        conferenceEditionId,
        actorUserId,
        settingKey: SESSION_REMINDER_SETTING_KEY,
        previousValue: txResult.previousValue,
        newValue: enabled,
        suppressedPendingCount: txResult.suppressedPendingCount,
      },
      'Updated programme session reminder service setting'
    );

    const snapshot = await this.getSettingsAndMetrics(conferenceEditionId);
    return {
      previousValue: txResult.previousValue,
      newValue: enabled,
      suppressedPendingCount: txResult.suppressedPendingCount,
      snapshot,
    };
  }

  /**
   * Records scheduler poll health & duplicate prevention count per active edition
   * without overwriting the admin-controlled `enabled` setting.
   */
  async recordPollTelemetry(
    editionIds: string[],
    attemptAt: Date,
    success: boolean,
    duplicatesByEdition?: Map<string, number>,
    errorMessage?: string
  ): Promise<void> {
    if (editionIds.length === 0) return;

    for (const editionId of editionIds) {
      const dupDelta = duplicatesByEdition?.get(editionId) ?? 0;
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`edition_config:${editionId}`}))`;

        const edition = await tx.conferenceEdition.findUnique({
          where: { id: editionId },
          select: { configuration: true },
        });
        if (!edition) return;

        const rootConfig = asRecord(edition.configuration);
        const programmeConfig = asRecord(rootConfig.programme);
        const prevTelemetry = asRecord(programmeConfig.sessionRemindersTelemetry) as StoredReminderTelemetry;

        const prevDuplicates =
          typeof prevTelemetry.duplicatesPrevented === 'number' &&
          Number.isFinite(prevTelemetry.duplicatesPrevented)
            ? prevTelemetry.duplicatesPrevented
            : 0;

        const nextTelemetry: Record<string, unknown> = {
          lastProcessingAttemptAt: attemptAt.toISOString(),
          lastSuccessfulProcessingAt: success
            ? attemptAt.toISOString()
            : typeof prevTelemetry.lastSuccessfulProcessingAt === 'string'
              ? prevTelemetry.lastSuccessfulProcessingAt
              : null,
          lastError: success ? null : (errorMessage ?? 'Scheduler poll failed').slice(0, 500),
          duplicatesPrevented: prevDuplicates + dupDelta,
        };

        await tx.conferenceEdition.update({
          where: { id: editionId },
          data: {
            configuration: {
              ...rootConfig,
              programme: {
                ...programmeConfig,
                sessionRemindersTelemetry: nextTelemetry,
              },
            } as Prisma.InputJsonValue,
          },
        });
      });
    }
  }
}
