import { AppText as Text } from '../../components/AppText';
import React, { useEffect, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, Clock } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Card, Badge, Button, OfflineBanner } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { useAnnouncements } from '../../features/announcements/hooks/useAnnouncements';
import { PriorityBadge } from '../../features/announcements/components';
import {
  formatConferenceDate,
  formatSessionTime,
} from '../../features/schedule/utils/timezone';
import type { RootStackParamList } from '../../types/navigation';

interface AnnouncementDetailScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AnnouncementDetail'>;
  route: RouteProp<RootStackParamList, 'AnnouncementDetail'>;
}

export const AnnouncementDetailScreen: React.FC<AnnouncementDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId, announcementId } = route.params;
  const { memberships } = useAuth();

  const activeMembership = memberships.find(
    (m) =>
      m.conferenceEditionId === conferenceEditionId ||
      m.conference?.id === conferenceEditionId
  );
  const conference = activeMembership?.conference;
  const timeZone = conference?.timezone || 'UTC';

  const { announcements, isLoading, markAsRead } =
    useAnnouncements(conferenceEditionId);

  const announcement = useMemo(
    () => announcements.find((a) => a.id === announcementId),
    [announcements, announcementId]
  );

  // Automatically mark as read on view mount
  useEffect(() => {
    if (announcementId) {
      markAsRead(announcementId);
    }
  }, [announcementId, markAsRead]);

  if (isLoading && !announcement) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Notice Detail" onBack={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading notice...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!announcement) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title="Notice" onBack={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <Text style={styles.notFoundTitle}>Notice Not Found</Text>
          <Text style={styles.notFoundSubtitle}>
            This announcement is not available or is no longer accessible.
          </Text>
          <Button
            title="Return to Announcements"
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isUrgent = announcement.priority === 'URGENT';
  const isImportant = announcement.priority === 'IMPORTANT';
  const publishedDate = formatConferenceDate(announcement.publishedAt, timeZone);
  const publishedTime = formatSessionTime(announcement.publishedAt, timeZone);

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />
      <Header
        title={announcement.priority}
        subtitle={conference?.name || 'Conference Notice'}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Main Announcement Card */}
        <Card
          variant="elevated"
          style={[
            styles.mainCard,
            isUrgent && styles.urgentCard,
            isImportant && styles.importantCard,
          ]}
        >
          {/* Header Row: Priority + Status */}
          <View style={styles.headerRow}>
            <PriorityBadge priority={announcement.priority} />
            <Badge
              label={announcement.readAt ? '✓ Read' : 'Unread'}
              variant={announcement.readAt ? 'success' : 'primary'}
            />
          </View>

          {/* Title */}
          <Text style={styles.title}>{announcement.title}</Text>

          {/* Timestamp in conference timezone */}
          <View style={styles.dateRow}>
            <Calendar size={14} color={colors.textMuted} strokeWidth={2} />
            <Text style={styles.dateText}>
              Published on {publishedDate} at {publishedTime} ({timeZone})
            </Text>
          </View>

          {/* Expiration note if applicable */}
          {announcement.expiresAt ? (
            <View style={styles.expiryRow}>
              <Clock size={14} color={colors.warningText} strokeWidth={2} />
              <Text style={styles.expiryText}>
                Active until {formatConferenceDate(announcement.expiresAt, timeZone)}
              </Text>
            </View>
          ) : null}

          {/* Summary Box */}
          {announcement.summary ? (
            <View style={styles.summaryBox}>
              <Text style={styles.summaryTitle}>Summary</Text>
              <Text style={styles.summaryText}>{announcement.summary}</Text>
            </View>
          ) : null}

          {/* Full Announcement Body */}
          <View style={styles.bodyContainer}>
            <Text style={styles.bodyText}>{announcement.body}</Text>
          </View>
        </Card>
      </ScrollView>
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
      padding: spacing.md,
      paddingBottom: spacing.huge,
    },
    mainCard: {
      padding: spacing.lg,
    },
    urgentCard: {
      borderLeftWidth: 4,
      borderLeftColor: colors.error,
    },
    importantCard: {
      borderLeftWidth: 4,
      borderLeftColor: colors.warning,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    title: {
      ...typography.h2,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    dateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: spacing.xs,
    },
    dateText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    expiryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: spacing.md,
    },
    expiryText: {
      ...typography.caption,
      color: colors.warningText,
    },
    summaryBox: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: borderRadius.md,
      padding: spacing.md,
      marginVertical: spacing.md,
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
    },
    summaryTitle: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.primaryText,
      marginBottom: 4,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    summaryText: {
      ...typography.bodySecondary,
      color: colors.textPrimary,
      lineHeight: 20,
    },
    bodyContainer: {
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    bodyText: {
      ...typography.bodyPrimary,
      lineHeight: 24,
      color: colors.textPrimary,
    },
    centerContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    loadingText: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
      marginTop: spacing.sm,
    },
    notFoundTitle: {
      ...typography.h2,
      marginBottom: spacing.xs,
    },
    notFoundSubtitle: {
      ...typography.subtitle,
      textAlign: 'center',
      marginBottom: spacing.xl,
    },
    backBtn: {
      minWidth: 180,
    },
  });
