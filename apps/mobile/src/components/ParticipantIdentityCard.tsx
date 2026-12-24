import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { ChevronRight, QrCode } from 'lucide-react-native';
import { borderRadius, shadows, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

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
        activeOpacity={0.85}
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
            <QrCode size={18} color={colors.successText} strokeWidth={2} />
          </View>

          <View style={styles.passDetails}>
            <Text style={styles.passTitle}>Digital pass</Text>
            <Text style={styles.passSubtitle}>Ready for event check-in</Text>
          </View>

          <View style={styles.passAction}>
            <Text style={styles.passActionText}>View pass</Text>
            <ChevronRight size={16} color={colors.textInverse} strokeWidth={2.2} style={styles.chevronIcon} />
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
      borderRadius: borderRadius.lg,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
      ...(isDark ? {} : shadows.card),
    },
    identityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 52,
    },
    avatar: {
      width: 46,
      height: 46,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    avatarText: {
      color: colors.primaryText,
      fontSize: 14,
      fontWeight: '700',
    },
    details: {
      flex: 1,
      minWidth: 0,
    },
    nameRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
      marginBottom: 4,
    },
    name: {
      ...typography.bodySecondary,
      fontSize: 15.5,
      lineHeight: 21,
      fontWeight: '600',
      color: colors.brand950,
      flexShrink: 1,
    },
    rolePill: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
      borderRadius: borderRadius.full,
      flexShrink: 0,
    },
    roleText: {
      color: colors.primaryText,
      fontSize: 9.5,
      fontWeight: '700',
      letterSpacing: 0.45,
    },
    registrationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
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
      lineHeight: 17,
      fontWeight: '600',
      color: colors.textSecondary,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginTop: spacing.md + 2,
      marginBottom: spacing.md,
    },
    passRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      minHeight: 46,
    },
    passIcon: {
      width: 38,
      height: 38,
      borderRadius: borderRadius.md,
      backgroundColor: colors.successLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm + 2,
    },
    passDetails: {
      flex: 1,
      minWidth: 0,
    },
    passTitle: {
      ...typography.bodySecondary,
      color: colors.brand950,
      fontSize: 13.5,
      lineHeight: 18,
      fontWeight: '600',
    },
    passSubtitle: {
      ...typography.caption,
      color: colors.textMuted,
      fontSize: 11.5,
      lineHeight: 16,
      marginTop: 2,
    },
    passAction: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      flexBasis: '100%',
      minHeight: 42,
      marginTop: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.primary,
    },
    passActionText: {
      color: colors.textInverse,
      fontSize: 13.5,
      lineHeight: 19,
      fontWeight: '600',
    },
    chevronIcon: {
      marginLeft: 4,
    },
  });
