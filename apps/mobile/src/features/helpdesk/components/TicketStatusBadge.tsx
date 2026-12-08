import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import { STATUS_LABELS, type SupportTicketStatus } from '../../../types/helpdesk';

interface Props {
  status: SupportTicketStatus;
}

export const TicketStatusBadge: React.FC<Props> = ({ status }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const label = STATUS_LABELS[status] || status;

  let bg = colors.surfaceSubtle;
  let text = colors.textSecondary;

  switch (status) {
    case 'OPEN':
      bg = colors.primaryLight;
      text = colors.primary;
      break;
    case 'ASSIGNED':
      bg = colors.primaryLight;
      text = colors.primary;
      break;
    case 'IN_PROGRESS':
      bg = colors.primaryLight;
      text = colors.primary;
      break;
    case 'WAITING_FOR_PARTICIPANT':
      bg = colors.warningLight;
      text = colors.warningText;
      break;
    case 'RESOLVED':
      bg = colors.successLight;
      text = colors.successText;
      break;
    case 'CLOSED':
      bg = colors.surfaceSubtle;
      text = colors.textSecondary;
      break;
    case 'REOPENED':
      bg = colors.errorLight;
      text = colors.errorText;
      break;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]} accessibilityRole="text" accessibilityLabel={`Status: ${label}`}>
      <Text style={[styles.text, { color: text }]}>{label}</Text>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
