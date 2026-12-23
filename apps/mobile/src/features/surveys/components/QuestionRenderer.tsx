import { AppText as Text, AppTextInput as TextInput } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { Star, Check, ThumbsUp, ThumbsDown, AlertCircle } from 'lucide-react-native';
import { Card, Badge } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { SurveyQuestion, SurveyAnswerSubmission } from '../../../types/survey';

interface QuestionRendererProps {
  question: SurveyQuestion;
  index: number;
  totalQuestions: number;
  answer: SurveyAnswerSubmission | undefined;
  onChangeAnswer: (answer: SurveyAnswerSubmission) => void;
  error?: string;
  readOnly?: boolean;
}

export const QuestionRenderer: React.FC<QuestionRendererProps> = ({
  question,
  index,
  totalQuestions,
  answer,
  onChangeAnswer,
  error,
  readOnly = false,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  // 1. Rating Question (1 to 5)
  const renderRating = () => {
    const currentRating = answer?.ratingValue ?? null;
    const ratings = [1, 2, 3, 4, 5];

    return (
      <View style={styles.ratingRow} testID={`question-rating-${question.id}`}>
        {ratings.map((rate) => {
          const isSelected = currentRating === rate;
          return (
            <TouchableOpacity
              key={rate}
              activeOpacity={0.7}
              disabled={readOnly}
              onPress={() => onChangeAnswer({ questionId: question.id, ratingValue: rate })}
              style={[
                styles.ratingStarBtn,
                isSelected && styles.ratingStarBtnActive,
              ]}
              testID={`rating-option-${question.id}-${rate}`}
            >
              <Star
                size={20}
                color={isSelected ? '#FFF' : colors.textMuted}
                fill={isSelected ? '#FFF' : 'none'}
                strokeWidth={2}
              />
              <Text style={[styles.ratingNumber, isSelected && styles.ratingNumberActive]}>
                {rate}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // 2. Single Choice Question
  const renderSingleChoice = () => {
    const selected = answer?.selectedOptions?.[0] ?? null;

    return (
      <View style={styles.optionsList} testID={`question-single-${question.id}`}>
        {question.options.map((opt) => {
          const isSelected = selected === opt;
          return (
            <TouchableOpacity
              key={opt}
              activeOpacity={0.7}
              disabled={readOnly}
              onPress={() => onChangeAnswer({ questionId: question.id, selectedOptions: [opt] })}
              style={[
                styles.optionRow,
                isSelected && styles.optionRowActive,
              ]}
              testID={`single-option-${question.id}-${opt}`}
            >
              <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                {isSelected && <View style={styles.radioInner} />}
              </View>
              <Text style={[styles.optionLabel, isSelected && styles.optionLabelActive]}>
                {opt}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // 3. Multiple Choice Question
  const renderMultipleChoice = () => {
    const selectedOptions = answer?.selectedOptions ?? [];

    const toggleOption = (opt: string) => {
      if (readOnly) return;
      const next = selectedOptions.includes(opt)
        ? selectedOptions.filter((o) => o !== opt)
        : [...selectedOptions, opt];
      onChangeAnswer({ questionId: question.id, selectedOptions: next });
    };

    return (
      <View style={styles.optionsList} testID={`question-multi-${question.id}`}>
        {question.options.map((opt) => {
          const isSelected = selectedOptions.includes(opt);
          return (
            <TouchableOpacity
              key={opt}
              activeOpacity={0.7}
              disabled={readOnly}
              onPress={() => toggleOption(opt)}
              style={[
                styles.optionRow,
                isSelected && styles.optionRowActive,
              ]}
              testID={`multi-option-${question.id}-${opt}`}
            >
              <View style={[styles.checkboxSquare, isSelected && styles.checkboxSquareActive]}>
                {isSelected && <Check size={13} color="#FFF" strokeWidth={3} />}
              </View>
              <Text style={[styles.optionLabel, isSelected && styles.optionLabelActive]}>
                {opt}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // 4. Yes/No Boolean Question
  const renderBoolean = () => {
    const currentVal = answer?.booleanValue ?? null;

    return (
      <View style={styles.booleanRow} testID={`question-bool-${question.id}`}>
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={readOnly}
          onPress={() => onChangeAnswer({ questionId: question.id, booleanValue: true })}
          style={[styles.booleanBtn, currentVal === true && styles.booleanBtnActive]}
          testID={`bool-yes-${question.id}`}
        >
          <ThumbsUp
            size={16}
            color={currentVal === true ? colors.primary : colors.textSecondary}
            strokeWidth={2}
          />
          <Text style={[styles.booleanBtnText, currentVal === true && styles.booleanBtnTextActive]}>
            Yes
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          disabled={readOnly}
          onPress={() => onChangeAnswer({ questionId: question.id, booleanValue: false })}
          style={[styles.booleanBtn, currentVal === false && styles.booleanBtnActive]}
          testID={`bool-no-${question.id}`}
        >
          <ThumbsDown
            size={16}
            color={currentVal === false ? colors.primary : colors.textSecondary}
            strokeWidth={2}
          />
          <Text style={[styles.booleanBtnText, currentVal === false && styles.booleanBtnTextActive]}>
            No
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  // 5. Text Area Question
  const renderText = () => {
    const text = answer?.textValue ?? '';

    return (
      <View style={styles.textInputWrapper} testID={`question-text-${question.id}`}>
        <TextInput
          style={styles.textInput}
          multiline
          numberOfLines={4}
          editable={!readOnly}
          placeholder="Share your thoughts, suggestions, or constructive feedback..."
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={(val) => onChangeAnswer({ questionId: question.id, textValue: val })}
          textAlignVertical="top"
        />
      </View>
    );
  };

  return (
    <Card variant="outlined" style={[styles.card, Boolean(error) && styles.cardError]}>
      <View style={styles.questionHeader}>
        <Text style={styles.questionIndex}>
          Question {index + 1} of {totalQuestions}
        </Text>
        {question.isRequired ? (
          <Badge label="Required" variant="warning" />
        ) : (
          <Badge label="Optional" variant="neutral" />
        )}
      </View>

      <Text style={styles.questionTitle}>{question.questionText}</Text>

      {question.helpText ? (
        <Text style={styles.helpText}>{question.helpText}</Text>
      ) : null}

      <View style={styles.inputArea}>
        {question.questionType === 'RATING_5' && renderRating()}
        {question.questionType === 'SINGLE_CHOICE' && renderSingleChoice()}
        {question.questionType === 'MULTIPLE_CHOICE' && renderMultipleChoice()}
        {question.questionType === 'BOOLEAN' && renderBoolean()}
        {question.questionType === 'TEXT' && renderText()}
      </View>

      {error ? (
        <View style={styles.errorRow}>
          <AlertCircle size={14} color={colors.errorText} strokeWidth={2} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    marginBottom: spacing.md,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  cardError: {
    borderColor: colors.error,
    borderWidth: 1.5,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  questionIndex: {
    ...typography.caption,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  questionTitle: {
    ...typography.h3,
    marginBottom: spacing.xs,
  },
  helpText: {
    ...typography.bodySecondary,
    marginBottom: spacing.sm,
  },
  inputArea: {
    marginTop: spacing.sm,
  },
  ratingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  ratingStarBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
    minWidth: 54,
  },
  ratingStarBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  ratingStarText: {
    fontSize: 22,
    color: colors.textMuted,
  },
  ratingStarTextActive: {
    color: '#FFF',
  },
  ratingNumber: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    marginTop: 2,
  },
  ratingNumberActive: {
    color: '#FFF',
  },
  optionsList: {
    gap: spacing.xs,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
  },
  optionRowActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  radioCircleActive: {
    borderColor: colors.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  checkboxSquare: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  checkboxSquareActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  checkmark: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  optionLabel: {
    ...typography.body,
    flex: 1,
  },
  optionLabelActive: {
    fontWeight: '700',
    color: colors.primary,
  },
  booleanRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  booleanBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSubtle,
  },
  booleanBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  booleanBtnText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  booleanBtnTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  textInputWrapper: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceSubtle,
    padding: spacing.xs,
  },
  textInput: {
    minHeight: 90,
    ...typography.body,
    paddingHorizontal: spacing.xs,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  errorText: {
    ...typography.caption,
    color: colors.errorText,
    fontWeight: '700',
  },
});
