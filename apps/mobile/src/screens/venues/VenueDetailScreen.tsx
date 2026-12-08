import { AppText as Text } from '../../components/AppText';
import React, { useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useNetInfo } from '@react-native-community/netinfo';
import { Header, Card, Badge, Button, OfflineBanner } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useVenuesAndTransport } from '../../features/venue-transport/hooks/useVenuesAndTransport';
import { LeafletMapView } from '../../features/map/components/LeafletMapView';
import { isValidCoordinates } from '../../features/map/config/map-config';
import { routingService } from '../../features/map/services/routing.service';
import type { RootStackParamList } from '../../types/navigation';

interface VenueDetailScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'VenueDetail'>;
  route: RouteProp<RootStackParamList, 'VenueDetail'>;
}

export const VenueDetailScreen: React.FC<VenueDetailScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId, venueId } = route.params;
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const netInfo = useNetInfo();
  const isOffline = netInfo.isConnected === false;

  const { venues, isLoading } = useVenuesAndTransport(conferenceEditionId);
  const venue = useMemo(() => venues.find((v) => v.id === venueId), [venues, venueId]);

  const hasCoords = venue ? isValidCoordinates(venue.latitude, venue.longitude) : false;
  const fullAddress = venue
    ? [venue.address, venue.city, venue.state, venue.country, venue.postalCode]
        .filter(Boolean)
        .join(', ')
    : '';

  const handleViewOnMap = () => {
    if (!venue) return;
    if (hasCoords) {
      navigation.navigate('ConferenceMap', {
        conferenceEditionId,
        focusLocation: {
          latitude: Number(venue.latitude),
          longitude: Number(venue.longitude),
          title: venue.name,
          subtitle: fullAddress || venue.venueCode,
          category: 'venue',
        },
        categoryFilter: 'venues',
      });
    } else {
      navigation.navigate('ConferenceMap', {
        conferenceEditionId,
        categoryFilter: 'venues',
      });
    }
  };

  const handleGetDirections = () => {
    if (!venue) return;
    if (hasCoords) {
      routingService.openExternalNavigation({
        latitude: Number(venue.latitude),
        longitude: Number(venue.longitude),
        label: venue.name,
      });
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <Header
        title={venue?.name || 'Venue Details'}
        subtitle={venue?.venueCode || undefined}
        onBack={() => navigation.goBack()}
      />
      {isOffline && <OfflineBanner />}

      {isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading venue details...</Text>
        </View>
      ) : !venue ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyTitle}>Venue not found</Text>
          <Text style={styles.emptySubtitle}>
            This venue may no longer be active in the selected conference edition.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Summary Card */}
          <Card variant="elevated" style={styles.card}>
            <View style={styles.badgeRow}>
              <Badge label={venue.venueCode} variant="primary" />
              {venue.category ? (
                <Badge label={venue.category.replaceAll('_', ' ')} variant="neutral" />
              ) : null}
              <Badge label={venue.isActive === false ? 'Inactive' : 'Active'} variant={venue.isActive === false ? 'warning' : 'success'} />
            </View>
            <Text style={styles.venueTitle}>{venue.name}</Text>
            <Text style={styles.addressText}>
              {fullAddress || 'Address not provided'}
            </Text>
            {venue.description ? (
              <Text style={styles.descriptionText}>{venue.description}</Text>
            ) : null}
          </Card>

          {/* Mini Map Preview or Unavailable Notice */}
          <Card variant="outlined" style={styles.mapPreviewCard}>
            {hasCoords ? (
              <>
                <View style={styles.miniMapBox}>
                  {isOffline ? (
                    <View style={styles.unavailableBox}>
                      <Text style={styles.unavailableTitle}>Map tiles unavailable offline</Text>
                      <Text style={styles.unavailableSub}>
                        Saved coordinates: {Number(venue.latitude).toFixed(5)}, {Number(venue.longitude).toFixed(5)}
                      </Text>
                    </View>
                  ) : (
                    <LeafletMapView
                      initialCenter={{
                        latitude: Number(venue.latitude),
                        longitude: Number(venue.longitude),
                        zoom: venue.mapZoom || 16,
                      }}
                      markers={[
                        {
                          id: `venue_${venue.id}`,
                          title: venue.name,
                          subtitle: fullAddress || venue.venueCode,
                          latitude: Number(venue.latitude),
                          longitude: Number(venue.longitude),
                          category: 'venue',
                        },
                      ]}
                    />
                  )}
                </View>
                <View style={styles.actionRow}>
                  <View style={styles.actionBtnWrap}>
                    <Button title="View on Map" onPress={handleViewOnMap} />
                  </View>
                  <View style={styles.actionBtnWrap}>
                    <Button title="Get Directions" variant="outline" onPress={handleGetDirections} />
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.unavailableBox}>
                <Text style={styles.unavailableTitle}>Location coordinates unavailable</Text>
                <Text style={styles.unavailableSub}>
                  The conference organizer has not pinned map coordinates for this venue yet.
                </Text>
              </View>
            )}
          </Card>

          {/* Info Grid: Contact, Accessibility, Parking */}
          {(venue.contactName || venue.contactPhone || venue.accessibilityInfo || venue.parkingInfo) && (
            <Card variant="outlined" style={styles.card}>
              <Text style={styles.sectionTitle}>Venue Information</Text>
              {(venue.contactName || venue.contactPhone) && (
                <View style={styles.infoBlock}>
                  <Text style={styles.infoLabel}>Contact</Text>
                  <Text style={styles.infoValue}>
                    {[venue.contactName, venue.contactPhone].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              )}
              {venue.accessibilityInfo && (
                <View style={styles.infoBlock}>
                  <Text style={styles.infoLabel}>Accessibility</Text>
                  <Text style={styles.infoValue}>{venue.accessibilityInfo}</Text>
                </View>
              )}
              {venue.parkingInfo && (
                <View style={styles.infoBlock}>
                  <Text style={styles.infoLabel}>Parking</Text>
                  <Text style={styles.infoValue}>{venue.parkingInfo}</Text>
                </View>
              )}
            </Card>
          )}

          {/* Buildings & Rooms */}
          <Card variant="outlined" style={styles.card}>
            <Text style={styles.sectionTitle}>
              Buildings &amp; Rooms ({venue.buildings.length})
            </Text>
            {venue.buildings.length === 0 ? (
              <Text style={styles.emptyInline}>No buildings registered for this venue.</Text>
            ) : (
              venue.buildings.map((b) => (
                <View key={b.id} style={styles.buildingCard}>
                  <View style={styles.buildingHeader}>
                    <Text style={styles.buildingName}>{b.name}</Text>
                    <Text style={styles.buildingMeta}>{b.buildingCode} · {b.rooms.length} rooms</Text>
                  </View>
                  {b.rooms.map((r) => (
                    <TouchableOpacity
                      key={r.id}
                      style={styles.roomRow}
                      onPress={() => {
                        if (isValidCoordinates(r.latitude ?? b.latitude ?? venue.latitude, r.longitude ?? b.longitude ?? venue.longitude)) {
                          navigation.navigate('ConferenceMap', {
                            conferenceEditionId,
                            focusLocation: {
                              latitude: Number(r.latitude ?? b.latitude ?? venue.latitude),
                              longitude: Number(r.longitude ?? b.longitude ?? venue.longitude),
                              title: r.name,
                              subtitle: `${b.name} · Floor ${r.floorNumber} (${r.roomCode})`,
                              category: 'room',
                              floorPlanUrl: r.floor?.floorPlanUrl || b.floorPlanUrl,
                              indoorX: r.indoorX != null ? Number(r.indoorX) : null,
                              indoorY: r.indoorY != null ? Number(r.indoorY) : null,
                            },
                          });
                        }
                      }}
                    >
                      <Text style={styles.roomName}>{r.name}</Text>
                      <Text style={styles.roomMeta}>
                        {r.roomCode} · Floor {r.floorNumber}
                        {r.capacity ? ` · Cap ${r.capacity}` : ''}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))
            )}
          </Card>

          {/* Facilities */}
          {venue.facilities.length > 0 && (
            <Card variant="outlined" style={styles.card}>
              <Text style={styles.sectionTitle}>Facilities ({venue.facilities.length})</Text>
              <View style={styles.facilityWrap}>
                {venue.facilities.map((f) => (
                  <View key={f.id} style={styles.facilityChip}>
                    <Text style={styles.facilityChipText}>{f.name}</Text>
                  </View>
                ))}
              </View>
            </Card>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
    loadingText: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing.md },
    emptyTitle: { ...typography.h3, color: colors.textPrimary, marginBottom: spacing.xs },
    emptySubtitle: { ...typography.bodySmall, color: colors.textSecondary, textAlign: 'center' },
    scrollContent: { padding: spacing.lg, paddingBottom: spacing.huge, gap: spacing.md },
    card: { padding: spacing.md },
    mapPreviewCard: { padding: spacing.md, gap: spacing.md },
    badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
    venueTitle: { ...typography.h2, color: colors.textPrimary },
    addressText: { ...typography.body, color: colors.textSecondary, marginTop: 4 },
    descriptionText: { ...typography.bodySmall, color: colors.textPrimary, marginTop: spacing.sm, lineHeight: 20 },
    miniMapBox: { height: 180, borderRadius: borderRadius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
    actionRow: { flexDirection: 'row', gap: spacing.sm },
    actionBtnWrap: { flex: 1 },
    unavailableBox: { padding: spacing.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceSubtle, borderRadius: borderRadius.md },
    unavailableTitle: { ...typography.bodySmall, fontWeight: '700', color: colors.textPrimary },
    unavailableSub: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginTop: 4 },
    sectionTitle: { ...typography.h3, color: colors.textPrimary, fontWeight: '700', marginBottom: spacing.sm },
    infoBlock: { marginBottom: spacing.sm },
    infoLabel: { ...typography.caption, color: colors.textMuted, fontWeight: '700', textTransform: 'uppercase' },
    infoValue: { ...typography.bodySmall, color: colors.textPrimary, marginTop: 2 },
    emptyInline: { ...typography.bodySmall, color: colors.textMuted },
    buildingCard: { marginBottom: spacing.sm, padding: spacing.sm, borderRadius: borderRadius.sm, backgroundColor: colors.surfaceSubtle },
    buildingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
    buildingName: { ...typography.bodySmall, fontWeight: '700', color: colors.textPrimary },
    buildingMeta: { ...typography.caption, color: colors.textSecondary },
    roomRow: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.border },
    roomName: { ...typography.bodySmall, color: colors.textPrimary, fontWeight: '600' },
    roomMeta: { ...typography.caption, color: colors.textSecondary },
    facilityWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    facilityChip: { backgroundColor: colors.surfaceSubtle, paddingHorizontal: 10, paddingVertical: 6, borderRadius: borderRadius.full, borderWidth: 1, borderColor: colors.border },
    facilityChipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  });
