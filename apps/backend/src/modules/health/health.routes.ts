import { Router } from 'express';
import { getHealth } from './health.controller.js';
import { createReadinessController } from './readiness.controller.js';
import type { DatabaseService } from '../../infrastructure/database/database.service.js';

export function createHealthRoutes(database?: Pick<DatabaseService, 'isReady'>) {
  const router = Router();
  router.get('/health', getHealth);
  router.get('/ready', createReadinessController(database));
  return router;
}
