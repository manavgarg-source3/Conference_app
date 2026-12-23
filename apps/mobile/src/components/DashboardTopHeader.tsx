import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Bell, ChevronDown, MessageSquare } from 'lucide-react-native';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface DashboardTopHeaderProps {
  conferenceName: string;
  editionCode: string;
  unreadNotifications?: number;
  unreadAlerts?: number;
  userInitials?: string;
  onNotificationsPress: () => void;
  onHelpdeskPress: () => void;
  onProfilePress: () => void;
  onSwitchConference: () => void;
}

export const DashboardTopHeader: React.FC<DashboardTopHeaderProps> = ({
  conferenceName,
  editionCode,
  unreadNotifications = 0,
  unreadAlerts = 0,
  userInitials = 'MG',
  onNotificationsPress,
  onHelpdeskPress,
  onProfilePress,
  onSwitchConference,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);

  const totalUnread = unreadNotifications + unreadAlerts;
  const logoInitial = editionCode ? editionCode.charAt(0).toUpperCase() : 'C';

  return (
    <View style={styles.container}>
      {/* Brand Icon & Conference Selector Pill (left) */}
      <TouchableOpacity
        activeOpacity={0.72}
        onPress={onSwitchConference}
        style={styles.conferenceSelector}
        accessibilityRole="button"
        accessibilityLabel={`Selected conference ${editionCode}, tap to switch conference`}
      >
        <View style={styles.logoBadge}>
          <Text style={styles.logoChar}>{logoInitial}</Text>
        </View>
        <View style={styles.titleWrap}>
          <View style={styles.codeRow}>
            <Text style={styles.editionCodeText} numberOfLines={1}>
              {editionCode}
            </Text>
            <ChevronDown size={14} color={colors.textSecondary} strokeWidth={2.2} />
          </View>
          <Text style={styles.conferenceNameText} numberOfLines={1}>
            {conferenceName}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Action Icons (right) */}
      <View style={styles.actionsRow}>
        {/* Notification Bell */}
        <TouchableOpacity
          activeOpacity={0.72}
          onPress={onNotificationsPress}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={`Notifications, ${totalUnread} unread`}
        >
          <Bell size={18} color={colors.textPrimary} strokeWidth={2} />
          {totalUnread > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {totalUnread > 99 ? '99+' : totalUnread}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Support Chat Icon */}
        <TouchableOpacity
          activeOpacity={0.72}
          onPress={onHelpdeskPress}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Helpdesk and Support"
        >
          <MessageSquare size={18} color={colors.textPrimary} strokeWidth={2} />
        </TouchableOpacity>

        {/* User Initials Avatar Circle */}
        <TouchableOpacity
          activeOpacity={0.72}
          onPress={onProfilePress}
          style={styles.avatarButton}
          accessibilityRole="button"
          accessibilityLabel="My Profile"
        >
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{userInitials}</Text>
          </View>
        </TouchableOpacity>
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
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    conferenceSelector: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      minHeight: 42,
      marginRight: spacing.sm,
      paddingVertical: 2,
    },
    logoBadge: {
      width: 36,
      height: 36,
      borderRadius: borderRadius.md,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 2,
    },
    logoChar: {
      color: '#ffffff',
      fontSize: 17,
      fontWeight: '800',
    },
    titleWrap: {
      flex: 1,
      minWidth: 0,
    },
    codeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    editionCodeText: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.textPrimary,
      letterSpacing: -0.2,
      flexShrink: 1,
    },
    conferenceNameText: {
      ...typography.caption,
      fontSize: 11.5,
      lineHeight: 15,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: borderRadius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? '#1e293b' : colors.surfaceSubtle,
      position: 'relative',
    },
    badge: {
      position: 'absolute',
      top: 0,
      right: 0,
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
    badgeText: {
      color: '#ffffff',
      fontSize: 9,
      fontWeight: '700',
    },
    avatarButton: {
      marginLeft: 2,
    },
    avatarCircle: {
      width: 38,
      height: 38,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: colors.primary,
    },
    avatarInitials: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.primary,
    },
  });
