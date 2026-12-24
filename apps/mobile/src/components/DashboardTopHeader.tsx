import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Bell, ChevronDown, MessageSquare } from 'lucide-react-native';
import { borderRadius, shadows, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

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
      {/* Brand Mark & Conference Selector Pill (matches web topbar) */}
      <TouchableOpacity
        activeOpacity={0.75}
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
            <View style={styles.statusDot} />
            <Text style={styles.editionCodeText} numberOfLines={1}>
              {editionCode}
            </Text>
            <ChevronDown size={13} color={colors.textMuted} strokeWidth={2} />
          </View>
          <Text style={styles.conferenceNameText} numberOfLines={1}>
            {conferenceName}
          </Text>
        </View>
      </TouchableOpacity>

      {/* Action Controls (matches web .icon-button & .profile-button) */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onNotificationsPress}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={`Notifications, ${totalUnread} unread`}
        >
          <Bell size={17} color={colors.textSecondary} strokeWidth={1.9} />
          {totalUnread > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {totalUnread > 99 ? '99+' : totalUnread}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={onHelpdeskPress}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Helpdesk and Support"
        >
          <MessageSquare size={17} color={colors.textSecondary} strokeWidth={1.9} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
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
  isDark: boolean,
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
      minHeight: 60,
    },
    conferenceSelector: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      minHeight: 40,
      marginRight: spacing.sm,
      paddingVertical: 2,
    },
    logoBadge: {
      width: 36,
      height: 36,
      borderRadius: borderRadius.md,
      backgroundColor: colors.brand900,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.sm + 2,
      ...(isDark ? {} : shadows.card),
    },
    logoChar: {
      color: '#ffffff',
      fontSize: 16,
      fontWeight: '700',
    },
    titleWrap: {
      flex: 1,
      minWidth: 0,
    },
    codeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    editionCodeText: {
      fontSize: 13.5,
      fontWeight: '700',
      color: colors.brand950,
      letterSpacing: -0.2,
      flexShrink: 1,
    },
    conferenceNameText: {
      ...typography.caption,
      fontSize: 11.5,
      lineHeight: 15,
      color: colors.textMuted,
      fontWeight: '500',
    },
    actionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      position: 'relative',
    },
    badge: {
      position: 'absolute',
      top: -4,
      right: -4,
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
      width: 36,
      height: 36,
      borderRadius: borderRadius.full,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    avatarInitials: {
      fontSize: 12.5,
      fontWeight: '700',
      color: colors.primaryText,
    },
  });
