import type { PrismaClient } from '../../generated/prisma/client.js';
import { logger } from '../../common/logger/logger.js';
import type { NotificationOutboxService } from '../notifications/notification-outbox.service.js';
import { AdminProgrammeService } from './admin-programme.service.js';
import { SessionReminderService } from './session-reminder.service.js';

export const PROGRAMME_PUBLISH_POLL_INTERVAL_MS = 15_000;
const BATCH_SIZE = 25;

export class ProgrammeScheduler {
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  private readonly service: AdminProgrammeService;
  private readonly reminderService?: SessionReminderService;

  constructor(client: PrismaClient, outboxService?: NotificationOutboxService) {
    this.service = new AdminProgrammeService(client);
    if (outboxService) {
      this.reminderService = new SessionReminderService(client, outboxService);
    }
  }

  start() {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => {
      void this.poll();
    }, PROGRAMME_PUBLISH_POLL_INTERVAL_MS);
    this.timer.unref();
    logger.info(
      { pollIntervalMs: PROGRAMME_PUBLISH_POLL_INTERVAL_MS, batchSize: BATCH_SIZE },
      'Programme publish scheduler started',
    );
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  async poll(): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let published = 0;
    try {
      try {
        published = await this.service.publishDueScheduledSessions(BATCH_SIZE);
      } catch (error) {
        logger.error({ err: error }, 'Programme publish scheduler poll failed');
      }

      if (this.reminderService) {
        try {
          await this.reminderService.processDueSessionReminders();
        } catch (error) {
          logger.error({ err: error }, 'Programme session reminder poll failed');
        }
      }

      return published;
    } finally {
      this.running = false;
    }
  }
}
