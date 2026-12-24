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
import { borderRadius, shadows, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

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
  const { colors, typography, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const styles = createStyles(colors, typography, isDark);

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
          <View style={styles.handleBar} />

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
              <X size={17} color={colors.textSecondary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          <ScrollView style={styles.menuScroll} bounces={false} showsVerticalScrollIndicator={false}>
            {items.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.75}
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
                    item.iconTintBg && !isDark ? { backgroundColor: item.iconTintBg } : null,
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
                      item.destructive && { color: colors.errorText },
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
                <ChevronRight size={17} color={colors.textMuted} strokeWidth={2} />
              </TouchableOpacity>
            ))}

            <View style={styles.divider} />

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                onClose();
                onSignOut();
              }}
              style={[styles.menuItem, styles.signOutItem]}
              accessibilityRole="button"
              accessibilityLabel="Sign out of conference application"
            >
              <View style={[styles.itemIconWrap, { backgroundColor: colors.errorLight }]}>
                <LogOut size={17} color={colors.errorText} strokeWidth={2} />
              </View>
              <View style={styles.itemContent}>
                <Text style={[styles.itemTitle, { color: colors.errorText }]}>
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

const createStyles = (colors: ThemeColors, typography: ThemeTypography, isDark: boolean) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(16, 29, 53, 0.45)',
      justifyContent: 'flex-end',
    },
    backdropTouchable: {
      flex: 1,
    },
    sheetContainer: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: borderRadius.xl,
      borderTopRightRadius: borderRadius.xl,
      borderTopWidth: 1,
      borderColor: colors.border,
      maxHeight: '82%',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      ...(isDark ? {} : shadows.elevated),
    },
    handleBar: {
      width: 38,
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
      width: 42,
      height: 42,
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
      fontSize: 15,
      fontWeight: '700',
    },
    userInfoWrap: {
      flex: 1,
      minWidth: 0,
    },
    userName: {
      ...typography.h3,
      fontSize: 15.5,
      marginBottom: 2,
    },
    userSub: {
      ...typography.caption,
      color: colors.textMuted,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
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
      minHeight: 52,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
    },
    signOutItem: {
      marginTop: spacing.xs,
    },
    itemIconWrap: {
      width: 36,
      height: 36,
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
      color: colors.textMuted,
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
