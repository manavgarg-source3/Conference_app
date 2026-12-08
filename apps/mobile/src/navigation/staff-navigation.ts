import type { RootStackParamList } from '../types/navigation';

export type StaffNavCategory = 'Management' | 'Operations';

export type StaffNavRouteName = Extract<
  keyof RootStackParamList,
  | 'AdminDashboard'
  | 'AdminScanner'
  | 'AdminManualCheckin'
  | 'AdminSessionAttendance'
  | 'AdminSessionAttendanceDetail'
  | 'AdminAttendanceHub'
  | 'AdminParticipantAttendanceHistory'
  | 'StaffParticipants'
  | 'StaffParticipantDetail'
  | 'StaffParticipantForm'
  | 'StaffSpeakers'
  | 'StaffSpeakerDetail'
  | 'StaffSpeakerForm'
  | 'StaffDirectory'
  | 'StaffDetail'
  | 'StaffForm'
  | 'StaffPermissionsPortal'
  | 'StaffProgramme'
  | 'StaffProgrammeSessionDetail'
  | 'StaffProgrammeSessionForm'
  | 'StaffProgrammeSpeakerAssign'
  | 'AdminAnnouncements'
  | 'AdminAnnouncementDetail'
  | 'AdminAnnouncementForm'
  | 'AdminNotifications'
  | 'AdminNotificationDetail'
  | 'AdminNotificationForm'
  | 'AdminNotificationTemplates'
>;

export interface StaffNavigationModule {
  id: string;
  category: StaffNavCategory;
  title: string;
  description: string;
  routeName: Extract<
    StaffNavRouteName,
    | 'StaffDirectory'
    | 'StaffProgramme'
    | 'StaffParticipants'
    | 'StaffSpeakers'
    | 'AdminScanner'
    | 'AdminManualCheckin'
    | 'AdminSessionAttendance'
    | 'AdminAttendanceHub'
    | 'AdminAnnouncements'
    | 'AdminNotifications'
  >;
  requiredPermissions: readonly string[];
  badgeLabel?: string;
}

export interface StaffNavigationGroup {
  category: StaffNavCategory;
  items: StaffNavigationModule[];
}

/**
 * Single source of truth mapping staff mobile routes to backend PERMISSION_REGISTRY keys.
 * Only routes with real implemented screens in RootNavigator are registered here.
 */
export const STAFF_ROUTE_REQUIRED_PERMISSIONS: Record<StaffNavRouteName, readonly string[]> = {
  AdminDashboard: [],
  StaffParticipants: ['participant.read'],
  StaffParticipantDetail: ['participant.read'],
  StaffParticipantForm: ['participant.create', 'participant.update'],
  StaffSpeakers: ['speaker.read', 'speaker.manage'],
  StaffSpeakerDetail: ['speaker.read', 'speaker.manage'],
  StaffSpeakerForm: ['speaker.create', 'speaker.update', 'speaker.manage'],
  StaffDirectory: ['staff.read'],
  StaffDetail: ['staff.read'],
  StaffForm: ['staff.create', 'staff.update'],
  StaffPermissionsPortal: ['staff.read', 'staff.permissions.manage', 'role.manage'],
  StaffProgramme: ['programme.read', 'programme.manage', 'agenda.read'],
  StaffProgrammeSessionDetail: ['programme.read', 'programme.manage', 'agenda.read'],
  StaffProgrammeSessionForm: ['programme.session.create', 'programme.session.update', 'programme.manage'],
  StaffProgrammeSpeakerAssign: ['programme.speaker.assign', 'programme.manage'],
  AdminScanner: ['attendance.scan'],
  AdminManualCheckin: ['attendance.event.checkin'],
  AdminSessionAttendance: ['attendance.session.read'],
  AdminSessionAttendanceDetail: ['attendance.session.read'],
  AdminAttendanceHub: ['attendance.report.read', 'attendance.event.read'],
  AdminParticipantAttendanceHistory: ['attendance.event.read'],
  AdminAnnouncements: ['announcement.admin.read', 'announcement.manage'],
  AdminAnnouncementDetail: ['announcement.admin.read', 'announcement.manage'],
  AdminAnnouncementForm: ['announcement.create', 'announcement.update', 'announcement.manage'],
  AdminNotifications: ['notification.campaign.read', 'notification.campaign.manage'],
  AdminNotificationDetail: ['notification.campaign.read', 'notification.campaign.manage'],
  AdminNotificationForm: ['notification.campaign.create', 'notification.campaign.manage'],
  AdminNotificationTemplates: [
    'notification.campaign.read',
    'notification.template.manage',
    'notification.campaign.manage',
  ],
};

