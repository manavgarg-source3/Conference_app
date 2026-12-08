import { apiClient } from '../services/api-client.service';
import type {
  SurveySummary,
  SurveyDetail,
  SurveyResponseSubmission,
} from '../types/survey';

export interface ListSurveysResponse {
  success: boolean;
  data: {
    surveys: SurveySummary[];
  };
  requestId?: string;
}

export interface GetSurveyResponse {
  success: boolean;
  data: {
    survey: SurveyDetail;
  };
  requestId?: string;
}

export interface GetSessionSurveyResponse {
  success: boolean;
  data: {
    survey: SurveyDetail | null;
  };
  requestId?: string;
}

export interface SubmitSurveyResponse {
  success: boolean;
  data: {
    responseId: string;
    submittedAt: string;
    message: string;
  };
  requestId?: string;
}

export const surveyApi = {
  /**
   * List surveys for a conference edition
   */
  async listSurveys(
    conferenceEditionId: string,
    params?: { targetType?: string; sessionId?: string; speakerProfileId?: string }
  ): Promise<SurveySummary[]> {
    const res = await apiClient.get<ListSurveysResponse>(
      `/conferences/${conferenceEditionId}/surveys`,
      { params }
    );
    return res.data.data.surveys;
  },

  /**
   * Get single survey detail with questions
   */
  async getSurveyDetail(
    conferenceEditionId: string,
    surveyId: string
  ): Promise<SurveyDetail> {
    const res = await apiClient.get<GetSurveyResponse>(
      `/conferences/${conferenceEditionId}/surveys/${surveyId}`
    );
    return res.data.data.survey;
  },

  /**
   * Get survey for a specific session
   */
  async getSessionSurvey(
    conferenceEditionId: string,
    sessionId: string
  ): Promise<SurveyDetail | null> {
    const res = await apiClient.get<GetSessionSurveyResponse>(
      `/conferences/${conferenceEditionId}/surveys/session/${sessionId}`
    );
    return res.data.data.survey;
  },

  /**
   * Submit survey answers with idempotency
   */
  async submitSurveyResponse(
    conferenceEditionId: string,
    surveyId: string,
    submission: SurveyResponseSubmission
  ): Promise<{ responseId: string; submittedAt: string; message: string }> {
    const res = await apiClient.post<SubmitSurveyResponse>(
      `/conferences/${conferenceEditionId}/surveys/${surveyId}/responses`,
      submission
    );
    return res.data.data;
  },
};
