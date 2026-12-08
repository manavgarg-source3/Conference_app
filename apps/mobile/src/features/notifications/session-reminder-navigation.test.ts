import {
  NOTIFICATION_CHANNELS,
  getChannelIdForType,
} from './notification-channels.service';
import {
  NotificationNavigationService,
  navigationRef,
} from './notification-navigation.service';

jest.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    isReady: jest.fn(() => true),
    navigate: jest.fn(),
  }),
}));

describe('Session Reminder Notification Channels & Deep-Link Navigation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses 5-minute reminder wording on the session_reminders channel', () => {
    expect(NOTIFICATION_CHANNELS.SESSION_REMINDERS.id).toBe('session_reminders');
    expect(NOTIFICATION_CHANNELS.SESSION_REMINDERS.description).toBe(
      'Receive reminders 5 minutes before your bookmarked sessions start.'
    );
    expect(getChannelIdForType('SESSION_REMINDER')).toBe('session_reminders');
  });

  it('navigates to SessionDetail with conferenceEditionId and sessionId on SESSION_REMINDER tap', () => {
    const navigateSpy = jest.spyOn(navigationRef, 'navigate');

    NotificationNavigationService.handleNotificationNavigation({
      type: 'SESSION_REMINDER',
      conferenceEditionId: 'edition-123',
      sessionId: 'session-456',
      sessionTitle: 'AI Keynote',
    });

    expect(navigateSpy).toHaveBeenCalledWith('SessionDetail', {
      conferenceEditionId: 'edition-123',
      sessionId: 'session-456',
      sessionTitle: 'AI Keynote',
    });
  });

  it('supports entityType=session and entityId fallback payload', () => {
    const navigateSpy = jest.spyOn(navigationRef, 'navigate');

    NotificationNavigationService.handleNotificationNavigation({
      type: 'SESSION_REMINDER',
      conferenceEditionId: 'edition-123',
      data: {
        entityType: 'session',
        entityId: 'session-789',
        sessionTitle: 'Panel Discussion',
      },
    } as any);

    expect(navigateSpy).toHaveBeenCalledWith('SessionDetail', {
      conferenceEditionId: 'edition-123',
      sessionId: 'session-789',
      sessionTitle: 'Panel Discussion',
    });
  });
});
