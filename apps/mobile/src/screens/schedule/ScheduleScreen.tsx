import { AppText as Text, AppTextInput as TextInput } from '../../components/AppText';
import React, { useState, useMemo } from 'react';
import {
  View,
  FlatList,
  RefreshControl,
  StyleSheet,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RefreshCw, Star, Search } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, OfflineBanner, Button } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import {
  useConferenceSchedule,
  useConferenceTracks,
} from '../../features/schedule/hooks/useSchedule';
import { useBookmarks } from '../../features/schedule/hooks/useBookmarks';
import {
  DaySelector,
  TrackFilterBar,
  ConflictBanner,
  SessionCard,
} from '../../features/schedule/components';
import { buildDayTabLabels } from '../../features/schedule/utils/timezone';
import { detectScheduleConflicts } from '../../features/schedule/utils/conflict-detector';
import type { RootStackParamList } from '../../types/navigation';

interface ScheduleScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Schedule'>;
  route: RouteProp<RootStackParamList, 'Schedule'>;
}

export const ScheduleScreen: React.FC<ScheduleScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId } = route.params;
  const { memberships } = useAuth();

  const activeMembership = memberships.find(
    (m) => m.conferenceEditionId === conferenceEditionId || m.conference?.id === conferenceEditionId
  );
  const conference = activeMembership?.conference;
  const timeZone = conference?.timezone || 'UTC';

  // Schedule & Tracks queries
  const {
    allSessions,
    dates,
    isLoading: isScheduleLoading,
    refetch: refetchSchedule,
    isRefetching,
  } = useConferenceSchedule(conferenceEditionId);

  const { tracks } = useConferenceTracks(conferenceEditionId);

  // Bookmarks hook
  const {
    bookmarkedSessionIds,
    isBookmarked,
    toggleBookmark,
    refetch: refetchBookmarks,
    hasPendingSync,
  } = useBookmarks(conferenceEditionId);

  // State
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | undefined>(undefined);
  const [selectedSessionType, setSelectedSessionType] = useState<string | undefined>(undefined);
  const [showBookmarkedOnly, setShowBookmarkedOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Active date selection: default to first date if none selected
  const activeDate = useMemo(() => {
    if (selectedDate && dates.includes(selectedDate)) {
      return selectedDate;
    }
    return dates[0] || '';
  }, [selectedDate, dates]);

  // Day tabs
  const dayTabs = useMemo(() => {
    return buildDayTabLabels(dates, timeZone);
  }, [dates, timeZone]);

  // Conflict detection among bookmarked sessions across the entire schedule
  const conflictsMap = useMemo(() => {
    return detectScheduleConflicts(allSessions, bookmarkedSessionIds);
  }, [allSessions, bookmarkedSessionIds]);

  // Sessions filtered by active date, track, session type, bookmarked status, and search query
  const displayedSessions = useMemo(() => {
    let result = allSessions;

    // Filter by date
    if (activeDate) {
      result = result.filter((s) => s.sessionDate === activeDate);
    }

    // Filter by track
    if (selectedTrackId) {
      result = result.filter((s) => s.track?.id === selectedTrackId);
    }

    // Filter by session type
    if (selectedSessionType) {
      result = result.filter((s) => s.sessionType === selectedSessionType);
    }

    // Filter by bookmarked
    if (showBookmarkedOnly) {
      result = result.filter((s) => bookmarkedSessionIds.has(s.id));
    }

    // Filter by text search (title, speakers, room)
    if (searchQuery.trim().length > 0) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((s) => {
        const matchesTitle = s.title.toLowerCase().includes(q);
        const matchesSpeaker = s.speakers.some((sp) => sp.name.toLowerCase().includes(q));
        const matchesRoom = s.room?.name.toLowerCase().includes(q) || false;
        return matchesTitle || matchesSpeaker || matchesRoom;
      });
    }

    // Sort chronologically by startTime
    return result.sort((a, b) => {
      if (!a.startTime || !b.startTime) return 0;
      return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
    });
  }, [
    allSessions,
    activeDate,
    selectedTrackId,
    selectedSessionType,
    showBookmarkedOnly,
    bookmarkedSessionIds,
    searchQuery,
  ]);

  const onRefresh = async () => {
    await Promise.all([refetchSchedule(), refetchBookmarks()]);
  };

  const renderHeader = () => (
    <View>
      <ConflictBanner conflictsCount={conflictsMap.size} />

      {hasPendingSync ? (
        <View style={styles.syncNotice}>
          <View style={styles.syncNoticeRow}><RefreshCw size={12} color={colors.primaryText} strokeWidth={2.2} /><Text style={styles.syncNoticeText}>Offline bookmark changes pending sync</Text></View>
        </View>
      ) : null}

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrap}><Search size={16} color={colors.textMuted} strokeWidth={2} /><TextInput style={styles.searchInput} placeholder="Search sessions, speakers, or rooms..." placeholderTextColor={colors.textMuted} value={searchQuery} onChangeText={setSearchQuery} clearButtonMode="while-editing" autoCorrect={false} /></View>



      </View>

      {/* Day Selector */}
      <DaySelector
        days={dayTabs}
        selectedDate={activeDate}
        onSelectDate={setSelectedDate} />

      {/* Filter Chips Bar */}
      <TrackFilterBar
        tracks={tracks}
        selectedTrackId={selectedTrackId}
        onSelectTrack={setSelectedTrackId}
        selectedSessionType={selectedSessionType}
        onSelectSessionType={setSelectedSessionType}
        showBookmarkedOnly={showBookmarkedOnly}
        onToggleBookmarkedOnly={() => setShowBookmarkedOnly((prev) => !prev)}
        bookmarkedCount={bookmarkedSessionIds.size}
      />

      {/* Results Count */}
      <View style={styles.resultsBar}>
        <Text style={styles.resultsText}>
          {displayedSessions.length} session{displayedSessions.length !== 1 ? 's' : ''}
          {showBookmarkedOnly ? ' (Bookmarked)' : ''}
        </Text>
      </View>
    </View>
  );

  const renderEmptyState = () => {
    if (isScheduleLoading) {
      return (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading schedule...</Text>
        </View>
      );
    }

    if (showBookmarkedOnly && bookmarkedSessionIds.size === 0) {
      return (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconCircle}><Star size={26} color={colors.primaryText} strokeWidth={1.8} /></View>
          <Text style={styles.emptyTitle}>No Bookmarked Sessions</Text>
          <Text style={styles.emptySubtitle}>
            Tap the star icon on any session to bookmark it to your personal schedule.
          </Text>
          <Button
            title="Browse All Sessions"
            variant="outline"
            onPress={() => setShowBookmarkedOnly(false)}
            style={styles.emptyAction}
          />
        </View>
      );
    }

    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconCircle}><Search size={26} color={colors.primaryText} strokeWidth={1.8} /></View>
        <Text style={styles.emptyTitle}>No Sessions Found</Text>
        <Text style={styles.emptySubtitle}>
          Try adjusting your search query, track filter, or select a different date.
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />
      <Header
        title="Schedule"
        subtitle={conference?.name || 'Programme Schedule'}
        onBack={() => navigation.goBack()}
      />

      <FlatList
        data={displayedSessions}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <SessionCard
            session={item}
            timeZone={timeZone}
            isBookmarked={isBookmarked(item.id)}
            conflict={conflictsMap.get(item.id)}
            onToggleBookmark={() => toggleBookmark(item.id)}
            onPress={() =>
              navigation.navigate('SessionDetail', {
                conferenceEditionId,
                sessionId: item.id,
                sessionTitle: item.title,
              })
            }
          />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmptyState}
        contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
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
    paddingBottom: spacing.huge,
  },
  searchContainer: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
  },
  searchInputWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.surfaceSubtle, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md },
  searchInput: { flex: 1, paddingVertical: spacing.sm, minHeight: 42, ...typography.bodySecondary, color: colors.textPrimary },
  resultsBar: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.background,
  },
  resultsText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textMuted,
  },
  syncNotice: {
    backgroundColor: colors.primaryLight,
    paddingVertical: 4,
    paddingHorizontal: spacing.md,
    marginHorizontal: spacing.md,
    marginTop: 4,
    borderRadius: borderRadius.sm,
  },
  syncNoticeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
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
  emptyIconCircle: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  emptyIcon: {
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
