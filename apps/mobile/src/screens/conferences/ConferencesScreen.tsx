import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth, isMembershipStaffEligible } from '../../features/auth/AuthContext';
import { Card, Badge, Header } from '../../components';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type { ConferenceMembership } from '../../types/conference';

interface ConferencesScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Conferences'>;
}

export const ConferencesScreen: React.FC<ConferencesScreenProps> = ({ navigation }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { user, memberships, logout, selectConference, refreshCurrentUser } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshCurrentUser();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSelectConference = (item: ConferenceMembership) => {
    selectConference(item.id);

    // Authoritative backend-derived check: route active staff to Staff Portal, participants to Participant Dashboard
    if (isMembershipStaffEligible(item)) {
      navigation.navigate('AdminDashboard', {
        membershipId: item.id,
        conferenceEditionId: item.conferenceEditionId,
      });
    } else {
      navigation.navigate('ConferenceDashboard', {
        membershipId: item.id,
        conferenceEditionId: item.conferenceEditionId,
      });
    }
  };

  const formatDateRange = (start: string, end: string) => {
    try {
      const s = new Date(start);
      const e = new Date(end);
      return `${s.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} – ${e.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    } catch {
      return `${start} – ${end}`;
    }
  };

  const renderConferenceCard = ({ item }: { item: ConferenceMembership }) => {
    const { conference, roles, registrationId, status } = item;
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => handleSelectConference(item)}
        style={styles.cardTouch}
      >
        <Card variant="elevated" style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Badge label={conference.editionCode} variant="primary" />
              <Badge
                label={status}
                variant={status === 'ACTIVE' ? 'success' : 'warning'}
              />
            </View>
            <Text style={styles.chevron}>→</Text>
          </View>

          <Text style={styles.conferenceName}>{conference.name}</Text>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Date:</Text>
            <Text style={styles.metaValue}>
              {formatDateRange(conference.startDate, conference.endDate)}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Timezone:</Text>
            <Text style={styles.metaValue}>{conference.timezone}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.cardFooter}>
            <View>
              <Text style={styles.regLabel}>Registration ID</Text>
              <Text style={styles.regValue}>{registrationId || 'Pending'}</Text>
            </View>

            <View style={styles.rolesRow}>
              {isMembershipStaffEligible(item) && (
                <Badge label="Staff Portal" variant="primary" />
              )}
              {roles.map((r) => (
                <Badge key={r.code} label={r.name} variant="neutral" />
              ))}
            </View>
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="My Conferences"
        subtitle={`Welcome, ${user?.name ?? 'Participant'}`}
        rightAction={{
          label: 'Sign Out',
          onPress: logout,
        }}
      />

      <FlatList
        data={memberships}
        keyExtractor={(item) => item.id}
        renderItem={renderConferenceCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No Conferences Found</Text>
            <Text style={styles.emptySubtitle}>
              You do not currently have any active conference memberships associated with your account.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    padding: spacing.lg,
    flexGrow: 1,
  },
  cardTouch: {
    marginBottom: spacing.md,
  },
  card: {
    padding: spacing.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  chevron: {
    fontSize: 20,
    color: colors.primary,
    fontWeight: '700',
  },
  conferenceName: {
    ...typography.h3,
    marginBottom: spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  metaLabel: {
    ...typography.caption,
    width: 70,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  metaValue: {
    ...typography.bodySecondary,
    flex: 1,
    color: colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  regLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  regValue: {
    ...typography.bodySecondary,
    fontWeight: '700',
    color: colors.textPrimary,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  rolesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.xl,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    ...typography.subtitle,
    textAlign: 'center',
    color: colors.textMuted,
  },
});
