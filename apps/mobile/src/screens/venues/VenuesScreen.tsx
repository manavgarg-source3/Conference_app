import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, OfflineBanner, Input } from '../../components';
import { colors, spacing, borderRadius, typography } from '../../theme';
import { useAuth } from '../../features/auth/AuthContext';
import { useVenuesAndTransport } from '../../features/venue-transport/hooks/useVenuesAndTransport';
import {
  VenueCard,
  ShuttleRouteCard,
  TransportRequestCard,
} from '../../features/venue-transport/components';
import type { RootStackParamList } from '../../types/navigation';

interface VenuesScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Venues'>;
  route: RouteProp<RootStackParamList, 'Venues'>;
}

export const VenuesScreen: React.FC<VenuesScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId } = route.params;
  const { memberships } = useAuth();
  const [activeTab, setActiveTab] = useState<'venues' | 'routes' | 'transfers'>('venues');
  const [searchQuery, setSearchQuery] = useState('');

  const activeMembership = memberships.find(
    (m) =>
      m.conferenceEditionId === conferenceEditionId ||
      m.conference?.id === conferenceEditionId
  );
  const conference = activeMembership?.conference;
  const timeZone = conference?.timezone || 'UTC';

  const {
    venues,
    routes,
    myRequests,
    isLoading,
    isRefetching,
    cancelRequest,
    isCancelling,
    refetch,
  } = useVenuesAndTransport(conferenceEditionId);

  // Search filter for venues
  const filteredVenues = useMemo(() => {
    if (!searchQuery.trim()) return venues;
    const q = searchQuery.toLowerCase();
    return venues.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        v.venueCode.toLowerCase().includes(q) ||
        v.buildings.some(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.rooms.some((r) => r.name.toLowerCase().includes(q))
        )
    );
  }, [venues, searchQuery]);

  // Search filter for routes
  const filteredRoutes = useMemo(() => {
    if (!searchQuery.trim()) return routes;
    const q = searchQuery.toLowerCase();
    return routes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.routeCode.toLowerCase().includes(q) ||
        r.stops.some((s) => s.location.name.toLowerCase().includes(q))
    );
  }, [routes, searchQuery]);

  const onRefresh = async () => {
    await refetch();
  };

  const handleCancelRequest = async (requestId: string) => {
    try {
      await cancelRequest(requestId);
    } catch {
      // Error handled by mutation
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <OfflineBanner />
      <Header
        title="Venues & Transport"
        subtitle={conference?.name || 'Navigation & Logistics'}
        onBack={() => navigation.goBack()}
      />

      {/* Segmented Tab Bar */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setActiveTab('venues')}
          style={[styles.tab, activeTab === 'venues' && styles.tabActive]}
          accessibilityRole="button"
          accessibilityLabel="Show venue wayfinding and buildings"
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'venues' && styles.tabTextActive,
            ]}
          >
            Venues & Halls
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('routes')}
          style={[styles.tab, activeTab === 'routes' && styles.tabActive]}
          accessibilityRole="button"
          accessibilityLabel="Show conference shuttle bus routes"
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'routes' && styles.tabTextActive,
            ]}
          >
            Shuttle Routes
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTab('transfers')}
          style={[styles.tab, activeTab === 'transfers' && styles.tabActive]}
          accessibilityRole="button"
          accessibilityLabel="Show my airport and station transfer requests"
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'transfers' && styles.tabTextActive,
            ]}
          >
            My Transfers
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar for Venues / Routes */}
      {activeTab !== 'transfers' ? (
        <View style={styles.searchContainer}>
          <Input
            placeholder={
              activeTab === 'venues'
                ? 'Search buildings, rooms, or halls...'
                : 'Search shuttle routes or stops...'
            }
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
          />
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={onRefresh} />
        }
      >
        {isLoading && venues.length === 0 && routes.length === 0 ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading venue logistics...</Text>
          </View>
        ) : activeTab === 'venues' ? (
          <View>
            {filteredVenues.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🏛️</Text>
                <Text style={styles.emptyTitle}>No Venues Found</Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery
                    ? `No locations match "${searchQuery}".`
                    : 'Campus venues and room maps will appear here.'}
                </Text>
              </View>
            ) : (
              filteredVenues.map((venue) => (
                <VenueCard key={venue.id} venue={venue} />
              ))
            )}
          </View>
        ) : activeTab === 'routes' ? (
          <View>
            {filteredRoutes.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>🚌</Text>
                <Text style={styles.emptyTitle}>No Shuttle Routes Found</Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery
                    ? `No shuttle routes match "${searchQuery}".`
                    : 'Scheduled conclave shuttle routes will be published here.'}
                </Text>
              </View>
            ) : (
              filteredRoutes.map((routeItem) => (
                <ShuttleRouteCard key={routeItem.id} route={routeItem} />
              ))
            )}
          </View>
        ) : (
          <View>
            <View style={styles.transfersIntro}>
              <Text style={styles.transfersTitle}>Conference Transfers</Text>
              <Text style={styles.transfersDesc}>
                Official airport and railway transport arrangements managed by the conclave logistics committee.
              </Text>
            </View>

            {myRequests.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyIcon}>✈️</Text>
                <Text style={styles.emptyTitle}>No Transfer Requests</Text>
                <Text style={styles.emptySubtitle}>
                  You do not have any pending airport or railway transfer bookings for this conclave edition.
                </Text>
              </View>
            ) : (
              myRequests.map((req) => (
                <TransportRequestCard
                  key={req.id}
                  request={req}
                  timeZone={timeZone}
                  onCancel={handleCancelRequest}
                  isCancelling={isCancelling}
                />
              ))
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginVertical: spacing.sm,
    backgroundColor: '#E2E8F0',
    borderRadius: borderRadius.md,
    padding: 3,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: borderRadius.sm,
  },
  tabActive: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  searchContainer: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xs,
  },
  searchInput: {
    marginBottom: 0,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.huge,
  },
  centerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
  },
  loadingText: {
    ...typography.bodySmall,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.xl,
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: 4,
  },
  emptySubtitle: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
  transfersIntro: {
    marginBottom: spacing.md,
  },
  transfersTitle: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  transfersDesc: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
});
