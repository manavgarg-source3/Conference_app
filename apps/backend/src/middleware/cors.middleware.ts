import cors from 'cors';
import type { RequestHandler } from 'express';
import { AppError } from '../common/errors/app-error.js';
import { env } from '../config/env.js';

const allowedOrigins = new Set(env.CORS_ORIGINS);

export const corsMiddleware: RequestHandler = (request, response, next) => {
  const origin = request.get('origin');
  if (origin && !allowedOrigins.has(origin)) {
    next(new AppError('Origin is not allowed', 403, 'CORS_ORIGIN_DENIED'));
    return;
  }

  cors({
    origin: origin ?? false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'Idempotency-Key'],
    exposedHeaders: ['X-Request-ID'],
    credentials: true,
    maxAge: 600,
  })(request, response, next);
};
