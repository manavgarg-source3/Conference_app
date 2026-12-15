import { participantRequest } from './participant-client';

export type SurveyTargetType = 'CONFERENCE' | 'SESSION' | 'SPEAKER';
export type SurveyStatus = 'DRAFT' | 'ACTIVE' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
export type SurveyQuestionType =
  | 'RATING_5'
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TEXT'
  | 'BOOLEAN';

export interface SurveySummary {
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

export interface SurveyQuestion {
  id: string;
  questionText: string;
  helpText: string | null;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  options: string[];
  displayOrder: number;
  minRating: number;
  maxRating: number;
}

export interface SurveyDetail extends SurveySummary {
  questions: SurveyQuestion[];
}

export interface SurveyAnswerSubmission {
  questionId: string;
  selectedOptions?: string[];
  ratingValue?: number | null;
  textValue?: string | null;
  booleanValue?: boolean | null;
}

export interface SurveyResponseSubmission {
  clientSubmissionId?: string;
  answers: SurveyAnswerSubmission[];
}

export interface SubmitSurveyResult {
  responseId: string;
  submittedAt: string;
  message: string;
}

export const SURVEY_TARGET_LABELS: Record<SurveyTargetType, string> = {
  CONFERENCE: 'Overall Event',
  SESSION: 'Session',
  SPEAKER: 'Speaker',
};

export const participantSurveysApi = {
  async listSurveys(
    conferenceEditionId: string,
    params?: { targetType?: SurveyTargetType; sessionId?: string; speakerProfileId?: string },
    signal?: AbortSignal,
  ): Promise<SurveySummary[]> {
    const search = new URLSearchParams();
    if (params?.targetType) search.set('targetType', params.targetType);
    if (params?.sessionId) search.set('sessionId', params.sessionId);
    if (params?.speakerProfileId) search.set('speakerProfileId', params.speakerProfileId);
    const qs = search.toString();
    const suffix = qs ? `?${qs}` : '';

    const data = await participantRequest<{ surveys: SurveySummary[] }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/surveys${suffix}`,
      { method: 'GET', signal },
    );
    return data.surveys ?? [];
  },

  async getSurveyDetail(
    conferenceEditionId: string,
    surveyId: string,
    signal?: AbortSignal,
  ): Promise<SurveyDetail> {
    const data = await participantRequest<{ survey: SurveyDetail }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/surveys/${encodeURIComponent(surveyId)}`,
      { method: 'GET', signal },
    );
    return data.survey;
  },

  async getSessionSurvey(
    conferenceEditionId: string,
    sessionId: string,
    signal?: AbortSignal,
  ): Promise<SurveyDetail | null> {
    const data = await participantRequest<{ survey: SurveyDetail | null }>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/surveys/session/${encodeURIComponent(sessionId)}`,
      { method: 'GET', signal },
    );
    return data.survey ?? null;
  },

  submitSurveyResponse(
    conferenceEditionId: string,
    surveyId: string,
    submission: SurveyResponseSubmission,
  ): Promise<SubmitSurveyResult> {
    return participantRequest<SubmitSurveyResult>(
      `/conferences/${encodeURIComponent(conferenceEditionId)}/surveys/${encodeURIComponent(surveyId)}/responses`,
      {
        method: 'POST',
        body: JSON.stringify(submission),
      },
    );
  },
};
