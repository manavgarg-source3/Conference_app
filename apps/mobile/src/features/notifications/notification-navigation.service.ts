import { createNavigationContainerRef } from '@react-navigation/native';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import type { RootStackParamList } from '../../types/navigation';
import type { NotificationRecord, NotificationType } from '../../types/notification';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

export interface NavigationAccessEvaluator {
  hasActiveConferenceMembership: (conferenceEditionId?: string) => boolean;
  canAccessStaffRoute: (
    conferenceEditionId: string,
    requiredPermissions: readonly string[]
  ) => boolean;
}

export interface NotificationNavigationPayload {
  type?: NotificationType | string;
  targetScreen?: string;
  conferenceEditionId?: string;
  sessionId?: string;
  sessionTitle?: string;
  announcementId?: string;
  ticketId?: string;
  ticketNumber?: string;
  surveyId?: string;
  surveyTitle?: string;
  certificateId?: string;
  [key: string]: unknown;
}

const STAFF_DEEP_LINK_ROUTES: Record<
  string,
  keyof typeof STAFF_ROUTE_REQUIRED_PERMISSIONS
> = {
  ADMIN_ATTENDANCE: 'AdminSessionAttendance',
  ADMIN_ATTENDANCE_HUB: 'AdminAttendanceHub',
  ADMIN_SCANNER: 'AdminScanner',
  ADMIN_MANUAL_CHECKIN: 'AdminManualCheckin',
  ADMIN_SESSION_ATTENDANCE: 'AdminSessionAttendance',
  STAFF_PARTICIPANTS: 'StaffParticipants',
  STAFF_SPEAKERS: 'StaffSpeakers',
  STAFF_DIRECTORY: 'StaffDirectory',
  STAFF_MEMBERS: 'StaffDirectory',
  STAFF_PROGRAMME: 'StaffProgramme',
  STAFF_PORTAL: 'AdminDashboard',
  STAFF_ANNOUNCEMENTS: 'AdminAnnouncements',
  ADMIN_ANNOUNCEMENTS: 'AdminAnnouncements',
  STAFF_NOTIFICATIONS: 'AdminNotifications',
  ADMIN_NOTIFICATIONS: 'AdminNotifications',
  AdminDashboard: 'AdminDashboard',
  AdminAttendanceHub: 'AdminAttendanceHub',
  AdminScanner: 'AdminScanner',
  AdminManualCheckin: 'AdminManualCheckin',
  AdminSessionAttendance: 'AdminSessionAttendance',
  AdminAnnouncements: 'AdminAnnouncements',
  AdminNotifications: 'AdminNotifications',
  StaffParticipants: 'StaffParticipants',
  StaffSpeakers: 'StaffSpeakers',
  StaffDirectory: 'StaffDirectory',
  StaffProgramme: 'StaffProgramme',
};

export class NotificationNavigationService {
  private static accessEvaluator: NavigationAccessEvaluator | null = null;

  static setNavigationAccessEvaluator(evaluator: NavigationAccessEvaluator | null): void {
    this.accessEvaluator = evaluator;
  }

