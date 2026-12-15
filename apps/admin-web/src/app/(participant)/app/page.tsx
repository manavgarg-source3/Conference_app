'use client';

import { useRouter } from 'next/navigation';
import {
  Award,
  CalendarDays,
  ClipboardList,
  LifeBuoy,
  MapPin,
  Megaphone,
  QrCode,
  UserCog,
  Users,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import {
  ConferenceHeroCard,
  ModuleGrid,
  ParticipantIdentityCard,
  QuickPassBanner,
  type HubModuleItem,
} from '@/features/participant-web/components/DashboardCards';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';
import { useParticipantHubCounts } from '@/features/participant-web/api/participant-hub';

export default function ParticipantConferenceHubPage() {
  const router = useRouter();
  const { user, activeMembership, activeConference } = useParticipantSession();
  const { announcementUnreadCount } = useParticipantHubCounts(activeConference?.id);

  if (!activeMembership || !activeConference) {
    return <ParticipantAppShell activeTab="home">{null}</ParticipantAppShell>;
  }

  const roleName =
    activeMembership.roles?.[0]?.name || activeMembership.membershipType || 'Participant';

  const gridModules: HubModuleItem[] = [
    {
      id: 'schedule',
      title: 'Programme & Schedule',
      icon: <CalendarDays className="h-6 w-6" style={{ color: '#4f46e5' }} aria-hidden="true" />,
      iconTintBg: '#eef2ff',
      badge: null,
      onPress: () => router.push('/app/schedule'),
      accessibilityLabel: 'Programme and Schedule',
    },
    {
      id: 'announcements',
      title: 'Announcements',
      icon: <Megaphone className="h-6 w-6" style={{ color: '#0284c7' }} aria-hidden="true" />,
      iconTintBg: '#e0f2fe',
      badge: announcementUnreadCount > 0 ? `${announcementUnreadCount} new` : null,
      badgeVariant: 'primary',
      onPress: () => router.push('/app/announcements'),
      accessibilityLabel: `Announcements, ${announcementUnreadCount} unread`,
    },
    {
      id: 'attendance',
      title: 'Attendance & Digital Pass',
      icon: <QrCode className="h-6 w-6" style={{ color: '#059669' }} aria-hidden="true" />,
      iconTintBg: '#ecfdf5',
      badge: null,
      onPress: () => router.push('/app/attendance'),
      accessibilityLabel: 'Attendance and Digital QR Pass',
    },
    {
      id: 'venues',
      title: 'Venue Map',
      icon: <MapPin className="h-6 w-6" style={{ color: '#2563eb' }} aria-hidden="true" />,
      iconTintBg: '#eff6ff',
      badge: null,
      onPress: () => router.push('/app/venues'),
      accessibilityLabel: 'Venue Map and Campus Buildings',
    },
    {
      id: 'surveys',
      title: 'Feedback & Surveys',
      icon: <ClipboardList className="h-6 w-6" style={{ color: '#7c3aed' }} aria-hidden="true" />,
      iconTintBg: '#f5f3ff',
      badge: null,
      onPress: () => router.push('/app/surveys'),
      accessibilityLabel: 'Feedback and Surveys',
    },
    {
      id: 'people',
      title: 'Speakers & People',
      icon: <Users className="h-6 w-6" style={{ color: '#0891b2' }} aria-hidden="true" />,
      iconTintBg: '#ecfeff',
      badge: null,
      onPress: () => router.push('/app/people'),
      accessibilityLabel: 'Speakers and Conference Directory',
    },
    {
      id: 'certificates',
      title: 'My Certificates',
      icon: <Award className="h-6 w-6" style={{ color: '#4f46e5' }} aria-hidden="true" />,
      iconTintBg: '#eef2ff',
      badge: null,
      onPress: () => router.push('/app/certificates'),
      accessibilityLabel: 'My Certificates and Credentials',
    },
    {
      id: 'helpdesk',
      title: 'Help & Support',
      icon: <LifeBuoy className="h-6 w-6" style={{ color: '#e11d48' }} aria-hidden="true" />,
      iconTintBg: '#ffe4e6',
      badge: null,
      onPress: () => router.push('/app/helpdesk'),
      accessibilityLabel: 'Helpdesk and Support',
    },
    {
      id: 'profile',
      title: 'Profile & Settings',
      icon: <UserCog className="h-6 w-6" style={{ color: '#475569' }} aria-hidden="true" />,
      iconTintBg: '#f1f5f9',
      badge: null,
      onPress: () => router.push('/app/profile'),
      accessibilityLabel: 'Profile and Settings',
    },
  ];

  return (
    <ParticipantAppShell activeTab="home">
      <div className="grid min-w-0 gap-4 lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        {/* Left Column on Desktop / Top Stack on Mobile */}
        <div className="min-w-0 space-y-3">
          <ConferenceHeroCard
            name={activeConference.name}
            editionCode={activeConference.editionCode}
            startDate={activeConference.startDate}
            endDate={activeConference.endDate}
            status={activeConference.status}
            onPress={() => router.push('/app/conferences')}
          />

          <ParticipantIdentityCard
            name={user?.name ?? 'Conference Participant'}
            registrationId={activeMembership.registrationId ?? 'Pending'}
            roleName={roleName}
            onPressBadge={() => router.push('/app/attendance')}
          />

          <QuickPassBanner onPress={() => router.push('/app/attendance')} />
        </div>

        {/* Right Column on Desktop / Module Grid on Mobile */}
        <div className="min-w-0">
          <ModuleGrid items={gridModules} />
        </div>
      </div>
    </ParticipantAppShell>
  );
}
