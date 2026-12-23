import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeftRight,
  Bell,
  ClipboardList,
  Lock,
  Map as MapIcon,
  Shield,
  SlidersHorizontal,
} from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useAuth, isMembershipStaffEligible } from '../../features/auth/AuthContext';
import { useUnreadCount } from '../../features/announcements/hooks/useUnreadCount';
import { useUnreadNotificationCount } from '../../features/notifications/hooks/useNotifications';
import {
  Button,
  Header,
  DashboardTopHeader,
  ConferenceHeroCard,
  ParticipantIdentityCard,
  QuickPassBanner,
  ModuleGrid,
  FixedBottomNavBar,
  DashboardMenuModal,
  type ModuleGridTileItem,
  type BottomNavTabId,
  type DashboardMenuItem,
  InfoDeskIcon,
  FeedIcon,
  VenueMapIcon,
  ScheduleIcon,
  DigitalBadgeIcon,
  CertificateIcon,
  SurveyIcon,
  PeopleIcon,
  ProfileIcon,
} from '../../components';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import type { RootStackParamList } from '../../types/navigation';

interface ConferenceDashboardScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'ConferenceDashboard'>;
  route: RouteProp<RootStackParamList, 'ConferenceDashboard'>;
}

export const ConferenceDashboardScreen: React.FC<ConferenceDashboardScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { membershipId, conferenceEditionId } = route.params;
  const {
    user,
    memberships,
    effectivePermissions,
    isStaffActive,
    setInterfaceMode,
    logout,
    refreshCurrentUser,
  } = useAuth();
  const { unreadCount: announcementUnreadCount, refetch: refetchAnnouncements } = useUnreadCount(conferenceEditionId);
  const { data: notificationStats, refetch: refetchNotifications } = useUnreadNotificationCount(conferenceEditionId);
  const notificationUnreadCount = notificationStats?.unreadCount ?? 0;

  const [activeTab, setActiveTab] = useState<BottomNavTabId>('home');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const membership = memberships.find((m) => m.id === membershipId);

  if (!membership) {
    return (
      <SafeAreaView style={styles.container}>
        <Header
          title="Conference"
          onBack={() => navigation.navigate('Conferences')}
        />
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>Conference Not Found</Text>
          <Text style={styles.errorSubtitle}>
            This conference edition is no longer associated with your active memberships.
          </Text>
          <Button
            title="Return to Conferences"
            onPress={() => navigation.navigate('Conferences')}
            style={styles.returnButton}
          />
        </View>
      </SafeAreaView>
    );
  }

  const { conference, registrationId, roles } = membership;
  const roleName = roles?.[0]?.name || membership.membershipType || 'Participant';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.allSettled([
        refreshCurrentUser(),
        refetchAnnouncements(),
        refetchNotifications(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'MG';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const participantInitials = getInitials(user?.name);

  // 3-Column Module Grid Items with tinted background containers (Zepto/Swiggy category pattern)
  const gridModules: ModuleGridTileItem[] = [
    {
      id: 'schedule',
      title: 'Programme & Schedule',
      icon: <ScheduleIcon color={colors.primary} size={28} />,
      iconTintBg: '#eef2ff',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('Schedule', { conferenceEditionId }),
      accessibilityLabel: 'Programme and Schedule',
    },
    {
      id: 'announcements',
      title: 'Announcements',
      icon: <FeedIcon color="#0284c7" size={28} />,
      iconTintBg: '#e0f2fe',
      badge: announcementUnreadCount > 0 ? `${announcementUnreadCount} new` : null,
      badgeVariant: 'primary',
      enabled: true,
      onPress: () => navigation.navigate('Announcements', { conferenceEditionId }),
      accessibilityLabel: `Announcements, ${announcementUnreadCount} unread`,
    },
    {
      id: 'attendance',
      title: 'Attendance & Digital Pass',
      icon: <DigitalBadgeIcon color="#059669" size={28} />,
      iconTintBg: '#ecfdf5',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('Attendance', { conferenceEditionId }),
      accessibilityLabel: 'Attendance and Digital QR Pass',
    },
    {
      id: 'venues',
      title: 'Venue Map',
      icon: <VenueMapIcon color="#2563eb" size={28} />,
      iconTintBg: '#eff6ff',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('Venues', { conferenceEditionId }),
      accessibilityLabel: 'Venue Map and Campus Buildings',
    },
    {
      id: 'surveys',
      title: 'Feedback & Surveys',
      icon: <SurveyIcon color="#7c3aed" size={28} />,
      iconTintBg: '#f5f3ff',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('Surveys', { conferenceEditionId }),
      accessibilityLabel: 'Feedback and Surveys',
    },
    {
      id: 'people',
      title: 'Speakers & People',
      icon: <PeopleIcon color="#0891b2" size={28} />,
      iconTintBg: '#ecfeff',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('Schedule', { conferenceEditionId }),
      accessibilityLabel: 'Speakers and Conference Directory',
    },
    {
      id: 'certificates',
      title: 'My Certificates',
      icon: <CertificateIcon color="#4f46e5" size={24} />,
      iconTintBg: '#eef2ff',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('MyCertificates', { conferenceEditionId }),
      accessibilityLabel: 'My Certificates and Credentials',
    },
    {
      id: 'helpdesk',
      title: 'Help & Support',
      icon: <InfoDeskIcon color="#e11d48" size={28} />,
      iconTintBg: '#ffe4e6',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('HelpdeskDashboard', { conferenceEditionId }),
      accessibilityLabel: 'Helpdesk and Support',
    },
    {
      id: 'profile',
      title: 'Profile & Settings',
      icon: <ProfileIcon color="#475569" size={28} />,
      iconTintBg: '#f1f5f9',
      badge: null,
      enabled: true,
      onPress: () => navigation.navigate('Profile', { conferenceEditionId }),
      accessibilityLabel: 'Profile and Settings',
    },
  ];

  const canOpenStaffPortal =
    isStaffActive !== false &&
    isMembershipStaffEligible(membership, effectivePermissions);

  // Drawer / Bottom-sheet menu items
  const menuItems: DashboardMenuItem[] = [
    ...(canOpenStaffPortal
      ? [
          {
            id: 'staff-portal',
            title: 'Switch to Staff Portal',
            subtitle: 'Open conference staff & check-in tools',
            icon: <Shield size={18} color={colors.primary} strokeWidth={2} />,
            iconTintBg: colors.primaryLight,
            onPress: () => {
              setInterfaceMode?.('admin');
              navigation.navigate('AdminDashboard', {
                membershipId,
                conferenceEditionId,
              });
            },
          },
        ]
      : []),
    {
      id: 'switch',
      title: 'Switch Conference',
      subtitle: 'Browse other registered conference editions',
      icon: <ArrowLeftRight size={18} color={colors.primary} strokeWidth={2} />,
      onPress: () => navigation.navigate('Conferences'),
    },
    {
      id: 'notifications',
      title: 'Notification Centre',
      subtitle: 'Push alerts and broadcast messages',
      icon: <Bell size={18} color="#0284c7" strokeWidth={2} />,
      badge: notificationUnreadCount > 0 ? notificationUnreadCount : null,
      onPress: () => navigation.navigate('Notifications', { conferenceEditionId }),
    },
    {
      id: 'map-full',
      title: 'Interactive Campus Map',
      subtitle: 'View live OpenStreetMap with room search & routing',
      icon: <MapIcon size={18} color="#2563eb" strokeWidth={2} />,
      onPress: () => navigation.navigate('ConferenceMap', { conferenceEditionId }),
    },
    {
      id: 'my-conferences',
      title: 'My Conference History',
      subtitle: 'View past and upcoming conferences',
      icon: <ClipboardList size={18} color={colors.textSecondary} strokeWidth={2} />,
      onPress: () => navigation.navigate('MyConferences'),
    },
    {
      id: 'preferences',
      title: 'Preferences & Notifications',
      subtitle: 'Sound, haptics, email and push preferences',
      icon: <SlidersHorizontal size={18} color={colors.textSecondary} strokeWidth={2} />,
      onPress: () => navigation.navigate('Preferences'),
    },
    {
      id: 'security',
      title: 'Account Security & Passwords',
      subtitle: 'Change password and review active devices',
      icon: <Lock size={18} color={colors.textSecondary} strokeWidth={2} />,
      onPress: () => navigation.navigate('AccountSecurity'),
    },
  ];

  const handleTabPress = (tabId: BottomNavTabId) => {
    setActiveTab(tabId);
    if (tabId === 'home') {
      // Already on home dashboard
    } else if (tabId === 'people') {
      navigation.navigate('Schedule', { conferenceEditionId });
    } else if (tabId === 'agenda') {
      navigation.navigate('Schedule', { conferenceEditionId });
    } else if (tabId === 'menu') {
      setIsMenuOpen(true);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* 1. Compact Top App Header with Conference Selector */}
      <DashboardTopHeader
        conferenceName={conference.name}
        editionCode={conference.editionCode}
        unreadNotifications={notificationUnreadCount}
        unreadAlerts={announcementUnreadCount}
        userInitials={participantInitials}
        onNotificationsPress={() =>
          navigation.navigate('Notifications', { conferenceEditionId })
        }
        onHelpdeskPress={() =>
          navigation.navigate('HelpdeskDashboard', { conferenceEditionId })
        }
        onProfilePress={() =>
          navigation.navigate('Profile', { conferenceEditionId })
        }
        onSwitchConference={() => navigation.navigate('Conferences')}
      />

      {/* Scrollable Dashboard Body */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* 2. Conference Banner / Hero Card */}
        <ConferenceHeroCard
          name={conference.name}
          editionCode={conference.editionCode}
          venueName={(conference as any).venueName}
          venueAddress={(conference as any).venueAddress}
          startDate={conference.startDate}
          endDate={conference.endDate}
          status={conference.status}
          onPress={() => navigation.navigate('Conferences')}
          onSwitchConference={() => navigation.navigate('Conferences')}
        />

        {/* 3. Participant Identity Card (Phase 3.C) */}
        <ParticipantIdentityCard
          name={user?.name ?? 'Conference Participant'}
          registrationId={registrationId}
          roleName={roleName}
          onPressBadge={() => navigation.navigate('Attendance', { conferenceEditionId })}
        />

        {/* 4. Quick Access Digital Pass Banner */}
        <QuickPassBanner
          onPress={() => navigation.navigate('Attendance', { conferenceEditionId })}
        />

        {/* 5. Responsive 3-Column Module Grid (Phase 3.D) */}
        <ModuleGrid items={gridModules} columns={3} />
      </ScrollView>

      {/* 6. Fixed Bottom Tab Navigation Bar (Phase 4) */}
      <FixedBottomNavBar
        activeTab={activeTab}
        onTabPress={handleTabPress}
        unreadNotifications={notificationUnreadCount}
      />

      {/* Menu / Drawer Modal for Additional Secondary Actions */}
      <DashboardMenuModal
        visible={isMenuOpen}
        onClose={() => {
          setIsMenuOpen(false);
          setActiveTab('home');
        }}
        conferenceName={conference.name}
        participantName={user?.name ?? 'Participant'}
        registrationId={registrationId}
        items={menuItems}
        onSignOut={logout}
      />
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      paddingBottom: spacing.lg,
    },
    errorContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    errorTitle: {
      ...typography.h2,
      marginBottom: spacing.xs,
    },
    errorSubtitle: {
      ...typography.subtitle,
      textAlign: 'center',
      marginBottom: spacing.xl,
    },
    returnButton: {
      minWidth: 200,
    },
  });
