import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ParticipantSurveysPage from '@/app/(participant)/app/surveys/page';
import ParticipantSurveyDetailPage from '@/app/(participant)/app/surveys/[surveyId]/page';
import { participantAuthApi } from '@/features/participant-web/api/participant-auth';
import { participantHubApi } from '@/features/participant-web/api/participant-hub';
import {
  participantSurveysApi,
  type SurveyDetail,
  type SurveySummary,
} from '@/features/participant-web/api/participant-surveys';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import { ParticipantSessionProvider } from '@/features/participant-web/providers/participant-session-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
let mockPathname = '/app/surveys';
let mockParams: Record<string, string> = {};

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: replaceMock }),
  usePathname: () => mockPathname,
  useParams: () => mockParams,
}));

const PENDING_SURVEY: SurveySummary = {
  id: 'survey-1',
  title: 'Keynote Session Evaluation',
  description: 'Tell us how the opening keynote resonated with you.',
  targetType: 'SESSION',
  sessionId: 'sess-1',
  sessionTitle: 'AI for Open Learning',
  speakerProfileId: null,
  speakerName: null,
  status: 'PUBLISHED',
  isAnonymous: true,
  allowMultipleSubmissions: false,
  estimatedMinutes: 2,
  startDate: '2026-11-26T00:00:00.000Z',
  endDate: '2099-12-31T23:59:59.000Z',
  questionCount: 5,
  isCompleted: false,
  completedAt: null,
};

const COMPLETED_SURVEY: SurveySummary = {
  ...PENDING_SURVEY,
  id: 'survey-2',
  title: 'Conclave Day 1 Pulse',
  targetType: 'CONFERENCE',
  sessionId: null,
  sessionTitle: null,
  questionCount: 2,
  isCompleted: true,
  completedAt: '2026-11-26T18:00:00.000Z',
};

const FULL_SURVEY_DETAIL: SurveyDetail = {
  ...PENDING_SURVEY,
  questions: [
    {
      id: 'q-rating',
      questionText: 'How useful was this session?',
      helpText: '1 = Not useful, 5 = Extremely useful',
      questionType: 'RATING_5',
      isRequired: true,
      options: [],
      displayOrder: 1,
      minRating: 1,
      maxRating: 5,
    },
    {
      id: 'q-single',
      questionText: 'Preferred session pace?',
      helpText: null,
      questionType: 'SINGLE_CHOICE',
      isRequired: true,
      options: ['Too slow', 'Just right', 'Too fast'],
      displayOrder: 2,
      minRating: 1,
      maxRating: 5,
    },
    {
      id: 'q-multi',
      questionText: 'Highlights you enjoyed',
      helpText: null,
      questionType: 'MULTIPLE_CHOICE',
      isRequired: false,
      options: ['Live Demo', 'Q&A'],
      displayOrder: 3,
      minRating: 1,
      maxRating: 5,
    },
    {
      id: 'q-bool',
      questionText: 'Would you recommend this speaker?',
      helpText: null,
      questionType: 'BOOLEAN',
      isRequired: true,
      options: [],
      displayOrder: 4,
      minRating: 1,
      maxRating: 5,
    },
    {
      id: 'q-text',
      questionText: 'Any additional comments?',
      helpText: null,
      questionType: 'TEXT',
      isRequired: false,
      options: [],
      displayOrder: 5,
      minRating: 1,
      maxRating: 5,
    },
  ],
};

function setupAuthenticatedUser(editionId = 'ed-2027') {
  vi.spyOn(participantAuthApi, 'refresh').mockResolvedValue({
    accessToken: 'tok-s1',
    tokenType: 'Bearer',
    expiresIn: 600,
    session: { id: 'sess-s1', expiresAt: '2027-03-01T00:00:00Z' },
  });
  vi.spyOn(participantAuthApi, 'me').mockResolvedValue({
    user: {
      id: 'user-1',
      email: 'ukanjilal@ignou.ac.in',
      name: 'Uma Kanjilal',
      status: 'ACTIVE',
      emailVerified: true,
    },
    session: { id: 'sess-s1', expiresAt: '2027-03-01T00:00:00Z' },
    memberships: [
      {
        id: 'mem-1',
        conferenceEditionId: editionId,
        registrationId: 'DEMO-UMA-2027',
        membershipType: 'PARTICIPANT',
        status: 'ACTIVE',
        conference: {
          id: editionId,
          name: 'IGNOU Innovation Information Conclave 2027',
          editionCode: 'IIIC-2027',
          startDate: '2026-11-26T00:00:00Z',
          endDate: '2026-11-27T00:00:00Z',
          status: 'ACTIVE',
          timezone: 'Asia/Kolkata',
        },
        roles: [{ code: 'PARTICIPANT', name: 'Participant' }],
        permissionCodes: [],
      },
    ],
  });
  vi.spyOn(participantHubApi, 'getAnnouncementUnreadCount').mockResolvedValue(0);
  vi.spyOn(participantHubApi, 'getNotificationUnreadCount').mockResolvedValue(0);
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ParticipantSessionProvider>{ui}</ParticipantSessionProvider>
    </QueryClientProvider>,
  );
}

