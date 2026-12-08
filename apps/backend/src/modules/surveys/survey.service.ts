import type { PrismaClient, SurveyStatus, SurveyTargetType, SurveyQuestionType } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';
import type { AuthorizationContext } from '../authorization/authorization.service.js';
import type { SubmitSurveyResponseInput, SurveyQueryInput } from './survey-validation.js';

export interface ParticipantSurveySummary {
  id: string;
  title: string;
  description: string | null;
  targetType: SurveyTargetType;
  sessionId: string | null;
  sessionTitle?: string | null;
  speakerProfileId: string | null;
  speakerName?: string | null;
  status: SurveyStatus;
  isAnonymous: boolean;
  allowMultipleSubmissions: boolean;
  estimatedMinutes: number;
  startDate: string | null;
  endDate: string | null;
  questionCount: number;
  isCompleted: boolean;
  completedAt: string | null;
}

export interface ParticipantSurveyDetail extends ParticipantSurveySummary {
  questions: Array<{
    id: string;
    questionText: string;
    helpText: string | null;
    questionType: SurveyQuestionType;
    isRequired: boolean;
    options: string[];
    displayOrder: number;
    minRating: number;
    maxRating: number;
  }>;
}

export class SurveyService {
  constructor(private readonly client: PrismaClient) {}

