import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import { createAuthenticationMiddleware, createAuthorizationContextMiddleware, createPermissionMiddleware } from '../../middleware/authentication.middleware.js';
import { recordSensitiveAdministrativeAccess } from '../authorization/authorization.service.js';
import type { AdminParticipantService } from './admin-participant.service.js';
import { ParticipantCategoryService } from './participant-category.service.js';
import { PARTICIPANT_PASS_TYPES } from './pass-type.js';
import {
  createParticipantCategorySchema,
  createParticipantSchema,
  updateParticipantCategorySchema,
  updateParticipantProfileSchema,
} from './participant-validation.js';

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, 'Expected a valid ISO calendar date');

const directoryFilterFields = {
  search: z.string().trim().min(1).max(120).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  passType: z.enum(PARTICIPANT_PASS_TYPES).optional(),
  membershipStatus: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'CANCELLED']).optional(),
  accountStatus: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'LOCKED']).optional(),
  activationStatus: z.enum(['ACTIVATED', 'PENDING']).optional(),
  registeredFrom: dateOnly.optional(),
  registeredTo: dateOnly.optional(),
  sortBy: z.enum(['createdAt', 'name', 'registrationId']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
};

const validateDateRange = (
  query: { registeredFrom?: string | undefined; registeredTo?: string | undefined },
  context: z.RefinementCtx,
) => {
  if (query.registeredFrom && query.registeredTo && query.registeredFrom > query.registeredTo) {
    context.addIssue({ code: 'custom', path: ['registeredTo'], message: 'registeredTo must not be before registeredFrom' });
  }
};

const directoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  ...directoryFilterFields,
}).strict().superRefine(validateDateRange);

const exportQuerySchema = z.object({
  ...directoryFilterFields,
}).strict().superRefine(validateDateRange);

const categoryQuerySchema = z.object({
  search: z.string().trim().max(80).optional(),
  includeInactive: z.enum(['true', 'false']).optional(),
}).strict();

const revokeMembershipSchema = z.object({ reason: z.string().trim().min(5).max(500) }).strict();
const reactivateSchema = z.object({ reason: z.string().trim().max(500).optional() }).strict();
const importBodySchema = z.object({ rows: z.array(z.unknown()).min(1).max(100) }).strict();
const idempotencyKeySchema = z.string().uuid();

function createActionLimiter(limit: number, message: string) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => response.status(429).json({
      success: false,
      message,
      error: { code: 'RATE_LIMITED' },
      requestId: request.requestId,
    }),
  });
}

function createLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => {
      response.status(429).json({
        success: false,
        message: 'Too many participant creation attempts; please try again later',
        error: { code: 'RATE_LIMITED' },
        requestId: request.requestId,
      });
    },
  });
}

function createDirectoryLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 240,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (request, response) => {
      response.status(429).json({
        success: false,
        message: 'Too many participant directory requests; please try again later',
        error: { code: 'RATE_LIMITED' },
        requestId: request.requestId,
      });
    },
  });
}

