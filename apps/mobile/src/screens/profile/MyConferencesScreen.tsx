import { AppText as Text } from '../../components/AppText';
import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Calendar } from 'lucide-react-native';
import { Header, Card, Badge, Button } from '../../components';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import type { RootStackParamList } from '../../types/navigation';
import type { ConferenceMembership } from '../../types/conference';

interface MyConferencesScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'MyConferences'>;
}

export const MyConferencesScreen: React.FC<MyConferencesScreenProps> = ({ navigation }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { memberships, selectedMembership, selectConference } = useAuth();

  const handleSwitchConference = (m: ConferenceMembership) => {
    selectConference(m.id);
    navigation.navigate('ConferenceDashboard', {
      membershipId: m.id,
      conferenceEditionId: m.conferenceEditionId,
    });
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="My Conferences"
        subtitle="Associated conference editions"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.headerSubtitle}>
          You are registered in the following conference editions. Tap to switch your active
          companion dashboard.
        </Text>

        {memberships.map((m) => {
          const isSelected = selectedMembership?.id === m.id;
          return (
            <Card
              key={m.id}
              variant={isSelected ? 'elevated' : 'outlined'}
              style={[styles.card, isSelected && styles.activeCard]}
              testID={`conference-item-${m.id}`}
            >
              <View style={styles.cardHeader}>
                <View style={styles.badgeGroup}>
                  <Badge label={m.conference.editionCode} variant="primary" />
                  <Badge label={m.status} variant="success" />
                  {isSelected && <Badge label="Active Context" variant="neutral" />}
                </View>
                <Text style={styles.regId}>{m.registrationId}</Text>
              </View>

              <Text style={styles.conferenceName}>{m.conference.name}</Text>
              <View style={styles.dateRow}>
                <Calendar size={13} color={colors.textMuted} strokeWidth={2} />
                <Text style={styles.conferenceDates}>
                  {formatDate(m.conference.startDate)} – {formatDate(m.conference.endDate)} ({m.conference.timezone})
                </Text>
              </View>

              <View style={styles.rolesRow}>
                <Text style={styles.rolesLabel}>Roles: </Text>
                {m.roles.map((r) => (
                  <Badge key={r.code} label={r.name} variant="neutral" />
                ))}
              </View>

              <View style={styles.actionRow}>
                {isSelected ? (
                  <Button
                    title="Current Dashboard"
                    variant="outline"
                    onPress={() => handleSwitchConference(m)}
                    style={styles.actionBtn}
                  />
                ) : (
                  <Button
                    title="Switch to This Conference"
                    onPress={() => handleSwitchConference(m)}
                    style={styles.actionBtn}
                  />
                )}
              </View>
            </Card>
          );
        })}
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
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  activeCard: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  badgeGroup: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  regId: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  conferenceName: {
    ...typography.h3,
    color: colors.textPrimary,
    marginVertical: spacing.xs,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.sm,
  },
  conferenceDates: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  rolesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rolesLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  actionRow: {
    marginTop: spacing.md,
  },
  actionBtn: {
    width: '100%',
  },
});
