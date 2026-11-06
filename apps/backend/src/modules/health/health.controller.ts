import type { RequestHandler } from 'express';
import { getHealthStatus } from './health.service.js';

export const getHealth: RequestHandler = (request, response) => {
  response.json({
    success: true,
    message: 'Service healthy',
    data: getHealthStatus(),
    requestId: request.requestId,
  });
};
