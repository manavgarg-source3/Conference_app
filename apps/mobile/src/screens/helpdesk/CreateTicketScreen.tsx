import { AppText as Text, AppTextInput as TextInput } from '../../components/AppText';
import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Button, KeyboardAwareScrollView } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { useCreateTicket } from '../../features/helpdesk/hooks/useHelpdesk';
import { HelpdeskOfflineService } from '../../features/helpdesk/services/helpdesk-offline.service';
import type { RootStackParamList } from '../../types/navigation';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  type SupportTicketCategory,
  type SupportTicketPriority,
} from '../../types/helpdesk';

interface Props {
  navigation: NativeStackNavigationProp<RootStackParamList, 'CreateTicket'>;
  route: RouteProp<RootStackParamList, 'CreateTicket'>;
}

const CATEGORIES: SupportTicketCategory[] = [
  'REGISTRATION',
  'LOGIN_ACCOUNT',
  'PAYMENT_INVOICE',
  'CONFERENCE_INFO',
  'PROGRAMME_SCHEDULE',
  'SESSION_SPEAKER',
  'VENUE_FACILITIES',
  'TRANSPORT_ACCOMMODATION',
  'CERTIFICATE',
  'TECHNICAL_PROBLEM',
  'OTHER',
];

const PRIORITIES: SupportTicketPriority[] = ['LOW', 'NORMAL', 'HIGH', 'URGENT'];

