import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import { CATEGORY_LABELS, type SupportTicketSummary } from '../../../types/helpdesk';
import { TicketStatusBadge } from './TicketStatusBadge';
import { TicketPriorityBadge } from './TicketPriorityBadge';

interface Props {
  ticket: SupportTicketSummary;
  onPress: () => void;
}

export const TicketCard: React.FC<Props> = ({ ticket, onPress }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const categoryLabel = CATEGORY_LABELS[ticket.category] || ticket.category;
  const formattedDate = new Date(ticket.createdAt).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={`Ticket ${ticket.ticketNumber}: ${ticket.subject}`}
    >
      <View style={styles.topRow}>
        <Text style={styles.ticketNumber}>{ticket.ticketNumber}</Text>
        <Text style={styles.date}>{formattedDate}</Text>
      </View>

      <Text style={styles.subject} numberOfLines={2}>
        {ticket.subject}
      </Text>

      <View style={styles.badgesRow}>
        <TicketStatusBadge status={ticket.status} />
        <TicketPriorityBadge priority={ticket.priority} />
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryText} numberOfLines={1}>
            {categoryLabel}
          </Text>
        </View>
      </View>

      {ticket.latestResponse && (
        <View style={styles.responseContainer}>
          <View style={styles.responseHeader}>
            <Text style={styles.responseAuthor}>
              {ticket.latestResponse.isSupport ? '💬 Support Staff' : '👤 You'}
            </Text>
          </View>
          <Text style={styles.responseText} numberOfLines={2}>
            {ticket.latestResponse.message}
          </Text>
        </View>
      )}

      <View style={styles.footerRow}>
        <Text style={styles.metaCount}>
          {ticket.messageCount} {ticket.messageCount === 1 ? 'message' : 'messages'}
          {ticket.attachmentCount > 0 ? ` · 📎 ${ticket.attachmentCount}` : ''}
        </Text>
        <Text style={styles.viewLink}>View Details →</Text>
      </View>
    </TouchableOpacity>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  ticketNumber: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.5,
  },
  date: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  subject: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    lineHeight: 22,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
    marginBottom: spacing.sm,
  },
  categoryBadge: {
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  categoryText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  responseContainer: {
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  responseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  responseAuthor: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  responseText: {
    fontSize: 13,
    color: colors.textPrimary,
    lineHeight: 18,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaCount: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  viewLink: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
});