  /**
   * Navigate to the target screen based on notification type and embedded payload,
   * validating active conference edition scope and staff permissions first.
   */
  static handleNotificationNavigation(
    payload: NotificationNavigationPayload | NotificationRecord,
    retryCount = 0
  ): void {
    if (!navigationRef.isReady()) {
      // Wait for navigation container readiness (e.g. cold start from terminated state)
      if (retryCount < 20) {
        setTimeout(() => this.handleNotificationNavigation(payload, retryCount + 1), 500);
      }
      return;
    }

    // Check if payload has data object (as from FCM remoteMessage.data or NotificationRecord)
    const rawData =
      'data' in payload && payload.data && typeof payload.data === 'object'
        ? (payload.data as Record<string, unknown>)
        : (payload as Record<string, unknown>);

    const type =
      (payload as NotificationRecord).type ||
      (payload as NotificationNavigationPayload).type ||
      (rawData.type as string | undefined);
    const targetScreen =
      (payload as NotificationNavigationPayload).targetScreen ||
      (rawData.targetScreen as string | undefined);
    const conferenceEditionId =
      (payload as NotificationRecord).conferenceEditionId ||
      (payload as NotificationNavigationPayload).conferenceEditionId ||
      (rawData.conferenceEditionId as string | undefined);

    const sessionId =
      (rawData.sessionId as string) ||
      (rawData.entityType === 'session' ? (rawData.entityId as string) : undefined) ||
      (payload as NotificationNavigationPayload).sessionId;
    const sessionTitle = (rawData.sessionTitle as string) || (payload as NotificationNavigationPayload).sessionTitle;
    const announcementId =
      (rawData.announcementId as string) || (payload as NotificationNavigationPayload).announcementId;
    const ticketId = (rawData.ticketId as string) || (payload as NotificationNavigationPayload).ticketId;
    const ticketNumber =
      (rawData.ticketNumber as string) || (payload as NotificationNavigationPayload).ticketNumber;
    const surveyId = (rawData.surveyId as string) || (payload as NotificationNavigationPayload).surveyId;
    const surveyTitle =
      (rawData.surveyTitle as string) || (payload as NotificationNavigationPayload).surveyTitle;
    const certificateId =
      (rawData.certificateId as string) ||
      (rawData.entityType === 'certificate' ? (rawData.entityId as string) : undefined) ||
      (payload as NotificationNavigationPayload).certificateId;

    const evaluator = this.accessEvaluator;

    // Cross-edition / inactive membership guard
    if (
      evaluator &&
      conferenceEditionId &&
      !evaluator.hasActiveConferenceMembership(conferenceEditionId)
    ) {
      navigationRef.navigate('Conferences');
      return;
    }

    // Staff deep-link guard
    const staffRouteKey =
      (targetScreen ? STAFF_DEEP_LINK_ROUTES[targetScreen] : undefined) ||
      (type ? STAFF_DEEP_LINK_ROUTES[String(type)] : undefined);

    if (staffRouteKey) {
      if (!conferenceEditionId || !evaluator) {
        navigationRef.navigate('Conferences');
        return;
      }
      const requiredPerms =
        staffRouteKey === 'AdminScanner' && sessionId
          ? ['attendance.session.mark']
          : STAFF_ROUTE_REQUIRED_PERMISSIONS[staffRouteKey] ?? [];
      if (!evaluator.canAccessStaffRoute(conferenceEditionId, requiredPerms)) {
        navigationRef.navigate('Notifications', { conferenceEditionId });
        return;
      }

      if (staffRouteKey === 'AdminScanner') {
        navigationRef.navigate('AdminScanner', {
          conferenceEditionId,
          sessionId,
          sessionTitle,
        });
      } else if (staffRouteKey === 'AdminManualCheckin') {
        navigationRef.navigate('AdminManualCheckin', { conferenceEditionId });
      } else if (staffRouteKey === 'AdminSessionAttendance') {
        navigationRef.navigate('AdminSessionAttendance', { conferenceEditionId });
      } else if (staffRouteKey === 'StaffParticipants') {
        navigationRef.navigate('StaffParticipants', { conferenceEditionId });
      } else if (staffRouteKey === 'StaffSpeakers') {
        navigationRef.navigate('StaffSpeakers', { conferenceEditionId });
      } else if (staffRouteKey === 'AdminAnnouncements') {
        navigationRef.navigate('AdminAnnouncements', { conferenceEditionId });
      } else if (staffRouteKey === 'AdminNotifications') {
        navigationRef.navigate('AdminNotifications', { conferenceEditionId });
      } else {
        navigationRef.navigate('Notifications', { conferenceEditionId });
      }
      return;
    }

    switch (type) {
      case 'ANNOUNCEMENT':
        if (announcementId && conferenceEditionId) {
          navigationRef.navigate('AnnouncementDetail', {
            conferenceEditionId,
            announcementId,
          });
        } else if (conferenceEditionId) {
          navigationRef.navigate('Announcements', {
            conferenceEditionId,
          });
        } else {
          navigationRef.navigate('Notifications', {});
        }
        break;

      case 'SCHEDULE_UPDATE':
      case 'SESSION_REMINDER':
        if (sessionId && conferenceEditionId) {
          navigationRef.navigate('SessionDetail', {
            conferenceEditionId,
            sessionId,
            sessionTitle,
          });
        } else if (conferenceEditionId) {
          navigationRef.navigate('Schedule', {
            conferenceEditionId,
          });
        } else {
          navigationRef.navigate('Notifications', {});
        }
        break;

      case 'SUPPORT_TICKET':
        if (ticketId && conferenceEditionId) {
          navigationRef.navigate('TicketDetail', {
            conferenceEditionId,
            ticketId,
            ticketNumber,
          });
        } else if (conferenceEditionId) {
          navigationRef.navigate('HelpdeskDashboard', {
            conferenceEditionId,
          });
        } else {
          navigationRef.navigate('Notifications', {});
        }
        break;

      case 'SURVEY_INVITE':
        if (surveyId && conferenceEditionId) {
          navigationRef.navigate('SurveyDetail', {
            conferenceEditionId,
            surveyId,
            surveyTitle,
          });
        } else if (conferenceEditionId) {
          navigationRef.navigate('Surveys', {
            conferenceEditionId,
          });
        } else {
          navigationRef.navigate('Notifications', {});
        }
        break;

      case 'CERTIFICATE':
        if (certificateId && conferenceEditionId) {
          navigationRef.navigate('CertificateDetail', {
            conferenceEditionId,
            certificateId,
          });
        } else if (conferenceEditionId) {
          navigationRef.navigate('MyCertificates', {
            conferenceEditionId,
          });
        } else {
          navigationRef.navigate('Notifications', {});
        }
        break;

      case 'TRANSPORT_ALERT':
        if (conferenceEditionId) {
          navigationRef.navigate('Venues', {
            conferenceEditionId,
          });
        } else {
          navigationRef.navigate('Notifications', {});
        }
        break;

      case 'GENERAL':
      default:
        navigationRef.navigate('Notifications', {
          conferenceEditionId,
        });
        break;
    }
  }
}
