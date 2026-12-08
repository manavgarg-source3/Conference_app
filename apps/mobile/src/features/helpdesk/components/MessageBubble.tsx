import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Linking
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { SupportMessage } from '../../../types/helpdesk';

interface Props {
  message: SupportMessage;
}

export const MessageBubble: React.FC<Props> = ({ message }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const isSupport = message.isSupport;
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const date = new Date(message.createdAt).toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });

  const openAttachment = (url: string) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      Linking.openURL(url).catch(() => {});
    }
  };

  return (
    <View style={[styles.container, isSupport ? styles.containerSupport : styles.containerUser]}>
      <View style={styles.headerRow}>
        <Text style={[styles.senderName, isSupport && styles.senderNameSupport]}>
          {isSupport ? `💬 ${message.senderName} (Support)` : '👤 You'}
        </Text>
        <Text style={styles.timestamp}>{date} · {time}</Text>
      </View>

      <View style={[styles.bubble, isSupport ? styles.bubbleSupport : styles.bubbleUser]}>
        <Text style={[styles.messageText, isSupport ? styles.textSupport : styles.textUser]}>
          {message.message}
        </Text>

        {message.attachments && message.attachments.length > 0 && (
          <View style={styles.attachmentList}>
            {message.attachments.map((att, idx) => (
              <TouchableOpacity
                key={att.id || `att-${idx}`}
                style={styles.attachmentItem}
                onPress={() => openAttachment(att.fileUrl)}
                activeOpacity={0.7}
              >
                <Text style={styles.attachmentIcon}>📎</Text>
                <Text style={styles.attachmentName} numberOfLines={1}>
                  {att.fileName}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    marginVertical: spacing.xs,
    maxWidth: '85%',
  },
  containerSupport: {
    alignSelf: 'flex-start',
  },
  containerUser: {
    alignSelf: 'flex-end',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: 3,
    paddingHorizontal: 4,
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  senderNameSupport: {
    color: colors.primary,
  },
  timestamp: {
    fontSize: 10,
    color: colors.textMuted,
  },
  bubble: {
    borderRadius: borderRadius.md,
    padding: spacing.sm + 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 1,
    elevation: 1,
  },
  bubbleSupport: {
    backgroundColor: colors.surfaceSubtle,
    borderTopLeftRadius: 2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleUser: {
    backgroundColor: colors.primary,
    borderTopRightRadius: 2,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  textSupport: {
    color: colors.textPrimary,
  },
  textUser: {
    color: '#ffffff',
  },
  attachmentList: {
    marginTop: spacing.xs,
    gap: 4,
  },
  attachmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: 4,
  },
  attachmentIcon: {
    fontSize: 12,
    marginRight: 4,
  },
  attachmentName: {
    fontSize: 12,
    color: colors.textPrimary,
    flex: 1,
  },
});
