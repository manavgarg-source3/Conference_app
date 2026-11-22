import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useAuth } from '../../features/auth/AuthContext';
import { useUnreadCount } from '../../features/announcements/hooks/useUnreadCount';
import { Card, Badge, Button, Header } from '../../components';
import { colors, spacing, borderRadius, typography } from '../../theme';
import type { RootStackParamList } from '../../types/navigation';

interface ConferenceDashboardScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'ConferenceDashboard'>;
  route: RouteProp<RootStackParamList, 'ConferenceDashboard'>;
}

export const ConferenceDashboardScreen: React.FC<ConferenceDashboardScreenProps> = ({
  navigation,
  route,
}) => {
  const { membershipId, conferenceEditionId } = route.params;
  const { user, memberships, logout } = useAuth();
  const { unreadCount } = useUnreadCount(conferenceEditionId);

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

  const { conference, roles, registrationId, permissionCodes } = membership;

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const featureCards = [
    {
      id: 'schedule',
      title: 'Programme & Schedule',
      description: 'Explore conference sessions, tracks, and speakers',
      icon: '📅',
      enabled: true,
    },
    {
      id: 'announcements',
      title: 'Announcements',
      description: 'Latest official notices and updates from organizers',
      icon: '📢',
      enabled: true,
    },
    {
      id: 'attendance',
      title: 'Attendance & Digital Pass',
      description: 'Your check-in QR badge and verified sessions',
      icon: '🎟️',
      enabled: true,
    },
    {
      id: 'venues',
      title: 'Venues & Locations',
      description: 'Campus buildings, halls, and transport routes',
      icon: '📍',
      enabled: true,
    },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title={conference.editionCode}
        subtitle={conference.name}
        onBack={() => navigation.navigate('Conferences')}
        rightAction={{
          label: 'Switch',
          onPress: () => navigation.navigate('Conferences'),
        }}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Conference Header Card */}
        <Card variant="elevated" style={styles.heroCard}>
          <View style={styles.heroBadgeRow}>
            <Badge label={conference.status} variant="success" />
            <Badge label={conference.timezone} variant="neutral" />
          </View>
          <Text style={styles.heroTitle}>{conference.name}</Text>
          <Text style={styles.heroDates}>
            {formatDate(conference.startDate)} – {formatDate(conference.endDate)}
          </Text>

          <Button
            title="📅 Browse Schedule & Bookmarks"
            onPress={() =>
              navigation.navigate('Schedule', {
                conferenceEditionId: conference.id,
              })
            }
            style={styles.heroScheduleBtn}
          />
        </Card>

        {/* Participant Identity Badge Card */}
        <Card style={styles.participantCard}>
          <Text style={styles.sectionHeader}>Participant Identity</Text>
          <View style={styles.participantRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user?.name ? user.name.charAt(0).toUpperCase() : 'P'}
              </Text>
            </View>
            <View style={styles.participantDetails}>
              <Text style={styles.participantName}>{user?.name}</Text>
              <Text style={styles.participantEmail}>{user?.email}</Text>
              <View style={styles.regBadgeRow}>
                <Text style={styles.regCode}>{registrationId}</Text>
                <Badge label={membership.membershipType} variant="primary" />
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Assigned Roles</Text>
              <View style={styles.rolesContainer}>
                {roles.map((r) => (
                  <Badge key={r.code} label={r.name} variant="neutral" />
                ))}
              </View>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>Permissions</Text>
              <Text style={styles.statValue}>{`${permissionCodes.length} active`}</Text>
            </View>
          </View>
        </Card>

        {/* Conference Features Section */}
        <Text style={styles.featuresTitle}>Conference Hub</Text>
        <View style={styles.featureGrid}>
          {featureCards.map((feature) => {
            const isSchedule = feature.id === 'schedule';
            const isAnnouncements = feature.id === 'announcements';
            const isAttendance = feature.id === 'attendance';
            const isVenues = feature.id === 'venues';
            const isEnabled = isSchedule || isAnnouncements || isAttendance || isVenues;
            return (
              <TouchableOpacity
                key={feature.id}
                activeOpacity={isEnabled ? 0.7 : 1}
                disabled={!isEnabled}
                onPress={() => {
                  if (isSchedule) {
                    navigation.navigate('Schedule', {
                      conferenceEditionId: conference.id,
                    });
                  } else if (isAnnouncements) {
                    navigation.navigate('Announcements', {
                      conferenceEditionId: conference.id,
                    });
                  } else if (isAttendance) {
                    navigation.navigate('Attendance', {
                      conferenceEditionId: conference.id,
                    });
                  } else if (isVenues) {
                    navigation.navigate('Venues', {
                      conferenceEditionId: conference.id,
                    });
                  }
                }}
              >
                <Card
                  variant="outlined"
                  style={[
                    styles.featureCard,
                    isEnabled && styles.featureCardActive,
                  ]}
                >
                  <View style={styles.featureCardTop}>
                    <Text style={styles.featureIcon}>{feature.icon}</Text>
                    {isSchedule ? (
                      <Badge label="Explore" variant="primary" />
                    ) : isAnnouncements ? (
                      unreadCount > 0 ? (
                        <Badge label={`${unreadCount} new`} variant="error" />
                      ) : (
                        <Badge label="Updates" variant="neutral" />
                      )
                    ) : isAttendance ? (
                      <Badge label="QR Pass" variant="success" />
                    ) : isVenues ? (
                      <Badge label="Map & Routes" variant="neutral" />
                    ) : null}
                  </View>
                  <Text style={styles.featureCardTitle}>{feature.title}</Text>
                  <Text style={styles.featureCardDesc}>{feature.description}</Text>
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Actions */}
        <View style={styles.bottomActions}>
          <Button
            title="Switch Conference"
            variant="outline"
            onPress={() => navigation.navigate('Conferences')}
            style={styles.actionBtn}
          />
          <Button
            title="Sign Out"
            variant="secondary"
            onPress={logout}
            style={styles.actionBtn}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.huge,
  },
  heroCard: {
    padding: spacing.xl,
    backgroundColor: colors.primary,
    marginBottom: spacing.lg,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  heroTitle: {
    ...typography.h2,
    color: colors.textInverse,
    marginBottom: spacing.xs,
  },
  heroDates: {
    ...typography.subtitle,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  heroScheduleBtn: {
    marginTop: spacing.md,
    backgroundColor: colors.surface,
  },
  participantCard: {
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  sectionHeader: {
    ...typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.primary,
  },
  participantDetails: {
    flex: 1,
  },
  participantName: {
    ...typography.h3,
    marginBottom: 2,
  },
  participantEmail: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  regBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  regCode: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    flex: 1,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  statValue: {
    ...typography.bodySecondary,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  rolesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  featuresTitle: {
    ...typography.h3,
    marginBottom: spacing.md,
  },
  featureGrid: {
    gap: spacing.md,
    marginBottom: spacing.xxl,
  },
  featureCard: {
    padding: spacing.lg,
  },
  featureCardActive: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  featureCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  featureIcon: {
    fontSize: 26,
    marginBottom: spacing.xs,
  },
  featureCardTitle: {
    ...typography.h3,
    fontSize: 16,
    marginBottom: 4,
  },
  featureCardDesc: {
    ...typography.bodySecondary,
    color: colors.textSecondary,
  },
  bottomActions: {
    gap: spacing.sm,
  },
  actionBtn: {
    marginBottom: spacing.xs,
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
