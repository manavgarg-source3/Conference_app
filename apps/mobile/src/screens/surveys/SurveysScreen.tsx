import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ClipboardList } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Card, OfflineBanner } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useSurveys } from '../../features/surveys/hooks/useSurveys';
import { SurveyCard } from '../../features/surveys/components';
import type { RootStackParamList } from '../../types/navigation';
import type { SurveySummary } from '../../types/survey';

type TabType = 'PENDING' | 'COMPLETED' | 'ALL';

interface SurveysScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Surveys'>;
  route: RouteProp<RootStackParamList, 'Surveys'>;
}

export const SurveysScreen: React.FC<SurveysScreenProps> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId } = route.params;
  const [activeTab, setActiveTab] = useState<TabType>('PENDING');

  const {
    surveys,
    categorized,
    isLoading,
    isRefetching,
    refetch,
    offlineQueue,
    offlineQueueError,
  } = useSurveys(conferenceEditionId);

  const displayedSurveys: SurveySummary[] = React.useMemo(() => {
    switch (activeTab) {
      case 'PENDING':
        return categorized.pending;
      case 'COMPLETED':
        return categorized.completed;
      case 'ALL':
      default:
        return surveys;
    }
  }, [activeTab, categorized, surveys]);

  const handleSelectSurvey = (survey: SurveySummary) => {
    navigation.navigate('SurveyDetail', {
      conferenceEditionId,
      surveyId: survey.id,
      surveyTitle: survey.title,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Feedback & Surveys"
        subtitle="Share your thoughts & evaluate sessions"
        onBack={() => navigation.goBack()}
      />

      <OfflineBanner />

      {offlineQueue.length > 0 && (
        <View style={styles.offlineQueueBanner} testID="offline-queue-banner">
          <Text style={styles.offlineQueueText}>
            {`🔄 ${offlineQueue.length} survey response(s) queued offline. Will sync when online.`}
          </Text>
        </View>
      )}
      {offlineQueueError && (
        <View style={styles.offlineQueueError} accessibilityRole="alert" testID="offline-queue-error">
          <Text style={styles.offlineQueueErrorText}>{offlineQueueError}</Text>
        </View>
      )}

      {/* Segmented Tab Controls */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'PENDING' && styles.tabButtonActive]}
          onPress={() => setActiveTab('PENDING')}
          testID="tab-pending"
        >
          <Text style={[styles.tabText, activeTab === 'PENDING' && styles.tabTextActive]}>
            {`Pending (${categorized.pending.length})`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'COMPLETED' && styles.tabButtonActive]}
          onPress={() => setActiveTab('COMPLETED')}
          testID="tab-completed"
        >
          <Text style={[styles.tabText, activeTab === 'COMPLETED' && styles.tabTextActive]}>
            {`Completed (${categorized.completed.length})`}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'ALL' && styles.tabButtonActive]}
          onPress={() => setActiveTab('ALL')}
          testID="tab-all"
        >
          <Text style={[styles.tabText, activeTab === 'ALL' && styles.tabTextActive]}>
            {`All (${surveys.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading || isRefetching}
            onRefresh={() => {
              refetch();
            }}
          />
        }
      >
        {displayedSurveys.length === 0 ? (
          <Card style={styles.emptyCard} testID="empty-surveys-card">
            <View style={styles.emptyIconCircle}>
              <ClipboardList size={26} color={colors.primaryText} strokeWidth={1.85} />
            </View>
            <Text style={styles.emptyTitle}>
              {activeTab === 'PENDING'
                ? 'All Caught Up!'
                : activeTab === 'COMPLETED'
                ? 'No Completed Surveys'
                : 'No Surveys Available'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {activeTab === 'PENDING'
                ? 'You have completed all open feedback forms for this conference edition.'
                : activeTab === 'COMPLETED'
                ? 'Surveys you submit will appear here with confirmation.'
                : 'There are currently no active surveys published for this event.'}
            </Text>
          </Card>
        ) : (
          displayedSurveys.map((survey) => (
            <SurveyCard
              key={survey.id}
              survey={survey}
              onPress={() => handleSelectSurvey(survey)}
            />
          ))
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
  offlineQueueBanner: {
    backgroundColor: colors.warningLight,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.warning,
  },
  offlineQueueText: {
    ...typography.caption,
    color: colors.warningText,
    fontWeight: '700',
    textAlign: 'center',
  },
  offlineQueueError: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.sm,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.warningLight,
  },
  offlineQueueErrorText: {
    ...typography.caption,
    color: colors.warningText,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: spacing.xs,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  tabButton: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
  },
  tabButtonActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.textInverse,
    fontWeight: '700',
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    marginVertical: spacing.xl,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    ...typography.h2,
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    ...typography.subtitle,
    textAlign: 'center',
    paddingHorizontal: spacing.lg,
  },
});
