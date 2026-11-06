import { rateLimit } from 'express-rate-limit';
import type { RequestHandler } from 'express';

export const apiRateLimitMiddleware = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (request, response) => {
    response.status(429).json({
      success: false,
      message: 'Too many requests; please try again later',
      error: { code: 'RATE_LIMITED' },
      requestId: request.requestId,
    });
  },
}) as RequestHandler;
