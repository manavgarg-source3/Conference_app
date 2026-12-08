import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions
} from 'react-native';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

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

  // Responsive column calculation: default 3, fallback 2 on narrow devices (< 330px)
  const actualCols = width < 330 ? 2 : columns;
  const gridGap = spacing.sm + 2; // ~10px
  const containerPadding = spacing.md; // 16px horizontal margins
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
              activeOpacity={0.72}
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
              {/* Optional Notification / Status Badge */}
              {item.badge !== undefined && item.badge !== null && (
                <View
                  style={[
                    styles.badgeContainer,
                    item.badgeVariant === 'error' && { backgroundColor: colors.error },
                    item.badgeVariant === 'success' && { backgroundColor: colors.success },
                    item.badgeVariant === 'warning' && { backgroundColor: colors.warning },
                    item.badgeVariant === 'primary' && { backgroundColor: colors.primary },
                    (!item.badgeVariant || item.badgeVariant === 'neutral') && {
                      backgroundColor: colors.surfaceSubtle,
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

              {/* Tinted Rounded Icon Container (Zepto/Swiggy category pattern) */}
              <View
                style={[
                  styles.iconContainer,
                  Boolean(item.iconTintBg) && {
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : item.iconTintBg,
                  },
                ]}
              >
                {item.icon}
              </View>

              {/* Module Title */}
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
  isDark: boolean
) =>
  StyleSheet.create({
    sectionWrap: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.lg,
    },
    sectionHeader: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
      color: colors.textMuted,
      marginBottom: spacing.sm,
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
      borderColor: isDark ? colors.border : '#eef2f6',
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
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
      paddingHorizontal: 4,
      zIndex: 2,
    },
    badgeText: {
      fontSize: 9.5,
      fontWeight: '800',
    },
    iconContainer: {
      width: 46,
      height: 46,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs + 3,
      backgroundColor: isDark ? '#1e293b' : colors.surfaceSubtle,
    },
    tileTitle: {
      ...typography.bodySecondary,
      fontWeight: '700',
      fontSize: 12.5,
      lineHeight: 16,
      color: colors.textPrimary,
      textAlign: 'center',
    },
  });
