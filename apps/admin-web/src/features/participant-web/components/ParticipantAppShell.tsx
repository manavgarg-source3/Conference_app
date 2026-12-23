'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Home,
  Lock,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Shield,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import {
  isStaffPortalEligible,
  useParticipantSession,
} from '../providers/participant-session-provider';
import { useParticipantHubCounts } from '../api/participant-hub';
import { getParticipantInitials } from './DashboardCards';
import { ParticipantLoadingScreen } from './ParticipantPrimitives';

export type ParticipantNavTab = 'home' | 'people' | 'agenda' | 'menu';

type MenuSheetItem = {
  id: string;
  title: string;
  subtitle: string;
  icon: ReactNode;
  badge?: number | null;
  onSelect: () => void;
};

export function ParticipantAppShell({
  children,
  activeTab: activeTabOverride,
}: {
  children: ReactNode;
  activeTab?: ParticipantNavTab;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user, activeMembership, activeConference, logout } = useParticipantSession();
  const [menuOpen, setMenuOpen] = useState(false);

  const { announcementUnreadCount, notificationUnreadCount } = useParticipantHubCounts(
    activeConference?.id,
  );

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/app/login');
      return;
    }
    if (status === 'authenticated' && !activeMembership) {
      router.replace('/app/conferences');
    }
  }, [status, activeMembership, router]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  if (status === 'unknown' || status === 'unauthenticated' || !activeMembership || !activeConference) {
    return <ParticipantLoadingScreen message="Restoring session..." />;
  }

  const derivedTab: ParticipantNavTab =
    activeTabOverride ??
    (menuOpen
      ? 'menu'
      : pathname?.startsWith('/app/people')
        ? 'people'
        : pathname?.startsWith('/app/schedule')
          ? 'agenda'
          : 'home');

  const totalUnread = announcementUnreadCount + notificationUnreadCount;
  const userInitials = getParticipantInitials(user?.name);
  const editionLogoChar = activeConference.editionCode.charAt(0).toUpperCase() || 'C';
  const canOpenStaffPortal = isStaffPortalEligible(activeMembership);

  const handleSignOut = async () => {
    setMenuOpen(false);
    await logout();
    router.replace('/app/login');
  };

  const menuItems: MenuSheetItem[] = [
    ...(canOpenStaffPortal
      ? [
          {
            id: 'staff-portal',
            title: 'Switch to Staff Portal',
            subtitle: 'Open conference staff & check-in tools',
            icon: <Shield className="h-4 w-4" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />,
            onSelect: () => router.push('/dashboard'),
          },
        ]
      : []),
    {
      id: 'switch',
      title: 'Switch Conference',
      subtitle: 'Browse other registered conference editions',
      icon: <ArrowLeftRight className="h-4 w-4" style={{ color: 'var(--p-primary)' }} aria-hidden="true" />,
      onSelect: () => router.push('/app/conferences'),
    },
    {
      id: 'notifications',
      title: 'Notification Centre',
      subtitle: 'Push alerts and broadcast messages',
      icon: <Bell className="h-4 w-4" style={{ color: '#0284c7' }} aria-hidden="true" />,
      badge: notificationUnreadCount > 0 ? notificationUnreadCount : null,
      onSelect: () => router.push('/app/notifications'),
    },
    {
      id: 'map-full',
      title: 'Interactive Campus Map',
      subtitle: 'View live campus map with room search & routing',
      icon: <MapIcon className="h-4 w-4" style={{ color: '#2563eb' }} aria-hidden="true" />,
      onSelect: () => router.push('/app/venues'),
    },
    {
      id: 'my-conferences',
      title: 'My Conference History',
      subtitle: 'View past and upcoming conferences',
      icon: <ClipboardList className="h-4 w-4" style={{ color: '#475569' }} aria-hidden="true" />,
      onSelect: () => router.push('/app/conferences'),
    },
    {
      id: 'preferences',
      title: 'Preferences & Notifications',
      subtitle: 'Theme, email and push preferences',
      icon: <SlidersHorizontal className="h-4 w-4" style={{ color: '#475569' }} aria-hidden="true" />,
      onSelect: () => router.push('/app/profile/preferences'),
    },
    {
      id: 'security',
      title: 'Account Security & Passwords',
      subtitle: 'Change password and review active devices',
      icon: <Lock className="h-4 w-4" style={{ color: '#475569' }} aria-hidden="true" />,
      onSelect: () => router.push('/app/profile/security'),
    },
  ];

  const navItems: Array<{
    id: ParticipantNavTab;
    label: string;
    href?: string;
    icon: (active: boolean) => ReactNode;
    badge?: number;
  }> = [
    {
      id: 'home',
      label: 'Home',
      href: '/app',
      icon: (active) => <Home className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />,
    },
    {
      id: 'people',
      label: 'People',
      href: '/app/people',
      icon: (active) => <Users className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />,
    },
    {
      id: 'agenda',
      label: 'Agenda',
      href: '/app/schedule',
      icon: (active) => (
        <CalendarDays className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
      ),
    },
    {
      id: 'menu',
      label: 'Menu',
      icon: (active) => <Menu className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />,
      badge: notificationUnreadCount > 0 ? notificationUnreadCount : undefined,
    },
  ];

  return (
    <div className="flex min-h-[100dvh] flex-col">
      {/* Compact Top Header (Mobile + Adapted Desktop Nav) */}
      <header
        className="sticky top-0 z-20 border-b"
        style={{ backgroundColor: 'var(--p-surface)', borderColor: 'var(--p-border)' }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Conference Selector Pill (left) */}
          <button
            type="button"
            onClick={() => router.push('/app/conferences')}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1 text-left md:max-w-[210px] lg:max-w-[280px]"
            aria-label={`Selected conference ${activeConference.editionCode}, switch conference`}
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[17px] font-extrabold text-white shadow-sm"
              style={{ backgroundColor: 'var(--p-primary)' }}
            >
              {editionLogoChar}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span
                  className="whitespace-nowrap text-sm font-bold leading-tight"
                  style={{ color: 'var(--p-text-primary)' }}
                >
                  {activeConference.editionCode}
                </span>
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--p-text-secondary)' }}
                  aria-hidden="true"
                />
              </div>
              <p
                className="truncate text-xs"
                style={{ color: 'var(--p-text-secondary)' }}
              >
                {activeConference.name}
              </p>
            </div>
          </button>

          {/* Desktop / Tablet Navigation (hidden below md) */}
          <nav
            aria-label="Primary participant navigation"
            className="hidden items-center gap-0.5 md:flex lg:gap-1"
          >
            {navItems.map((tab) => {
              const active = derivedTab === tab.id;
              if (tab.href) {
                return (
                  <Link
                    key={tab.id}
                    href={tab.href}
                    className="relative inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2 text-sm font-semibold transition-colors lg:gap-2 lg:px-3.5"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--p-primary-light)',
                            color: 'var(--p-primary)',
                          }
                        : { color: 'var(--p-text-secondary)' }
                    }
                  >
                    {tab.icon(active)}
                    <span>{tab.label}</span>
                  </Link>
                );
              }
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-label={tab.label}
                  onClick={() => setMenuOpen(true)}
                  className="relative inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-semibold transition-colors lg:gap-2 lg:px-3.5"
                  style={
                    menuOpen
                      ? {
                          backgroundColor: 'var(--p-primary-light)',
                          color: 'var(--p-primary)',
                        }
                      : { color: 'var(--p-text-secondary)' }
                  }
                >
                  {tab.icon(menuOpen)}
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none text-white"
                      style={{ backgroundColor: 'var(--p-error)' }}
                    >
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Action Icons (Notification Bell, Helpdesk, Avatar) */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => router.push('/app/notifications')}
              aria-label={`Notifications, ${totalUnread} unread`}
              className="relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[var(--p-surface-subtle)]"
              style={{ color: 'var(--p-text-primary)' }}
            >
              <Bell className="h-[19px] w-[19px]" aria-hidden="true" />
              {totalUnread > 0 && (
                <span
                  className="absolute right-1 top-1 flex min-w-[16px] items-center justify-center rounded-full px-1 py-0.5 text-[9px] font-bold leading-none text-white"
                  style={{ backgroundColor: 'var(--p-error)' }}
                >
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => router.push('/app/helpdesk')}
              aria-label="Helpdesk and Support"
              className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[var(--p-surface-subtle)]"
              style={{ color: 'var(--p-text-primary)' }}
            >
              <MessageSquare className="h-[19px] w-[19px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => router.push('/app/profile')}
              aria-label="My Profile"
              className="flex h-10 w-10 items-center justify-center rounded-full"
            >
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-extrabold"
                style={{
                  backgroundColor: 'var(--p-primary-light)',
                  color: 'var(--p-primary)',
                }}
              >
                {userInitials}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area with proper bottom padding on mobile so nothing hides behind bottom bar */}
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 overflow-x-clip px-4 pb-24 pt-4 sm:px-6 md:pb-10 md:pt-6">
        {children}
      </main>

      {/* Fixed Mobile Bottom Navigation Bar (< 768px only) */}
      <nav
        aria-label="Bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t md:hidden"
        style={{
          backgroundColor: 'var(--p-surface)',
          borderColor: 'var(--p-border)',
          boxShadow: '0 -2px 10px rgba(15, 23, 42, 0.05)',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        }}
      >
        <div className="grid grid-cols-4">
          {navItems.map((tab) => {
            const active = derivedTab === tab.id;
            const content = (
              <>
                <span
                  className="relative flex h-8 w-12 items-center justify-center rounded-2xl transition-colors"
                  style={active ? { backgroundColor: 'var(--p-primary-light)' } : undefined}
                >
                  {tab.icon(active)}
                  {tab.badge && (
                    <span
                      className="absolute -right-0.5 top-0 flex min-w-[16px] items-center justify-center rounded-full px-1 py-0.5 text-[9px] font-bold leading-none text-white"
                      style={{ backgroundColor: 'var(--p-error)' }}
                    >
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </span>
                <span className={`mt-0.5 text-[11px] ${active ? 'font-bold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </>
            );

            if (tab.href) {
              return (
                <Link
                  key={tab.id}
                  href={tab.href}
                  className="flex min-h-[58px] flex-col items-center justify-center py-1.5"
                  style={{ color: active ? 'var(--p-primary)' : 'var(--p-text-secondary)' }}
                >
                  {content}
                </Link>
              );
            }

            return (
              <button
                key={tab.id}
                type="button"
                aria-label={tab.label}
                onClick={() => setMenuOpen(true)}
                className="flex min-h-[58px] flex-col items-center justify-center py-1.5"
                style={{ color: active ? 'var(--p-primary)' : 'var(--p-text-secondary)' }}
              >
                {content}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Dashboard Menu Sheet (Mobile Bottom Sheet / Desktop Centered Modal) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Conference Menu"
        >
          <div
            className="fixed inset-0 bg-slate-950/45"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />

          <div
            className="relative z-10 flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[20px] md:max-w-[440px] md:rounded-[18px]"
            style={{
              backgroundColor: 'var(--p-surface)',
              paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            }}
          >
            {/* Mobile drag handle */}
            <div className="flex justify-center pt-2.5 md:hidden">
              <div
                className="h-1 w-10 rounded-full"
                style={{ backgroundColor: 'var(--p-border)' }}
              />
            </div>

            {/* User Header */}
            <div className="flex items-center gap-3 px-5 py-4">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-extrabold"
                style={{
                  backgroundColor: 'var(--p-primary-light)',
                  color: 'var(--p-primary)',
                }}
              >
                {userInitials}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="truncate text-sm font-bold"
                  style={{ color: 'var(--p-text-primary)' }}
                >
                  {user?.name ?? 'Participant'}
                </p>
                <p className="truncate text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                  Reg: {activeMembership.registrationId || 'Pending'} &bull;{' '}
                  {activeConference.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  color: 'var(--p-text-secondary)',
                }}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="border-t" style={{ borderColor: 'var(--p-border)' }} />

            <div className="overflow-y-auto px-3 py-2">
              {menuItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    item.onSelect();
                  }}
                  className="flex min-h-[54px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--p-surface-subtle)]"
                >
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                    style={{ backgroundColor: 'var(--p-surface-subtle)' }}
                  >
                    {item.icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className="truncate text-sm font-semibold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      {item.title}
                    </p>
                    <p className="truncate text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      {item.subtitle}
                    </p>
                  </div>
                  {item.badge !== undefined && item.badge !== null && (
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-bold text-white"
                      style={{ backgroundColor: 'var(--p-error)' }}
                    >
                      {item.badge}
                    </span>
                  )}
                  <ChevronRight
                    className="h-4 w-4 shrink-0"
                    style={{ color: 'var(--p-text-muted)' }}
                    aria-hidden="true"
                  />
                </button>
              ))}

              <div className="my-2 border-t" style={{ borderColor: 'var(--p-border)' }} />

              <button
                type="button"
                onClick={handleSignOut}
                className="mb-2 flex min-h-[50px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--p-error-light)]"
              >
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
                  style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error)' }}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="text-sm font-semibold" style={{ color: 'var(--p-error)' }}>
                  Sign Out
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
