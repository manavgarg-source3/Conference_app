import express from 'express';
import { profilePhotoStorageDirectory } from './modules/profile/profile-photo-storage.js';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Request, Response } from 'express';
import { env } from './config/env.js';
import { logger } from './common/logger/logger.js';
import { corsMiddleware } from './middleware/cors.middleware.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { notFoundMiddleware } from './middleware/not-found.middleware.js';
import { requestIdMiddleware } from './middleware/request-id.middleware.js';
import { apiRateLimitMiddleware } from './middleware/rate-limit.middleware.js';
import { createHealthRoutes } from './modules/health/health.routes.js';
import type { DatabaseService } from './infrastructure/database/database.service.js';
import { databaseService } from './infrastructure/database/index.js';
import { prisma } from './infrastructure/database/prisma.js';
import { ActivationService } from './modules/auth/activation.service.js';
import { createActivationRoutes } from './modules/auth/activation.routes.js';
import type { PrismaClient } from './generated/prisma/client.js';
import { AuthApiService } from './modules/auth/auth-api.service.js';
import { createAuthRoutes } from './modules/auth/auth.routes.js';
import { LoginService } from './modules/auth/login.service.js';
import { InvitationService } from './modules/invitations/invitation.service.js';
import { createEmailDelivery } from './infrastructure/email/email-delivery.js';
import { AdminParticipantService } from './modules/participants/admin-participant.service.js';
import { createAdminParticipantRoutes } from './modules/participants/admin-participant.routes.js';
import { AdminSpeakerService } from './modules/speakers/admin-speaker.service.js';
import { createAdminSpeakerRoutes } from './modules/speakers/admin-speaker.routes.js';
import { StaffService } from './modules/staff/staff.service.js';
import { createStaffRoutes } from './modules/staff/staff.routes.js';
import { AdminProgrammeService } from './modules/programme/admin-programme.service.js';
import { createAdminProgrammeRoutes } from './modules/programme/admin-programme.routes.js';
import { BookmarkService } from './modules/programme/bookmark.service.js';
import { createBookmarkRoutes } from './modules/programme/bookmark.routes.js';
import { AnnouncementService } from './modules/announcements/announcement.service.js';
import { createAnnouncementRoutes } from './modules/announcements/announcement.routes.js';
import { AttendanceService } from './modules/attendance/attendance.service.js';
import { createAttendanceRoutes } from './modules/attendance/attendance.routes.js';
import { LocationService } from './modules/locations/location.service.js';
import { createLocationRoutes } from './modules/locations/location.routes.js';
import { TransportService } from './modules/transport/transport.service.js';
import { createTransportRoutes } from './modules/transport/transport.routes.js';
import { VolunteerService } from './modules/volunteers/volunteer.service.js';
import { createVolunteerRoutes } from './modules/volunteers/volunteer.routes.js';
import { AccessService } from './modules/authorization/access.service.js';
import { createAccessRoutes } from './modules/authorization/access.routes.js';
import { SurveyService } from './modules/surveys/survey.service.js';
import { createSurveyRoutes } from './modules/surveys/survey.routes.js';
import { ProfileService, createParticipantProfileRoutes } from './modules/profile/index.js';
import { HelpdeskService, createHelpdeskRoutes } from './modules/helpdesk/index.js';
import { CertificateService } from './modules/certificates/certificate.service.js';
import { createCertificateRoutes } from './modules/certificates/certificate.routes.js';
import type { CertificateBatchWorker } from './modules/certificates/certificate-batch-worker.js';
import type { CertificateDeliveryWorker } from './modules/certificates/certificate-delivery.worker.js';
import {
  DeviceTokenService,
  NotificationDeliveryService,
  NotificationOutboxService,
  NotificationService,
  AudienceResolverService,
  NotificationTemplateService,
  NotificationCampaignService,
  createNotificationRoutes,
  createNotificationAdminRoutes,
} from './modules/notifications/index.js';

export interface AppAuthenticationDependencies {
  client?: PrismaClient;
  activationService?: ActivationService;
  loginService?: LoginService;
  authApiService?: AuthApiService;
  adminParticipantService?: AdminParticipantService;
  adminSpeakerService?: AdminSpeakerService;
  staffService?: StaffService;
  adminProgrammeService?: AdminProgrammeService;
  announcementService?: AnnouncementService;
  attendanceService?: AttendanceService;
  locationService?: LocationService;
  transportService?: TransportService;
  volunteerService?: VolunteerService;
  accessService?: AccessService;
  bookmarkService?: BookmarkService;
  surveyService?: SurveyService;
  profileService?: ProfileService;
  helpdeskService?: HelpdeskService;
  certificateService?: CertificateService;
  certificateBatchWorker?: CertificateBatchWorker;
  certificateDeliveryWorker?: CertificateDeliveryWorker;
  deviceTokenService?: DeviceTokenService;
  notificationService?: NotificationService;
  audienceResolverService?: AudienceResolverService;
  notificationTemplateService?: NotificationTemplateService;
  notificationCampaignService?: NotificationCampaignService;
}

