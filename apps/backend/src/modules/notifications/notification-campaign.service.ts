import { randomUUID } from 'node:crypto';
import {
  Prisma,
  type PrismaClient,
  type NotificationCategory,
  type NotificationPriority,
  type NotificationChannel,
  type CampaignStatus,
} from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { logger } from '../../common/logger/logger.js';
import type { AudienceResolverService } from './audience-resolver.service.js';
import type { NotificationTemplateService } from './notification-template.service.js';
import type { NotificationOutboxService } from './notification-outbox.service.js';
import type { NotificationDeliveryService } from './notification-delivery.service.js';
import { NOTIFICATION_LIMITS } from './notification.constants.js';
import type {
  TargetCriteria,
  RecurringConfig,
  CampaignOverviewStats,
  CampaignAnalytics,
} from './notification.types.js';

export interface CreateCampaignInput {
  name: string;
  title: string;
  body: string;
  category?: NotificationCategory | undefined;
  priority?: NotificationPriority | undefined;
  channels?: NotificationChannel[] | undefined;
  actionButtonText?: string | undefined;
  actionButtonUrl?: string | undefined;
  imageUrl?: string | undefined;
  deepLinkRoute?: string | undefined;
  targetCriteria: TargetCriteria;
  scheduledAt?: string | undefined;
  timezone?: string | undefined;
  recurringConfig?: RecurringConfig | undefined;
  sendNow?: boolean | undefined;
}

export interface UpdateCampaignInput {
  name?: string | undefined;
  title?: string | undefined;
  body?: string | undefined;
  category?: NotificationCategory | undefined;
  priority?: NotificationPriority | undefined;
  channels?: NotificationChannel[] | undefined;
  actionButtonText?: string | null | undefined;
  actionButtonUrl?: string | null | undefined;
  imageUrl?: string | null | undefined;
  deepLinkRoute?: string | null | undefined;
  targetCriteria?: TargetCriteria | undefined;
  scheduledAt?: string | null | undefined;
  timezone?: string | null | undefined;
  recurringConfig?: RecurringConfig | null | undefined;
}

export interface ListCampaignsQuery {
  page?: number | undefined;
  limit?: number | undefined;
  status?: CampaignStatus | undefined;
  category?: NotificationCategory | undefined;
  search?: string | undefined;
}

export interface TestSendInput {
  title: string;
  body: string;
  category?: NotificationCategory | undefined;
  priority?: NotificationPriority | undefined;
  deepLinkRoute?: string | undefined;
  actionButtonText?: string | undefined;
  actionButtonUrl?: string | undefined;
}

