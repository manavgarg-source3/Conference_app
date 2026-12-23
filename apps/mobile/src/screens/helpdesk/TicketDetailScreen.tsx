import { AppText as Text, AppTextInput as TextInput } from '../../components/AppText';
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Lock, Send } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Button } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import {
  useTicketDetail,
  useReplyTicket,
  useCloseTicket,
  useReopenTicket,
} from '../../features/helpdesk/hooks/useHelpdesk';
import { HelpdeskOfflineService } from '../../features/helpdesk/services/helpdesk-offline.service';
import { TicketStatusBadge } from '../../features/helpdesk/components/TicketStatusBadge';
import { TicketPriorityBadge } from '../../features/helpdesk/components/TicketPriorityBadge';
import { MessageBubble } from '../../features/helpdesk/components/MessageBubble';
import type { RootStackParamList } from '../../types/navigation';
import { CATEGORY_LABELS } from '../../types/helpdesk';

interface Props {
  navigation: NativeStackNavigationProp<RootStackParamList, 'TicketDetail'>;
  route: RouteProp<RootStackParamList, 'TicketDetail'>;
}

export const TicketDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const insets = useSafeAreaInsets();
  const { conferenceEditionId, ticketId, ticketNumber } = route.params;
  const { user } = useAuth();
  const scrollViewRef = useRef<any>(null);

  const { data: ticket, isLoading, error, refetch } = useTicketDetail(
    conferenceEditionId,
    ticketId
  );
  const replyMutation = useReplyTicket(conferenceEditionId, ticketId);
  const closeMutation = useCloseTicket(conferenceEditionId);
  const reopenMutation = useReopenTicket(conferenceEditionId);

  const [replyText, setReplyText] = useState('');

  // Load message draft
  useEffect(() => {
    if (user?.id) {
      HelpdeskOfflineService.getDraftMessage(user.id, ticketId).then((draft) => {
        if (draft) setReplyText(draft);
      });
    }
  }, [user?.id, ticketId]);

  const handleReplyChange = (val: string) => {
    setReplyText(val);
    if (user?.id) {
      HelpdeskOfflineService.saveDraftMessage(user.id, ticketId, val);
    }
  };

  const handleSendReply = async () => {
    const text = replyText.trim();
    if (!text) return;

    try {
      await replyMutation.mutateAsync({
        message: text,
      });

      setReplyText('');
      if (user?.id) {
        await HelpdeskOfflineService.clearDraftMessage(user.id, ticketId);
      }
      setTimeout(() => {
        if (scrollViewRef.current?.scrollToEnd) {
          scrollViewRef.current.scrollToEnd({ animated: true });
        }
      }, 200);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to send reply.';
      Alert.alert('Reply Failed', msg);
    }
  };

  const handleCloseTicket = () => {
    Alert.alert(
      'Close Ticket?',
      'Are you sure you want to close this ticket? You can reopen it later if your problem persists.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Ticket',
          style: 'destructive',
          onPress: async () => {
            try {
              await closeMutation.mutateAsync(ticketId);
              Alert.alert('Ticket Closed', 'This support ticket has been closed.');
            } catch (err: any) {
              Alert.alert('Error', err.message || 'Failed to close ticket.');
            }
          },
        },
      ]
    );
  };

  const handleReopenTicket = () => {
    Alert.alert('Reopen Ticket?', 'Would you like to reopen this ticket for further support assistance?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reopen',
        onPress: async () => {
          try {
            await reopenMutation.mutateAsync(ticketId);
            Alert.alert('Ticket Reopened', 'Ticket is now active again.');
          } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to reopen ticket.');
          }
        },
      },
    ]);
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header title={ticketNumber || 'Ticket Details'} onBack={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading conversation...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !ticket) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header title="Ticket Details" onBack={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <Text style={styles.errorText}>Failed to load ticket details.</Text>
          <Button title="Retry" onPress={() => refetch()} variant="secondary" />
        </View>
      </SafeAreaView>
    );
  }

  const isClosed = ticket.status === 'CLOSED';
  const isResolved = ticket.status === 'RESOLVED';
  const categoryLabel = CATEGORY_LABELS[ticket.category] || ticket.category;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title={ticket.ticketNumber}
        onBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 56 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onContentSizeChange={() => {
            if (scrollViewRef.current?.scrollToEnd) {
              scrollViewRef.current.scrollToEnd({ animated: false });
            }
          }}
        >
          {/* Header Card */}
          <View style={styles.ticketHeaderCard}>
            <View style={styles.headerTop}>
              <Text style={styles.ticketNumberText}>{ticket.ticketNumber}</Text>
              <Text style={styles.createdDate}>
                {new Date(ticket.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
              </Text>
            </View>

            <Text style={styles.subjectText}>{ticket.subject}</Text>

            <View style={styles.badgesRow}>
              <TicketStatusBadge status={ticket.status} />
              <TicketPriorityBadge priority={ticket.priority} />
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryBadgeText}>{categoryLabel}</Text>
              </View>
            </View>

            {ticket.session && (
              <View style={styles.sessionBox}>
                <Text style={styles.sessionBoxLabel}>Related Session:</Text>
                <Text style={styles.sessionBoxTitle}>{ticket.session.title}</Text>
              </View>
            )}

            {/* Actions for Ticket */}
            <View style={styles.ticketActionsRow}>
              {!isClosed ? (
                <TouchableOpacity
                  style={styles.actionBtnSecondary}
                  onPress={handleCloseTicket}
                  disabled={closeMutation.isPending}
                >
                  <Text style={styles.actionBtnSecondaryText}>Close Ticket</Text>
                </TouchableOpacity>
              ) : null}

              {isResolved || isClosed ? (
                <TouchableOpacity
                  style={styles.actionBtnPrimary}
                  onPress={handleReopenTicket}
                  disabled={reopenMutation.isPending}
                >
                  <Text style={styles.actionBtnPrimaryText}>Reopen Ticket</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>

          {/* Conversation Thread */}
          <View style={styles.threadDivider}>
            <Text style={styles.threadDividerText}>Conversation History</Text>
          </View>

          {ticket.messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}

          {isClosed && (
            <View style={styles.closedNoticeBox}>
              <Lock size={16} color={colors.textSecondary} strokeWidth={2} />
              <Text style={styles.closedNoticeText}>
                This ticket has been marked closed. Reopen the ticket above to send further messages.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Reply Bar */}
        {!isClosed && (
          <View style={[styles.replyBar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
            <TextInput
              style={styles.replyInput}
              placeholder="Type your reply here..."
              placeholderTextColor={colors.textSecondary}
              value={replyText}
              onChangeText={handleReplyChange}
              multiline
              maxLength={5000}
            />
            <TouchableOpacity
              style={[
                styles.sendButton,
                (!replyText.trim() || replyMutation.isPending) && styles.sendButtonDisabled,
              ]}
              onPress={handleSendReply}
              disabled={!replyText.trim() || replyMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel="Send reply"
            >
              {replyMutation.isPending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <View style={styles.sendContent}>
                  <Send size={14} color="#ffffff" strokeWidth={2.2} />
                  <Text style={styles.sendButtonText}>Send</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.lg,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 14,
    color: colors.error,
    marginBottom: spacing.md,
  },
  ticketHeaderCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  ticketNumberText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  createdDate: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  subjectText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    lineHeight: 24,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  categoryBadge: {
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  categoryBadgeText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  sessionBox: {
    backgroundColor: colors.primaryLight,
    padding: spacing.xs + 2,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.sm,
  },
  sessionBoxLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  sessionBoxTitle: {
    fontSize: 12,
    color: colors.textPrimary,
  },
  ticketActionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionBtnSecondary: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
  },
  actionBtnSecondaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  actionBtnPrimary: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.primary,
  },
  actionBtnPrimaryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  threadDivider: {
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  threadDividerText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  closedNoticeBox: {
    flexDirection: 'row',
    gap: spacing.xs,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  closedNoticeText: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    flex: 1,
  },
  sendContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  replyInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    backgroundColor: colors.background,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    fontSize: 14,
    color: colors.textPrimary,
  },
  sendButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#94a3b8',
  },
  sendButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
});
