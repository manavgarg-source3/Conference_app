import type { Prisma, PrismaClient } from '../../generated/prisma/client.js';
import { logger } from '../../common/logger/logger.js';
import type { NotificationOutboxService } from '../notifications/notification-outbox.service.js';
import {
  SessionReminderSettingsService,
  isSessionRemindersEnabledFromConfig,
} from './session-reminder-settings.service.js';

export const SESSION_REMINDER_LEAD_MINUTES = 5;
export const SESSION_REMINDER_LEAD_MS = SESSION_REMINDER_LEAD_MINUTES * 60 * 1000;

export interface SessionReminderRunStats {
  dueSessions: number;
  enqueued: number;
  alreadyScheduled: number;
  skippedOptedOut: number;
  skippedDisabled: number;
  skippedInvalidTimezone: number;
  expiredOrInvalidatedCancelled: number;
  failedRecords: number;
}

export function buildSessionReminderEventId(
  sessionId: string,
  userId: string,
  sessionStartUtc: Date | string
): string {
  const iso =
    typeof sessionStartUtc === 'string'
      ? sessionStartUtc
      : sessionStartUtc.toISOString();
  return `SESSION_REMINDER:${sessionId}:${userId}:${iso}`;
}

export function isValidIanaTimezone(timezone: string | null | undefined): timezone is string {
  if (!timezone || typeof timezone !== 'string' || timezone.trim().length === 0) {
    return false;
  }
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function formatSessionStartLocalTime(startTime: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(startTime);
}

function isReminderOptedOut(preferencesJson: Prisma.JsonValue | null | undefined): boolean {
  if (!preferencesJson || typeof preferencesJson !== 'object' || Array.isArray(preferencesJson)) {
    return false;
  }
  const root = preferencesJson as Record<string, unknown>;
  const notifPrefs = root.notificationPreferences;
  if (!notifPrefs || typeof notifPrefs !== 'object' || Array.isArray(notifPrefs)) {
    return false;
  }
  const np = notifPrefs as Record<string, unknown>;
  if (np.pushEnabled === false) return true;
  return np.reminders === false;
}

export class SessionReminderService {
  private readonly settingsService: SessionReminderSettingsService;
  private lastTelemetryFlushMs = 0;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly outboxService: NotificationOutboxService
  ) {
    this.settingsService = new SessionReminderSettingsService(prisma);
  }

  /**
   * Cancels any PENDING or FAILED SESSION_REMINDER outbox entries for a session
   * (optionally scoped to a specific recipient user, e.g., on unbookmark).
   */
  async cancelPendingRemindersForSession(
    sessionId: string,
    reason: string,
    recipientUserId?: string
  ): Promise<number> {
    const pendingItems = await this.prisma.notificationOutbox.findMany({
      where: {
        type: 'SESSION_REMINDER',
        status: { in: ['PENDING', 'FAILED'] },
        ...(recipientUserId ? { recipientUserId } : {}),
        data: {
          path: ['sessionId'],
          equals: sessionId,
        },
      },
      select: { id: true },
    });

    if (pendingItems.length === 0) return 0;

    const result = await this.prisma.notificationOutbox.updateMany({
      where: {
        id: { in: pendingItems.map((i) => i.id) },
        status: { in: ['PENDING', 'FAILED'] },
      },
      data: {
        status: 'CANCELLED',
        processedAt: new Date(),
        lockedAt: null,
        lockedBy: null,
        lastError: reason.slice(0, 500),
      },
    });

    return result.count;
  }

  /**
   * Polls for published sessions starting within the next 5 minutes (not yet started),
   * invalidates stale queued reminders, enqueues deterministic outbox entries for eligible
   * bookmarked participants, and triggers outbox delivery.
   */
  async processDueSessionReminders(
    now: Date = new Date(),
    options: { flushOutbox?: boolean } = { flushOutbox: true }
  ): Promise<SessionReminderRunStats> {
    const expiredOrInvalidatedCancelled = await this.invalidateStalePendingReminders(now);

    const windowEnd = new Date(now.getTime() + SESSION_REMINDER_LEAD_MS);

    const dueSessions = await this.prisma.session.findMany({
      where: {
        status: 'PUBLISHED',
        startTime: {
          gt: now,
          lte: windowEnd,
        },
      },
      select: {
        id: true,
        conferenceEditionId: true,
        title: true,
        startTime: true,
        timezone: true,
        conferenceEdition: {
          select: { name: true, timezone: true, configuration: true },
        },
        room: {
          select: {
            name: true,
            building: { select: { name: true } },
            venue: { select: { name: true } },
          },
        },
        sessionBookmarks: {
          where: {
            membership: {
              status: 'ACTIVE',
              user: {
                status: 'ACTIVE',
              },
            },
          },
          select: {
            membership: {
              select: {
                id: true,
                conferenceEditionId: true,
                participantProfile: {
                  select: { additionalProfileData: true },
                },
                user: {
                  select: {
                    id: true,
                    preferences: true,
                  },
                },
              },
            },
          },
        },
      },
      take: 100,
      orderBy: [{ startTime: 'asc' }],
    });

    let enqueued = 0;
    let alreadyScheduled = 0;
    let skippedOptedOut = 0;
    let skippedDisabled = 0;
    let skippedInvalidTimezone = 0;
    let failedRecords = 0;
    const duplicatesByEdition = new Map<string, number>();
    const touchedEditions = new Set<string>();

    for (const session of dueSessions) {
      if (!session.startTime) continue;
      touchedEditions.add(session.conferenceEditionId);

      if (!isSessionRemindersEnabledFromConfig(session.conferenceEdition?.configuration)) {
        skippedDisabled++;
        continue;
      }

      const resolvedTimezone = isValidIanaTimezone(session.timezone)
        ? session.timezone
        : isValidIanaTimezone(session.conferenceEdition?.timezone)
          ? session.conferenceEdition.timezone
          : null;

      if (!resolvedTimezone) {
        skippedInvalidTimezone++;
        logger.warn(
          {
            sessionId: session.id,
            conferenceEditionId: session.conferenceEditionId,
            sessionTimezone: session.timezone,
            editionTimezone: session.conferenceEdition?.timezone ?? null,
          },
          'Skipping session reminder due to missing or invalid IANA timezone'
        );
        continue;
      }

      const startUtcIso = session.startTime.toISOString();
      const formattedLocalTime = formatSessionStartLocalTime(session.startTime, resolvedTimezone);
      const locationParts = [
        session.room?.name?.trim(),
        session.room?.building?.name?.trim(),
        session.room?.venue?.name?.trim(),
      ].filter((part, idx, arr): part is string => Boolean(part) && arr.indexOf(part) === idx);
      const locationLabel = locationParts.length > 0 ? locationParts.join(', ') : null;
      const locationText = locationLabel ? ` at ${locationLabel}` : '';
      const title = 'Your bookmarked session starts in 5 minutes';
      const body = `${session.title} starts at ${formattedLocalTime}${locationText}.`;

      for (const bookmark of session.sessionBookmarks) {
        try {
          const { membership } = bookmark;
          if (membership.conferenceEditionId !== session.conferenceEditionId) {
            continue;
          }

          const userId = membership.user.id;
          const optedOut =
            isReminderOptedOut(membership.user.preferences) ||
            isReminderOptedOut(membership.participantProfile?.additionalProfileData);

          if (optedOut) {
            skippedOptedOut++;
            continue;
          }

          const eventId = buildSessionReminderEventId(session.id, userId, startUtcIso);

          const existing = await this.prisma.notificationOutbox.findUnique({
            where: { eventId },
            select: { id: true },
          });

          if (existing) {
            alreadyScheduled++;
            duplicatesByEdition.set(
              session.conferenceEditionId,
              (duplicatesByEdition.get(session.conferenceEditionId) ?? 0) + 1
            );
            continue;
          }

          await this.outboxService.enqueue(this.prisma, {
            eventId,
            conferenceEditionId: session.conferenceEditionId,
            recipientUserId: userId,
            type: 'SESSION_REMINDER',
            title,
            body,
            priority: 'HIGH',
            data: {
              entityType: 'session',
              entityId: session.id,
              sessionId: session.id,
              sessionTitle: session.title,
              conferenceEditionId: session.conferenceEditionId,
              ...(session.conferenceEdition?.name
                ? { conferenceName: session.conferenceEdition.name }
                : {}),
              ...(locationLabel ? { location: locationLabel } : {}),
              sessionStartUtc: startUtcIso,
              timezone: resolvedTimezone,
              route: `sessions/${session.id}`,
            },
          });
          enqueued++;
        } catch (recordErr) {
          failedRecords++;
          logger.error(
            {
              sessionId: session.id,
              conferenceEditionId: session.conferenceEditionId,
              err: recordErr,
            },
            'Failed processing session reminder for individual bookmark'
          );
        }
      }
    }

    if (options.flushOutbox !== false && enqueued > 0) {
      await this.outboxService.processPendingOutbox(100);
    }

    const stats: SessionReminderRunStats = {
      dueSessions: dueSessions.length,
      enqueued,
      alreadyScheduled,
      skippedOptedOut,
      skippedDisabled,
      skippedInvalidTimezone,
      expiredOrInvalidatedCancelled,
      failedRecords,
    };

    const nowMs = Date.now();
    if (
      enqueued > 0 ||
      alreadyScheduled > 0 ||
      nowMs - this.lastTelemetryFlushMs >= 30_000
    ) {
      this.lastTelemetryFlushMs = nowMs;
      const editionIdsToRecord =
        touchedEditions.size > 0
          ? Array.from(touchedEditions)
          : (
              await this.prisma.conferenceEdition.findMany({
                where: { status: 'ACTIVE' },
                select: { id: true },
                take: 25,
              })
            ).map((e) => e.id);
      await this.settingsService
        .recordPollTelemetry(editionIdsToRecord, now, true, duplicatesByEdition)
        .catch(() => {});
    }

    if (
      stats.enqueued > 0 ||
      stats.expiredOrInvalidatedCancelled > 0 ||
      stats.skippedInvalidTimezone > 0
    ) {
      logger.info(stats, 'Processed 5-minute bookmarked session reminders');
    }

    return stats;
  }

  /**
   * Cancels any PENDING or FAILED SESSION_REMINDER outbox rows that are expired
   * (session already started) or no longer eligible (unpublished, cancelled, rescheduled,
   * unbookmarked, or opted out).
   */
  private async invalidateStalePendingReminders(now: Date): Promise<number> {
    const pendingReminders = await this.prisma.notificationOutbox.findMany({
      where: {
        type: 'SESSION_REMINDER',
        status: { in: ['PENDING', 'FAILED'] },
      },
      select: {
        id: true,
        conferenceEditionId: true,
        recipientUserId: true,
        data: true,
      },
      take: 200,
    });

    if (pendingReminders.length === 0) return 0;

    let cancelled = 0;
    for (const item of pendingReminders) {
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

      let invalidReason: string | null = null;

      if (!sessionId || !item.conferenceEditionId) {
        invalidReason = 'Missing session or conference edition metadata';
      } else {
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
          invalidReason = 'Session no longer exists';
        } else if (!isSessionRemindersEnabledFromConfig(session.conferenceEdition?.configuration)) {
          invalidReason = 'Programme session reminders disabled by administrator';
        } else if (session.status !== 'PUBLISHED') {
          invalidReason = `Session status changed to ${session.status}`;
        } else if (!session.startTime || session.startTime <= now) {
          invalidReason = 'Session already started (reminder expired)';
        } else if (expectedStartUtc && session.startTime.toISOString() !== expectedStartUtc) {
          invalidReason = 'Session rescheduled';
        } else {
          const activeBookmark = await this.prisma.sessionBookmark.findFirst({
            where: {
              sessionId,
              conferenceEditionId: item.conferenceEditionId,
              membership: {
                userId: item.recipientUserId,
                conferenceEditionId: item.conferenceEditionId,
                status: 'ACTIVE',
                user: { status: 'ACTIVE' },
              },
            },
            select: {
              membership: {
                select: {
                  user: { select: { preferences: true } },
                  participantProfile: { select: { additionalProfileData: true } },
                },
              },
            },
          });

          if (!activeBookmark) {
            invalidReason = 'Bookmark or active membership removed';
          } else if (
            isReminderOptedOut(activeBookmark.membership.user.preferences) ||
            isReminderOptedOut(activeBookmark.membership.participantProfile?.additionalProfileData)
          ) {
            invalidReason = 'Participant opted out of session reminders';
          }
        }
      }

      if (invalidReason) {
        await this.prisma.notificationOutbox.update({
          where: { id: item.id },
          data: {
            status: 'CANCELLED',
            processedAt: now,
            lockedAt: null,
            lockedBy: null,
            lastError: invalidReason,
          },
        });
        cancelled++;
      }
    }

    return cancelled;
  }
}