export class NotificationCampaignService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audienceResolver: AudienceResolverService,
    private readonly templateService: NotificationTemplateService,
    private readonly outboxService: NotificationOutboxService,
    private readonly deliveryService: NotificationDeliveryService
  ) {}

  /**
   * List campaigns with pagination and filters.
   */
  async listCampaigns(editionId: string, query: ListCampaignsQuery) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationCampaignWhereInput = {
      conferenceEditionId: editionId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { title: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.notificationCampaign.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          createdBy: {
            select: { id: true, name: true, email: true },
          },
          template: {
            select: { id: true, name: true },
          },
        },
      }),
      this.prisma.notificationCampaign.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Retrieves a single campaign with details and telemetry counts.
   */
  async getCampaign(campaignId: string, editionId: string) {
    const campaign = await this.prisma.notificationCampaign.findFirst({
      where: { id: campaignId, conferenceEditionId: editionId },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        template: {
          select: { id: true, name: true },
        },
      },
    });

    if (!campaign) {
      throw new AppError('Notification campaign not found', 404, 'NOT_FOUND');
    }

    return campaign;
  }

  /**
   * Creates a new campaign (draft, scheduled, or send immediately).
   */
  async createCampaign(editionId: string, authorUserId: string, input: CreateCampaignInput) {
    // 1. Authoritative preview calculation
    const preview = await this.audienceResolver.previewAudience(
      editionId,
      input.targetCriteria,
      5,
      input.category ?? 'GENERAL',
      input.priority ?? 'NORMAL'
    );

    let initialStatus: CampaignStatus = 'DRAFT';
    let scheduledDate: Date | null = null;

    if (input.scheduledAt) {
      const parsed = new Date(input.scheduledAt);
      if (parsed > new Date()) {
        initialStatus = 'SCHEDULED';
        scheduledDate = parsed;
      }
    }

    const campaign = await this.prisma.notificationCampaign.create({
      data: {
        conferenceEditionId: editionId,
        createdById: authorUserId,
        name: input.name,
        title: input.title,
        body: input.body,
        category: input.category ?? 'GENERAL',
        priority: input.priority ?? 'NORMAL',
        channels: input.channels && input.channels.length > 0 ? input.channels : ['PUSH', 'IN_APP'],
        actionButtonText: input.actionButtonText ?? null,
        actionButtonUrl: input.actionButtonUrl ?? null,
        mediaUrl: input.imageUrl ?? null,
        deepLink: input.deepLinkRoute ?? null,
        targetCriteria: input.targetCriteria as unknown as Prisma.InputJsonValue,
        status: initialStatus,
        scheduledAt: scheduledDate,
        timezone: input.timezone ?? null,
        recurringConfig: input.recurringConfig
          ? (input.recurringConfig as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        estimatedRecipients: preview.estimatedEligible,
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    // If immediate send requested
    if (input.sendNow) {
      return this.sendCampaignNow(campaign.id, editionId, authorUserId);
    }

    return campaign;
  }

  /**
   * Updates an existing campaign (only allowed if DRAFT or SCHEDULED before execution).
   */
  async updateCampaign(
    campaignId: string,
    editionId: string,
    authorUserId: string,
    input: UpdateCampaignInput
  ) {
    const existing = await this.prisma.notificationCampaign.findFirst({
      where: { id: campaignId, conferenceEditionId: editionId },
    });

    if (!existing) {
      throw new AppError('Notification campaign not found', 404, 'NOT_FOUND');
    }

    if (existing.status !== 'DRAFT' && existing.status !== 'SCHEDULED') {
      throw new AppError(
        `Campaign cannot be edited in its current status: ${existing.status}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    let estimatedRecipients = existing.estimatedRecipients;
    if (input.targetCriteria) {
      const preview = await this.audienceResolver.previewAudience(
        editionId,
        input.targetCriteria,
        1,
        input.category ?? existing.category,
        input.priority ?? existing.priority
      );
      estimatedRecipients = preview.estimatedEligible;
    }

    let newStatus = existing.status;
    let scheduledDate = existing.scheduledAt;

    if (input.scheduledAt !== undefined) {
      if (input.scheduledAt) {
        const parsed = new Date(input.scheduledAt);
        if (parsed > new Date()) {
          newStatus = 'SCHEDULED';
          scheduledDate = parsed;
        } else {
          scheduledDate = parsed;
        }
      } else {
        scheduledDate = null;
        if (newStatus === 'SCHEDULED') {
          newStatus = 'DRAFT';
        }
      }
    }

    return this.prisma.notificationCampaign.update({
      where: { id: campaignId },
      data: {
        updatedById: authorUserId,
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.body !== undefined ? { body: input.body } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.channels !== undefined ? { channels: input.channels } : {}),
        ...(input.actionButtonText !== undefined ? { actionButtonText: input.actionButtonText } : {}),
        ...(input.actionButtonUrl !== undefined ? { actionButtonUrl: input.actionButtonUrl } : {}),
        ...(input.imageUrl !== undefined ? { mediaUrl: input.imageUrl } : {}),
        ...(input.deepLinkRoute !== undefined ? { deepLink: input.deepLinkRoute } : {}),
        ...(input.targetCriteria !== undefined
          ? {
              targetCriteria: input.targetCriteria as unknown as Prisma.InputJsonValue,
              estimatedRecipients,
            }
          : {}),
        status: newStatus,
        scheduledAt: scheduledDate,
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.recurringConfig !== undefined
          ? {
              recurringConfig: input.recurringConfig
                ? (input.recurringConfig as unknown as Prisma.InputJsonValue)
                : Prisma.JsonNull,
            }
          : {}),
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  /**
   * Executes campaign broadcast immediately with transactional lease-lock.
   */
  async sendCampaignNow(campaignId: string, editionId: string, actorUserId?: string) {
    const leaseExpiration = new Date(Date.now() - NOTIFICATION_LIMITS.LEASE_DURATION_MS);
    const workerTag = actorUserId ? `user-${actorUserId}` : `worker-${process.pid}`;

    // 1. Transactionally claim campaign into SENDING
    const claimResult = await this.prisma.notificationCampaign.updateMany({
      where: {
        id: campaignId,
        conferenceEditionId: editionId,
        status: { in: ['DRAFT', 'SCHEDULED'] },
        OR: [{ lockedAt: null }, { lockedAt: { lt: leaseExpiration } }],
      },
      data: {
        status: 'SENDING',
        lockedAt: new Date(),
        lockedBy: workerTag,
      },
    });

    if (claimResult.count === 0) {
      throw new AppError(
        'Campaign is already sending or not in a sendable state',
        409,
        'CAMPAIGN_CONCURRENT_LOCKED'
      );
    }

    const campaign = await this.prisma.notificationCampaign.findUnique({
      where: { id: campaignId },
      include: {
        conferenceEdition: {
          include: {
            conferenceSeries: true,
          },
        },
      },
    });

    if (!campaign) {
      throw new AppError('Campaign not found after claim', 404, 'NOT_FOUND');
    }

    try {
      const criteria = (campaign.targetCriteria as unknown as TargetCriteria) ?? { targetType: 'ALL' };
      const { eligible } = await this.audienceResolver.resolveRecipients(
        editionId,
        criteria,
        campaign.category,
        campaign.priority
      );

      const conferenceName =
        campaign.conferenceEdition?.name ??
        campaign.conferenceEdition?.conferenceSeries?.name ??
        'Conference';

      let enqueuedCount = 0;

      // Enqueue outbox notification for each recipient with safe variable interpolation
      for (const recipient of eligible) {
        const variables: Record<string, string> = {
          participantName: recipient.name || 'Participant',
          conferenceName,
          category: recipient.category || '',
          ticketReference: recipient.registrationId || '',
        };

        const interpolatedTitle = this.templateService.renderText(campaign.title, variables);
        const interpolatedBody = this.templateService.renderText(campaign.body, variables);
        const eventId = `campaign_${campaign.id}_${recipient.userId}_${Date.now()}_${randomUUID().slice(0, 6)}`;

        await this.outboxService.enqueue(this.prisma, {
          eventId,
          conferenceEditionId: editionId,
          campaignId: campaign.id,
          recipientUserId: recipient.userId,
          type: this.mapCategoryToType(campaign.category),
          title: interpolatedTitle,
          body: interpolatedBody,
          priority: campaign.priority,
          data: {
            campaignId: campaign.id,
            entityType: 'campaign',
            entityId: campaign.id,
            actionButtonText: campaign.actionButtonText ?? undefined,
            actionButtonUrl: campaign.actionButtonUrl ?? undefined,
            route: campaign.deepLink ?? undefined,
            imageUrl: campaign.mediaUrl ?? undefined,
          },
        });
        enqueuedCount++;
      }

      // Mark campaign as SENT
      const completed = await this.prisma.notificationCampaign.update({
        where: { id: campaignId },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          completedAt: new Date(),
          actualRecipients: eligible.length,
          successfulDeliveries: enqueuedCount,
          lockedAt: null,
          lockedBy: null,
        },
        include: {
          createdBy: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      // Asynchronously trigger outbox processing
      void this.outboxService.processPendingOutbox().catch((err) => {
        logger.error({ err, campaignId }, 'Outbox processing failed after campaign send');
      });

      return completed;
    } catch (err: any) {
      logger.error({ err, campaignId }, 'Error sending campaign');
      await this.prisma.notificationCampaign.update({
        where: { id: campaignId },
        data: {
          status: 'PARTIALLY_FAILED',
          lockedAt: null,
          lockedBy: null,
        },
      });
      throw err;
    }
  }

  /**
   * Schedule a campaign.
   */
  async scheduleCampaign(
    campaignId: string,
    editionId: string,
    scheduledAt: Date,
    timezone?: string,
    recurring?: RecurringConfig
  ) {
    const existing = await this.prisma.notificationCampaign.findFirst({
      where: { id: campaignId, conferenceEditionId: editionId },
    });

    if (!existing) {
      throw new AppError('Notification campaign not found', 404, 'NOT_FOUND');
    }

    if (existing.status !== 'DRAFT' && existing.status !== 'SCHEDULED') {
      throw new AppError(
        `Cannot schedule campaign in status: ${existing.status}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    return this.prisma.notificationCampaign.update({
      where: { id: campaignId },
      data: {
        status: 'SCHEDULED',
        scheduledAt,
        timezone: timezone ?? null,
        recurringConfig: recurring ? (recurring as unknown as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
  }

  /**
   * Cancels a scheduled or draft campaign.
   */
  async cancelCampaign(campaignId: string, editionId: string, actorUserId: string) {
    const existing = await this.prisma.notificationCampaign.findFirst({
      where: { id: campaignId, conferenceEditionId: editionId },
    });

    if (!existing) {
      throw new AppError('Notification campaign not found', 404, 'NOT_FOUND');
    }

    if (existing.status === 'SENT' || existing.status === 'SENDING') {
      throw new AppError(
        `Cannot cancel campaign that is currently ${existing.status}`,
        400,
        'INVALID_STATUS_TRANSITION'
      );
    }

    return this.prisma.notificationCampaign.update({
      where: { id: campaignId },
      data: {
        status: 'CANCELLED',
        updatedById: actorUserId,
        scheduledAt: null,
      },
    });
  }

  /**
   * Duplicates an existing campaign as a new draft.
   */
  async duplicateCampaign(campaignId: string, editionId: string, actorUserId: string) {
    const existing = await this.prisma.notificationCampaign.findFirst({
      where: { id: campaignId, conferenceEditionId: editionId },
    });

    if (!existing) {
      throw new AppError('Campaign not found', 404, 'NOT_FOUND');
    }

    return this.prisma.notificationCampaign.create({
      data: {
        conferenceEditionId: editionId,
        createdById: actorUserId,
        name: `${existing.name} (Copy)`,
        title: existing.title,
        body: existing.body,
        category: existing.category,
        priority: existing.priority,
        channels: existing.channels,
        actionButtonText: existing.actionButtonText,
        actionButtonUrl: existing.actionButtonUrl,
        mediaUrl: existing.mediaUrl,
        deepLink: existing.deepLink,
        targetCriteria: existing.targetCriteria as Prisma.InputJsonValue,
        status: 'DRAFT',
        estimatedRecipients: existing.estimatedRecipients,
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });
  }

  /**
   * Retries failed outbox deliveries for a campaign.
   */
  async retryFailedDeliveries(campaignId: string, editionId: string) {
    const campaign = await this.prisma.notificationCampaign.findFirst({
      where: { id: campaignId, conferenceEditionId: editionId },
    });

    if (!campaign) {
      throw new AppError('Campaign not found', 404, 'NOT_FOUND');
    }

    const resetCount = await this.prisma.notificationOutbox.updateMany({
      where: {
        campaignId,
        status: 'FAILED',
      },
      data: {
        status: 'PENDING',
        retryCount: 0,
        nextAttemptAt: new Date(),
        lastError: null,
      },
    });

    if (resetCount.count > 0) {
      void this.outboxService.processPendingOutbox().catch(() => {});
    }

    return {
      retriedCount: resetCount.count,
    };
  }

  /**
   * Sends a test notification to the administrator's own registered devices.
   */
  async testSendCampaign(editionId: string, adminUserId: string, input: TestSendInput) {
    const activeDevices = await this.prisma.deviceToken.findMany({
      where: {
        userId: adminUserId,
        isActive: true,
      },
      select: { id: true, token: true },
    });

    const testTitle = `[TEST] ${input.title}`;

    // Always create in-app notification for the admin
    const testNotification = await this.prisma.notification.create({
      data: {
        conferenceEditionId: editionId,
        recipientUserId: adminUserId,
        type: this.mapCategoryToType(input.category ?? 'GENERAL'),
        title: testTitle,
        body: input.body,
        priority: input.priority ?? 'NORMAL',
        data: {
          isTestSend: true,
          route: input.deepLinkRoute ?? undefined,
          actionButtonText: input.actionButtonText ?? undefined,
          actionButtonUrl: input.actionButtonUrl ?? undefined,
        },
      },
    });

    if (activeDevices.length > 0) {
      await this.deliveryService.deliverToDevices({
        notificationId: testNotification.id,
        title: testTitle,
        body: input.body,
        type: testNotification.type,
        priority: testNotification.priority,
        data: {
          notificationId: testNotification.id,
          conferenceEditionId: editionId,
          route: input.deepLinkRoute || '',
          actionButtonText: input.actionButtonText || '',
          actionButtonUrl: input.actionButtonUrl || '',
          isTestSend: 'true',
        },
        deviceTokens: activeDevices,
      });
    }

    return {
      success: true,
      deliveredInApp: true,
      activeDevicesReached: activeDevices.length,
    };
  }

  /**
   * Computes overview telemetry metrics for the Admin Web notification center.
   */
  async getCampaignOverviewStats(editionId: string): Promise<CampaignOverviewStats> {
    const [
      totalCampaigns,
      draftCampaigns,
      scheduledCampaigns,
      sendingCampaigns,
      sentCampaigns,
      failedCampaigns,
      cancelledCampaigns,
      targetedSum,
      activeDevicesCount,
      outboxStats,
      inAppStats,
      recentItems,
      upcomingItems,
    ] = await Promise.all([
      this.prisma.notificationCampaign.count({ where: { conferenceEditionId: editionId } }),
      this.prisma.notificationCampaign.count({
        where: { conferenceEditionId: editionId, status: 'DRAFT' },
      }),
      this.prisma.notificationCampaign.count({
        where: { conferenceEditionId: editionId, status: 'SCHEDULED' },
      }),
      this.prisma.notificationCampaign.count({
        where: { conferenceEditionId: editionId, status: 'SENDING' },
      }),
      this.prisma.notificationCampaign.count({
        where: { conferenceEditionId: editionId, status: 'SENT' },
      }),
      this.prisma.notificationCampaign.count({
        where: {
          conferenceEditionId: editionId,
          status: { in: ['FAILED', 'PARTIALLY_FAILED'] },
        },
      }),
      this.prisma.notificationCampaign.count({
        where: { conferenceEditionId: editionId, status: 'CANCELLED' },
      }),
      this.prisma.notificationCampaign.aggregate({
        where: { conferenceEditionId: editionId },
        _sum: { actualRecipients: true },
      }),
      this.prisma.deviceToken.count({
        where: {
          isActive: true,
          user: {
            memberships: {
              some: { conferenceEditionId: editionId },
            },
          },
        },
      }),
      // Outbox success vs total
      Promise.all([
        this.prisma.notificationOutbox.count({
          where: { conferenceEditionId: editionId, status: 'PROCESSED' },
        }),
        this.prisma.notificationOutbox.count({
          where: { conferenceEditionId: editionId },
        }),
      ]),
      // In-app read vs total
      Promise.all([
        this.prisma.notification.count({
          where: { conferenceEditionId: editionId, readAt: { not: null } },
        }),
        this.prisma.notification.count({
          where: { conferenceEditionId: editionId },
        }),
      ]),
      // Recent 5 campaigns
      this.prisma.notificationCampaign.findMany({
        where: { conferenceEditionId: editionId },
        orderBy: [{ createdAt: 'desc' }],
        take: 5,
        select: {
          id: true,
          name: true,
          title: true,
          category: true,
          status: true,
          sentAt: true,
          createdAt: true,
          actualRecipients: true,
        },
      }),
      // Upcoming scheduled campaigns
      this.prisma.notificationCampaign.findMany({
        where: {
          conferenceEditionId: editionId,
          status: 'SCHEDULED',
          scheduledAt: { gte: new Date() },
        },
        orderBy: [{ scheduledAt: 'asc' }],
        take: 5,
        select: {
          id: true,
          name: true,
          title: true,
          scheduledAt: true,
          timezone: true,
          category: true,
          estimatedRecipients: true,
        },
      }),
    ]);

    const [processedOutbox, totalOutbox] = outboxStats;
    const [readInApp, totalInApp] = inAppStats;

    const deliverySuccessRate =
      totalOutbox > 0 ? Math.round((processedOutbox / totalOutbox) * 100) : 100;
    const readRate = totalInApp > 0 ? Math.round((readInApp / totalInApp) * 100) : 0;

    return {
      totalCampaigns,
      draftCampaigns,
      scheduledCampaigns,
      sendingCampaigns,
      sentCampaigns,
      failedCampaigns,
      cancelledCampaigns,
      totalTargetedParticipants: targetedSum._sum.actualRecipients ?? 0,
      totalActiveDevices: activeDevicesCount,
      overallDeliverySuccessRate: deliverySuccessRate,
      openOrReadRate: readRate,
      recentCampaigns: recentItems.map((r) => ({
        id: r.id,
        name: r.name,
        title: r.title,
        category: r.category,
        status: r.status,
        sentAt: r.sentAt ? r.sentAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
        actualRecipients: r.actualRecipients,
      })),
      upcomingScheduled: upcomingItems
        .filter((u) => u.scheduledAt !== null)
        .map((u) => ({
          id: u.id,
          name: u.name,
          title: u.title,
          scheduledAt: u.scheduledAt!.toISOString(),
          timezone: u.timezone,
          category: u.category,
          estimatedRecipients: u.estimatedRecipients,
        })),
    };
  }

  /**
   * Retrieves detailed analytics and telemetry breakdown for a specific campaign.
   */
  async getCampaignAnalytics(campaignId: string, editionId: string): Promise<CampaignAnalytics> {
    const campaign = await this.prisma.notificationCampaign.findFirst({
      where: { id: campaignId, conferenceEditionId: editionId },
    });

    if (!campaign) {
      throw new AppError('Notification campaign not found', 404, 'NOT_FOUND');
    }

    const [outboxItems, inAppReadCount, deliveries] = await Promise.all([
      this.prisma.notificationOutbox.findMany({
        where: { campaignId },
        select: { status: true },
      }),
      this.prisma.notification.count({
        where: { campaignId, readAt: { not: null } },
      }),
      this.prisma.notificationDelivery.findMany({
        where: {
          notification: { campaignId },
        },
        take: 50,
        orderBy: [{ createdAt: 'desc' }],
        include: {
          deviceToken: {
            select: {
              platform: true,
              user: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    const totalOutbox = outboxItems.length;
    const processedOutbox = outboxItems.filter((o) => o.status === 'PROCESSED').length;
    const failedOutbox = outboxItems.filter((o) => o.status === 'FAILED').length;

    const channelStats: Record<string, { sent: number; failed: number }> = {};
    for (const ch of campaign.channels) {
      if (ch === 'PUSH') {
        channelStats.PUSH = { sent: processedOutbox, failed: failedOutbox };
      } else if (ch === 'IN_APP') {
        channelStats.IN_APP = { sent: campaign.actualRecipients, failed: 0 };
      } else {
        channelStats[ch] = { sent: 0, failed: 0 };
      }
    }

    return {
      campaignId: campaign.id,
      name: campaign.name,
      status: campaign.status,
      targetedRecipients: campaign.actualRecipients || campaign.estimatedRecipients,
      eligibleRecipients: campaign.actualRecipients || campaign.estimatedRecipients,
      excludedRecipients: 0,
      queuedDeliveries: totalOutbox,
      providerAccepted: processedOutbox,
      failedDeliveries: failedOutbox,
      inAppReadCount,
      channels: campaign.channels,
      channelBreakdown: channelStats,
      recentDeliveries: deliveries.map((d) => ({
        id: d.id,
        recipientName: d.deviceToken.user.name,
        platform: d.deviceToken.platform,
        status: d.status,
        fcmMessageId: d.fcmMessageId,
        failureMessage: d.failureMessage,
        lastAttemptAt: d.lastAttemptAt ? d.lastAttemptAt.toISOString() : null,
      })),
    };
  }

  /**
   * Helper to map notification campaign category to in-app NotificationType enum.
   */
  private mapCategoryToType(category: NotificationCategory) {
    switch (category) {
      case 'IMPORTANT_ANNOUNCEMENT':
        return 'ANNOUNCEMENT';
      case 'PROGRAMME_SCHEDULE':
        return 'SCHEDULE_UPDATE';
      case 'SESSION_REMINDER':
        return 'SESSION_REMINDER';
      case 'TRANSPORT':
        return 'TRANSPORT_ALERT';
      case 'HELPDESK':
        return 'SUPPORT_TICKET';
      case 'REGISTRATION':
        return 'REGISTRATION';
      case 'CERTIFICATE':
        return 'CERTIFICATE';
      case 'VENUE':
        return 'VENUE';
      case 'EMERGENCY':
        return 'EMERGENCY';
      case 'GENERAL':
      case 'CUSTOM':
      default:
        return 'GENERAL';
    }
  }
}
