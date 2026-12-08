import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet
} from 'react-native';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { DayTabLabel } from '../utils/timezone';

export interface DaySelectorProps {
  days: DayTabLabel[];
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
}

export const DaySelector: React.FC<DaySelectorProps> = ({
  days,
  selectedDate,
  onSelectDate,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  if (days.length <= 1) {
    return null;
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {days.map((day) => {
          const isSelected = day.isoDate === selectedDate;
          return (
            <TouchableOpacity
              key={day.isoDate}
              onPress={() => onSelectDate(day.isoDate)}
              activeOpacity={0.7}
              style={[
                styles.tab,
                isSelected && styles.tabSelected,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${day.dayLabel}, ${day.weekday} ${day.dateLabel}`}
            >
              <Text
                style={[
                  styles.dayLabel,
                  isSelected && styles.dayLabelSelected,
                ]}
              >
                {day.dayLabel}
              </Text>
              <Text
                style={[
                  styles.dateLabel,
                  isSelected && styles.dateLabelSelected,
                ]}
              >
                {day.weekday}, {day.dateLabel}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  tab: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    minWidth: 90,
  },
  tabSelected: {
    backgroundColor: colors.primary,
  },
  dayLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  dayLabelSelected: {
    color: colors.textInverse,
  },
  dateLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
  },
  dateLabelSelected: {
    color: 'rgba(255, 255, 255, 0.9)',
  },
});
