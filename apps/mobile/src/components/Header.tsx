import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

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
            <Text style={styles.backIcon}>←</Text>
          </TouchableOpacity>
        )}
        <View style={styles.titleWrap}>
          <Text style={typography.h2}>{title}</Text>
          {Boolean(subtitle) && <Text style={typography.subtitle}>{subtitle}</Text>}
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

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: spacing.md,
    padding: spacing.xs,
  },
  backIcon: {
    fontSize: 22,
    color: colors.primary,
    fontWeight: '700',
  },
  titleWrap: {
    flex: 1,
  },
  rightAction: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  rightActionText: {
    ...typography.bodySecondary,
    color: colors.primary,
    fontWeight: '600',
  },
});

