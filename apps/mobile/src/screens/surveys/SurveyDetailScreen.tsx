import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Card, Badge, Button, OfflineBanner } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useSurveyDetail } from '../../features/surveys/hooks/useSurveys';
import { QuestionRenderer } from '../../features/surveys/components';
import type { RootStackParamList } from '../../types/navigation';
import type { SurveyAnswerSubmission } from '../../types/survey';

interface SurveyDetailScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'SurveyDetail'>;
  route: RouteProp<RootStackParamList, 'SurveyDetail'>;
}

export const SurveyDetailScreen: React.FC<SurveyDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId, surveyId, surveyTitle } = route.params;

  const {
    survey,
    isLoading,
    error,
    submitSurvey,
    isSubmitting,
  } = useSurveyDetail(conferenceEditionId, surveyId);

  // Form state holding answers keyed by questionId
  const [answers, setAnswers] = useState<Record<string, SurveyAnswerSubmission>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [submissionSuccess, setSubmissionSuccess] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string>('');

  const isExpired = survey?.endDate
    ? new Date(survey.endDate).getTime() < Date.now()
    : false;
  const isReadOnly = Boolean(survey?.isCompleted || isExpired || submissionSuccess);

  const handleAnswerChange = (ans: SurveyAnswerSubmission) => {
    setAnswers((prev) => ({
      ...prev,
      [ans.questionId]: ans,
    }));
    // Clear validation error when answered
    if (validationErrors[ans.questionId]) {
      setValidationErrors((prev) => {
        const next = { ...prev };
        delete next[ans.questionId];
        return next;
      });
    }
  };

  const validateForm = (): boolean => {
    if (!survey) return false;
    const errors: Record<string, string> = {};

    for (const q of survey.questions) {
      if (q.isRequired) {
        const ans = answers[q.id];
        let hasValue = false;
        if (q.questionType === 'RATING_5') {
          hasValue = typeof ans?.ratingValue === 'number';
        } else if (
          q.questionType === 'SINGLE_CHOICE' ||
          q.questionType === 'MULTIPLE_CHOICE'
        ) {
          hasValue = Boolean(ans?.selectedOptions && ans.selectedOptions.length > 0);
        } else if (q.questionType === 'TEXT') {
          hasValue = Boolean(ans?.textValue && ans.textValue.trim().length > 0);
        } else if (q.questionType === 'BOOLEAN') {
          hasValue = typeof ans?.booleanValue === 'boolean';
        }

        if (!hasValue) {
          errors[q.id] = 'This question is required.';
        }
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      Alert.alert(
        'Required Fields Missing',
        'Please complete all required questions marked with a badge before submitting.'
      );
      return;
    }

    try {
      const answerList = Object.values(answers);
      const res = await submitSurvey({
        answers: answerList,
      });

      setSubmissionSuccess(true);
      setSuccessMessage(res.message);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to submit feedback.';
      Alert.alert('Submission Error', msg);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title={surveyTitle || 'Survey'} onBack={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading survey questions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error || !survey) {
    return (
      <SafeAreaView style={styles.container}>
        <Header title={surveyTitle || 'Survey'} onBack={() => navigation.goBack()} />
        <View style={styles.centerContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Survey Unavailable</Text>
          <Text style={styles.errorSubtitle}>
            Unable to load survey details. Please check your connection and try again.
          </Text>
          <Button title="Back to Surveys" onPress={() => navigation.goBack()} style={styles.backBtn} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title={survey.title}
        subtitle={`~${survey.estimatedMinutes} min • ${survey.questions.length} questions`}
        onBack={() => navigation.goBack()}
      />

      <OfflineBanner />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Survey Summary / Metadata Card */}
        <Card variant="elevated" style={styles.metaCard}>
          <View style={styles.badgeRow}>
            {survey.isCompleted && <Badge label="Completed" variant="success" />}
            {isExpired && !survey.isCompleted && <Badge label="Expired" variant="warning" />}
            {survey.isAnonymous && <Badge label="Anonymous" variant="neutral" />}
          </View>

          <Text style={styles.surveyTitle}>{survey.title}</Text>
          {survey.description ? (
            <Text style={styles.surveyDescription}>{survey.description}</Text>
          ) : null}

          {survey.sessionTitle ? (
            <View style={styles.contextPill}>
              <Text style={styles.contextLabel}>Session: </Text>
              <Text style={styles.contextValue}>{survey.sessionTitle}</Text>
            </View>
          ) : null}

          {survey.speakerName ? (
            <View style={styles.contextPill}>
              <Text style={styles.contextLabel}>Speaker: </Text>
              <Text style={styles.contextValue}>{survey.speakerName}</Text>
            </View>
          ) : null}
        </Card>

        {/* Confirmation banner if just submitted */}
        {submissionSuccess && (
          <Card style={styles.successCard} testID="submission-success-banner">
            <Text style={styles.successIcon}>🎉</Text>
            <Text style={styles.successTitle}>Thank You!</Text>
            <Text style={styles.successMessage}>{successMessage}</Text>
            <Button
              title="Return to Feedback Hub"
              onPress={() => navigation.goBack()}
              style={styles.doneBtn}
            />
          </Card>
        )}

        {/* Notice for already completed or expired surveys */}
        {survey.isCompleted && !submissionSuccess && (
          <View style={styles.noticeCard}>
            <Text style={styles.noticeText}>
              ✅ You have already submitted feedback for this survey.
            </Text>
          </View>
        )}

        {isExpired && !survey.isCompleted && (
          <View style={styles.expiredCard}>
            <Text style={styles.expiredText}>
              ⏳ This survey closed on {survey.endDate ? new Date(survey.endDate).toLocaleDateString() : 'earlier date'}. Responses are no longer accepted.
            </Text>
          </View>
        )}

        {/* Questions list */}
        {!submissionSuccess &&
          survey.questions.map((question, idx) => (
            <QuestionRenderer
              key={question.id}
              question={question}
              index={idx}
              totalQuestions={survey.questions.length}
              answer={answers[question.id]}
              onChangeAnswer={handleAnswerChange}
              error={validationErrors[question.id]}
              readOnly={isReadOnly}
            />
          ))}

        {/* Submit Button */}
        {!isReadOnly && (
          <View style={styles.submitSection}>
            <Button
              title={isSubmitting ? 'Submitting Responses...' : 'Submit Feedback'}
              onPress={handleSubmit}
              disabled={isSubmitting}
              style={styles.submitBtn}
              testID="submit-survey-btn"
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    ...typography.bodySecondary,
    marginTop: spacing.sm,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: spacing.md,
  },
  errorTitle: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  errorSubtitle: {
    ...typography.subtitle,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  backBtn: {
    minWidth: 160,
  },
  metaCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  surveyTitle: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  surveyDescription: {
    ...typography.bodySecondary,
    marginBottom: spacing.sm,
  },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
    marginTop: 2,
  },
  contextLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  contextValue: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
  },
  successCard: {
    alignItems: 'center',
    padding: spacing.lg,
    marginBottom: spacing.lg,
    backgroundColor: colors.successLight,
    borderColor: colors.success,
    borderWidth: 1,
  },
  successIcon: {
    fontSize: 40,
    marginBottom: spacing.xs,
  },
  successTitle: {
    ...typography.h2,
    color: colors.successText,
    marginBottom: 2,
  },
  successMessage: {
    ...typography.bodySecondary,
    color: colors.successText,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  doneBtn: {
    minWidth: 180,
  },
  noticeCard: {
    backgroundColor: colors.primaryLight,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.md,
  },
  noticeText: {
    ...typography.body,
    color: colors.primary,
    fontWeight: '700',
    textAlign: 'center',
  },
  expiredCard: {
    backgroundColor: colors.warningLight,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.md,
  },
  expiredText: {
    ...typography.caption,
    color: colors.warningText,
    textAlign: 'center',
  },
  submitSection: {
    marginTop: spacing.md,
    marginBottom: spacing.xl,
  },
  submitBtn: {
    width: '100%',
  },
});
