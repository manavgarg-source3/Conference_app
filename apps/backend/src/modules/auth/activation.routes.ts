import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { AppError } from '../../common/errors/app-error.js';
import type { ActivationService } from './activation.service.js';

const activationTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const activationBodySchema = z.object({
  invitationToken: activationTokenSchema,
  password: z.string().min(12).max(256),
  passwordConfirmation: z.string().min(12).max(256),
}).strict().refine((body) => body.password === body.passwordConfirmation, {
  path: ['passwordConfirmation'],
  message: 'Passwords must match',
});

function createActivationLimiter(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => {
      response.status(429).json({
        success: false,
        message: 'Too many attempts; please try again later',
        error: { code: 'RATE_LIMITED' },
        requestId: request.requestId,
      });
    },
  });
}

export function createActivationRoutes(service: ActivationService) {
  const router = Router();
  const verifyLimiter = createActivationLimiter(10);
  const activateLimiter = createActivationLimiter(6);

  router.get('/activation/verify', verifyLimiter, async (request, response, next) => {
    try {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache', 'Referrer-Policy': 'no-referrer' });
      const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.get('authorization') ?? '');
      if (!match?.[1]) throw new AppError('A valid invitation token is required', 400, 'INVALID_INVITATION');
      const data = await service.verifyInvitation(match[1]);
      response.json({ success: true, message: 'Invitation status checked', data, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/activate', activateLimiter, async (request, response, next) => {
    try {
      response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache', 'Referrer-Policy': 'no-referrer' });
      const parsed = activationBodySchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      await service.activate(parsed.data);
      response.status(200).json({
        success: true,
        message: 'Account activated. You can now sign in.',
        data: { activated: true },
        requestId: request.requestId,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