export const CreateTicketScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId, initialCategory, sessionId, sessionTitle } = route.params;
  const { user } = useAuth();
  const createMutation = useCreateTicket(conferenceEditionId);

  const [category, setCategory] = useState<SupportTicketCategory>(
    (initialCategory as SupportTicketCategory) || 'REGISTRATION'
  );
  const [priority, setPriority] = useState<SupportTicketPriority>('NORMAL');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [isDraftLoaded, setIsDraftLoaded] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Load draft on mount
  useEffect(() => {
    if (user?.id) {
      HelpdeskOfflineService.getDraftTicket(user.id, conferenceEditionId).then((draft) => {
        if (draft) {
          if (draft.subject) setSubject(draft.subject);
          if (draft.description) setDescription(draft.description);
          if (draft.category) setCategory(draft.category);
          if (draft.priority) setPriority(draft.priority);
        }
        setIsDraftLoaded(true);
      });
    } else {
      setIsDraftLoaded(true);
    }
  }, [user?.id, conferenceEditionId]);

  // Persist draft on edit
  const handleSubjectChange = (val: string) => {
    setSubject(val);
    setValidationError(null);
    if (user?.id) {
      HelpdeskOfflineService.saveDraftTicket(user.id, conferenceEditionId, {
        subject: val,
        description,
        category,
        priority,
      });
    }
  };

  const handleDescriptionChange = (val: string) => {
    setDescription(val);
    setValidationError(null);
    if (user?.id) {
      HelpdeskOfflineService.saveDraftTicket(user.id, conferenceEditionId, {
        subject,
        description: val,
        category,
        priority,
      });
    }
  };

  const handleBack = () => {
    if (subject.trim() || description.trim()) {
      Alert.alert(
        'Save Draft & Exit?',
        'Your progress has been preserved locally and can be resumed later.',
        [
          { text: 'Discard', style: 'destructive', onPress: async () => {
            if (user?.id) await HelpdeskOfflineService.clearDraftTicket(user.id, conferenceEditionId);
            navigation.goBack();
          }},
          { text: 'Keep Draft & Exit', onPress: () => navigation.goBack() },
          { text: 'Continue Editing', style: 'cancel' },
        ]
      );
    } else {
      navigation.goBack();
    }
  };

  const handleSubmit = async () => {
    const trimmedSubject = subject.trim();
    const trimmedDescription = description.trim();

    if (trimmedSubject.length < 3) {
      setValidationError('Subject must be at least 3 characters.');
      return;
    }
    if (trimmedDescription.length < 10) {
      setValidationError('Please provide more detail in the description (at least 10 characters).');
      return;
    }

    try {
      const created = await createMutation.mutateAsync({
        subject: trimmedSubject,
        description: trimmedDescription,
        category,
        priority,
        sessionId,
      });

      // Clear draft on successful creation
      if (user?.id) {
        await HelpdeskOfflineService.clearDraftTicket(user.id, conferenceEditionId);
      }

      Alert.alert(
        'Ticket Submitted',
        `Ticket #${created.ticketNumber} has been logged. Our conference support team will review and reply shortly.`,
        [
          {
            text: 'View Ticket',
            onPress: () => {
              navigation.replace('TicketDetail', {
                conferenceEditionId,
                ticketId: created.id,
                ticketNumber: created.ticketNumber,
              });
            },
          },
        ]
      );
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to submit ticket. Please try again.';
      Alert.alert('Submission Error', msg);
    }
  };

  if (!isDraftLoaded) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header title="New Support Ticket" onBack={handleBack} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header title="New Support Ticket" onBack={handleBack} />

      <KeyboardAwareScrollView
        headerOffset={56}
        containerStyle={styles.container}
        contentContainerStyle={styles.content}
      >
        {sessionTitle && (
          <View style={styles.sessionBanner}>
            <Text style={styles.sessionBannerLabel}>Related Session:</Text>
            <Text style={styles.sessionBannerTitle} numberOfLines={1}>
              {sessionTitle}
            </Text>
          </View>
        )}

        {validationError && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{validationError}</Text>
          </View>
        )}

        {/* Category Picker */}
        <Text style={styles.label}>Category *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
          {CATEGORIES.map((cat) => {
            const isSelected = category === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, isSelected && styles.categoryChipActive]}
                onPress={() => setCategory(cat)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[styles.categoryChipText, isSelected && styles.categoryChipTextActive]}>
                  {CATEGORY_LABELS[cat]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Priority Picker */}
        <Text style={styles.label}>Priority</Text>
        <View style={styles.priorityRow}>
          {PRIORITIES.map((p) => {
            const isSelected = priority === p;
            return (
              <TouchableOpacity
                key={p}
                style={[styles.priorityChip, isSelected && styles.priorityChipActive]}
                onPress={() => setPriority(p)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[styles.priorityChipText, isSelected && styles.priorityChipTextActive]}>
                  {PRIORITY_LABELS[p]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Subject Input */}
        <Text style={styles.label}>Subject *</Text>
        <TextInput
          style={styles.textInput}
          placeholder="Brief summary of your question or issue"
          placeholderTextColor={colors.textSecondary}
          value={subject}
          onChangeText={handleSubjectChange}
          maxLength={255}
        />
        <Text style={styles.counter}>{subject.length}/255</Text>

        {/* Description Input */}
        <Text style={styles.label}>Detailed Description *</Text>
        <TextInput
          style={[styles.textInput, styles.textArea]}
          placeholder="Please explain the problem with as much context as possible..."
          placeholderTextColor={colors.textSecondary}
          value={description}
          onChangeText={handleDescriptionChange}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          maxLength={5000}
        />
        <Text style={styles.counter}>{description.length}/5000</Text>

        <View style={styles.submitContainer}>
          <Button
            title={createMutation.isPending ? 'Submitting...' : 'Submit Support Ticket'}
            onPress={handleSubmit}
            variant="primary"
            disabled={createMutation.isPending}
          />
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionBanner: {
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  sessionBannerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 2,
  },
  sessionBannerTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  errorBanner: {
    backgroundColor: colors.errorLight,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.error,
  },
  errorBannerText: {
    fontSize: 13,
    color: colors.errorText,
    fontWeight: '500',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
  },
  categoryScroll: {
    marginBottom: spacing.sm,
  },
  categoryChip: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.md,
    marginRight: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  categoryChipTextActive: {
    color: '#ffffff',
  },
  priorityRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  priorityChip: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingVertical: spacing.xs + 2,
    alignItems: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  priorityChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  priorityChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  priorityChipTextActive: {
    color: '#ffffff',
  },
  textInput: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
    color: colors.textPrimary,
  },
  textArea: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  counter: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'right',
    marginTop: 2,
    marginBottom: spacing.xs,
  },
  submitContainer: {
    marginTop: spacing.lg,
  },
});
