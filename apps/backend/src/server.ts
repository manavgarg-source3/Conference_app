import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './common/logger/logger.js';
import { databaseService } from './infrastructure/database/index.js';
import { prisma } from './infrastructure/database/prisma.js';
import { attachSocketServer, closeRealtimeServer } from './infrastructure/realtime/socket-server.js';
import { AnnouncementScheduler } from './modules/announcements/announcement-scheduler.js';
import { AnnouncementService } from './modules/announcements/announcement.service.js';
import { ProgrammeScheduler } from './modules/programme/programme-scheduler.js';
import { CertificateBatchWorker } from './modules/certificates/certificate-batch-worker.js';
import { CertificateDeliveryWorker } from './modules/certificates/certificate-delivery.worker.js';
import {
  AudienceResolverService,
  NotificationTemplateService,
  DeviceTokenService,
  NotificationDeliveryService,
  NotificationOutboxService,
  NotificationService,
  NotificationCampaignService,
  NotificationSchedulerService,
} from './modules/notifications/index.js';

const audienceResolver = new AudienceResolverService(prisma);
const notificationTemplateService = new NotificationTemplateService(prisma);
const deviceTokenService = new DeviceTokenService(prisma);
const notificationDeliveryService = new NotificationDeliveryService(prisma, deviceTokenService);
const notificationOutboxService = new NotificationOutboxService(prisma, notificationDeliveryService);
const notificationService = new NotificationService(prisma, deviceTokenService, notificationOutboxService);
const announcementService = new AnnouncementService(prisma, notificationService);
const certificateDeliveryWorker = new CertificateDeliveryWorker(prisma, { deviceTokenService });
const certificateBatchWorker = new CertificateBatchWorker(prisma, certificateDeliveryWorker);
const server = createServer(
  createApp(undefined, {
    announcementService,
    notificationService,
    certificateBatchWorker,
    certificateDeliveryWorker,
  })
);
const announcementScheduler = new AnnouncementScheduler(prisma, notificationService);
const programmeScheduler = new ProgrammeScheduler(prisma, notificationOutboxService);

const notificationCampaignService = new NotificationCampaignService(
  prisma,
  audienceResolver,
  notificationTemplateService,
  notificationOutboxService,
  notificationDeliveryService
);
const notificationScheduler = new NotificationSchedulerService(
  prisma,
  notificationCampaignService,
  notificationOutboxService
);

let shuttingDown = false;

async function start(): Promise<void> {
  try {
    await databaseService.connect();
    await attachSocketServer(server, prisma);
  } catch {
    logger.warn('Starting with database unavailable; readiness will report 503');
  }
  server.listen(env.PORT, () => {
    announcementScheduler.start();
    notificationScheduler.start();
    programmeScheduler.start();
    certificateBatchWorker.start();
    certificateDeliveryWorker.start();
    logger.info({ port: env.PORT, environment: env.NODE_ENV }, 'Backend listening');
  });
}

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  announcementScheduler.stop();
  notificationScheduler.stop();
  programmeScheduler.stop();
  certificateBatchWorker.stop();
  certificateDeliveryWorker.stop();
  void closeRealtimeServer().catch(() => {});
  logger.info({ signal }, 'Graceful shutdown started');

  const timeout = setTimeout(() => {
    logger.error({ timeoutMs: env.SHUTDOWN_TIMEOUT_MS }, 'Graceful shutdown timed out');
    process.exit(1);
  }, env.SHUTDOWN_TIMEOUT_MS);
  timeout.unref();

  server.close((error) => {
    clearTimeout(timeout);
    if (error) {
      logger.error({ err: error, signal }, 'HTTP server failed to close cleanly');
      process.exitCode = 1;
    }
    void databaseService.disconnect()
      .catch(() => { process.exitCode = 1; })
      .finally(() => {
        if (!error) logger.info({ signal }, 'Graceful shutdown complete');
      });
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('error', (error) => {
  logger.fatal({ err: error }, 'HTTP server failed');
  process.exitCode = 1;
});

void start();
