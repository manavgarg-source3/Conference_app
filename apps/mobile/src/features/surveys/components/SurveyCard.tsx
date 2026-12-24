import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { Card, Badge } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { SurveySummary } from '../../../types/survey';

interface SurveyCardProps {
  survey: SurveySummary;
  onPress: () => void;
}

export const SurveyCard: React.FC<SurveyCardProps> = ({ survey, onPress }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const isExpired = survey.endDate ? new Date(survey.endDate).getTime() < Date.now() : false;

  const targetBadge = () => {
    switch (survey.targetType) {
      case 'SESSION':
        return <Badge label="Session" variant="primary" />;
      case 'SPEAKER':
        return <Badge label="Speaker" variant="neutral" />;
      default:
        return <Badge label="Overall Event" variant="neutral" />;
    }
  };

  const statusBadge = () => {
    if (survey.isCompleted) {
      return <Badge label="Completed" variant="success" />;
    }
    if (isExpired) {
      return <Badge label="Expired" variant="warning" />;
    }
    return <Badge label="Pending" variant="primary" />;
  };

  return (
    <Card variant="elevated" style={styles.card}>
      <TouchableOpacity activeOpacity={0.7} onPress={onPress} testID={`survey-card-${survey.id}`}>
        <View style={styles.headerRow}>
          <View style={styles.badgeGroup}>
            {targetBadge()}
            {survey.isAnonymous && <Badge label="Anonymous" variant="neutral" />}
          </View>
          {statusBadge()}
        </View>

        <Text style={styles.title} numberOfLines={2}>
          {survey.title}
        </Text>

        {survey.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {survey.description}
          </Text>
        ) : null}

        {survey.sessionTitle ? (
          <View style={styles.relationRow}>
            <Text style={styles.relationLabel}>Session: </Text>
            <Text style={styles.relationValue} numberOfLines={1}>
              {survey.sessionTitle}
            </Text>
          </View>
        ) : null}

        {survey.speakerName ? (
          <View style={styles.relationRow}>
            <Text style={styles.relationLabel}>Speaker: </Text>
            <Text style={styles.relationValue} numberOfLines={1}>
              {survey.speakerName}
            </Text>
          </View>
        ) : null}

        <View style={styles.footerRow}>
          <Text style={styles.footerInfo}>
            ⏱️ ~{survey.estimatedMinutes} min • {survey.questionCount} {survey.questionCount === 1 ? 'question' : 'questions'}
          </Text>
          <Text style={[styles.actionPrompt, (survey.isCompleted || isExpired) && styles.viewPrompt]}>
            {survey.isCompleted ? 'View Answers →' : isExpired ? 'Details →' : 'Take Survey →'}
          </Text>
        </View>
      </TouchableOpacity>
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  title: {
    ...typography.h3,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  description: {
    ...typography.bodySecondary,
    marginBottom: spacing.sm,
  },
  relationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  relationLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  relationValue: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerInfo: {
    ...typography.caption,
    color: colors.textMuted,
  },
  actionPrompt: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryText,
  },
  viewPrompt: {
    color: colors.textSecondary,
  },
});
