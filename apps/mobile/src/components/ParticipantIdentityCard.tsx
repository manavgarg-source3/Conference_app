import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Platform
} from 'react-native';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface ParticipantIdentityCardProps {
  name: string;
  registrationId: string;
  roleName?: string;
  onPressBadge: () => void;
  avatarUrl?: string | null;
}

export const ParticipantIdentityCard: React.FC<ParticipantIdentityCardProps> = ({
  name,
  registrationId,
  roleName = 'Participant',
  onPressBadge,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);

  const getInitials = (fullName: string) => {
    if (!fullName) return 'P';
    const parts = fullName.trim().split(' ');
    return parts.length > 1
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : fullName.slice(0, 2).toUpperCase();
  };

  return (
    <View style={styles.outerContainer}>
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={onPressBadge}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={`Participant ${name}, Registration ID ${registrationId}, tap to view digital pass`}
      >
        <View style={styles.identityRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{getInitials(name)}</Text>
          </View>

          <View style={styles.details}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>
                {name}
              </Text>
              <View style={styles.rolePill}>
                <Text style={styles.roleText} numberOfLines={1}>
                  {roleName.toUpperCase()}
                </Text>
              </View>
            </View>

            <View style={styles.registrationRow}>
              <Text style={styles.registrationLabel}>REG ID</Text>
              <Text style={styles.registrationValue} numberOfLines={1}>
                {registrationId}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.passRow}>
          <View style={styles.passIcon}>
            <View style={styles.qrGrid}>
              <View style={styles.qrSquare} />
              <View style={styles.qrSquare} />
              <View style={styles.qrSquare} />
              <View style={styles.qrSquare} />
            </View>
          </View>

          <View style={styles.passDetails}>
            <Text style={styles.passTitle}>Digital pass</Text>
            <Text style={styles.passSubtitle}>Ready for event check-in</Text>
          </View>

          <View style={styles.passAction}>
            <Text style={styles.passActionText}>View pass</Text>
            <Text style={styles.chevron}>›</Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography, isDark: boolean) =>
  StyleSheet.create({
    outerContainer: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.sm,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.xl,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0 : 0.045,
      shadowRadius: 8,
      elevation: isDark ? 0 : 1,
    },
    identityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 56,
    },
    avatar: {
      width: 52,
      height: 52,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    avatarText: {
      color: colors.primary,
      fontSize: 15,
      fontWeight: '800',
    },
    details: {
      flex: 1,
      minWidth: 0,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginBottom: 4,
    },
    name: {
      ...typography.bodySecondary,
      fontSize: 16,
      lineHeight: 22,
      fontWeight: '700',
      color: colors.textPrimary,
      flexShrink: 1,
    },
    rolePill: {
      backgroundColor: isDark ? '#252b54' : '#eef2ff',
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: borderRadius.full,
      flexShrink: 0,
    },
    roleText: {
      color: colors.primary,
      fontSize: 8,
      fontWeight: '800',
      letterSpacing: 0.45,
    },
    registrationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    registrationLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textMuted,
      letterSpacing: 0.7,
    },
    registrationValue: {
      flexShrink: 1,
      fontSize: 12,
      lineHeight: 18,
      fontWeight: '600',
      color: colors.textSecondary,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
      marginTop: spacing.lg,
      marginBottom: spacing.md,
    },
    passRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      minHeight: 54,
    },
    passIcon: {
      width: 42,
      height: 42,
      borderRadius: borderRadius.md,
      backgroundColor: colors.successLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm,
    },
    qrGrid: {
      width: 18,
      height: 18,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 2,
    },
    qrSquare: {
      width: 7,
      height: 7,
      borderRadius: 1,
      backgroundColor: colors.successText,
    },
    passDetails: {
      flex: 1,
      minWidth: 0,
    },
    passTitle: {
      ...typography.bodySecondary,
      color: colors.textPrimary,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '700',
    },
    passSubtitle: {
      ...typography.caption,
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 3,
    },
    passAction: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexBasis: '100%',
      minHeight: 46,
      marginTop: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.primary,
    },
    passActionText: {
      color: colors.textInverse,
      fontSize: 15,
      lineHeight: 22,
      fontWeight: '700',
    },
    chevron: {
      color: colors.textInverse,
      fontSize: 20,
      lineHeight: 22,
      marginLeft: 3,
    },
  });
