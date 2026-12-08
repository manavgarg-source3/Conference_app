export type RealtimeModule =
  | 'transport'
  | 'attendance'
  | 'volunteers'
  | 'notifications'
  | 'helpdesk'
  | 'programme'
  | 'certificates';

export interface ConferenceRealtimeEvent<T = Record<string, unknown>> {
  eventId: string;
  conferenceEditionId: string;
  module: RealtimeModule;
  eventType: string;
  entityId?: string;
  occurredAt: string;
  payload?: T;
}

export const MODULE_PERMISSIONS: Record<RealtimeModule, string[]> = {
  transport: [
    'transport.read',
    'transport.request.manage',
    'transport.trip.manage',
    'transport.operations.manage',
    'transport.route.manage',
    'transport.vehicle.read',
    'transport.vehicle.manage',
    'transport.driver.read',
    'transport.driver.manage',
    'transport.allocation.manage',
    'transport.report.read',
  ],
  attendance: [
    'attendance.event.read',
    'attendance.report.read',
    'attendance.manage',
    'attendance.event.checkin',
    'attendance.event.checkout',
    'attendance.scan',
    'attendance.correct',
    'attendance.session.read',
    'attendance.session.mark',
  ],
  volunteers: [
    'volunteer.read',
    'volunteer.manage',
    'volunteer.team.manage',
    'volunteer.duty.manage',
    'volunteer.shift.manage',
    'volunteer.assignment.manage',
    'volunteer.attendance.manage',
    'volunteer.report.read',
    'volunteer.schedule.read',
    'volunteer.task.read',
  ],
  notifications: [
    'notification.campaign.read',
    'notification.campaign.manage',
    'notification.campaign.create',
    'notification.campaign.send',
    'notification.campaign.schedule',
    'notification.campaign.cancel',
    'notification.analytics.read',
  ],
  helpdesk: [
    'helpdesk.ticket.read',
    'helpdesk.ticket.manage',
    'conference.manage',
    'settings.manage',
    'volunteer.manage',
  ],
  programme: [
    'programme.read',
    'programme.manage',
    'agenda.read',
  ],
  certificates: [
    'certificate.template.read',
    'certificate.template.manage',
    'certificate.issue',
    'certificate.reissue',
  ],
};
