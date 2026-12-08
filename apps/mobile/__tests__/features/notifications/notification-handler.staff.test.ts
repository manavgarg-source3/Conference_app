import {
  getInitialNotification,
  onMessage,
  onNotificationOpenedApp,
  setBackgroundMessageHandler,
} from '@react-native-firebase/messaging';
import { NotificationHandlerService } from '../../../src/features/notifications/notification-handler.service';
import { NotificationNavigationService } from '../../../src/features/notifications/notification-navigation.service';
import { queryClient } from '../../../src/services/query-client.service';

const mockNotification = {
  data: {
    type: 'ADMIN_SCANNER',
    conferenceEditionId: 'edition-a',
  },
};

jest.mock('@react-native-firebase/messaging', () => ({
  __esModule: true,
  getMessaging: jest.fn(() => ({})),
  getInitialNotification: jest.fn(() => Promise.resolve(null)),
  onNotificationOpenedApp: jest.fn(() => jest.fn()),
  onMessage: jest.fn(() => jest.fn()),
  setBackgroundMessageHandler: jest.fn(),
}));

describe('staff notification entry points', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getInitialNotification as jest.Mock).mockResolvedValue(null);
  });

  it('routes cold-start and background taps through current deep-link authorization', async () => {
    jest.spyOn(NotificationNavigationService, 'handleNotificationNavigation').mockImplementation();
    (getInitialNotification as jest.Mock).mockResolvedValue(mockNotification);
    let openedHandler: ((message: typeof mockNotification) => void) | undefined;
    (onNotificationOpenedApp as jest.Mock).mockImplementation((_messaging, handler) => {
      openedHandler = handler;
      return jest.fn();
    });

    const cleanup = NotificationHandlerService.initializeListeners();
    await Promise.resolve();
    await Promise.resolve();
    openedHandler?.(mockNotification);

    expect(NotificationNavigationService.handleNotificationNavigation).toHaveBeenCalledTimes(2);
    expect(NotificationNavigationService.handleNotificationNavigation).toHaveBeenCalledWith({
      type: 'ADMIN_SCANNER',
      conferenceEditionId: 'edition-a',
    });
    cleanup();
    jest.restoreAllMocks();
  });

  it('registers data-only background handling and processes foreground messages without navigating', async () => {
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue();
    const navigateSpy = jest.spyOn(NotificationNavigationService, 'handleNotificationNavigation').mockImplementation();
    let foregroundHandler: ((message: typeof mockNotification) => Promise<void>) | undefined;
    (onMessage as jest.Mock).mockImplementation((_messaging, handler) => {
      foregroundHandler = handler;
      return jest.fn();
    });
    let backgroundHandler: ((message: typeof mockNotification) => Promise<void>) | undefined;
    (setBackgroundMessageHandler as jest.Mock).mockImplementation((_messaging, handler) => {
      backgroundHandler = handler;
    });

    NotificationHandlerService.registerBackgroundHandler();
    const cleanup = NotificationHandlerService.initializeListeners();
    await foregroundHandler?.(mockNotification);
    await backgroundHandler?.(mockNotification);

    expect(invalidateSpy).toHaveBeenCalled();
    expect(navigateSpy).not.toHaveBeenCalled();
    cleanup();
    jest.restoreAllMocks();
    queryClient.clear();
  });
});