export function createAdminParticipantRoutes(client: PrismaClient, service: AdminParticipantService) {
  const router = Router();
  const categoryService = new ParticipantCategoryService(client);
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });
  const authorizeCreateParticipant = createPermissionMiddleware(client, ['participant.create']);
  const authorizeRead = createPermissionMiddleware(client, ['participant.read']);
  const authorizeUpdate = createPermissionMiddleware(client, ['participant.update']);
  const authorizeInvitation = createPermissionMiddleware(client, ['invitation.create']);
  const authorizeRevoke = createPermissionMiddleware(client, ['participant.revoke']);
  const authorizeExport = createPermissionMiddleware(client, ['participant.export']);
  const authorizeImport = createPermissionMiddleware(client, ['participant.create', 'invitation.create'], 'ALL');
  const authorizeImportReport = createPermissionMiddleware(client, ['participant.read']);
  const directoryLimiter = createDirectoryLimiter();
  const resendLimiter = createActionLimiter(5, 'Too many invitation resend attempts; please try again later');
  const importLimiter = createActionLimiter(5, 'Too many participant imports; please try again later');

  // --- Participant Category Management ---
  router.get('/conferences/:conferenceEditionId/participant-categories', directoryLimiter, authenticate, resolveAuthorization, authorizeRead, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const parsed = categoryQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const categories = await categoryService.list(request.authorization, {
        search: parsed.data.search,
        includeInactive: parsed.data.includeInactive === 'true',
      });
      response.json({ success: true, message: 'Participant categories', data: { categories }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conferences/:conferenceEditionId/participant-categories', authenticate, resolveAuthorization, authorizeUpdate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const parsed = createParticipantCategorySchema.safeParse(request.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const category = await categoryService.create(request.authorization, parsed.data);
      response.status(201).json({ success: true, message: 'Participant category created', data: { category }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/conferences/:conferenceEditionId/participant-categories/:categoryId', authenticate, resolveAuthorization, authorizeUpdate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const categoryId = z.string().uuid().safeParse(request.params.categoryId);
    const parsed = updateParticipantCategorySchema.safeParse(request.body);
    if (!categoryId.success) {
      next(new AppError('Participant category was not found in this conference.', 404, 'CATEGORY_NOT_FOUND'));
      return;
    }
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const category = await categoryService.update(request.authorization, categoryId.data, parsed.data);
      response.json({ success: true, message: 'Participant category updated', data: { category }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/conferences/:conferenceEditionId/participant-categories/:categoryId', authenticate, resolveAuthorization, authorizeUpdate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const categoryId = z.string().uuid().safeParse(request.params.categoryId);
    if (!categoryId.success) {
      next(new AppError('Participant category was not found in this conference.', 404, 'CATEGORY_NOT_FOUND'));
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      await categoryService.delete(request.authorization, categoryId.data);
      response.json({ success: true, message: 'Participant category deleted', data: {}, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  // --- Participant Directory & Creation ---
  router.get('/conferences/:conferenceEditionId/participants/next-registration-id', directoryLimiter, authenticate, resolveAuthorization, authorizeCreateParticipant, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const data = await service.previewNextRegistrationId(request.authorization);
      response.json({ success: true, message: 'Next registration ID preview', data, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get('/conferences/:conferenceEditionId/participants', directoryLimiter, authenticate, resolveAuthorization, authorizeRead, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const parsed = directoryQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const data = await service.list(request.authorization, parsed.data);
      await recordSensitiveAdministrativeAccess(client, request.authorization, 'participant_directory');
      response.json({ success: true, message: 'Participants', data, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get('/conferences/:conferenceEditionId/participants/export-csv', directoryLimiter, authenticate, resolveAuthorization, authorizeExport, async (request, response, next) => {
    response.set({ 'Cache-Control': 'private, no-store', Pragma: 'no-cache' });
    const parsed = exportQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const result = await service.exportParticipantsCsv(request.authorization, parsed.data);
      await recordSensitiveAdministrativeAccess(client, request.authorization, 'participant_directory_export_csv');
      response.setHeader('Content-Type', 'text/csv; charset=utf-8');
      response.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      response.send(result.csv);
    } catch (error) {
      next(error);
    }
  });

  router.get('/conferences/:conferenceEditionId/participants/export-pdf', directoryLimiter, authenticate, resolveAuthorization, authorizeExport, async (request, response, next) => {
    response.set({ 'Cache-Control': 'private, no-store', Pragma: 'no-cache' });
    const parsed = exportQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const result = await service.exportParticipantsPdf(request.authorization, parsed.data);
      await recordSensitiveAdministrativeAccess(client, request.authorization, 'participant_directory_export_pdf');
      response.setHeader('Content-Type', 'application/pdf');
      response.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      response.send(result.pdf);
    } catch (error) {
      next(error);
    }
  });

  router.get('/conferences/:conferenceEditionId/participants/:membershipId', directoryLimiter, authenticate, resolveAuthorization, authorizeRead, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const membershipId = z.string().uuid().safeParse(request.params.membershipId);
    if (!membershipId.success) {
      next(new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND'));
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const participant = await service.detail(request.authorization, membershipId.data);
      await recordSensitiveAdministrativeAccess(client, request.authorization, 'participant_directory_detail');
      response.json({ success: true, message: 'Participant', data: { participant }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.get('/conferences/:conferenceEditionId/participants/imports/:idempotencyKey', directoryLimiter, authenticate, resolveAuthorization, authorizeImportReport, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const key = idempotencyKeySchema.safeParse(request.params.idempotencyKey);
    if (!key.success || !request.authorization) {
      next(new AppError('Import report was not found in this conference.', 404, 'IMPORT_NOT_FOUND'));
      return;
    }
    try {
      const data = await service.getImportReport(request.authorization, key.data);
      response.json({ success: true, message: 'Participant import report', data, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/conferences/:conferenceEditionId/participants/:membershipId', authenticate, resolveAuthorization, authorizeUpdate, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const membershipId = z.string().uuid().safeParse(request.params.membershipId);
    const parsed = updateParticipantProfileSchema.safeParse(request.body);
    if (!membershipId.success) {
      next(new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND'));
      return;
    }
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const participant = await service.updateProfile(request.authorization, membershipId.data, parsed.data);
      response.json({ success: true, message: 'Participant profile updated', data: { participant }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conferences/:conferenceEditionId/participants/:membershipId/resend-invitation', resendLimiter, authenticate, resolveAuthorization, authorizeInvitation, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const membershipId = z.string().uuid().safeParse(request.params.membershipId);
    if (!membershipId.success) {
      next(new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND'));
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const data = await service.resendInvitation(request.authorization, membershipId.data);
      response.json({ success: true, message: 'Activation invitation sent', data, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conferences/:conferenceEditionId/participants/:membershipId/revoke-account', authenticate, resolveAuthorization, authorizeRevoke, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const membershipId = z.string().uuid().safeParse(request.params.membershipId);
    const parsed = revokeMembershipSchema.safeParse(request.body);
    if (!membershipId.success) {
      next(new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND'));
      return;
    }
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const participant = await service.revokeAccount(request.authorization, membershipId.data, parsed.data.reason);
      response.json({ success: true, message: 'Participant account access revoked', data: { participant }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conferences/:conferenceEditionId/participants/:membershipId/reactivate', authenticate, resolveAuthorization, authorizeRevoke, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const membershipId = z.string().uuid().safeParse(request.params.membershipId);
    const parsed = reactivateSchema.safeParse(request.body ?? {});
    if (!membershipId.success) {
      next(new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND'));
      return;
    }
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const participant = await service.reactivateAccount(request.authorization, membershipId.data, parsed.data.reason);
      response.json({ success: true, message: 'Participant account reactivated', data: { participant }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conferences/:conferenceEditionId/participants/:membershipId/revoke', authenticate, resolveAuthorization, authorizeRevoke, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const membershipId = z.string().uuid().safeParse(request.params.membershipId);
    const parsed = revokeMembershipSchema.safeParse(request.body);
    if (!membershipId.success) {
      next(new AppError('Participant was not found in this conference.', 404, 'PARTICIPANT_NOT_FOUND'));
      return;
    }
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const participant = await service.revokeMembership(request.authorization, membershipId.data, parsed.data.reason);
      response.json({ success: true, message: 'Conference membership revoked', data: { participant }, requestId: request.requestId });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conferences/:conferenceEditionId/participants/import', importLimiter, authenticate, resolveAuthorization, authorizeImport, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const key = idempotencyKeySchema.safeParse(request.get('Idempotency-Key'));
    const parsed = importBodySchema.safeParse(request.body);
    if (!key.success) {
      next(new AppError('A valid Idempotency-Key UUID is required.', 400, 'VALIDATION_ERROR'));
      return;
    }
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const data = await service.importBatch(request.authorization, key.data, parsed.data.rows);
      response.status(data.status === 'PROCESSING' ? 202 : 200).json({
        success: true,
        message: data.status === 'PROCESSING' ? 'Participant import is still processing' : 'Participant import completed',
        data,
        requestId: request.requestId,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/conferences/:conferenceEditionId/participants', createLimiter(), authenticate, resolveAuthorization, authorizeCreateParticipant, async (request, response, next) => {
    response.set({ 'Cache-Control': 'no-store', Pragma: 'no-cache' });
    const parsed = createParticipantSchema.safeParse(request.body);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (!request.authorization) {
      next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
      return;
    }
    try {
      const data = await service.create(request.authorization, parsed.data);
      const message = data.creationMethod === 'PASSWORD_CREATED'
        ? 'Participant account created with credentials (no invitation sent)'
        : data.invitationDeliveryStatus === 'SENT'
          ? 'Participant created and activation invitation sent'
          : 'Participant created; activation invitation delivery failed and was recorded';
      response.status(201).json({
        success: true,
        message,
        data,
        requestId: request.requestId,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
