import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

export type BottomNavTabId = 'home' | 'people' | 'agenda' | 'menu';

interface BottomNavTabItem {
  id: BottomNavTabId;
  label: string;
  icon: (active: boolean) => React.ReactNode;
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
  const { colors, typography } = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(colors, typography);

  const tabs: BottomNavTabItem[] = [
    {
      id: 'home',
      label: 'Home',
      icon: (active) => (
        <View style={styles.iconWrap}>
          <Text style={[styles.tabIconText, active && styles.activeTabIcon]}>
            {active ? '⌂' : '⌂'}
          </Text>
        </View>
      ),
    },
    {
      id: 'people',
      label: 'People',
      icon: (active) => (
        <View style={styles.iconWrap}>
          <Text style={[styles.tabIconText, active && styles.activeTabIcon]}>
            {active ? '👥' : '👤'}
          </Text>
        </View>
      ),
    },
    {
      id: 'agenda',
      label: 'Agenda',
      icon: (active) => (
        <View style={styles.iconWrap}>
          <Text style={[styles.tabIconText, active && styles.activeTabIcon]}>
            📅
          </Text>
        </View>
      ),
    },
    {
      id: 'menu',
      label: 'Menu',
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
      icon: (active) => (
        <View style={styles.iconWrap}>
          <Text style={[styles.tabIconText, active && styles.activeTabIcon]}>
            ☰
          </Text>
        </View>
      ),
    },
  ];

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.7}
              onPress={() => onTabPress(tab.id)}
              style={styles.tabButton}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${tab.label} tab`}
            >
              <View style={styles.tabIconContainer}>
                {tab.icon(isActive)}
                {Boolean(tab.badge) && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {tab.badge! > 9 ? '9+' : tab.badge}
                    </Text>
                  </View>
                )}
                {isActive && <View style={styles.activeDot} />}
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

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: -3 },
      shadowOpacity: 0.05,
      shadowRadius: 6,
      elevation: 8,
    },
    tabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-around',
      paddingTop: spacing.xs + 2,
    },
    tabButton: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 2,
    },
    tabIconContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      height: 28,
      position: 'relative',
    },
    iconWrap: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabIconText: {
      fontSize: 20,
      color: colors.textMuted,
    },
    activeTabIcon: {
      color: colors.primary,
    },
    activeDot: {
      position: 'absolute',
      bottom: -3,
      width: 4,
      height: 4,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primary,
    },
    tabBadge: {
      position: 'absolute',
      top: -4,
      right: -8,
      minWidth: 16,
      height: 16,
      borderRadius: borderRadius.full,
      backgroundColor: colors.error,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 3,
    },
    tabBadgeText: {
      color: '#ffffff',
      fontSize: 9,
      fontWeight: '700',
    },
    tabLabel: {
      ...typography.caption,
      fontSize: 11,
      marginTop: 2,
      fontWeight: '500',
    },
    activeTabLabel: {
      color: colors.primary,
      fontWeight: '700',
    },
    inactiveTabLabel: {
      color: colors.textMuted,
    },
  });
