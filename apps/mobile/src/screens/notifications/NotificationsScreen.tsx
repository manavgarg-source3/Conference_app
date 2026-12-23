import { AppText as Text } from '../../components/AppText';
import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Badge, Button } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import {
  useNotificationsList,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
} from '../../features/notifications/hooks/useNotifications';
import { NotificationNavigationService } from '../../features/notifications/notification-navigation.service';
import type { RootStackParamList } from '../../types/navigation';
import type { NotificationRecord, NotificationType } from '../../types/notification';

type Tab = 'ALL' | 'UNREAD';
type CategoryFilter = 'ALL' | 'ANNOUNCEMENTS' | 'SCHEDULE' | 'TRANSPORT' | 'SUPPORT' | 'SURVEYS';

interface Props {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Notifications'>;
  route: RouteProp<RootStackParamList, 'Notifications'>;
}

export const NotificationsScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const conferenceEditionId = route.params?.conferenceEditionId;
  const [activeTab, setActiveTab] = useState<Tab>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [selectedNotification, setSelectedNotification] = useState<NotificationRecord | null>(null);

  const { data, isLoading, isRefetching, refetch } = useNotificationsList({
    unreadOnly: activeTab === 'UNREAD',
    conferenceEditionId,
  });

  const markAsReadMutation = useMarkNotificationAsRead();
  const markAllReadMutation = useMarkAllNotificationsAsRead();

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount ?? 0;

  const filteredNotifications = useMemo(() => {
    if (categoryFilter === 'ALL') return notifications;
    return notifications.filter((item) => {
      switch (categoryFilter) {
        case 'ANNOUNCEMENTS':
          return item.type === 'ANNOUNCEMENT';
        case 'SCHEDULE':
          return item.type === 'SCHEDULE_UPDATE' || item.type === 'SESSION_REMINDER';
        case 'TRANSPORT':
          return item.type === 'TRANSPORT_ALERT';
        case 'SUPPORT':
          return item.type === 'SUPPORT_TICKET';
        case 'SURVEYS':
          return item.type === 'SURVEY_INVITE';
        default:
          return true;
      }
    });
  }, [notifications, categoryFilter]);

  const handleTapNotification = (notification: NotificationRecord) => {
    if (!notification.isRead) {
      markAsReadMutation.mutate(notification.id);
    }
    NotificationNavigationService.handleNotificationNavigation(notification);
    setSelectedNotification(notification);
  };

  const handleOpenAction = (notification: NotificationRecord) => {
    setSelectedNotification(null);
    const actionUrl = notification.data?.actionButtonUrl as string | undefined;
    if (actionUrl) {
      Linking.openURL(actionUrl).catch(() => {});
      return;
    }
    NotificationNavigationService.handleNotificationNavigation(notification);
  };

  const handleMarkAllAsRead = () => {
    markAllReadMutation.mutate(conferenceEditionId);
  };

  const getTypeBadgeVariant = (
    type: NotificationType
  ): 'primary' | 'success' | 'warning' | 'error' | 'neutral' => {
    switch (type) {
      case 'ANNOUNCEMENT':
        return 'primary';
      case 'SCHEDULE_UPDATE':
      case 'SESSION_REMINDER':
        return 'warning';
      case 'TRANSPORT_ALERT':
      case 'EMERGENCY':
        return 'error';
      case 'SURVEY_INVITE':
      case 'CERTIFICATE':
        return 'success';
      case 'SUPPORT_TICKET':
        return 'primary';
      case 'GENERAL':
      default:
        return 'neutral';
    }
  };

  const formatTimestamp = (isoString: string): string => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title="Notifications"
        onBack={() => navigation.goBack()}
        rightAction={
          unreadCount > 0
            ? {
                label: 'Mark all read',
                onPress: handleMarkAllAsRead,
              }
            : undefined
        }
      />

      <View style={styles.container}>
        {/* Read / Unread Tabs */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'ALL' && styles.activeTab]}
            onPress={() => setActiveTab('ALL')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'ALL' }}
          >
            <Text style={[styles.tabText, activeTab === 'ALL' && styles.activeTabText]}>
              All ({data?.total ?? notifications.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'UNREAD' && styles.activeTab]}
            onPress={() => setActiveTab('UNREAD')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'UNREAD' }}
          >
            <Text style={[styles.tabText, activeTab === 'UNREAD' && styles.activeTabText]}>
              Unread {unreadCount > 0 ? `(${unreadCount})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Category Horizontal Filter Chips */}
        <View style={styles.categoryContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryChips}>
            {[
              { id: 'ALL', label: 'All' },
              { id: 'ANNOUNCEMENTS', label: 'Announcements' },
              { id: 'SCHEDULE', label: 'Schedule' },
              { id: 'TRANSPORT', label: 'Transport' },
              { id: 'SUPPORT', label: 'Support' },
              { id: 'SURVEYS', label: 'Surveys' },
            ].map((chip) => {
              const isSelected = categoryFilter === chip.id;
              return (
                <TouchableOpacity
                  key={chip.id}
                  style={[styles.categoryChip, isSelected && styles.activeCategoryChip]}
                  onPress={() => setCategoryFilter(chip.id as any)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.categoryChipText, isSelected && styles.activeCategoryChipText]}>
                    {chip.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* List Content */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={async () => {
                await refetch();
              }}
              tintColor={colors.primary}
            />
          }
        >
          {isLoading && !isRefetching ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : filteredNotifications.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <Bell size={28} color={colors.primary} strokeWidth={1.8} />
              </View>
              <Text style={styles.emptyTitle}>
                {activeTab === 'UNREAD' ? 'No unread notifications' : 'No notifications yet'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {activeTab === 'UNREAD'
                  ? "You're all caught up with conference updates!"
                  : 'Important announcements and alerts will appear here.'}
              </Text>
            </View>
          ) : (
            filteredNotifications.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.notificationCard, !item.isRead && styles.unreadCard]}
                onPress={() => handleTapNotification(item)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${item.isRead ? 'read' : 'unread'}`}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.typeRow}>
                    {!item.isRead && <View style={styles.unreadDot} />}
                    <Badge
                      label={item.type.replace(/_/g, ' ')}
                      variant={getTypeBadgeVariant(item.type)}
                    />
                    {Boolean(item.conference?.name) && (
                      <Text style={styles.conferenceName} numberOfLines={1}>
                        {item.conference?.name}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.timestamp}>{formatTimestamp(item.createdAt)}</Text>
                </View>

                <Text style={[styles.title, !item.isRead && styles.unreadTitle]}>{item.title}</Text>
                <Text style={styles.body} numberOfLines={3}>
                  {item.body}
                </Text>

                {item.priority === 'URGENT' && (
                  <View style={styles.urgentFlag}>
                    <Text style={styles.urgentText}>⚠️ URGENT</Text>
                  </View>
                )}
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      </View>

      {/* Notification Detail Modal */}
      {selectedNotification && (
        <Modal
          visible={Boolean(selectedNotification)}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedNotification(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Badge
                  label={selectedNotification.type.replace(/_/g, ' ')}
                  variant={getTypeBadgeVariant(selectedNotification.type)}
                />
                <Text style={styles.modalTimestamp}>
                  {formatTimestamp(selectedNotification.createdAt)}
                </Text>
              </View>

              <Text style={styles.modalTitle}>{selectedNotification.title}</Text>
              <ScrollView style={styles.modalBodyScroll}>
                <Text style={styles.modalBody}>{selectedNotification.body}</Text>
              </ScrollView>

              <View style={styles.modalActions}>
                <Button
                  title="Close"
                  variant="outline"
                  onPress={() => setSelectedNotification(null)}
                  style={styles.modalBtn}
                />
                <Button
                  title={
                    (selectedNotification.data?.actionButtonText as string) || 'Open'
                  }
                  variant="primary"
                  onPress={() => handleOpenAction(selectedNotification)}
                  style={styles.modalBtn}
                />
              </View>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flex: 1,
    },
    tabsContainer: {
      flexDirection: 'row',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: spacing.sm,
    },
    tab: {
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surfaceSubtle,
    },
    activeTab: {
      backgroundColor: colors.primaryLight,
    },
    tabText: {
      fontSize: 13,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    activeTabText: {
      color: colors.primary,
      fontWeight: '700',
    },
    categoryContainer: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: spacing.xs,
    },
    categoryChips: {
      paddingHorizontal: spacing.md,
      gap: spacing.xs,
      flexDirection: 'row',
      alignItems: 'center',
    },
    categoryChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    activeCategoryChip: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    categoryChipText: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    activeCategoryChipText: {
      color: colors.primary,
      fontWeight: '700',
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    centerContainer: {
      paddingTop: 80,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyContainer: {
      paddingTop: 80,
      paddingHorizontal: spacing.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyIconCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      marginBottom: spacing.xs,
      textAlign: 'center',
    },
    emptySubtitle: {
      ...typography.bodySecondary,
      textAlign: 'center',
      lineHeight: 20,
    },
    notificationCard: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.md,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    unreadCard: {
      backgroundColor: colors.surface,
      borderColor: colors.primary,
      borderLeftWidth: 4,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.xs,
    },
    typeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flex: 1,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.primary,
      marginRight: 2,
    },
    conferenceName: {
      fontSize: 11,
      color: colors.textSecondary,
      flexShrink: 1,
      marginLeft: 4,
    },
    timestamp: {
      fontSize: 11,
      color: colors.textSecondary,
    },
    title: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.textPrimary,
      marginBottom: 4,
    },
    unreadTitle: {
      fontWeight: '700',
      color: colors.textPrimary,
    },
    body: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    urgentFlag: {
      marginTop: spacing.xs,
      alignSelf: 'flex-start',
    },
    urgentText: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.errorText,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      padding: spacing.lg,
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      padding: spacing.lg,
      maxHeight: '80%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    modalTimestamp: {
      fontSize: 12,
      color: colors.textSecondary,
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    modalBodyScroll: {
      maxHeight: 200,
      marginBottom: spacing.lg,
    },
    modalBody: {
      ...typography.bodyPrimary,
      color: colors.textSecondary,
      lineHeight: 22,
    },
    modalActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    modalBtn: {
      flex: 1,
    },
  });
