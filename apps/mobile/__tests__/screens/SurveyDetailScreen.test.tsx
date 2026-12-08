import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SurveyDetailScreen } from '../../src/screens/surveys/SurveyDetailScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as SurveysHookModule from '../../src/features/surveys/hooks/useSurveys';
import type { SurveyDetail } from '../../src/types/survey';
import type { ConferenceMembership } from '../../src/types/conference';

jest.mock('../../src/components/OfflineBanner', () => ({
  OfflineBanner: () => null,
}));

const mockMembership: ConferenceMembership = {
  id: 'mem-1',
  conferenceEditionId: 'ed-1',
  registrationId: 'REG-1001',
  membershipType: 'PARTICIPANT',
  status: 'ACTIVE',
  conference: {
    id: 'ed-1',
    name: 'Global Tech Summit 2027',
    editionCode: 'GTS-2027',
    startDate: '2027-02-15T09:00:00Z',
    endDate: '2027-02-16T18:00:00Z',
    status: 'ACTIVE',
    timezone: 'Asia/Kolkata',
  },
  roles: [{ code: 'ATTENDEE', name: 'Attendee' }],
  permissionCodes: ['survey.read', 'survey.respond'],
};

const mockSurveyDetail: SurveyDetail = {
  id: 'survey-100',
  conferenceEditionId: 'ed-1',
  title: 'Keynote & AI Architecture Feedback',
  description: 'Tell us your thoughts on the keynote speech and technical depth.',
  targetType: 'SESSION',
  sessionId: 'sess-1',
  speakerProfileId: null,
  status: 'PUBLISHED',
  startDate: '2027-02-15T00:00:00Z',
  endDate: '2027-02-28T23:59:59Z',
  estimatedMinutes: 4,
  allowMultipleSubmissions: false,
  isAnonymous: false,
  sessionTitle: 'Opening Keynote: Next Decade of AI',
  speakerName: null,
  isCompleted: false,
  myResponseCount: 0,
  questionCount: 5,
  questions: [
    {
      id: 'q-rating',
      questionText: 'How would you rate the overall session content?',
      helpText: '1 is poor, 5 is outstanding',
      questionType: 'RATING_5',
      isRequired: true,
      displayOrder: 1,
      options: [],
    },
    {
      id: 'q-single',
      questionText: 'Which aspect was most relevant?',
      helpText: 'Choose the primary one',
      questionType: 'SINGLE_CHOICE',
      isRequired: true,
      displayOrder: 2,
      options: ['Architecture', 'Performance', 'Case Studies'],
    },
    {
      id: 'q-multi',
      questionText: 'Which tools do you currently use?',
      helpText: 'Select all that apply',
      questionType: 'MULTIPLE_CHOICE',
      isRequired: false,
      displayOrder: 3,
      options: ['Docker', 'Kubernetes', 'Serverless'],
    },
    {
      id: 'q-text',
      questionText: 'Any recommendations for future sessions?',
      helpText: null,
      questionType: 'TEXT',
      isRequired: false,
      displayOrder: 4,
      options: [],
    },
    {
      id: 'q-bool',
      questionText: 'Would you recommend this speaker to others?',
      helpText: null,
      questionType: 'BOOLEAN',
      isRequired: true,
      displayOrder: 5,
      options: [],
    },
  ],
};

describe('SurveyDetailScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof SurveyDetailScreen>[0]['navigation'];

  const mockRoute = {
    key: 'survey-detail-key',
    name: 'SurveyDetail',
    params: {
      conferenceEditionId: 'ed-1',
      surveyId: 'survey-100',
      surveyTitle: 'Keynote & AI Architecture Feedback',
    },
  } as unknown as Parameters<typeof SurveyDetailScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});

    jest.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: { id: 'u-1', email: 'alex@example.com', name: 'Alex Rivera', status: 'ACTIVE', emailVerified: true },
      memberships: [mockMembership],
      selectedMembership: mockMembership,
      isAuthenticated: true,
      isLoading: false,
      login: jest.fn(),
      logout: jest.fn(),
      selectConference: jest.fn(),
      refreshCurrentUser: jest.fn(),
    });
  });

  it('renders loading state when query is loading', () => {
    jest.spyOn(SurveysHookModule, 'useSurveyDetail').mockReturnValue({
      survey: undefined,
      isLoading: true,
      error: null,
      refetch: jest.fn(),
      submitSurvey: jest.fn(),
      isSubmitting: false,
      submitError: null,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveyDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Loading survey questions...' })).toBeTruthy();
  });

  it('renders error state when survey fails to load', () => {
    jest.spyOn(SurveysHookModule, 'useSurveyDetail').mockReturnValue({
      survey: undefined,
      isLoading: false,
      error: new Error('Failed to load'),
      refetch: jest.fn(),
      submitSurvey: jest.fn(),
      isSubmitting: false,
      submitError: null,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveyDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ children: 'Survey Unavailable' })).toBeTruthy();
  });

  it('renders survey metadata and all question types', () => {
    jest.spyOn(SurveysHookModule, 'useSurveyDetail').mockReturnValue({
      survey: mockSurveyDetail,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      submitSurvey: jest.fn(),
      isSubmitting: false,
      submitError: null,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveyDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Title and context pill
    expect(root.findAllByProps({ children: 'Keynote & AI Architecture Feedback' }).length).toBeGreaterThanOrEqual(1);
    expect(root.findByProps({ children: 'Opening Keynote: Next Decade of AI' })).toBeTruthy();

    // Questions rendered
    expect(root.findByProps({ children: 'How would you rate the overall session content?' })).toBeTruthy();
    expect(root.findByProps({ children: 'Which aspect was most relevant?' })).toBeTruthy();
    expect(root.findByProps({ children: 'Which tools do you currently use?' })).toBeTruthy();
    expect(root.findByProps({ children: 'Any recommendations for future sessions?' })).toBeTruthy();
    expect(root.findByProps({ children: 'Would you recommend this speaker to others?' })).toBeTruthy();

    // Submit button visible
    expect(root.findByProps({ testID: 'submit-survey-btn' })).toBeTruthy();
  });

  it('alerts error when submitting without required questions answered', async () => {
    const mockSubmit = jest.fn();
    jest.spyOn(SurveysHookModule, 'useSurveyDetail').mockReturnValue({
      survey: mockSurveyDetail,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      submitSurvey: mockSubmit,
      isSubmitting: false,
      submitError: null,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveyDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    const submitBtn = root.findByProps({ testID: 'submit-survey-btn' });

    await ReactTestRenderer.act(async () => {
      submitBtn.props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Required Fields Missing',
      expect.stringContaining('Please complete all required questions')
    );
    expect(mockSubmit).not.toHaveBeenCalled();
  });

  it('renders read-only view when survey is already completed', () => {
    const completedSurvey: SurveyDetail = {
      ...mockSurveyDetail,
      isCompleted: true,
    };

    jest.spyOn(SurveysHookModule, 'useSurveyDetail').mockReturnValue({
      survey: completedSurvey,
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      submitSurvey: jest.fn(),
      isSubmitting: false,
      submitError: null,
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveyDetailScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Displays completed notice and no submit button
    expect(
      root.findByProps({ children: '✅ You have already submitted feedback for this survey.' })
    ).toBeTruthy();
    expect(root.findAllByProps({ testID: 'submit-survey-btn' }).length).toBe(0);
  });
});
