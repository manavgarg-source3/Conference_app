import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SurveysScreen } from '../../src/screens/surveys/SurveysScreen';
import * as AuthContextModule from '../../src/features/auth/AuthContext';
import * as SurveysHookModule from '../../src/features/surveys/hooks/useSurveys';
import * as NetworkHookModule from '../../src/features/network/useNetworkStatus';
import type { SurveySummary, OfflinePendingSubmission } from '../../src/types/survey';
import type { ConferenceMembership } from '../../src/types/conference';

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

const mockSurveys: SurveySummary[] = [
  {
    id: 'survey-1',
    title: 'Overall Summit Experience',
    description: 'Give us feedback on the overall summit experience',
    targetType: 'CONFERENCE',
    sessionId: null,
    speakerProfileId: null,
    status: 'PUBLISHED',
    startDate: '2027-02-15T00:00:00Z',
    endDate: '2027-02-28T23:59:59Z',
    estimatedMinutes: 5,
    allowMultipleSubmissions: false,
    questionCount: 4,
    isAnonymous: false,
    isCompleted: false,
    completedAt: null,
  },
  {
    id: 'survey-2',
    title: 'Keynote Feedback',
    description: 'Provide feedback for the opening keynote',
    targetType: 'SESSION',
    sessionId: 'sess-10',
    speakerProfileId: null,
    status: 'PUBLISHED',
    startDate: '2027-02-15T00:00:00Z',
    endDate: '2027-02-28T23:59:59Z',
    estimatedMinutes: 3,
    allowMultipleSubmissions: false,
    questionCount: 2,
    isAnonymous: false,
    isCompleted: true,
    completedAt: '2027-02-15T12:00:00Z',
    sessionTitle: 'Opening Keynote',
  },
];

describe('SurveysScreen', () => {
  const mockNavigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as Parameters<typeof SurveysScreen>[0]['navigation'];

  const mockRoute = {
    key: 'surveys-key',
    name: 'Surveys',
    params: {
      conferenceEditionId: 'ed-1',
    },
  } as unknown as Parameters<typeof SurveysScreen>[0]['route'];

  beforeEach(() => {
    jest.clearAllMocks();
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

    jest.spyOn(NetworkHookModule, 'useNetworkStatus').mockReturnValue({
      isOnline: true,
      isOffline: false,
      isConnected: true,
      type: 'wifi',
      isInternetReachable: true,
    } as any);
  });

  it('renders header, tabs, and survey list correctly', () => {
    jest.spyOn(SurveysHookModule, 'useSurveys').mockReturnValue({
      surveys: mockSurveys,
      categorized: {
        pending: [mockSurveys[0]],
        completed: [mockSurveys[1]],
        expired: [],
        total: 2,
      },
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      offlineQueue: [],
      offlineQueueError: null,
      refreshQueue: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveysScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;

    // Header and filter tab bar
    expect(root.findByProps({ title: 'Feedback & Surveys' })).toBeTruthy();
    expect(root.findByProps({ children: 'All (2)' })).toBeTruthy();
    expect(root.findByProps({ children: 'Pending (1)' })).toBeTruthy();
    expect(root.findByProps({ children: 'Completed (1)' })).toBeTruthy();

    // Surveys rendered in list (Pending tab default)
    expect(root.findByProps({ children: 'Overall Summit Experience' })).toBeTruthy();
  });

  it('switches tabs and displays completed surveys', () => {
    jest.spyOn(SurveysHookModule, 'useSurveys').mockReturnValue({
      surveys: mockSurveys,
      categorized: {
        pending: [mockSurveys[0]],
        completed: [mockSurveys[1]],
        expired: [],
        total: 2,
      },
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      offlineQueue: [],
      offlineQueueError: null,
      refreshQueue: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveysScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    const completedTab = root.findByProps({ testID: 'tab-completed' });

    ReactTestRenderer.act(() => {
      completedTab.props.onPress();
    });

    // In Completed tab, completed survey should be rendered
    expect(root.findByProps({ children: 'Keynote Feedback' })).toBeTruthy();
  });

  it('renders offline pending sync banner when pending submissions exist in queue', () => {
    const mockQueue: OfflinePendingSubmission[] = [
      {
        queueId: 'q-1',
        conferenceEditionId: 'ed-1',
        membershipId: 'mem-1',
        surveyId: 'survey-1',
        surveyTitle: 'Overall Summit Experience',
        payload: { answers: [] },
        queuedAt: new Date().toISOString(),
        retryCount: 0,
        status: 'PENDING',
      },
    ];

    jest.spyOn(SurveysHookModule, 'useSurveys').mockReturnValue({
      surveys: mockSurveys,
      categorized: {
        pending: [mockSurveys[0]],
        completed: [mockSurveys[1]],
        expired: [],
        total: 2,
      },
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      offlineQueue: mockQueue,
      offlineQueueError: null,
      refreshQueue: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveysScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ testID: 'offline-queue-banner' })).toBeTruthy();
    expect(
      root.findByProps({
        children: '🔄 1 survey response(s) queued offline. Will sync when online.',
      })
    ).toBeTruthy();
  });

  it('renders empty state when no surveys exist', () => {
    jest.spyOn(SurveysHookModule, 'useSurveys').mockReturnValue({
      surveys: [],
      categorized: {
        pending: [],
        completed: [],
        expired: [],
        total: 0,
      },
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      offlineQueue: [],
      offlineQueueError: null,
      refreshQueue: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveysScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    expect(root.findByProps({ testID: 'empty-surveys-card' })).toBeTruthy();
    expect(root.findByProps({ children: 'All Caught Up!' })).toBeTruthy();
  });

  it('navigates to SurveyDetailScreen when a survey card is tapped', () => {
    jest.spyOn(SurveysHookModule, 'useSurveys').mockReturnValue({
      surveys: mockSurveys,
      categorized: {
        pending: [mockSurveys[0]],
        completed: [mockSurveys[1]],
        expired: [],
        total: 2,
      },
      isLoading: false,
      error: null,
      refetch: jest.fn(),
      isRefetching: false,
      offlineQueue: [],
      offlineQueueError: null,
      refreshQueue: jest.fn(),
    });

    let renderer: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      renderer = ReactTestRenderer.create(
        <SurveysScreen navigation={mockNavigation} route={mockRoute} />
      );
    });

    const root = renderer!.root;
    const cardTouchable = root.findByProps({ testID: 'survey-card-survey-1' });

    ReactTestRenderer.act(() => {
      cardTouchable.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith('SurveyDetail', {
      conferenceEditionId: 'ed-1',
      surveyId: 'survey-1',
      surveyTitle: 'Overall Summit Experience',
    });
  });
});
