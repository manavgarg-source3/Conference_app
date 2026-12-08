import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet
} from 'react-native';
import { spacing, borderRadius, useAppTheme } from '../../../theme';
import { PRIORITY_LABELS, type SupportTicketPriority } from '../../../types/helpdesk';

interface Props {
  priority: SupportTicketPriority;
}

export const TicketPriorityBadge: React.FC<Props> = ({ priority }) => {
  const { colors } = useAppTheme();
  const label = PRIORITY_LABELS[priority] || priority;

  let bg = colors.surfaceSubtle;
  let text = colors.textSecondary;

  switch (priority) {
    case 'LOW':
      bg = colors.surfaceSubtle;
      text = colors.textSecondary;
      break;
    case 'NORMAL':
      bg = colors.primaryLight;
      text = colors.primary;
      break;
    case 'HIGH':
      bg = colors.warningLight;
      text = colors.warningText;
      break;
    case 'URGENT':
      bg = colors.errorLight;
      text = colors.errorText;
      break;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]} accessibilityRole="text" accessibilityLabel={`Priority: ${label}`}>
      <Text style={[styles.text, { color: text }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
});
