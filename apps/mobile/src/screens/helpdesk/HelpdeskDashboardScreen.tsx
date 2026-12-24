import { AppText as Text, AppTextInput as TextInput } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, X, LifeBuoy } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Button } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useHelpdeskTickets, useHelpdeskOfflineSync } from '../../features/helpdesk/hooks/useHelpdesk';
import { TicketCard } from '../../features/helpdesk/components/TicketCard';
import type { RootStackParamList } from '../../types/navigation';
import type { SupportTicketSummary } from '../../types/helpdesk';

type StatusTab = 'ALL' | 'OPEN_GROUP' | 'WAITING_FOR_PARTICIPANT' | 'RESOLVED_GROUP';

interface Props {
  navigation: NativeStackNavigationProp<RootStackParamList, 'HelpdeskDashboard'>;
  route: RouteProp<RootStackParamList, 'HelpdeskDashboard'>;
}

export const HelpdeskDashboardScreen: React.FC<Props> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { conferenceEditionId } = route.params;
  const [activeTab, setActiveTab] = useState<StatusTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Background sync for offline queued tickets and messages
  useHelpdeskOfflineSync(conferenceEditionId);

  const queryParams = {
    status: activeTab === 'ALL' ? undefined : activeTab,
    search: searchQuery.trim() || undefined,
  };

  const { data, isLoading, isRefetching, refetch, error } = useHelpdeskTickets(
    conferenceEditionId,
    queryParams
  );

  const tickets = data?.tickets || [];

  const handleCreateTicket = () => {
    navigation.navigate('CreateTicket', { conferenceEditionId });
  };

  const handleSelectTicket = (ticket: SupportTicketSummary) => {
    navigation.navigate('TicketDetail', {
      conferenceEditionId,
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title="Help & Support"
        onBack={() => navigation.goBack()}
      />

      <View style={styles.container}>
        {/* Top CTA */}
        <View style={styles.ctaRow}>
          <Button
            title="+ New Support Ticket"
            onPress={handleCreateTicket}
            variant="primary"
          />
        </View>

        {/* Search Input */}
        <View style={styles.searchBox}>
          <Search size={16} color={colors.textSecondary} strokeWidth={2} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search tickets by subject or number..."
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear search"
            >
              <X size={16} color={colors.textSecondary} strokeWidth={2} />
            </TouchableOpacity>
          )}
        </View>

        {/* Status Filter Tabs */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'ALL' && styles.tabActive]}
            onPress={() => setActiveTab('ALL')}
            accessibilityRole="tab"
          >
            <Text style={[styles.tabText, activeTab === 'ALL' && styles.tabTextActive]}>All</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'OPEN_GROUP' && styles.tabActive]}
            onPress={() => setActiveTab('OPEN_GROUP')}
            accessibilityRole="tab"
          >
            <Text style={[styles.tabText, activeTab === 'OPEN_GROUP' && styles.tabTextActive]}>Open</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'WAITING_FOR_PARTICIPANT' && styles.tabActive]}
            onPress={() => setActiveTab('WAITING_FOR_PARTICIPANT')}
            accessibilityRole="tab"
          >
            <Text style={[styles.tabText, activeTab === 'WAITING_FOR_PARTICIPANT' && styles.tabTextActive]}>
              Awaiting You
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeTab === 'RESOLVED_GROUP' && styles.tabActive]}
            onPress={() => setActiveTab('RESOLVED_GROUP')}
            accessibilityRole="tab"
          >
            <Text style={[styles.tabText, activeTab === 'RESOLVED_GROUP' && styles.tabTextActive]}>Resolved</Text>
          </TouchableOpacity>
        </View>

        {/* Tickets List */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {isLoading && !isRefetching ? (
            <View style={styles.centerContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading support tickets...</Text>
            </View>
          ) : error ? (
            <View style={styles.centerContainer}>
              <Text style={styles.errorText}>Failed to load tickets.</Text>
              <Button title="Try Again" onPress={() => refetch()} variant="secondary" />
            </View>
          ) : tickets.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconCircle}>
                <LifeBuoy size={32} color={colors.primary} strokeWidth={1.8} />
              </View>
              <Text style={styles.emptyTitle}>No Support Tickets</Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery || activeTab !== 'ALL'
                  ? 'No tickets match the selected filters.'
                  : 'Have a question or experiencing an issue? Submit a ticket and our conference support team will assist you.'}
              </Text>
              {!searchQuery && activeTab === 'ALL' && (
                <View style={styles.emptyAction}>
                  <Button title="Create Your First Ticket" onPress={handleCreateTicket} variant="primary" />
                </View>
              )}
            </View>
          ) : (
            tickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                onPress={() => handleSelectTicket(ticket)}
              />
            ))
          )}
        </ScrollView>
      </View>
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
  ctaRow: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    marginHorizontal: spacing.md,
    marginVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchIcon: {
    marginRight: spacing.xs,
  },
  searchInput: {
    flex: 1,
    height: 42,
    fontSize: 14,
    color: colors.textPrimary,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginTop: spacing.xs,
  },
  tab: {
    paddingVertical: spacing.sm,
    marginRight: spacing.md,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: colors.borderFocus,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  tabTextActive: {
    color: colors.primaryText,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  centerContainer: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.textSecondary,
  },
  errorText: {
    fontSize: 14,
    color: colors.error,
    marginBottom: spacing.md,
  },
  emptyContainer: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  emptyAction: {
    width: '100%',
    maxWidth: 240,
  },
});
