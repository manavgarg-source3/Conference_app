import { NotificationService } from '../../../src/features/notifications/notification.service';
import { NotificationPermissionService } from '../../../src/features/notifications/notification-permission.service';
import { NotificationRegistrationService } from '../../../src/features/notifications/notification-registration.service';
import { NotificationNavigationService, navigationRef } from '../../../src/features/notifications/notification-navigation.service';
import { notificationApi } from '../../../src/api/notification.api';

describe('Notification Infrastructure Services', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('NotificationPermissionService', () => {
    it('checks notification permission', async () => {
      const status = await NotificationPermissionService.checkPermission();
      expect(['GRANTED', 'DENIED', 'PROVISIONAL', 'UNDETERMINED']).toContain(status);
    });

    it('requests notification permission', async () => {
      const status = await NotificationPermissionService.requestPermission();
      expect(['GRANTED', 'DENIED', 'PROVISIONAL', 'UNDETERMINED']).toContain(status);
    });
  });

  describe('NotificationRegistrationService', () => {
    it('retrieves FCM token and registers device with backend', async () => {
      const registerSpy = jest.spyOn(notificationApi, 'registerDevice').mockResolvedValue({
        id: 'dev-1',
        platform: 'ANDROID',
        deviceId: 'device-test-1',
        deviceName: 'Pixel 8',
        appVersion: '1.0.0',
        isActive: true,
        lastSeenAt: new Date().toISOString(),
        maskedToken: 'fcm-mock...12345',
      });

      const success = await NotificationRegistrationService.registerDeviceWithBackend('user-123');
      expect(success).toBe(true);
      expect(registerSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          token: 'mock-fcm-device-token-12345',
          appVersion: '1.0.0',
        })
      );
    });

    it('unregisters device on logout', async () => {
      const unregisterSpy = jest.spyOn(notificationApi, 'unregisterDevice').mockResolvedValue(undefined);
      await NotificationRegistrationService.unregisterOnLogout();
      expect(unregisterSpy).toHaveBeenCalled();
    });
  });

  describe('NotificationNavigationService', () => {
    it('navigates to AnnouncementDetail when announcement notification is tapped', () => {
      jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
      const navigateSpy = jest.spyOn(navigationRef, 'navigate').mockImplementation(jest.fn());

      NotificationNavigationService.handleNotificationNavigation({
        type: 'ANNOUNCEMENT',
        conferenceEditionId: 'conf-1',
        announcementId: 'ann-101',
      });

      expect(navigateSpy).toHaveBeenCalledWith('AnnouncementDetail', {
        conferenceEditionId: 'conf-1',
        announcementId: 'ann-101',
      });
    });

    it('navigates to SessionDetail when schedule update notification is tapped', () => {
      jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
      const navigateSpy = jest.spyOn(navigationRef, 'navigate').mockImplementation(jest.fn());

      NotificationNavigationService.handleNotificationNavigation({
        type: 'SCHEDULE_UPDATE',
        conferenceEditionId: 'conf-1',
        sessionId: 'sess-202',
        sessionTitle: 'Keynote Address',
      });

      expect(navigateSpy).toHaveBeenCalledWith('SessionDetail', {
        conferenceEditionId: 'conf-1',
        sessionId: 'sess-202',
        sessionTitle: 'Keynote Address',
      });
    });

    it('navigates to TicketDetail when support ticket notification is tapped', () => {
      jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
      const navigateSpy = jest.spyOn(navigationRef, 'navigate').mockImplementation(jest.fn());

      NotificationNavigationService.handleNotificationNavigation({
        type: 'SUPPORT_TICKET',
        conferenceEditionId: 'conf-1',
        ticketId: 'tkt-303',
        ticketNumber: 'TKT-1001',
      });

      expect(navigateSpy).toHaveBeenCalledWith('TicketDetail', {
        conferenceEditionId: 'conf-1',
        ticketId: 'tkt-303',
        ticketNumber: 'TKT-1001',
      });
    });

    it('navigates to SurveyDetail when survey invite notification is tapped', () => {
      jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
      const navigateSpy = jest.spyOn(navigationRef, 'navigate').mockImplementation(jest.fn());

      NotificationNavigationService.handleNotificationNavigation({
        type: 'SURVEY_INVITE',
        conferenceEditionId: 'conf-1',
        surveyId: 'surv-404',
        surveyTitle: 'Day 1 Feedback',
      });

      expect(navigateSpy).toHaveBeenCalledWith('SurveyDetail', {
        conferenceEditionId: 'conf-1',
        surveyId: 'surv-404',
        surveyTitle: 'Day 1 Feedback',
      });
    });
  });

  describe('NotificationService facade', () => {
    it('initializes push notification flow', async () => {
      jest.spyOn(NotificationPermissionService, 'checkPermission').mockResolvedValue('GRANTED');
      jest.spyOn(NotificationRegistrationService, 'registerDeviceWithBackend').mockResolvedValue(true);

      const result = await NotificationService.initialize('user-456');
      expect(result).toBe(true);
    });

    it('handles cleanup on logout', async () => {
      const logoutSpy = jest.spyOn(NotificationRegistrationService, 'unregisterOnLogout').mockResolvedValue();
      await NotificationService.cleanupOnLogout();
      expect(logoutSpy).toHaveBeenCalled();
    });
  });
});
