import { Router } from 'express';
import type { Request, RequestHandler } from 'express';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
  createPermissionMiddleware,
  requireAuthenticated,
} from '../../middleware/authentication.middleware.js';
import type { NotificationCampaignService } from './notification-campaign.service.js';
import type { AudienceResolverService } from './audience-resolver.service.js';
import type { NotificationTemplateService } from './notification-template.service.js';
import { publishConferenceEvent } from '../../infrastructure/realtime/socket-server.js';
import {
  createCampaignSchema,
  updateCampaignSchema,
  scheduleCampaignSchema,
  audiencePreviewSchema,
  testSendCampaignSchema,
  createTemplateSchema,
  updateTemplateSchema,
  listCampaignsQuerySchema,
  sessionReminderSettingsQuerySchema,
  updateSessionReminderSettingsSchema,
} from './notification.validation.js';
import { SessionReminderSettingsService } from '../programme/session-reminder-settings.service.js';

export function createNotificationAdminRoutes(
  client: PrismaClient,
  campaignService: NotificationCampaignService,
  audienceResolver: AudienceResolverService,
  templateService: NotificationTemplateService
) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });

  const campaignRead = createPermissionMiddleware(
    client,
    ['notification.campaign.read', 'notification.campaign.manage'],
    'ANY'
  );
  const campaignCreate = createPermissionMiddleware(
    client,
    ['notification.campaign.create', 'notification.campaign.manage'],
    'ANY'
  );
  const campaignSend = createPermissionMiddleware(
    client,
    ['notification.campaign.send', 'notification.campaign.manage'],
    'ANY'
  );
  const campaignSchedule = createPermissionMiddleware(
    client,
    ['notification.campaign.schedule', 'notification.campaign.manage'],
    'ANY'
  );
  const campaignCancel = createPermissionMiddleware(
    client,
    ['notification.campaign.cancel', 'notification.campaign.manage'],
    'ANY'
  );
  const templateManage = createPermissionMiddleware(
    client,
    ['notification.template.manage', 'notification.campaign.manage'],
    'ANY'
  );
  const analyticsRead = createPermissionMiddleware(
    client,
    ['notification.analytics.read', 'notification.campaign.manage'],
    'ANY'
  );
  const settingsRead = createPermissionMiddleware(
    client,
    ['notification.campaign.read', 'notification.analytics.read', 'notification.campaign.manage'],
    'ANY'
  );
  const settingsManage = createPermissionMiddleware(
    client,
    ['notification.campaign.manage', 'programme.manage'],
    'ANY'
  );
  const reminderSettingsService = new SessionReminderSettingsService(client);

  const handler = (
    action: (request: Request) => Promise<unknown>,
    status = 200,
    event?: string,
  ): RequestHandler => async (request, response, next) => {
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const result = await action(request);
      if (event && request.authorization) {
        const campaignId = typeof request.params.campaignId === 'string' ? request.params.campaignId : undefined;
        publishConferenceEvent('notifications', request.authorization.conferenceEditionId, event, campaignId);
      }
      response.status(status).json({
        success: true,
        data: result,
        requestId: request.requestId,
      });
    } catch (error) {
      next(error);
    }
  };

  const getEditionId = (request: Request): string => {
    const id = request.params.conferenceEditionId;
    if (typeof id !== 'string' || !id) throw new AppError('Conference edition ID is required', 400, 'BAD_REQUEST');
    return id;
  };

  const getParam = (request: Request, name: string): string => {
    const val = request.params[name];
    if (typeof val !== 'string' || !val) throw new AppError(`Missing parameter: ${name}`, 400, 'BAD_REQUEST');
    return val;
  };

  const getUserId = (request: Request): string => {
    requireAuthenticated(request);
    return request.auth.userId;
  };

  const base = '/admin/conferences/:conferenceEditionId/notifications';
  const templateBase = '/admin/conferences/:conferenceEditionId/notification-templates';

  // ---------------------------------------------------------------------------
  // OVERVIEW & AUDIENCE
  // ---------------------------------------------------------------------------

  router.get(
    `${base}/overview`,
    authenticate,
    resolveAuthorization,
    campaignRead,
    handler((req) => campaignService.getCampaignOverviewStats(getEditionId(req)))
  );

  router.post(
    `${base}/audience/preview`,
    authenticate,
    resolveAuthorization,
    campaignRead,
    handler((req) => {
      const parsed = audiencePreviewSchema.parse(req.body);
      return audienceResolver.previewAudience(
        getEditionId(req),
        parsed.targetCriteria,
        parsed.sampleLimit
      );
    })
  );

  router.post(
    `${base}/test-send`,
    authenticate,
    resolveAuthorization,
    campaignCreate,
    handler((req) => {
      const parsed = testSendCampaignSchema.parse(req.body);
      return campaignService.testSendCampaign(getEditionId(req), getUserId(req), parsed);
    })
  );

  // ---------------------------------------------------------------------------
  // CAMPAIGNS CRUD & ACTIONS
  // ---------------------------------------------------------------------------

  router.get(
    `${base}/campaigns`,
    authenticate,
    resolveAuthorization,
    campaignRead,
    handler((req) => {
      const parsed = listCampaignsQuerySchema.parse(req.query);
      return campaignService.listCampaigns(getEditionId(req), parsed);
    })
  );

  router.post(
    `${base}/campaigns`,
    authenticate,
    resolveAuthorization,
    campaignCreate,
    handler((req) => {
      const parsed = createCampaignSchema.parse(req.body);
      return campaignService.createCampaign(getEditionId(req), getUserId(req), parsed);
    }, 201, 'notification.campaign.created')
  );

  router.get(
    `${base}/campaigns/:campaignId`,
    authenticate,
    resolveAuthorization,
    campaignRead,
    handler((req) => campaignService.getCampaign(getParam(req, 'campaignId'), getEditionId(req)))
  );

  router.patch(
    `${base}/campaigns/:campaignId`,
    authenticate,
    resolveAuthorization,
    campaignCreate,
    handler((req) => {
      const parsed = updateCampaignSchema.parse(req.body);
      return campaignService.updateCampaign(
        getParam(req, 'campaignId'),
        getEditionId(req),
        getUserId(req),
        parsed
      );
    })
  );

  router.post(
    `${base}/campaigns/:campaignId/send`,
    authenticate,
    resolveAuthorization,
    campaignSend,
    handler((req) =>
      campaignService.sendCampaignNow(getParam(req, 'campaignId'), getEditionId(req), getUserId(req))
    , 200, 'notification.campaign.started')
  );

  router.post(
    `${base}/campaigns/:campaignId/schedule`,
    authenticate,
    resolveAuthorization,
    campaignSchedule,
    handler((req) => {
      const parsed = scheduleCampaignSchema.parse(req.body);
      return campaignService.scheduleCampaign(
        getParam(req, 'campaignId'),
        getEditionId(req),
        new Date(parsed.scheduledAt),
        parsed.timezone,
        parsed.recurringConfig
      );
    }, 200, 'notification.campaign.scheduled')
  );

  router.post(
    `${base}/campaigns/:campaignId/cancel`,
    authenticate,
    resolveAuthorization,
    campaignCancel,
    handler((req) =>
      campaignService.cancelCampaign(getParam(req, 'campaignId'), getEditionId(req), getUserId(req))
    , 200, 'notification.campaign.cancelled')
  );

  router.post(
    `${base}/campaigns/:campaignId/duplicate`,
    authenticate,
    resolveAuthorization,
    campaignCreate,
    handler(
      (req) =>
        campaignService.duplicateCampaign(getParam(req, 'campaignId'), getEditionId(req), getUserId(req)),
      201
    )
  );

  router.post(
    `${base}/campaigns/:campaignId/retry`,
    authenticate,
    resolveAuthorization,
    campaignSend,
    handler((req) => campaignService.retryFailedDeliveries(getParam(req, 'campaignId'), getEditionId(req)))
  );

  router.get(
    `${base}/campaigns/:campaignId/analytics`,
    authenticate,
    resolveAuthorization,
    analyticsRead,
    handler((req) => campaignService.getCampaignAnalytics(getParam(req, 'campaignId'), getEditionId(req)))
  );

  // ---------------------------------------------------------------------------
  // SETTINGS — PROGRAMME SESSION REMINDERS
  // ---------------------------------------------------------------------------

  router.get(
    `${base}/settings/session-reminders`,
    authenticate,
    resolveAuthorization,
    settingsRead,
    handler((req) => {
      const query = sessionReminderSettingsQuerySchema.parse(req.query);
      return reminderSettingsService.getSettingsAndMetrics(getEditionId(req), query.periodDays);
    })
  );

  router.put(
    `${base}/settings/session-reminders`,
    authenticate,
    resolveAuthorization,
    settingsManage,
    handler(
      (req) => {
        const parsed = updateSessionReminderSettingsSchema.parse(req.body);
        return reminderSettingsService.updateEnabledSetting(
          getEditionId(req),
          getUserId(req),
          parsed.enabled,
          parsed.reason
        );
      },
      200,
      'notification.settings.updated'
    )
  );

  // ---------------------------------------------------------------------------
  // TEMPLATES
  // ---------------------------------------------------------------------------

  router.get(
    templateBase,
    authenticate,
    resolveAuthorization,
    campaignRead,
    handler((req) => templateService.listTemplates(getEditionId(req), req.query.category as any))
  );

  router.post(
    templateBase,
    authenticate,
    resolveAuthorization,
    templateManage,
    handler((req) => {
      const parsed = createTemplateSchema.parse(req.body);
      return templateService.createTemplate(getEditionId(req), parsed);
    }, 201)
  );

  router.get(
    `${templateBase}/:templateId`,
    authenticate,
    resolveAuthorization,
    campaignRead,
    handler((req) => templateService.getTemplate(getParam(req, 'templateId'), getEditionId(req)))
  );

  router.patch(
    `${templateBase}/:templateId`,
    authenticate,
    resolveAuthorization,
    templateManage,
    handler((req) => {
      const parsed = updateTemplateSchema.parse(req.body);
      return templateService.updateTemplate(getParam(req, 'templateId'), getEditionId(req), parsed);
    })
  );

  router.delete(
    `${templateBase}/:templateId`,
    authenticate,
    resolveAuthorization,
    templateManage,
    handler((req) => templateService.deleteTemplate(getParam(req, 'templateId'), getEditionId(req)))
  );

  return router;
}