export function createApp(
  database: Pick<DatabaseService, 'isReady'> = databaseService,
  authentication: AppAuthenticationDependencies = {},
) {
  const client = authentication.client ?? prisma;
  const activationService = authentication.activationService ?? new ActivationService(client);
  const loginService = authentication.loginService ?? new LoginService(client);
  const authApiService = authentication.authApiService ?? new AuthApiService(client);
  const invitationService = new InvitationService(client, createEmailDelivery());
  const adminParticipantService = authentication.adminParticipantService
    ?? new AdminParticipantService(client, invitationService);
  const adminSpeakerService = authentication.adminSpeakerService
    ?? new AdminSpeakerService(client, invitationService);
  const staffService = authentication.staffService
    ?? new StaffService(client, invitationService);
  const adminProgrammeService = authentication.adminProgrammeService
    ?? new AdminProgrammeService(client);
  const deviceTokenService = authentication.deviceTokenService ?? new DeviceTokenService(client);
  const notificationDeliveryService = new NotificationDeliveryService(client, deviceTokenService);
  const notificationOutboxService = new NotificationOutboxService(client, notificationDeliveryService);
  const notificationService = authentication.notificationService
    ?? new NotificationService(client, deviceTokenService, notificationOutboxService);
  const audienceResolverService = authentication.audienceResolverService
    ?? new AudienceResolverService(client);
  const notificationTemplateService = authentication.notificationTemplateService
    ?? new NotificationTemplateService(client);
  const notificationCampaignService = authentication.notificationCampaignService
    ?? new NotificationCampaignService(
      client,
      audienceResolverService,
      notificationTemplateService,
      notificationOutboxService,
      notificationDeliveryService
    );
  const announcementService = authentication.announcementService ?? new AnnouncementService(client, notificationService);
  const attendanceService = authentication.attendanceService ?? new AttendanceService(client);
  const locationService = authentication.locationService ?? new LocationService(client);
  const transportService = authentication.transportService ?? new TransportService(client);
  const volunteerService = authentication.volunteerService ?? new VolunteerService(client);
  const accessService = authentication.accessService ?? new AccessService(client);
  const bookmarkService = authentication.bookmarkService ?? new BookmarkService(client);
  const surveyService = authentication.surveyService ?? new SurveyService(client);
  const profileService = authentication.profileService ?? new ProfileService(client);
  const helpdeskService = authentication.helpdeskService ?? new HelpdeskService(client, notificationService);
  const certificateService = authentication.certificateService ?? new CertificateService(client);
  const app = express();
  // Render terminates TLS at its edge proxy and forwards one trusted hop.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet({ ...(env.NODE_ENV === 'production' ? {} : { strictTransportSecurity: false }) }));
  app.use(requestIdMiddleware);
  app.use(pinoHttp<Request, Response>({
    logger,
    genReqId: (request) => request.requestId,
    serializers: {
      req: (request) => ({ id: request.id, method: request.method }),
      res: (response) => ({ statusCode: response.statusCode }),
    },
    customLogLevel: (_request, response, error) => error || response.statusCode >= 500 ? 'error' : response.statusCode >= 400 ? 'warn' : 'info',
  }));
  app.use(corsMiddleware);
  app.use(express.json({
    limit: '5mb',
    strict: true,
    verify: (req, _res, buf) => {
      (req as unknown as { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  }));
  app.use(express.urlencoded({ extended: false, limit: '5mb' }));
  app.use('/api/v1/profile-photos', express.static(profilePhotoStorageDirectory(), {
    index: false,
    dotfiles: 'deny',
    immutable: true,
    maxAge: '1y',
  }));
  app.use('/api/v1', apiRateLimitMiddleware, createHealthRoutes(database));
  app.use('/api/v1/auth', createActivationRoutes(activationService));
  app.use('/api/v1/auth', createAuthRoutes(client, loginService, authApiService));
  app.use('/api/v1/me', createParticipantProfileRoutes(client, profileService));
  app.use('/api/v1/admin', createAdminParticipantRoutes(client, adminParticipantService));
  app.use('/api/v1/admin', createAdminSpeakerRoutes(client, adminSpeakerService));
  app.use('/api/v1/admin', createStaffRoutes(client, staffService));
  app.use('/api/v1/admin', createAdminProgrammeRoutes(client, adminProgrammeService));
  app.use('/api/v1', createAdminProgrammeRoutes(client, adminProgrammeService));
  app.use('/api/v1', createBookmarkRoutes(client, bookmarkService));
  app.use('/api/v1', createAnnouncementRoutes(client, announcementService));
  app.use('/api/v1', createAttendanceRoutes(client, attendanceService));
  app.use('/api/v1', createLocationRoutes(client, locationService));
  app.use('/api/v1', createTransportRoutes(client, transportService));
  app.use('/api/v1', createVolunteerRoutes(client, volunteerService));
  app.use('/api/v1', createAccessRoutes(client, accessService));
  app.use('/api/v1', createSurveyRoutes(client, surveyService));
  app.use('/api/v1', createHelpdeskRoutes(client, helpdeskService));
  app.use('/api/v1', createCertificateRoutes(
    client,
    certificateService,
    authentication.certificateBatchWorker,
    authentication.certificateDeliveryWorker
  ));
  app.use('/api/v1', createNotificationRoutes(client, deviceTokenService, notificationService));
  app.use(
    '/api/v1',
    createNotificationAdminRoutes(
      client,
      notificationCampaignService,
      audienceResolverService,
      notificationTemplateService
    )
  );
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);
  return app;
}
