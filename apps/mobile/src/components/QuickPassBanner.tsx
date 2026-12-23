import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { ChevronRight, Ticket } from 'lucide-react-native';
import { AppText as Text } from './AppText';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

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
          <Ticket size={18} color="#ffffff" strokeWidth={2} />
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.title}>Digital Pass is Ready</Text>
          <Text style={styles.subtitle}>Tap to present at venue checkpoint</Text>
        </View>

        <View style={styles.actionPill}>
          <Text style={styles.actionText}>Show QR</Text>
          <ChevronRight size={14} color="#ffffff" strokeWidth={2.4} style={styles.chevronIcon} />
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
      backgroundColor: isDark ? '#1e293b' : '#059669',
      borderRadius: borderRadius.md,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
      shadowColor: '#059669',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 6,
      elevation: 3,
    },
    iconContainer: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm + 2,
    },
    qrIcon: {
      fontSize: 18,
    },
    textContainer: {
      flex: 1,
    },
    title: {
      ...typography.body,
      fontWeight: '700',
      color: '#ffffff',
    },
    subtitle: {
      ...typography.caption,
      color: 'rgba(255, 255, 255, 0.85)',
      marginTop: 1,
    },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: 'rgba(255, 255, 255, 0.22)',
      borderRadius: borderRadius.full,
      paddingVertical: 4,
      paddingHorizontal: spacing.sm + 2,
    },
    actionText: {
      ...typography.caption,
      fontWeight: '600',
      color: '#ffffff',
    },
    chevronIcon: {
      marginLeft: 3,
    },
  });
