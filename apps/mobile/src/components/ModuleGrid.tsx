import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { borderRadius, shadows, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

export interface ModuleGridTileItem {
  id: string;
  title: string;
  icon: React.ReactNode;
  iconTintBg?: string;
  badge?: string | number | null;
  badgeVariant?: 'primary' | 'success' | 'warning' | 'error' | 'neutral';
  enabled?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

interface ModuleGridProps {
  items: ModuleGridTileItem[];
  columns?: number;
}

export const ModuleGrid: React.FC<ModuleGridProps> = ({ items, columns = 3 }) => {
  const { colors, typography, isDark } = useAppTheme();
  const { width } = useWindowDimensions();
  const styles = createStyles(colors, typography, isDark);

  const actualCols = width < 330 ? 2 : columns;
  const gridGap = spacing.sm + 2;
  const containerPadding = spacing.md;
  const totalGapWidth = (actualCols - 1) * gridGap;
  const availableWidth = width - containerPadding * 2;
  const itemWidth = Math.floor((availableWidth - totalGapWidth) / actualCols);

  return (
    <View style={styles.sectionWrap}>
      <Text style={styles.sectionHeader}>CONFERENCE HUB</Text>
      <View style={styles.gridContainer}>
        {items.map((item) => {
          const isClickable = item.enabled !== false;
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.78}
              disabled={!isClickable}
              onPress={item.onPress}
              style={[
                styles.tile,
                { width: itemWidth, minHeight: Math.max(itemWidth, 98) },
                !isClickable && styles.tileDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel={item.accessibilityLabel || item.title}
              accessibilityHint={item.accessibilityHint}
            >
              {item.badge !== undefined && item.badge !== null && (
                <View
                  style={[
                    styles.badgeContainer,
                    item.badgeVariant === 'error' && { backgroundColor: colors.error },
                    item.badgeVariant === 'success' && { backgroundColor: colors.success },
                    item.badgeVariant === 'warning' && { backgroundColor: colors.warning },
                    item.badgeVariant === 'primary' && { backgroundColor: colors.primary },
                    (!item.badgeVariant || item.badgeVariant === 'neutral') && {
                      backgroundColor: colors.surfaceMuted,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      (!item.badgeVariant || item.badgeVariant === 'neutral')
                        ? { color: colors.textSecondary }
                        : { color: colors.textInverse },
                    ]}
                    numberOfLines={1}
                  >
                    {item.badge}
                  </Text>
                </View>
              )}

              <View
                style={[
                  styles.iconContainer,
                  Boolean(item.iconTintBg) && {
                    backgroundColor: isDark ? colors.surfaceSubtle : item.iconTintBg,
                  },
                ]}
              >
                {item.icon}
              </View>

              <Text
                style={styles.tileTitle}
                numberOfLines={2}
                ellipsizeMode="tail"
              >
                {item.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const createStyles = (
  colors: ThemeColors,
  typography: ThemeTypography,
  isDark: boolean,
) =>
  StyleSheet.create({
    sectionWrap: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.lg,
    },
    sectionHeader: {
      ...typography.eyebrow,
      marginBottom: spacing.sm + 2,
      marginLeft: 2,
    },
    gridContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm + 2,
      justifyContent: 'flex-start',
    },
    tile: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.xs + 2,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      ...(isDark ? {} : shadows.card),
      position: 'relative',
    },
    tileDisabled: {
      opacity: 0.45,
    },
    badgeContainer: {
      position: 'absolute',
      top: 6,
      right: 6,
      minWidth: 18,
      height: 18,
      borderRadius: borderRadius.full,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 5,
      zIndex: 2,
    },
    badgeText: {
      fontSize: 9.5,
      fontWeight: '700',
    },
    iconContainer: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs + 3,
      backgroundColor: colors.primaryLight,
    },
    tileTitle: {
      ...typography.bodySecondary,
      fontWeight: '600',
      fontSize: 12,
      lineHeight: 16,
      color: colors.textPrimary,
      textAlign: 'center',
    },
  });
