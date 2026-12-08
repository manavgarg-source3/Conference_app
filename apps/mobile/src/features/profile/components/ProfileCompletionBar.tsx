import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet
} from 'react-native';
import { Card } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';

interface ProfileCompletionBarProps {
  percentage: number;
}

export const ProfileCompletionBar: React.FC<ProfileCompletionBarProps> = ({ percentage }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const isComplete = clamped === 100;

  return (
    <Card style={styles.card} testID="profile-completion-card">
      <View style={styles.headerRow}>
        <Text style={styles.title}>Profile Completion</Text>
        <Text style={[styles.percentageText, isComplete && styles.completeText]}>
          {`${clamped}%`}
        </Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${clamped}%` }]} />
      </View>

      <Text style={styles.tipText}>
        {isComplete
          ? '🎉 Your profile is 100% complete! Attendees and organizers can connect with you.'
          : '💡 Add your photo, organization, and designation to reach 100% completion.'}
      </Text>
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  percentageText: {
    ...typography.caption,
    fontWeight: '800',
    color: colors.primary,
  },
  completeText: {
    color: colors.success,
  },
  track: {
    height: 8,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.full,
    overflow: 'hidden',
    marginVertical: spacing.xs,
  },
  fill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: borderRadius.full,
  },
  tipText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
});
