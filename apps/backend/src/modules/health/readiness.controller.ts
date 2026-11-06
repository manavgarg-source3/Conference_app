import type { RequestHandler } from 'express';
import type { DatabaseService } from '../../infrastructure/database/database.service.js';
import { databaseService } from '../../infrastructure/database/index.js';

export function createReadinessController(
  database: Pick<DatabaseService, 'isReady'> = databaseService,
): RequestHandler {
  return async (request, response) => {
    const ready = await database.isReady();
    if (!ready) {
      response.status(503).json({
        success: false,
        message: 'Service dependencies are unavailable',
        error: { code: 'DEPENDENCY_UNAVAILABLE' },
        requestId: request.requestId,
      });
      return;
    }

    response.json({
      success: true,
      message: 'Service ready',
      data: { service: 'backend', status: 'ready', dependencies: { database: 'available' } },
      requestId: request.requestId,
    });
  };
}
