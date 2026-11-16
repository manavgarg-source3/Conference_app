import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, spacing, borderRadius, typography } from '../../../theme';

export interface ConflictBannerProps {
  conflictsCount: number;
}

export const ConflictBanner: React.FC<ConflictBannerProps> = ({ conflictsCount }) => {
  if (conflictsCount <= 0) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Text style={styles.icon}>⚠️</Text>
      <View style={styles.content}>
        <Text style={styles.title}>
          {`Schedule Conflict Advisory (${conflictsCount} bookmarked session${conflictsCount > 1 ? 's' : ''})`}
        </Text>
        <Text style={styles.subtitle}>
          Some of your bookmarked sessions overlap in time. This warning is advisory and does not prevent attendance.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.warningLight,
    borderLeftWidth: 4,
    borderLeftColor: colors.warning,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
  },
  icon: {
    fontSize: 18,
    marginRight: spacing.sm,
    marginTop: 2,
  },
  content: {
    flex: 1,
  },
  title: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.warningText,
    marginBottom: 2,
  },
  subtitle: {
    ...typography.caption,
    fontSize: 11,
    color: colors.warningText,
    lineHeight: 15,
  },
});
