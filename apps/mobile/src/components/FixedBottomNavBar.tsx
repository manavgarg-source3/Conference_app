import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Users, CalendarDays, Menu } from 'lucide-react-native';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

export type BottomNavTabId = 'home' | 'people' | 'agenda' | 'menu';

interface BottomNavTabItem {
  id: BottomNavTabId;
  label: string;
  renderIcon: (active: boolean, color: string) => React.ReactNode;
  badge?: number;
}

interface FixedBottomNavBarProps {
  activeTab: BottomNavTabId;
  onTabPress: (tabId: BottomNavTabId) => void;
  unreadNotifications?: number;
}

export const FixedBottomNavBar: React.FC<FixedBottomNavBarProps> = ({
  activeTab,
  onTabPress,
  unreadNotifications = 0,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(colors, typography, isDark);

  const tabs: BottomNavTabItem[] = [
    {
      id: 'home',
      label: 'Home',
      renderIcon: (active, color) => (
        <Home size={20} color={color} strokeWidth={active ? 2.35 : 1.85} />
      ),
    },
    {
      id: 'people',
      label: 'People',
      renderIcon: (active, color) => (
        <Users size={20} color={color} strokeWidth={active ? 2.35 : 1.85} />
      ),
    },
    {
      id: 'agenda',
      label: 'Agenda',
      renderIcon: (active, color) => (
        <CalendarDays size={20} color={color} strokeWidth={active ? 2.35 : 1.85} />
      ),
    },
    {
      id: 'menu',
      label: 'Menu',
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
      renderIcon: (active, color) => (
        <Menu size={20} color={color} strokeWidth={active ? 2.35 : 1.85} />
      ),
    },
  ];

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const iconColor = isActive ? colors.primary : colors.textSecondary;
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.72}
              onPress={() => onTabPress(tab.id)}
              style={styles.tabButton}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${tab.label} tab`}
            >
              <View style={[styles.iconPill, isActive && styles.iconPillActive]}>
                {tab.renderIcon(isActive, iconColor)}
                {Boolean(tab.badge) && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {tab.badge! > 9 ? '9+' : tab.badge}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  isActive ? styles.activeTabLabel : styles.inactiveTabLabel,
                ]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography, isDark: boolean) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: -2 },
      shadowOpacity: isDark ? 0 : 0.05,
      shadowRadius: 8,
      elevation: 8,
    },
    tabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingTop: spacing.xs + 2,
      paddingHorizontal: spacing.xs,
    },
    tabButton: {
      flex: 1,
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 2,
    },
    iconPill: {
      alignItems: 'center',
      justifyContent: 'center',
      width: 48,
      height: 28,
      borderRadius: borderRadius.full,
      position: 'relative',
    },
    iconPillActive: {
      backgroundColor: colors.primaryLight,
    },
    tabBadge: {
      position: 'absolute',
      top: -2,
      right: 4,
      minWidth: 16,
      height: 16,
      borderRadius: borderRadius.full,
      backgroundColor: colors.error,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
      borderWidth: 1.5,
      borderColor: colors.surface,
    },
    tabBadgeText: {
      color: '#ffffff',
      fontSize: 9,
      fontWeight: '700',
    },
    tabLabel: {
      ...typography.caption,
      fontSize: 11,
      lineHeight: 14,
      marginTop: 3,
      fontWeight: '500',
    },
    activeTabLabel: {
      color: colors.primary,
      fontWeight: '700',
    },
    inactiveTabLabel: {
      color: colors.textSecondary,
    },
  });
