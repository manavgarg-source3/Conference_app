import {
  Activity,
  Award,
  Bell,
  CalendarDays,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  MapPin,
  Settings2,
  ShieldCheck,
  UserCog,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type NavigationGroupKey =
  | 'Workspace'
  | 'Management'
  | 'Content'
  | 'Operations'
  | 'Engagement & Communication'
  | 'Reports & Administration';

export type NavigationChildItem = {
  label: string;
  href: string;
  requiredPermission?: string | string[];
};

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  group?: NavigationGroupKey;
  requiredPermission?: string | string[];
  children?: NavigationChildItem[];
};

export type AuthorizedNavigationGroup = {
  group: NavigationGroupKey;
  items: NavigationItem[];
};

export const navigationItems: NavigationItem[] = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard, group: 'Workspace' },
  {
    label: 'Participants',
    href: '/dashboard/participants',
    icon: Users,
    group: 'Management',
    requiredPermission: 'participant.read',
  },
  {
    label: 'Staff',
    href: '/dashboard/staff',
    icon: UserCog,
    group: 'Management',
    requiredPermission: ['staff.read', 'staff.create', 'staff.update', 'staff.permissions.manage'],
  },
  {
    label: 'Speakers',
    href: '/dashboard/speakers',
    icon: UserRound,
    group: 'Management',
    requiredPermission: ['speaker.read', 'speaker.manage'],
  },
  {
    label: 'Programme',
    href: '/dashboard/programme',
    icon: CalendarDays,
    group: 'Content',
    requiredPermission: ['programme.read', 'agenda.read', 'programme.manage'],
  },
  {
    label: 'Certificates',
    href: '/dashboard/certificates',
    icon: Award,
    group: 'Content',
    requiredPermission: [
      'certificate.template.read',
      'certificate.template.manage',
      'certificate.settings.read',
      'certificate.settings.manage',
      'certificate.issue',
      'certificate.delivery.read',
    ],
    children: [
      {
        label: 'Templates',
        href: '/dashboard/certificates',
        requiredPermission: ['certificate.template.read', 'certificate.template.manage'],
      },
      {
        label: 'Issue Certificates',
        href: '/dashboard/certificates/issue',
        requiredPermission: ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      },
      {
        label: 'Batches',
        href: '/dashboard/certificates/batches',
        requiredPermission: ['certificate.issue', 'certificate.template.read', 'certificate.template.manage'],
      },
      {
        label: 'Deliveries',
        href: '/dashboard/certificates/deliveries',
        requiredPermission: ['certificate.delivery.read', 'certificate.issue', 'certificate.template.read'],
      },
      {
        label: 'Authority Settings',
        href: '/dashboard/certificates/settings',
        requiredPermission: ['certificate.settings.read', 'certificate.settings.manage', 'certificate.template.read'],
      },
    ],
  },
  {
    label: 'Attendance',
    href: '/dashboard/attendance',
    icon: Activity,
    group: 'Operations',
    requiredPermission: [
      'attendance.event.read',
      'attendance.session.read',
      'attendance.report.read',
      'attendance.scan',
    ],
  },
  {
    label: 'Venues',
    href: '/dashboard/venues',
    icon: MapPin,
    group: 'Operations',
    requiredPermission: ['venue.read', 'building.read', 'room.read', 'facility.read'],
  },
  {
    label: 'Helpdesk',
    href: '/dashboard/helpdesk',
    icon: LifeBuoy,
    group: 'Engagement & Communication',
    requiredPermission: ['helpdesk.ticket.read', 'helpdesk.ticket.manage'],
  },
  {
    label: 'Announcements',
    href: '/dashboard/announcements',
    icon: Megaphone,
    group: 'Engagement & Communication',
    requiredPermission: ['announcement.admin.read', 'announcement.manage'],
  },
  {
    label: 'Notifications',
    href: '/dashboard/notifications',
    icon: Bell,
    group: 'Engagement & Communication',
    requiredPermission: ['notification.campaign.read', 'notification.campaign.manage'],
  },
  {
    label: 'Reports',
    href: '/dashboard/reports',
    icon: ShieldCheck,
    group: 'Reports & Administration',
    requiredPermission: 'report.read',
  },
  {
    label: 'Settings',
    href: '/dashboard/settings',
    icon: Settings2,
    group: 'Reports & Administration',
    requiredPermission: ['settings.manage', 'role.read', 'role.manage', 'audit.read'],
    children: [
      {
        label: 'General',
        href: '/dashboard/settings',
        requiredPermission: ['settings.manage', 'role.read', 'role.manage', 'audit.read'],
      },
      {
        label: 'Users & Access',
        href: '/dashboard/settings/access',
        requiredPermission: ['role.read', 'role.manage'],
      },
    ],
  },
];

export function hasRequiredPermission(
  requiredPermission: string | string[] | undefined,
  permissions: Set<string>,
): boolean {
  if (!requiredPermission) return true;
  if (Array.isArray(requiredPermission)) {
    return requiredPermission.some((perm) => permissions.has(perm));
  }
  return permissions.has(requiredPermission);
}

export function getAuthorizedNavigationItems(
  items: NavigationItem[],
  permissions: Set<string>,
): NavigationItem[] {
  return items
    .filter((item) => hasRequiredPermission(item.requiredPermission, permissions))
    .map((item) => {
      if (!item.children) return item;
      const authorizedChildren = item.children.filter((child) =>
        hasRequiredPermission(child.requiredPermission, permissions),
      );
      return { ...item, children: authorizedChildren };
    });
}

const GROUP_ORDER: readonly NavigationGroupKey[] = [
  'Workspace',
  'Management',
  'Content',
  'Operations',
  'Engagement & Communication',
  'Reports & Administration',
];

export function getAuthorizedNavigationGroups(
  items: NavigationItem[],
  permissions: Set<string>,
): AuthorizedNavigationGroup[] {
  const authorized = getAuthorizedNavigationItems(items, permissions);
  return GROUP_ORDER.map((group) => ({
    group,
    items: authorized.filter((item) => (item.group ?? 'Workspace') === group),
  })).filter((section) => section.items.length > 0);
}
