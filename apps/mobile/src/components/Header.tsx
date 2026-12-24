import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface HeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: {
    label: string;
    onPress: () => void;
  };
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightAction,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  return (
    <View style={styles.container}>
      <View style={styles.leftRow}>
        {Boolean(onBack) && (
          <TouchableOpacity
            onPress={onBack}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={18} color={colors.textPrimary} strokeWidth={2} />
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={[typography.h2, styles.titleText]} numberOfLines={1}>
            {title}
          </Text>
          {Boolean(subtitle) && (
            <Text style={[typography.subtitle, styles.subtitleText]} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
      </View>
      {Boolean(rightAction) && (
        <TouchableOpacity
          onPress={rightAction?.onPress}
          style={styles.rightAction}
          accessibilityRole="button"
          accessibilityLabel={rightAction?.label}
        >
          <Text style={styles.rightActionText}>{rightAction?.label}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 4,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      minHeight: 58,
    },
    leftRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      minWidth: 0,
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm + 2,
    },
    titleWrap: {
      flex: 1,
      minWidth: 0,
    },
    titleText: {
      fontSize: 17,
      lineHeight: 22,
      fontWeight: '600',
    },
    subtitleText: {
      fontSize: 12,
      lineHeight: 16,
      marginTop: 1,
    },
    rightAction: {
      minHeight: 34,
      justifyContent: 'center',
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm + 3,
      borderRadius: borderRadius.md,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.border,
      marginLeft: spacing.sm,
    },
    rightActionText: {
      ...typography.bodySecondary,
      fontSize: 12.5,
      color: colors.primaryText,
      fontWeight: '600',
    },
  });
