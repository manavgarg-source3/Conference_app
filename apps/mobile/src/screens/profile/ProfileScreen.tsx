import { AppText as Text } from '../../components/AppText';
import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Pencil,
  Camera,
  Building2,
  SlidersHorizontal,
  Lock,
  ChevronRight,
  RefreshCw,
} from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Card, Badge, OfflineBanner } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useProfile } from '../../features/profile/hooks/useProfile';
import { ProfileAvatar, ProfileCompletionBar } from '../../features/profile/components';
import type { RootStackParamList } from '../../types/navigation';

interface ProfileScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Profile'>;
  route: RouteProp<RootStackParamList, 'Profile'>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const editionId = route.params?.conferenceEditionId;
  const { profile, isLoading, isRefetching, refetch, hasPendingQueue } = useProfile(editionId);

  if (isLoading && !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="My Profile" onBack={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading profile details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const user = profile?.user;
  const activeMembership = profile?.activeMembership || (profile?.memberships ? profile.memberships[0] : null);
  const partProfile = activeMembership?.participantProfile;
  const completionPercentage = activeMembership?.completionPercentage ?? 50;

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="My Profile"
        subtitle={activeMembership?.conference ? activeMembership.conference.name : 'Participant Profile'}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Edit',
          onPress: () => navigation.navigate('EditProfile', { conferenceEditionId: editionId }),
        }}
      />

      <OfflineBanner />

      {hasPendingQueue && (
        <View style={styles.pendingQueueBanner} testID="pending-queue-banner">
          <View style={styles.pendingQueueRow}>
            <RefreshCw size={12} color={colors.warningText} strokeWidth={2.2} />
            <Text style={styles.pendingQueueText}>
              Unsynced profile edits saved offline. Will sync when online.
            </Text>
          </View>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} />}
      >
        {/* Profile Card Header */}
        <Card variant="elevated" style={styles.heroCard}>
          <View style={styles.avatarRow}>
            <ProfileAvatar
              name={user?.name || 'Participant'}
              avatarUrl={user?.avatarUrl}
              size="large"
              showEditBadge
              onPress={() => navigation.navigate('ProfilePhoto')}
            />
            <View style={styles.heroDetails}>
              <Text style={styles.heroName} testID="profile-hero-name">{user?.name || 'Attendee'}</Text>
              <Text style={styles.heroEmail}>{user?.email}</Text>
              {user?.phone ? <Text style={styles.heroPhone}>{user.phone}</Text> : null}

              <View style={styles.badgeRow}>
                <Badge label={user?.status || 'ACTIVE'} variant="success" />
                {user?.emailVerified ? (
                  <Badge label="Verified Email" variant="primary" />
                ) : (
                  <Badge label="Unverified" variant="warning" />
                )}
              </View>
            </View>
          </View>
        </Card>

        {/* Profile Completion Indicator */}
        <ProfileCompletionBar percentage={completionPercentage} />

        {/* Active Conference Context Card */}
        {activeMembership && (
          <Card style={styles.sectionCard} testID="conference-context-card">
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Conference Registration</Text>
              <Badge label={activeMembership.membershipType} variant="primary" />
            </View>

            <View style={styles.contextGrid}>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Registration ID</Text>
                <Text style={styles.gridValueBold} testID="profile-reg-id">
                  {activeMembership.registrationId}
                </Text>
              </View>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Category</Text>
                <Text style={styles.gridValue}>
                  {partProfile?.participantCategory || 'Standard Attendee'}
                </Text>
              </View>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Institution / Org</Text>
                <Text style={styles.gridValue}>
                  {partProfile?.affiliation || 'Not specified'}
                </Text>
              </View>
              <View style={styles.gridItem}>
                <Text style={styles.gridLabel}>Designation</Text>
                <Text style={styles.gridValue}>
                  {partProfile?.designation || 'Not specified'}
                </Text>
              </View>
              {partProfile?.country ? (
                <View style={styles.gridItem}>
                  <Text style={styles.gridLabel}>Country / City</Text>
                  <Text style={styles.gridValue}>
                    {partProfile.country}
                    {partProfile.additionalProfileData?.city
                      ? `, ${partProfile.additionalProfileData.city}`
                      : ''}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.rolesRow}>
              <Text style={styles.rolesLabel}>Assigned Roles: </Text>
              <View style={styles.rolesBadges}>
                {activeMembership.roles.map((r) => (
                  <Badge key={r.code} label={r.name} variant="neutral" />
                ))}
              </View>
            </View>
          </Card>
        )}

        {/* Navigation Action Hub */}
        <Text style={styles.menuHeader}>Profile & Settings Hub</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('EditProfile', { conferenceEditionId: editionId })}
          activeOpacity={0.7}
          testID="menu-edit-profile"
        >
          <View style={styles.menuIconBox}>
            <Pencil size={17} color={colors.primaryText} strokeWidth={2} />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={styles.menuTitle}>Edit Personal Information</Text>
            <Text style={styles.menuDesc}>Update display name, phone, affiliation, and city</Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('ProfilePhoto')}
          activeOpacity={0.7}
          testID="menu-profile-photo"
        >
          <View style={styles.menuIconBox}>
            <Camera size={17} color={colors.primaryText} strokeWidth={2} />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={styles.menuTitle}>Profile Photo</Text>
            <Text style={styles.menuDesc}>Upload or change your companion attendee avatar</Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('MyConferences')}
          activeOpacity={0.7}
          testID="menu-my-conferences"
        >
          <View style={styles.menuIconBox}>
            <Building2 size={17} color={colors.primaryText} strokeWidth={2} />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={styles.menuTitle}>My Conferences</Text>
            <Text style={styles.menuDesc}>
              {`View your ${profile?.memberships.length || 1} conference edition membership(s)`}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('Preferences')}
          activeOpacity={0.7}
          testID="menu-preferences"
        >
          <View style={styles.menuIconBox}>
            <SlidersHorizontal size={17} color={colors.primaryText} strokeWidth={2} />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={styles.menuTitle}>Preferences & Notifications</Text>
            <Text style={styles.menuDesc}>Configure theme, alerts, and directory privacy</Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('AccountSecurity')}
          activeOpacity={0.7}
          testID="menu-account-security"
        >
          <View style={styles.menuIconBox}>
            <Lock size={17} color={colors.primaryText} strokeWidth={2} />
          </View>
          <View style={styles.menuTextContainer}>
            <Text style={styles.menuTitle}>Account Security</Text>
            <Text style={styles.menuDesc}>Change password and manage active device sessions</Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  loadingText: {
    ...typography.bodySecondary,
    marginTop: spacing.sm,
  },
  pendingQueueBanner: {
    backgroundColor: colors.warningLight,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.warningBorder,
  },
  pendingQueueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pendingQueueText: {
    ...typography.caption,
    color: colors.warningText,
    fontWeight: '600',
    textAlign: 'center',
  },
  heroCard: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroDetails: {
    flex: 1,
    marginLeft: spacing.md,
  },
  heroName: {
    ...typography.h2,
    color: colors.textPrimary,
  },
  heroEmail: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  heroPhone: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  sectionCard: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  contextGrid: {
    gap: spacing.xs,
  },
  gridItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  gridLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  gridValue: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 2,
    textAlign: 'right',
  },
  gridValueBold: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primary,
    flex: 2,
    textAlign: 'right',
  },
  rolesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rolesLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  rolesBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flex: 1,
  },
  menuHeader: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    paddingHorizontal: 2,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  menuTextContainer: {
    flex: 1,
  },
  menuTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  menuDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
