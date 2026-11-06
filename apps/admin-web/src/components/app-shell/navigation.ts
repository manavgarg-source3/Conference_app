import {
  Activity, BusFront, CalendarDays, LayoutDashboard, Megaphone, MapPin,
  Settings2, ShieldCheck, UserRound, Users, UserRoundCog, type LucideIcon,
} from 'lucide-react';

export type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  requiredPermission?: string | string[];
};

export const navigationItems: NavigationItem[] = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Participants', href: '/dashboard/participants', icon: Users, requiredPermission: 'participant.read' },
  { label: 'Speakers', href: '/dashboard/speakers', icon: UserRound, requiredPermission: 'speaker.read' },
  { label: 'Programme', href: '/dashboard/programme', icon: CalendarDays, requiredPermission: ['programme.read', 'agenda.read', 'programme.manage'] },
  { label: 'Announcements', href: '/dashboard/announcements', icon: Megaphone, requiredPermission: ['announcement.admin.read', 'announcement.manage'] },
  { label: 'Attendance', href: '/dashboard/attendance', icon: Activity, requiredPermission: ['attendance.event.read', 'attendance.session.read', 'attendance.report.read'] },
  { label: 'Transport', href: '/dashboard/transport', icon: BusFront, requiredPermission: 'transport.read' },
  { label: 'Venues', href: '/dashboard/venues', icon: MapPin, requiredPermission: ['venue.read', 'building.read', 'room.read', 'facility.read'] },
  { label: 'Volunteers', href: '/dashboard/volunteers', icon: UserRoundCog, requiredPermission: ['volunteer.read', 'volunteer.manage', 'volunteer.team.manage', 'volunteer.duty.manage', 'volunteer.shift.manage', 'volunteer.schedule.read', 'volunteer.task.read'] },
  { label: 'Reports', href: '/dashboard/reports', icon: ShieldCheck, requiredPermission: 'report.read' },
  { label: 'Settings', href: '/dashboard/settings', icon: Settings2, requiredPermission: ['settings.manage', 'role.manage', 'audit.read'] },
];

export function getAuthorizedNavigationItems(
  items: NavigationItem[],
  permissions: Set<string>,
): NavigationItem[] {
  return items.filter((item) => {
    if (!item.requiredPermission) return true;
    if (Array.isArray(item.requiredPermission)) {
      return item.requiredPermission.some((perm) => permissions.has(perm));
    }
    return permissions.has(item.requiredPermission);
  });
}