  /**
   * List surveys available for the participant in the conference edition
   */
  async listParticipantSurveys(
    context: AuthorizationContext,
    query: SurveyQueryInput = {}
  ): Promise<ParticipantSurveySummary[]> {
    const { conferenceEditionId, membershipId } = context;
    if (!membershipId) {
      throw new AppError('Conference membership is required', 403, 'MEMBERSHIP_REQUIRED');
    }

    const now = new Date();

    const surveys = await this.client.survey.findMany({
      where: {
        conferenceEditionId,
        status: 'PUBLISHED',
        ...(query.targetType ? { targetType: query.targetType } : {}),
        ...(query.sessionId ? { sessionId: query.sessionId } : {}),
        ...(query.speakerProfileId ? { speakerProfileId: query.speakerProfileId } : {}),
        AND: [
          {
            OR: [{ startDate: null }, { startDate: { lte: now } }],
          },
        ],
      },
      include: {
        session: { select: { title: true } },
        speakerProfile: { select: { displayName: true } },
        _count: { select: { questions: true } },
        responses: {
          where: { membershipId },
          select: { id: true, submittedAt: true },
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
      },
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
    });

    return surveys.map((s) => {
      const response = s.responses[0];
      return {
        id: s.id,
        title: s.title,
        description: s.description,
        targetType: s.targetType,
        sessionId: s.sessionId,
        sessionTitle: s.session?.title ?? null,
        speakerProfileId: s.speakerProfileId,
        speakerName: s.speakerProfile?.displayName ?? null,
        status: s.status,
        isAnonymous: s.isAnonymous,
        allowMultipleSubmissions: s.allowMultipleSubmissions,
        estimatedMinutes: s.estimatedMinutes,
        startDate: s.startDate ? s.startDate.toISOString() : null,
        endDate: s.endDate ? s.endDate.toISOString() : null,
        questionCount: s._count.questions,
        isCompleted: Boolean(response),
        completedAt: response?.submittedAt ? response.submittedAt.toISOString() : null,
      };
    });
  }

  /**
   * Get single survey detail with questions
   */
  async getParticipantSurveyDetail(
    context: AuthorizationContext,
    surveyId: string
  ): Promise<ParticipantSurveyDetail> {
    const { conferenceEditionId, membershipId } = context;
    if (!membershipId) {
      throw new AppError('Conference membership is required', 403, 'MEMBERSHIP_REQUIRED');
    }

    const survey = await this.client.survey.findFirst({
      where: {
        id: surveyId,
        conferenceEditionId,
        status: 'PUBLISHED',
        OR: [{ startDate: null }, { startDate: { lte: new Date() } }],
      },
      include: {
        session: { select: { title: true } },
        speakerProfile: { select: { displayName: true } },
        questions: {
          orderBy: { displayOrder: 'asc' },
        },
        responses: {
          where: { membershipId },
          select: { id: true, submittedAt: true },
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!survey) {
      throw new AppError('Survey not found', 404, 'SURVEY_NOT_FOUND');
    }

    const response = survey.responses[0];

    return {
      id: survey.id,
      title: survey.title,
      description: survey.description,
      targetType: survey.targetType,
      sessionId: survey.sessionId,
      sessionTitle: survey.session?.title ?? null,
      speakerProfileId: survey.speakerProfileId,
      speakerName: survey.speakerProfile?.displayName ?? null,
      status: survey.status,
      isAnonymous: survey.isAnonymous,
      allowMultipleSubmissions: survey.allowMultipleSubmissions,
      estimatedMinutes: survey.estimatedMinutes,
      startDate: survey.startDate ? survey.startDate.toISOString() : null,
      endDate: survey.endDate ? survey.endDate.toISOString() : null,
      questionCount: survey.questions.length,
      isCompleted: Boolean(response),
      completedAt: response?.submittedAt ? response.submittedAt.toISOString() : null,
      questions: survey.questions.map((q) => ({
        id: q.id,
        questionText: q.questionText,
        helpText: q.helpText,
        questionType: q.questionType,
        isRequired: q.isRequired,
        options: q.options,
        displayOrder: q.displayOrder,
        minRating: q.minRating,
        maxRating: q.maxRating,
      })),
    };
  }

  /**
   * Get survey for a specific session
   */
  async getSessionSurvey(
    context: AuthorizationContext,
    sessionId: string
  ): Promise<ParticipantSurveyDetail | null> {
    const { conferenceEditionId, membershipId } = context;
    if (!membershipId) {
      throw new AppError('Conference membership is required', 403, 'MEMBERSHIP_REQUIRED');
    }

    const survey = await this.client.survey.findFirst({
      where: {
        conferenceEditionId,
        sessionId,
        status: 'PUBLISHED',
        OR: [{ startDate: null }, { startDate: { lte: new Date() } }],
      },
      include: {
        session: { select: { title: true } },
        speakerProfile: { select: { displayName: true } },
        questions: {
          orderBy: { displayOrder: 'asc' },
        },
        responses: {
          where: { membershipId },
          select: { id: true, submittedAt: true },
          orderBy: { submittedAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!survey) {
      return null;
    }

    const response = survey.responses[0];

    return {
      id: survey.id,
      title: survey.title,
      description: survey.description,
      targetType: survey.targetType,
      sessionId: survey.sessionId,
      sessionTitle: survey.session?.title ?? null,
      speakerProfileId: survey.speakerProfileId,
      speakerName: survey.speakerProfile?.displayName ?? null,
      status: survey.status,
      isAnonymous: survey.isAnonymous,
      allowMultipleSubmissions: survey.allowMultipleSubmissions,
      estimatedMinutes: survey.estimatedMinutes,
      startDate: survey.startDate ? survey.startDate.toISOString() : null,
      endDate: survey.endDate ? survey.endDate.toISOString() : null,
      questionCount: survey.questions.length,
      isCompleted: Boolean(response),
      completedAt: response?.submittedAt ? response.submittedAt.toISOString() : null,
      questions: survey.questions.map((q) => ({
        id: q.id,
        questionText: q.questionText,
        helpText: q.helpText,
        questionType: q.questionType,
        isRequired: q.isRequired,
        options: q.options,
        displayOrder: q.displayOrder,
        minRating: q.minRating,
        maxRating: q.maxRating,
      })),
    };
  }

  /**
   * Submit participant response to a survey with idempotency, required validation, and single-submission guard
   */
  async submitSurveyResponse(
    context: AuthorizationContext,
    surveyId: string,
    input: SubmitSurveyResponseInput
  ): Promise<{ responseId: string; submittedAt: string; message: string }> {
    const { conferenceEditionId, membershipId } = context;
    if (!membershipId) {
      throw new AppError('Conference membership is required', 403, 'MEMBERSHIP_REQUIRED');
    }

    // 1. Fetch survey and its questions
    const survey = await this.client.survey.findFirst({
      where: {
        id: surveyId,
        conferenceEditionId,
      },
      include: {
        questions: true,
      },
    });

    if (!survey) {
      throw new AppError('Survey not found', 404, 'SURVEY_NOT_FOUND');
    }

    // Idempotency keys are scoped to the authenticated participant, edition, and survey.
    // A collision must never reveal or acknowledge another participant's response.
    if (input.clientSubmissionId) {
      const existing = await this.client.surveyResponse.findUnique({
        where: { clientSubmissionId: input.clientSubmissionId },
        select: { id: true, submittedAt: true, membershipId: true, surveyId: true, conferenceEditionId: true },
      });
      if (existing) {
        if (
          existing.membershipId !== membershipId ||
          existing.surveyId !== surveyId ||
          existing.conferenceEditionId !== conferenceEditionId
        ) {
          throw new AppError('This submission ID has already been used', 409, 'IDEMPOTENCY_KEY_REUSED');
        }
        return {
          responseId: existing.id,
          submittedAt: existing.submittedAt.toISOString(),
          message: 'Survey response already processed',
        };
      }
    }

    // 4. Check for duplicate submission by this participant if allowMultipleSubmissions is false
    if (!survey.allowMultipleSubmissions) {
      const priorResponse = await this.client.surveyResponse.findFirst({
        where: {
          surveyId,
          membershipId,
        },
        select: { id: true, submittedAt: true },
      });

      if (priorResponse) {
        throw new AppError('You have already submitted a response for this survey', 409, 'ALREADY_SUBMITTED');
      }
    }

    // 5. Validate survey status & dates
    if (survey.status !== 'PUBLISHED') {
      throw new AppError('Survey is not currently open for responses', 400, 'SURVEY_NOT_OPEN');
    }

    const now = new Date();
    if (survey.startDate && survey.startDate > now) {
      throw new AppError('Survey has not yet started', 400, 'SURVEY_NOT_STARTED');
    }
    if (survey.endDate && survey.endDate < now) {
      throw new AppError('Survey has expired and is no longer accepting responses', 400, 'SURVEY_EXPIRED');
    }

    // 5. Validate question answers
    const questionMap = new Map(survey.questions.map((q) => [q.id, q]));
    const submittedQuestionIds = new Set<string>();

    for (const ans of input.answers) {
      const question = questionMap.get(ans.questionId);
      if (!question) {
        throw new AppError(`Invalid question ID submitted: ${ans.questionId}`, 400, 'INVALID_QUESTION');
      }
      if (submittedQuestionIds.has(ans.questionId)) {
        throw new AppError('A question can only be answered once per submission', 400, 'DUPLICATE_QUESTION_ANSWER');
      }
      submittedQuestionIds.add(ans.questionId);

      const hasOptions = ans.selectedOptions.length > 0;
      const hasRating = ans.ratingValue !== null && ans.ratingValue !== undefined;
      const hasText = ans.textValue !== null && ans.textValue !== undefined;
      const hasBoolean = ans.booleanValue !== null && ans.booleanValue !== undefined;
      const hasWrongType =
        (question.questionType !== 'SINGLE_CHOICE' && question.questionType !== 'MULTIPLE_CHOICE' && hasOptions) ||
        (question.questionType !== 'RATING_5' && hasRating) ||
        (question.questionType !== 'TEXT' && hasText) ||
        (question.questionType !== 'BOOLEAN' && hasBoolean);
      if (hasWrongType) {
        throw new AppError(`Answer type does not match question "${question.questionText}"`, 400, 'ANSWER_TYPE_MISMATCH');
      }

      // Validate answer types matching question configuration
      if (question.questionType === 'RATING_5') {
        if (ans.ratingValue !== null && ans.ratingValue !== undefined) {
          if (ans.ratingValue < question.minRating || ans.ratingValue > question.maxRating) {
            throw new AppError(
              `Rating for "${question.questionText}" must be between ${question.minRating} and ${question.maxRating}`,
              400,
              'INVALID_RATING'
            );
          }
        }
      } else if (question.questionType === 'SINGLE_CHOICE') {
        if (ans.selectedOptions && ans.selectedOptions.length > 1) {
          throw new AppError(
            `Single choice question "${question.questionText}" can only have one selected option`,
            400,
            'INVALID_SINGLE_CHOICE'
          );
        }
        if (ans.selectedOptions && ans.selectedOptions.length === 1) {
          const selected = ans.selectedOptions[0] ?? '';
          if (!question.options.includes(selected)) {
            throw new AppError(
              `Option "${selected}" is not a valid choice for "${question.questionText}"`,
              400,
              'INVALID_OPTION'
            );
          }
        }
      } else if (question.questionType === 'MULTIPLE_CHOICE') {
        if (ans.selectedOptions && ans.selectedOptions.length > 0) {
          if (new Set(ans.selectedOptions).size !== ans.selectedOptions.length) {
            throw new AppError('The same option cannot be selected more than once', 400, 'DUPLICATE_OPTION');
          }
          for (const opt of ans.selectedOptions) {
            if (!question.options.includes(opt)) {
              throw new AppError(
                `Option "${opt}" is not a valid choice for "${question.questionText}"`,
                400,
                'INVALID_OPTION'
              );
            }
          }
        }
      }
    }

    // Check required questions
    for (const q of survey.questions) {
      if (q.isRequired) {
        const submitted = input.answers.find((a) => a.questionId === q.id);
        if (!submitted) {
          throw new AppError(`Question "${q.questionText}" is required`, 400, 'REQUIRED_QUESTION_MISSING');
        }

        // Validate presence of value based on type
        let hasValue = false;
        if (q.questionType === 'RATING_5') {
          hasValue = typeof submitted.ratingValue === 'number';
        } else if (q.questionType === 'SINGLE_CHOICE' || q.questionType === 'MULTIPLE_CHOICE') {
          hasValue = Boolean(submitted.selectedOptions && submitted.selectedOptions.length > 0);
        } else if (q.questionType === 'TEXT') {
          hasValue = Boolean(submitted.textValue && submitted.textValue.trim().length > 0);
        } else if (q.questionType === 'BOOLEAN') {
          hasValue = typeof submitted.booleanValue === 'boolean';
        }

        if (!hasValue) {
          throw new AppError(`Answer required for "${q.questionText}"`, 400, 'REQUIRED_QUESTION_EMPTY');
        }
      }
    }

    // Serialize a participant's single-submission check and any reused idempotency key.
    const createdResponse = await this.client.$transaction(async (tx) => {
      const lockKeys = [
        ...(survey.allowMultipleSubmissions ? [] : [`survey-response:${surveyId}:${membershipId}`]),
        ...(input.clientSubmissionId ? [`survey-idempotency:${input.clientSubmissionId}`] : []),
      ].sort();
      for (const lockKey of lockKeys) {
        await tx.$queryRaw`SELECT 1 WHERE pg_advisory_xact_lock(hashtextextended(${lockKey}, 0)) IS NULL`;
      }

      if (input.clientSubmissionId) {
        const existing = await tx.surveyResponse.findUnique({
          where: { clientSubmissionId: input.clientSubmissionId },
          select: { id: true, submittedAt: true, membershipId: true, surveyId: true, conferenceEditionId: true },
        });
        if (existing) {
          if (
            existing.membershipId !== membershipId ||
            existing.surveyId !== surveyId ||
            existing.conferenceEditionId !== conferenceEditionId
          ) {
            throw new AppError('This submission ID has already been used', 409, 'IDEMPOTENCY_KEY_REUSED');
          }
          return { id: existing.id, submittedAt: existing.submittedAt, alreadyProcessed: true };
        }
      }

      if (!survey.allowMultipleSubmissions) {
        const priorResponse = await tx.surveyResponse.findFirst({
          where: { surveyId, conferenceEditionId, membershipId },
          select: { id: true },
        });
        if (priorResponse) {
          throw new AppError('You have already submitted a response for this survey', 409, 'ALREADY_SUBMITTED');
        }
      }

      const res = await tx.surveyResponse.create({
        data: {
          conferenceEditionId,
          surveyId,
          membershipId,
          sessionId: survey.sessionId,
          speakerProfileId: survey.speakerProfileId,
          clientSubmissionId: input.clientSubmissionId ?? null,
          isAnonymous: survey.isAnonymous,
          answers: {
            create: input.answers.map((ans) => ({
              questionId: ans.questionId,
              selectedOptions: ans.selectedOptions ?? [],
              ratingValue: ans.ratingValue ?? null,
              textValue: ans.textValue ?? null,
              booleanValue: ans.booleanValue ?? null,
            })),
          },
        },
        select: {
          id: true,
          submittedAt: true,
        },
      });

      return res;
    });

    return {
      responseId: createdResponse.id,
      submittedAt: createdResponse.submittedAt.toISOString(),
      message: 'alreadyProcessed' in createdResponse && createdResponse.alreadyProcessed
        ? 'Survey response already processed'
        : 'Survey response submitted successfully',
    };
  }
}
