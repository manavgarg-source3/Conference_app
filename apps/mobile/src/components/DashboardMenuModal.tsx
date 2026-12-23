import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, LogOut, X } from 'lucide-react-native';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

export interface DashboardMenuItem {
  id: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  iconTintBg?: string;
  badge?: string | number | null;
  onPress: () => void;
  destructive?: boolean;
}

interface DashboardMenuModalProps {
  visible: boolean;
  onClose: () => void;
  conferenceName: string;
  participantName: string;
  registrationId: string;
  items: DashboardMenuItem[];
  onSignOut: () => void;
}

export const DashboardMenuModal: React.FC<DashboardMenuModalProps> = ({
  visible,
  onClose,
  conferenceName,
  participantName,
  registrationId,
  items,
  onSignOut,
}) => {
  const { colors, typography } = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(colors, typography);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={styles.backdropTouchable}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={[styles.sheetContainer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          {/* Sheet Handle */}
          <View style={styles.handleBar} />

          {/* User Info Header */}
          <View style={styles.headerRow}>
            <View style={styles.avatarWrap}>
              <Text style={styles.avatarText}>
                {participantName
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2) || 'P'}
              </Text>
            </View>
            <View style={styles.userInfoWrap}>
              <Text style={styles.userName} numberOfLines={1}>
                {participantName}
              </Text>
              <Text style={styles.userSub} numberOfLines={1}>
                Reg: {registrationId} • {conferenceName}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Close menu"
            >
              <X size={18} color={colors.textSecondary} strokeWidth={2.2} />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          {/* Menu Items List */}
          <ScrollView style={styles.menuScroll} bounces={false} showsVerticalScrollIndicator={false}>
            {items.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.72}
                onPress={() => {
                  onClose();
                  item.onPress();
                }}
                style={styles.menuItem}
                accessibilityRole="button"
                accessibilityLabel={item.title}
              >
                <View
                  style={[
                    styles.itemIconWrap,
                    item.iconTintBg ? { backgroundColor: item.iconTintBg } : null,
                  ]}
                >
                  {typeof item.icon === 'string' ? (
                    <Text style={styles.itemIcon}>{item.icon}</Text>
                  ) : (
                    item.icon
                  )}
                </View>
                <View style={styles.itemContent}>
                  <Text
                    style={[
                      styles.itemTitle,
                      item.destructive && { color: colors.error },
                    ]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  {Boolean(item.subtitle) && (
                    <Text style={styles.itemSub} numberOfLines={1}>
                      {item.subtitle}
                    </Text>
                  )}
                </View>
                {item.badge !== undefined && item.badge !== null && (
                  <View style={styles.itemBadge}>
                    <Text style={styles.itemBadgeText}>{item.badge}</Text>
                  </View>
                )}
                <ChevronRight size={18} color={colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
            ))}

            <View style={styles.divider} />

            {/* Sign Out Button */}
            <TouchableOpacity
              activeOpacity={0.72}
              onPress={() => {
                onClose();
                onSignOut();
              }}
              style={[styles.menuItem, styles.signOutItem]}
              accessibilityRole="button"
              accessibilityLabel="Sign out of conference application"
            >
              <View style={[styles.itemIconWrap, { backgroundColor: colors.errorLight }]}>
                <LogOut size={18} color={colors.error} strokeWidth={2} />
              </View>
              <View style={styles.itemContent}>
                <Text style={[styles.itemTitle, { color: colors.error }]}>
                  Sign Out
                </Text>
              </View>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.45)',
      justifyContent: 'flex-end',
    },
    backdropTouchable: {
      flex: 1,
    },
    sheetContainer: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
      maxHeight: '82%',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.15,
      shadowRadius: 12,
      elevation: 20,
    },
    handleBar: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: 'center',
      marginBottom: spacing.md,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingBottom: spacing.sm,
    },
    avatarWrap: {
      width: 44,
      height: 44,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    avatarText: {
      color: colors.primary,
      fontSize: 16,
      fontWeight: '700',
    },
    userInfoWrap: {
      flex: 1,
      minWidth: 0,
    },
    userName: {
      ...typography.h3,
      fontSize: 16,
      marginBottom: 2,
    },
    userSub: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    closeBtn: {
      width: 36,
      height: 36,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: spacing.sm,
    },
    menuScroll: {
      maxHeight: 420,
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 54,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.xs,
    },
    signOutItem: {
      marginTop: spacing.xs,
    },
    itemIconWrap: {
      width: 38,
      height: 38,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    itemIcon: {
      fontSize: 18,
    },
    itemContent: {
      flex: 1,
      minWidth: 0,
      marginRight: spacing.xs,
    },
    itemTitle: {
      ...typography.bodySecondary,
      fontSize: 14,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    itemSub: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: 1,
    },
    itemBadge: {
      backgroundColor: colors.error,
      borderRadius: borderRadius.full,
      paddingHorizontal: 7,
      paddingVertical: 2,
      marginRight: spacing.xs,
    },
    itemBadgeText: {
      color: '#ffffff',
      fontSize: 10,
      fontWeight: '700',
    },
  });
