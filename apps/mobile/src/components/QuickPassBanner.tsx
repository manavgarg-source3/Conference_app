import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { ChevronRight, Ticket } from 'lucide-react-native';
import { AppText as Text } from './AppText';
import { borderRadius, shadows, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface QuickPassBannerProps {
  onPress: () => void;
}

export const QuickPassBanner: React.FC<QuickPassBannerProps> = ({ onPress }) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);

  return (
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel="Digital Pass is Ready. Tap to open badge for check-in"
      >
        <View style={styles.iconContainer}>
          <Ticket size={18} color={colors.successText} strokeWidth={2} />
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.title}>Digital Pass is Ready</Text>
          <Text style={styles.subtitle}>Tap to present at venue checkpoint</Text>
        </View>

        <View style={styles.actionPill}>
          <View style={styles.liveDot} />
          <Text style={styles.actionText}>Show QR</Text>
          <ChevronRight size={13} color={colors.textInverse} strokeWidth={2.2} style={styles.chevronIcon} />
        </View>
      </TouchableOpacity>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography, isDark: boolean) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: spacing.md,
      marginBottom: spacing.md,
    },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.lg,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.md,
      ...(isDark ? {} : shadows.card),
    },
    iconContainer: {
      width: 38,
      height: 38,
      borderRadius: borderRadius.md,
      backgroundColor: colors.successLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm + 2,
    },
    textContainer: {
      flex: 1,
      minWidth: 0,
    },
    title: {
      ...typography.body,
      fontSize: 13.5,
      fontWeight: '600',
      color: colors.brand950,
    },
    subtitle: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 1,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      borderRadius: borderRadius.md,
      paddingVertical: 7,
      paddingHorizontal: spacing.sm + 3,
      marginLeft: spacing.sm,
    },
    liveDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.accentSoft,
      marginRight: 5,
    },
    actionText: {
      ...typography.caption,
      fontSize: 12,
      fontWeight: '600',
      color: colors.textInverse,
    },
    chevronIcon: {
      marginLeft: 3,
    },
  });
