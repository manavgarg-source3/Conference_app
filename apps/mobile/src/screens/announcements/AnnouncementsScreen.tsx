import { AppText as Text } from '../../components/AppText';
import React, { useState, useMemo } from 'react';
import {
  View,
  FlatList,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, Megaphone, RefreshCw } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, OfflineBanner, Button } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { useAnnouncements } from '../../features/announcements/hooks/useAnnouncements';
import { useUnreadCount } from '../../features/announcements/hooks/useUnreadCount';
import {
  AnnouncementCard,
  InAppAlertBanner,
} from '../../features/announcements/components';
import type { RootStackParamList } from '../../types/navigation';

interface AnnouncementsScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Announcements'>;
  route: RouteProp<RootStackParamList, 'Announcements'>;
}

export const AnnouncementsScreen: React.FC<AnnouncementsScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId } = route.params;
  const { memberships } = useAuth();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const activeMembership = memberships.find(
    (m) =>
      m.conferenceEditionId === conferenceEditionId ||
      m.conference?.id === conferenceEditionId
  );
  const conference = activeMembership?.conference;
  const timeZone = conference?.timezone || 'UTC';

  const queryParams = useMemo(
    () => ({ read: filter === 'all' ? undefined : ('unread' as const) }),
    [filter]
  );

  const {
    announcements,
    isLoading,
    refetch: refetchAnnouncements,
    isRefetching,
    hasPendingSync,
  } = useAnnouncements(conferenceEditionId, queryParams);

  const { unreadCount, refetch: refetchUnreadCount } =
    useUnreadCount(conferenceEditionId);

  const urgentUnread = useMemo(
    () => announcements.filter((a) => a.priority === 'URGENT' && a.readAt === null),
    [announcements]
  );

  const onRefresh = async () => {
    await Promise.all([refetchAnnouncements(), refetchUnreadCount()]);
  };

  const renderHeader = () => (
    <View>
      <InAppAlertBanner
        urgentAnnouncements={urgentUnread}
        onOpenAnnouncement={(id) =>
          navigation.navigate('AnnouncementDetail', {
            conferenceEditionId,
            announcementId: id,
          })
        }
      />

      {hasPendingSync ? (
        <View style={styles.syncNotice}>
          <RefreshCw size={12} color={colors.primaryText} strokeWidth={2.1} />
          <Text style={styles.syncNoticeText}>
            Offline read confirmations pending synchronization
          </Text>
        </View>
      ) : null}

      {/* Filter Tabs Bar */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          onPress={() => setFilter('all')}
          style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
          accessibilityRole="button"
          accessibilityLabel="Show all announcements"
        >
          <Text
            style={[
              styles.filterTabText,
              filter === 'all' && styles.filterTabTextActive,
            ]}
          >
            All Notices
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setFilter('unread')}
          style={[styles.filterTab, filter === 'unread' && styles.filterTabActive]}
          accessibilityRole="button"
          accessibilityLabel={`Show unread announcements only (${unreadCount} unread)`}
        >
          <Text
            style={[
              styles.filterTabText,
              filter === 'unread' && styles.filterTabTextActive,
            ]}
          >
            {`Unread Only${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEmptyState = () => {
    if (isLoading) {
      return (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading notices...</Text>
        </View>
      );
    }

    if (filter === 'unread') {
      return (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}><CheckCircle2 size={28} color={colors.success} strokeWidth={1.8} /></View>
          <Text style={styles.emptyTitle}>You're All Caught Up!</Text>
          <Text style={styles.emptySubtitle}>
            There are no unread announcements for this conference.
          </Text>
          <Button
            title="View All Notices"
            variant="outline"
            onPress={() => setFilter('all')}
            style={styles.emptyAction}
          />
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}><Megaphone size={28} color={colors.primary} strokeWidth={1.8} /></View>
        <Text style={styles.emptyTitle}>No Announcements Yet</Text>
        <Text style={styles.emptySubtitle}>
          Official conference notices and schedule updates will be published here.
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />
      <Header
        title="Announcements"
        subtitle={conference?.name || 'Conference Notices'}
        onBack={() => navigation.goBack()}
      />

      <FlatList
        data={announcements}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <AnnouncementCard
            announcement={item}
            timeZone={timeZone}
            onPress={() =>
              navigation.navigate('AnnouncementDetail', {
                conferenceEditionId,
                announcementId: item.id,
              })
            }
          />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            colors={[colors.primary]}
          />
        }
      />
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.huge,
  },
  filterBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  filterTab: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterTabActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.borderFocus,
  },
  filterTabText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  filterTabTextActive: {
    color: colors.primaryText,
    fontWeight: '700',
  },
  syncNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    paddingVertical: 5,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  syncNoticeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.primaryText,
    textAlign: 'center',
  },
  emptyContainer: {
    padding: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm }, emptyIcon: {
    fontSize: 40,
    marginBottom: spacing.sm,
  },
  emptyTitle: {
    ...typography.h3,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...typography.bodySecondary,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 280,
    marginBottom: spacing.md,
  },
  emptyAction: {
    minWidth: 160,
  },
  loadingText: {
    ...typography.bodySecondary,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
});
