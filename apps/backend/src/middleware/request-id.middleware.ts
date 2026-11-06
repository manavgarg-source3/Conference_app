import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

const safeRequestId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const requestIdMiddleware: RequestHandler = (request, response, next) => {
  const suppliedId = request.get('x-request-id');
  request.requestId = suppliedId && safeRequestId.test(suppliedId) ? suppliedId : randomUUID();
  response.setHeader('X-Request-ID', request.requestId);
  next();
};
