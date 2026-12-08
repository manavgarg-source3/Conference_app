export type SurveyTargetType = 'CONFERENCE' | 'SESSION' | 'SPEAKER';
export type SurveyStatus = 'DRAFT' | 'ACTIVE' | 'PUBLISHED' | 'CLOSED' | 'ARCHIVED';
export type SurveyQuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'RATING_5'
  | 'TEXT'
  | 'BOOLEAN';

export interface SurveySummary {
  id: string;
  conferenceEditionId?: string;
  title: string;
  description: string | null;
  targetType: SurveyTargetType;
  sessionId?: string | null;
  sessionTitle?: string | null;
  targetSessionId?: string | null;
  targetSessionTitle?: string | null;
  speakerProfileId?: string | null;
  speakerName?: string | null;
  targetSpeakerId?: string | null;
  targetSpeakerName?: string | null;
  status: SurveyStatus;
  isAnonymous: boolean;
  allowMultipleSubmissions: boolean;
  estimatedMinutes: number;
  startDate: string | null;
  endDate: string | null;
  questionCount: number;
  isCompleted: boolean;
  completedAt?: string | null;
  myResponseCount?: number;
}

export interface SurveyQuestion {
  id: string;
  surveyId?: string;
  questionText: string;
  helpText: string | null;
  questionType: SurveyQuestionType;
  isRequired: boolean;
  options: string[];
  displayOrder: number;
  minRating?: number;
  maxRating?: number;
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

export interface OfflinePendingSubmission {
  queueId: string;
  conferenceEditionId: string;
  membershipId?: string;
  surveyId: string;
  surveyTitle: string;
  payload: SurveyResponseSubmission;
  queuedAt: string;
  retryCount: number;
  status: 'PENDING' | 'SYNCING' | 'FAILED';
  errorMessage?: string;
}
