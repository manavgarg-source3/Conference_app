import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, ChevronRight, Globe } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth, isMembershipStaffEligible } from '../../features/auth/AuthContext';
import { Card, Badge, Header } from '../../components';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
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
              <View style={styles.editionPill}>
                <View style={styles.goldDot} />
                <Badge label={conference.editionCode} variant="primary" />
              </View>
              <Badge
                label={status}
                variant={status === 'ACTIVE' ? 'success' : 'warning'}
              />
            </View>
            <View style={styles.chevronBox}>
              <ChevronRight size={17} color={colors.primaryText} strokeWidth={2} />
            </View>
          </View>

          <Text style={styles.conferenceName}>{conference.name}</Text>

          <View style={styles.metaStack}>
            <View style={styles.metaRow}>
              <Calendar size={14} color={colors.textMuted} strokeWidth={1.9} />
              <Text style={styles.metaLabel}>Date</Text>
              <Text style={styles.metaValue}>
                {formatDateRange(conference.startDate, conference.endDate)}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Globe size={14} color={colors.textMuted} strokeWidth={1.9} />
              <Text style={styles.metaLabel}>Timezone</Text>
              <Text style={styles.metaValue}>{conference.timezone}</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.cardFooter}>
            <View>
              <Text style={styles.regLabel}>REGISTRATION ID</Text>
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
        ListHeaderComponent={
          memberships.length > 0 ? (
            <View style={styles.listHeader}>
              <Text style={styles.eyebrow}>WORKSPACE EDITIONS</Text>
              <Text style={styles.listHint}>Select an edition to open your workspace</Text>
            </View>
          ) : undefined
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.primaryText}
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

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    listContent: {
      padding: spacing.md,
      flexGrow: 1,
    },
    listHeader: {
      marginBottom: spacing.md,
      paddingHorizontal: 2,
    },
    eyebrow: {
      ...typography.eyebrow,
      marginBottom: 3,
    },
    listHint: {
      ...typography.caption,
      color: colors.textMuted,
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
      marginBottom: spacing.sm + 2,
    },
    cardHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    editionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    goldDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.accent,
    },
    chevronBox: {
      width: 30,
      height: 30,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    conferenceName: {
      ...typography.h2,
      fontSize: 17.5,
      lineHeight: 24,
      marginBottom: spacing.md,
    },
    metaStack: {
      gap: spacing.xs + 2,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    metaLabel: {
      ...typography.caption,
      width: 62,
      color: colors.textMuted,
      fontWeight: '600',
    },
    metaValue: {
      ...typography.bodySecondary,
      flex: 1,
      color: colors.textSecondary,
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
      gap: spacing.sm,
    },
    regLabel: {
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.7,
      color: colors.textMuted,
      marginBottom: 2,
    },
    regValue: {
      ...typography.bodySecondary,
      fontWeight: '600',
      color: colors.brand950,
      fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    },
    rolesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: spacing.xs,
      flex: 1,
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
