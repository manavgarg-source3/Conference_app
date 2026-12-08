import { Router } from 'express';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import {
  createAuthenticationMiddleware,
  createAuthorizationContextMiddleware,
} from '../../middleware/authentication.middleware.js';
import type { SurveyService } from './survey.service.js';
import { submitSurveyResponseSchema, surveyQuerySchema } from './survey-validation.js';

export function createSurveyRoutes(client: PrismaClient, service: SurveyService) {
  const router = Router();
  const authenticate = createAuthenticationMiddleware(client);
  const resolveAuthorization = createAuthorizationContextMiddleware(client, (request) => {
    const value = request.params.conferenceEditionId;
    return typeof value === 'string' ? value : undefined;
  });

  // List surveys available for the authenticated participant
  router.get(
    '/conferences/:conferenceEditionId/surveys',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const queryParsed = surveyQuerySchema.safeParse(request.query);
        const query = queryParsed.success ? queryParsed.data : {};
        const surveys = await service.listParticipantSurveys(request.authorization, query);
        response.status(200).json({ success: true, data: { surveys }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    }
  );

  // Get session feedback survey
  router.get(
    '/conferences/:conferenceEditionId/surveys/session/:sessionId',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const sessionId = typeof request.params.sessionId === 'string' ? request.params.sessionId : '';
        const survey = await service.getSessionSurvey(request.authorization, sessionId);
        response.status(200).json({ success: true, data: { survey }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    }
  );

  // Get single survey detail with questions
  router.get(
    '/conferences/:conferenceEditionId/surveys/:surveyId',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      try {
        const surveyId = typeof request.params.surveyId === 'string' ? request.params.surveyId : '';
        const survey = await service.getParticipantSurveyDetail(
          request.authorization,
          surveyId
        );
        response.status(200).json({ success: true, data: { survey }, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    }
  );

  // Submit survey response
  router.post(
    '/conferences/:conferenceEditionId/surveys/:surveyId/responses',
    authenticate,
    resolveAuthorization,
    async (request, response, next) => {
      if (!request.authorization) {
        next(new AppError('Conference access is not authorized', 403, 'FORBIDDEN'));
        return;
      }
      const parsed = submitSurveyResponseSchema.safeParse(request.body);
      if (!parsed.success) {
        next(parsed.error);
        return;
      }
      try {
        const surveyId = typeof request.params.surveyId === 'string' ? request.params.surveyId : '';
        const result = await service.submitSurveyResponse(
          request.authorization,
          surveyId,
          parsed.data
        );
        response.status(200).json({ success: true, data: result, requestId: request.requestId });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}
