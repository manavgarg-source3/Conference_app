import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { TrackItem } from '../../../types/schedule';

export interface TrackFilterBarProps {
  tracks: TrackItem[];
  selectedTrackId?: string;
  onSelectTrack: (trackId?: string) => void;
  selectedSessionType?: string;
  onSelectSessionType: (type?: string) => void;
  showBookmarkedOnly: boolean;
  onToggleBookmarkedOnly: () => void;
  bookmarkedCount?: number;
}

const COMMON_SESSION_TYPES = [
  { label: 'All Types', value: undefined },
  { label: 'Keynote', value: 'KEYNOTE' },
  { label: 'Panel', value: 'PANEL' },
  { label: 'Workshop', value: 'WORKSHOP' },
  { label: 'Breakout', value: 'BREAKOUT' },
  { label: 'Paper', value: 'PAPER_PRESENTATION' },
];

export const TrackFilterBar: React.FC<TrackFilterBarProps> = ({
  tracks,
  selectedTrackId,
  onSelectTrack,
  selectedSessionType,
  onSelectSessionType,
  showBookmarkedOnly,
  onToggleBookmarkedOnly,
  bookmarkedCount = 0,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  return (
    <View style={styles.container}>
      {/* Primary Row: Bookmarked Toggle + Track Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollRow}
      >
        {/* Bookmarked Filter Pill */}
        <TouchableOpacity
          onPress={onToggleBookmarkedOnly}
          style={[
            styles.chip,
            styles.bookmarkChip,
            showBookmarkedOnly && styles.bookmarkChipActive,
          ]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: showBookmarkedOnly }}
          accessibilityLabel="Filter by bookmarked sessions"
        >
          <Text
            style={[
              styles.chipText,
              styles.bookmarkChipText,
              showBookmarkedOnly && styles.bookmarkChipTextActive,
            ]}
          >
            {showBookmarkedOnly ? '★ Bookmarked' : '☆ Bookmarked'}
            {bookmarkedCount > 0 ? ` (${bookmarkedCount})` : ''}
          </Text>
        </TouchableOpacity>

        {/* Divider */}
        <View style={styles.chipDivider} />

        {/* All Tracks Pill */}
        <TouchableOpacity
          onPress={() => onSelectTrack(undefined)}
          style={[
            styles.chip,
            !selectedTrackId && styles.chipActive,
          ]}
          accessibilityRole="button"
        >
          <Text
            style={[
              styles.chipText,
              !selectedTrackId && styles.chipTextActive,
            ]}
          >
            All Tracks
          </Text>
        </TouchableOpacity>

        {/* Individual Tracks */}
        {tracks.map((track) => {
          const isSelected = track.id === selectedTrackId;
          return (
            <TouchableOpacity
              key={track.id}
              onPress={() => onSelectTrack(isSelected ? undefined : track.id)}
              style={[
                styles.chip,
                isSelected && styles.chipActive,
              ]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.chipText,
                  isSelected && styles.chipTextActive,
                ]}
              >
                {track.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Secondary Row: Session Types */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.scrollRow, styles.secondaryRow]}
      >
        {COMMON_SESSION_TYPES.map((typeOption) => {
          const isSelected =
            (typeOption.value === undefined && !selectedSessionType) ||
            typeOption.value === selectedSessionType;
          return (
            <TouchableOpacity
              key={typeOption.label}
              onPress={() => onSelectSessionType(typeOption.value)}
              style={[
                styles.smallChip,
                isSelected && styles.smallChipActive,
              ]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.smallChipText,
                  isSelected && styles.smallChipTextActive,
                ]}
              >
                {typeOption.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.xs,
  },
  scrollRow: {
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
    alignItems: 'center',
  },
  secondaryRow: {
    marginTop: 6,
    paddingTop: 2,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  chipText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primaryDark,
  },
  bookmarkChip: {
    borderColor: colors.warning,
    backgroundColor: colors.surfaceSubtle,
  },
  bookmarkChipActive: {
    backgroundColor: colors.warningLight,
    borderColor: colors.warning,
  },
  bookmarkChipText: {
    color: colors.warningText,
  },
  bookmarkChipTextActive: {
    color: colors.warningText,
    fontWeight: '700',
  },
  chipDivider: {
    width: 1,
    height: 18,
    backgroundColor: colors.border,
    marginHorizontal: 4,
  },
  smallChip: {
    paddingVertical: 3,
    paddingHorizontal: spacing.xs,
    borderRadius: borderRadius.sm,
    backgroundColor: 'transparent',
  },
  smallChipActive: {
    backgroundColor: colors.primaryLight,
  },
  smallChipText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  smallChipTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
});
