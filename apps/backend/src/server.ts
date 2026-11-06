import { createServer } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './common/logger/logger.js';
import { databaseService } from './infrastructure/database/index.js';
import { prisma } from './infrastructure/database/prisma.js';
import { AnnouncementScheduler } from './modules/announcements/announcement-scheduler.js';

const server = createServer(createApp());
const announcementScheduler = new AnnouncementScheduler(prisma);
let shuttingDown = false;

async function start(): Promise<void> {
  try {
    await databaseService.connect();
  } catch {
    logger.warn('Starting with database unavailable; readiness will report 503');
  }
  server.listen(env.PORT, () => {
    announcementScheduler.start();
    logger.info({ port: env.PORT, environment: env.NODE_ENV }, 'Backend listening');
  });
}

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  announcementScheduler.stop();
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
