import { randomUUID } from 'node:crypto';
import type { PrismaClient, NotificationCampaign } from '../../generated/prisma/client.js';
import { logger } from '../../common/logger/logger.js';
import type { NotificationCampaignService } from './notification-campaign.service.js';
import type { NotificationOutboxService } from './notification-outbox.service.js';
import { NOTIFICATION_LIMITS } from './notification.constants.js';
import type { RecurringConfig } from './notification.types.js';

export class NotificationSchedulerService {
  private timer: NodeJS.Timeout | undefined;
  private running = false;
  private readonly workerId = `scheduler-${process.pid}-${randomUUID().slice(0, 6)}`;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly campaignService: NotificationCampaignService,
    private readonly outboxService: NotificationOutboxService
  ) {}

  /**
   * Starts the background notification scheduler and outbox worker.
   */
  start() {
    if (this.timer) return;
    void this.poll();
    this.timer = setInterval(() => {
      void this.poll();
    }, NOTIFICATION_LIMITS.SCHEDULER_INTERVAL_MS);
    this.timer.unref();
    logger.info(
      {
        pollIntervalMs: NOTIFICATION_LIMITS.SCHEDULER_INTERVAL_MS,
        workerId: this.workerId,
      },
      'Enterprise Notification Scheduler started'
    );
  }

  /**
   * Stops the scheduler.
   */
  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  /**
   * Polling cycle: executes due scheduled campaigns and drains pending outbox items.
   */
  private async poll() {
    if (this.running) return;
    this.running = true;

    try {
      const now = new Date();
      const leaseExpiration = new Date(now.getTime() - NOTIFICATION_LIMITS.LEASE_DURATION_MS);

      // 1. Find due scheduled campaigns
      const dueCampaigns = await this.prisma.notificationCampaign.findMany({
        where: {
          status: 'SCHEDULED',
          scheduledAt: { lte: now },
          OR: [{ lockedAt: null }, { lockedAt: { lt: leaseExpiration } }],
        },
        take: 10,
        orderBy: [{ scheduledAt: 'asc' }],
      });

      for (const campaign of dueCampaigns) {
        try {
          logger.info(
            { campaignId: campaign.id, name: campaign.name },
            'Processing scheduled notification campaign'
          );

          await this.campaignService.sendCampaignNow(
            campaign.id,
            campaign.conferenceEditionId,
            `scheduler-${this.workerId}`
          );

          // Handle recurring campaign if configured
          await this.handleRecurringSchedule(campaign, now);
        } catch (err) {
          logger.error(
            { campaignId: campaign.id, err },
            'Failed executing scheduled notification campaign'
          );
        }
      }

      // 2. Drain pending notification outbox queue
      await this.outboxService.processPendingOutbox(50);
    } catch (error) {
      logger.error({ err: error }, 'Notification scheduler poll failed');
    } finally {
      this.running = false;
    }
  }

  /**
   * Calculates and schedules next run for recurring campaigns.
   */
  private async handleRecurringSchedule(campaign: NotificationCampaign, now: Date) {
    if (!campaign.recurringConfig) return;

    try {
      const config = campaign.recurringConfig as unknown as RecurringConfig;
      if (config.isPaused) return;

      const executedCount = (config.executedCount ?? 0) + 1;
      if (config.maxExecutions && executedCount >= config.maxExecutions) {
        return;
      }

      let intervalDays = 1;
      if (config.frequency === 'WEEKLY') {
        intervalDays = 7;
      } else if (config.frequency === 'CUSTOM' && config.intervalDays) {
        intervalDays = config.intervalDays;
      }

      const nextScheduled = new Date(now.getTime() + intervalDays * 24 * 60 * 60 * 1000);

      if (config.endDate && nextScheduled > new Date(config.endDate)) {
        return;
      }

      // Create next scheduled campaign instance
      const nextConfig: RecurringConfig = {
        ...config,
        executedCount,
      };

      await this.campaignService.createCampaign(
        campaign.conferenceEditionId,
        campaign.createdById,
        {
          name: `${campaign.name} (#${executedCount + 1})`,
          title: campaign.title,
          body: campaign.body,
          category: campaign.category,
          priority: campaign.priority,
          channels: campaign.channels,
          actionButtonText: campaign.actionButtonText ?? undefined,
          actionButtonUrl: campaign.actionButtonUrl ?? undefined,
          imageUrl: campaign.mediaUrl ?? undefined,
          deepLinkRoute: campaign.deepLink ?? undefined,
          targetCriteria: campaign.targetCriteria as any,
          scheduledAt: nextScheduled.toISOString(),
          timezone: campaign.timezone ?? undefined,
          recurringConfig: nextConfig,
          sendNow: false,
        }
      );
    } catch (err) {
      logger.error(
        { campaignId: campaign.id, err },
        'Failed to schedule next recurring campaign iteration'
      );
    }
  }
}