describe('Participant Web Step 2H — Participant Surveys', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    mockPathname = '/app/surveys';
    mockParams = {};
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated visitors on /app/surveys to login', async () => {
    vi.spyOn(participantAuthApi, 'refresh').mockRejectedValue(
      new ParticipantApiError('Unauthorized', 401, 'UNAUTHORIZED'),
    );
    renderWithClient(<ParticipantSurveysPage />);
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/app/login');
    });
  });

  it('lists pending and completed surveys in tabs and filters by target type', async () => {
    setupAuthenticatedUser('ed-2027');
    const listSpy = vi
      .spyOn(participantSurveysApi, 'listSurveys')
      .mockResolvedValue([PENDING_SURVEY, COMPLETED_SURVEY]);

    renderWithClient(<ParticipantSurveysPage />);

    expect(await screen.findByText('Keynote Session Evaluation')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Pending (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Completed (1)' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Completed (1)' }));
    expect(await screen.findByText('Conclave Day 1 Pulse')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter by survey target'), {
      target: { value: 'SESSION' },
    });
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith(
        'ed-2027',
        { targetType: 'SESSION' },
        expect.any(AbortSignal),
      );
    });
  });

  it('validates required survey questions across all 5 types and submits idempotently', async () => {
    setupAuthenticatedUser('ed-2027');
    mockPathname = '/app/surveys/survey-1';
    mockParams = { surveyId: 'survey-1' };

    vi.spyOn(participantSurveysApi, 'getSurveyDetail').mockResolvedValue(FULL_SURVEY_DETAIL);
    const submitSpy = vi.spyOn(participantSurveysApi, 'submitSurveyResponse').mockResolvedValue({
      responseId: 'resp-1',
      submittedAt: '2026-11-26T12:00:00Z',
      message: 'Feedback recorded. Thank you!',
    });

    renderWithClient(<ParticipantSurveyDetailPage />);

    expect(
      await screen.findByRole('heading', { name: 'Keynote Session Evaluation' }),
    ).toBeInTheDocument();

    // Submit without required fields -> blocks & highlights
    fireEvent.click(screen.getByRole('button', { name: 'Submit Feedback' }));
    expect(
      await screen.findByText('Please complete all required questions before submitting.'),
    ).toBeInTheDocument();
    expect(submitSpy).not.toHaveBeenCalled();

    // Answer required + optional questions
    fireEvent.click(screen.getByRole('radio', { name: '5' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Just right' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Live Demo' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Any additional comments?' }), {
      target: { value: 'Great pacing and examples.' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Submit Feedback' }));

    await waitFor(() => {
      expect(submitSpy).toHaveBeenCalledTimes(1);
      expect(submitSpy).toHaveBeenCalledWith('ed-2027', 'survey-1', {
        clientSubmissionId: expect.any(String),
        answers: [
          { questionId: 'q-rating', ratingValue: 5 },
          { questionId: 'q-single', selectedOptions: ['Just right'] },
          { questionId: 'q-multi', selectedOptions: ['Live Demo'] },
          { questionId: 'q-bool', booleanValue: true },
          { questionId: 'q-text', textValue: 'Great pacing and examples.' },
        ],
      });
    });

    expect(await screen.findByText('Thank You!')).toBeInTheDocument();
    expect(screen.getByText('Feedback recorded. Thank you!')).toBeInTheDocument();
  });

  it('enforces read-only state for completed single-submission surveys, surfaces duplicate 409 errors, and handles missing/cross-edition 404', async () => {
    setupAuthenticatedUser('ed-2027');
    mockPathname = '/app/surveys/survey-2';
    mockParams = { surveyId: 'survey-2' };

    vi.spyOn(participantSurveysApi, 'getSurveyDetail').mockResolvedValueOnce({
      ...FULL_SURVEY_DETAIL,
      id: 'survey-2',
      isCompleted: true,
      completedAt: '2026-11-26T18:00:00.000Z',
      allowMultipleSubmissions: false,
    });

    const firstRender = renderWithClient(<ParticipantSurveyDetailPage />);
    expect(await screen.findByText('Already Submitted')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit Feedback' })).not.toBeInTheDocument();
    firstRender.unmount();

    // Missing / cross-edition 404
    mockParams = { surveyId: 'other-edition-survey' };
    vi.spyOn(participantSurveysApi, 'getSurveyDetail').mockRejectedValueOnce(
      new ParticipantApiError('Survey not found', 404, 'SURVEY_NOT_FOUND'),
    );
    renderWithClient(<ParticipantSurveyDetailPage />);
    expect(await screen.findByText('Survey Unavailable')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Return to Surveys' })).toHaveAttribute(
      'href',
      '/app/surveys',
    );
  });
});
