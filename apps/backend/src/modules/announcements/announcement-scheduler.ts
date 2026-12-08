import type { PrismaClient } from '../../generated/prisma/client.js';
import { logger } from '../../common/logger/logger.js';
import { AnnouncementService } from './announcement.service.js';
import type { NotificationService } from '../notifications/notification.service.js';

export const ANNOUNCEMENT_POLL_INTERVAL_MS = 15_000;
const BATCH_SIZE = 25;

export class AnnouncementScheduler {
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  private readonly service: AnnouncementService;

  constructor(client: PrismaClient, notificationService?: NotificationService) {
    this.service = new AnnouncementService(client, notificationService);
  }

  start() {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => { void this.poll(); }, ANNOUNCEMENT_POLL_INTERVAL_MS);
    this.timer.unref();
    logger.info({ pollIntervalMs: ANNOUNCEMENT_POLL_INTERVAL_MS, batchSize: BATCH_SIZE }, 'Announcement scheduler started');
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  private async poll() {
    if (this.running) return;
    this.running = true;
    try {
      await this.service.publishDueBatch(BATCH_SIZE);
    } catch (error) {
      logger.error({ err: error }, 'Announcement scheduler poll failed');
    } finally { this.running = false; }
  }
}
