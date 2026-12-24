import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';
import { BookOpen, CheckCircle2, Clock } from 'lucide-react-native';
import { Card, Badge } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { CertificateEligibility } from '../../../types/attendance';

interface CertificateEligibilityCardProps {
  eligibility?: CertificateEligibility;
}

export const CertificateEligibilityCard: React.FC<CertificateEligibilityCardProps> = ({
  eligibility,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  if (!eligibility) return null;

  const { isEligible, eventCheckedIn, sessionsAttended, totalSessions, statusMessage } =
    eligibility;

  return (
    <Card variant="outlined" style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>Certificate Eligibility</Text>
          <Text style={styles.subtitle}>Conclave Participation Verification</Text>
        </View>
        <Badge
          label={isEligible ? 'QUALIFIED' : 'IN PROGRESS'}
          variant={isEligible ? 'success' : 'warning'}
        />
      </View>

      <View style={styles.divider} />

      <View style={styles.criteriaRow}>
        <View style={styles.criteriaItem}>
          <View style={styles.criteriaIconBox}>
            {eventCheckedIn ? (
              <CheckCircle2 size={17} color={colors.successText} strokeWidth={2} />
            ) : (
              <Clock size={17} color={colors.warningText} strokeWidth={2} />
            )}
          </View>
          <View style={styles.criteriaTextGroup}>
            <Text style={styles.criteriaLabel}>Conclave Event Check-in</Text>
            <Text style={styles.criteriaValue}>
              {eventCheckedIn ? 'Verified at Conclave' : 'Pending Desk Check-in'}
            </Text>
          </View>
        </View>

        <View style={styles.criteriaItem}>
          <View style={styles.criteriaIconBox}>
            <BookOpen size={17} color={colors.primaryText} strokeWidth={2} />
          </View>
          <View style={styles.criteriaTextGroup}>
            <Text style={styles.criteriaLabel}>Verified Sessions</Text>
            <Text style={styles.criteriaValue}>
              {`${sessionsAttended} attended${totalSessions > 0 ? ` (${totalSessions} scheduled)` : ''}`}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.messageBox}>
        <Text style={styles.messageText}>{statusMessage}</Text>
      </View>
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    card: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      backgroundColor: colors.surface,
      marginBottom: spacing.md,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    titleContainer: {
      flex: 1,
    },
    title: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    subtitle: {
      ...typography.caption,
      color: colors.textMuted,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: spacing.sm,
    },
    criteriaRow: {
      gap: spacing.sm,
      marginVertical: spacing.xs,
    },
    criteriaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    criteriaIconBox: {
      width: 34,
      height: 34,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    criteriaTextGroup: {
      flex: 1,
    },
    criteriaLabel: {
      ...typography.caption,
      color: colors.textMuted,
    },
    criteriaValue: {
      ...typography.bodySmall,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    messageBox: {
      marginTop: spacing.sm,
      padding: spacing.sm,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: borderRadius.sm,
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
    },
    messageText: {
      ...typography.caption,
      color: colors.textPrimary,
    },
  });