export const STAFF_NAVIGATION_MODULES: readonly StaffNavigationModule[] = [
  {
    id: 'staff-announcements',
    category: 'Operations',
    title: 'Announcements',
    description: 'Draft, target, schedule & publish notices',
    routeName: 'AdminAnnouncements',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncements,
  },
  {
    id: 'staff-notifications',
    category: 'Operations',
    title: 'Notifications',
    description: 'Campaigns, push delivery telemetry & templates',
    routeName: 'AdminNotifications',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminNotifications,
  },
  {
    id: 'staff-programme',
    category: 'Management',
    title: 'Programme & Schedule',
    description: 'Sessions, agenda timeline, tracks & publishing',
    routeName: 'StaffProgramme',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffProgramme,
  },
  {
    id: 'staff-members',
    category: 'Management',
    title: 'Staff Members',
    description: 'Manage staff profiles, tiers & permissions',
    routeName: 'StaffDirectory',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffDirectory,
  },
  {
    id: 'staff-speakers',
    category: 'Management',
    title: 'Speakers',
    description: 'Browse speakers, profiles, invitations & status',
    routeName: 'StaffSpeakers',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffSpeakers,
  },
  {
    id: 'staff-participants',
    category: 'Management',
    title: 'Participants',
    description: 'Browse attendee directory & registration details',
    routeName: 'StaffParticipants',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffParticipants,
  },
  {
    id: 'admin-attendance-hub',
    category: 'Operations',
    title: 'Attendance & Reports',
    description: 'Overview, event logs, corrections & reports',
    routeName: 'AdminAttendanceHub',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAttendanceHub,
  },
  {
    id: 'admin-scanner',
    category: 'Operations',
    title: 'QR Check-in Scanner',
    description: 'Scan attendee QR codes for fast check-in',
    routeName: 'AdminScanner',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminScanner,
  },
  {
    id: 'admin-manual-checkin',
    category: 'Operations',
    title: 'Manual Check-In',
    description: 'Check in participants by Registration ID',
    routeName: 'AdminManualCheckin',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminManualCheckin,
  },
  {
    id: 'admin-session-attendance',
    category: 'Operations',
    title: 'Session Attendance',
    description: 'View and mark per-session attendance logs',
    routeName: 'AdminSessionAttendance',
    requiredPermissions: STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminSessionAttendance,
  },
];

const CATEGORY_ORDER: readonly StaffNavCategory[] = ['Management', 'Operations'];

/**
 * Returns categorized navigation groups containing only authorized modules.
 * Categories with zero authorized items are automatically omitted.
 */
export function getAuthorizedStaffNavigationGroups(
  hasAnyPermission: (permissionCodes: readonly string[]) => boolean
): StaffNavigationGroup[] {
  const groups: StaffNavigationGroup[] = [];

  for (const category of CATEGORY_ORDER) {
    const items = STAFF_NAVIGATION_MODULES.filter(
      (item) =>
        item.category === category &&
        (item.requiredPermissions.length === 0 || hasAnyPermission(item.requiredPermissions))
    );

    if (items.length > 0) {
      groups.push({ category, items });
    }
  }

  return groups;
}
