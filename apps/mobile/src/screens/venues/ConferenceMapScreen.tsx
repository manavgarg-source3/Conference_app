import { AppText as Text } from '../../components/AppText';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  Image,
  ActivityIndicator,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useNetInfo } from '@react-native-community/netinfo';
import { Header, Input, Badge, Button, OfflineBanner } from '../../components';
import {
  spacing,
  borderRadius,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import { LeafletMapView, type LeafletMapRef, type MapMarker, type MapPolyline, type MapGeofenceCircle } from '../../features/map/components/LeafletMapView';
import {
  calculateStraightLineDistanceMeters,
  formatDistance,
} from '../../features/map/config/map-config';
import {
  locationService,
  type LocationPermissionStatus,
} from '../../features/map/services/location.service';
import { routingService, type RouteResult, type RouteMode } from '../../features/map/services/routing.service';
import { amenitiesService, type AmenityCategory, type AmenityItem } from '../../features/map/services/amenities.service';
import { useVenuesAndTransport } from '../../features/venue-transport/hooks/useVenuesAndTransport';
import { useAuth } from '../../features/auth/AuthContext';
import type { RootStackParamList } from '../../types/navigation';

interface ConferenceMapScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'ConferenceMap'>;
  route: RouteProp<RootStackParamList, 'ConferenceMap'>;
}

type CategoryFilter = 'all' | 'venues' | 'buildings' | 'rooms' | 'geofences' | 'amenities';

export const ConferenceMapScreen: React.FC<ConferenceMapScreenProps> = ({
  navigation,
  route,
}) => {
  const { conferenceEditionId, focusLocation, categoryFilter: initialCategory } = route.params;
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const { memberships } = useAuth();

  const activeMembership = memberships.find(
    (m) =>
      m.conferenceEditionId === conferenceEditionId ||
      m.conference?.id === conferenceEditionId
  );
  const conference = activeMembership?.conference;

  // Load venue data only; transport routes are hidden from the participant app.
  const { venues, isLoading } = useVenuesAndTransport(conferenceEditionId, false);

  const mapRef = useRef<LeafletMapRef>(null);
  const netInfo = useNetInfo();
  const isOffline = netInfo.isConnected === false;

  // Screen state
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(
    (initialCategory as CategoryFilter) || 'all'
  );
  const [amenitySubCategory, setAmenitySubCategory] = useState<AmenityCategory>('food');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null);
  const [userLocation, setUserLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationPermissionStatus>('not_requested');
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  // Routing state
  const [activeRoute, setActiveRoute] = useState<RouteResult | null>(null);
  const [routeMode, setRouteMode] = useState<RouteMode>('walking');
  const [isCalculatingRoute, setIsCalculatingRoute] = useState(false);

  // Amenities state
  const [amenityItems, setAmenityItems] = useState<AmenityItem[]>([]);
  const [isLoadingAmenities, setIsLoadingAmenities] = useState(false);

  // Indoor Floor Plan Modal state
  const [floorPlanModalVisible, setFloorPlanModalVisible] = useState(false);

  // Default center calculation based on venue data
  const initialCenter = useMemo(() => {
    if (focusLocation) {
      return {
        latitude: focusLocation.latitude,
        longitude: focusLocation.longitude,
        zoom: 17,
      };
    }
    const firstVenueWithCoords = venues.find(
      (v) => v.latitude != null && v.longitude != null
    );
    if (firstVenueWithCoords) {
      return {
        latitude: Number(firstVenueWithCoords.latitude),
        longitude: Number(firstVenueWithCoords.longitude),
        zoom: 16,
      };
    }
    return { latitude: 28.6139, longitude: 77.209, zoom: 15 };
  }, [focusLocation, venues]);

  // Request foreground device location with full permission handling
  const refreshUserLocation = useCallback(async () => {
    const result = await locationService.requestForegroundLocation();
    setLocationStatus(result.status);
    if (result.location) {
      setUserLocation({
        latitude: result.location.latitude,
        longitude: result.location.longitude,
      });
      setLocationMessage(null);
    } else {
      setUserLocation(null);
      setLocationMessage(result.message ?? 'Current location unavailable.');
    }
    return result.location;
  }, []);

  useEffect(() => {
    void refreshUserLocation();
  }, [refreshUserLocation]);

  // Fetch amenities when Amenities category is selected
  const primaryVenueCoords = useMemo(() => {
    const v = venues.find((x) => x.latitude != null && x.longitude != null);
    if (v) return { lat: Number(v.latitude), lon: Number(v.longitude) };
    return { lat: initialCenter.latitude, lon: initialCenter.longitude };
  }, [venues, initialCenter]);

  useEffect(() => {
    if (selectedCategory === 'amenities') {
      setIsLoadingAmenities(true);
      amenitiesService
        .getNearbyAmenities(
          primaryVenueCoords.lat,
          primaryVenueCoords.lon,
          amenitySubCategory
        )
        .then((items) => {
          setAmenityItems(items);
        })
        .finally(() => {
          setIsLoadingAmenities(false);
        });
    }
  }, [selectedCategory, amenitySubCategory, primaryVenueCoords]);

  // Build markers collection from venues, buildings, rooms, and amenities
  const allMarkers = useMemo<MapMarker[]>(() => {
    const list: MapMarker[] = [];

    venues.forEach((v) => {
      if (v.latitude != null && v.longitude != null) {
        list.push({
          id: `venue_${v.id}`,
          title: v.name,
          subtitle: `${v.venueCode} · ${v.address || 'Campus Center'}`,
          latitude: Number(v.latitude),
          longitude: Number(v.longitude),
          category: 'venue',
        });
      }

      v.buildings.forEach((b) => {
        const bLat = b.latitude != null ? Number(b.latitude) : v.latitude != null ? Number(v.latitude) : null;
        const bLng = b.longitude != null ? Number(b.longitude) : v.longitude != null ? Number(v.longitude) : null;
        if (bLat != null && bLng != null) {
          list.push({
            id: `bld_${b.id}`,
            title: b.name,
            subtitle: `Building ${b.buildingCode} · ${b.rooms.length} Halls`,
            latitude: bLat,
            longitude: bLng,
            category: 'building',
            floorPlanUrl: b.floorPlanUrl,
          });
        }

        b.rooms.forEach((r) => {
          const rLat = r.latitude != null ? Number(r.latitude) : bLat;
          const rLng = r.longitude != null ? Number(r.longitude) : bLng;
          if (rLat != null && rLng != null) {
            list.push({
              id: `room_${r.id}`,
              title: r.name,
              subtitle: `Floor ${r.floorNumber} · ${b.name} (${r.roomCode})`,
              latitude: rLat,
              longitude: rLng,
              category: 'room',
              floorPlanUrl: r.floor?.floorPlanUrl || b.floorPlanUrl,
              indoorX: r.indoorX != null ? Number(r.indoorX) : null,
              indoorY: r.indoorY != null ? Number(r.indoorY) : null,
            });
          }
        });
      });
    });

    if (selectedCategory === 'amenities') {
      amenityItems.forEach((am) => {
        list.push({
          id: am.id,
          title: am.name,
          subtitle: `${am.categoryLabel} ${am.address ? `· ${am.address}` : ''}`,
          latitude: am.latitude,
          longitude: am.longitude,
          category: 'amenity',
        });
      });
    }

    return list;
  }, [venues, selectedCategory, amenityItems]);

  // Filter markers according to category and search query
  const filteredMarkers = useMemo(() => {
    let result = allMarkers;

    if (selectedCategory !== 'all') {
      if (selectedCategory === 'venues') {
        result = result.filter((m) => m.category === 'venue');
      } else if (selectedCategory === 'buildings') {
        result = result.filter((m) => m.category === 'building');
      } else if (selectedCategory === 'rooms') {
        result = result.filter((m) => m.category === 'room');
      } else if (selectedCategory === 'amenities') {
        result = result.filter((m) => m.category === 'amenity');
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          (m.subtitle && m.subtitle.toLowerCase().includes(q))
      );
    }

    return result;
  }, [allMarkers, selectedCategory, searchQuery]);

  // Set initial focus location if provided and center camera reliably
  useEffect(() => {
    if (focusLocation) {
      const match = allMarkers.find(
        (m) =>
          Math.abs(m.latitude - focusLocation.latitude) < 0.0001 &&
          Math.abs(m.longitude - focusLocation.longitude) < 0.0001
      );
      if (match) {
        setSelectedMarker(match);
      } else {
        setSelectedMarker({
          id: `focus_${focusLocation.latitude}_${focusLocation.longitude}`,
          title: focusLocation.title,
          subtitle: focusLocation.subtitle,
          latitude: focusLocation.latitude,
          longitude: focusLocation.longitude,
          category: (focusLocation.category as any) || 'room',
          floorPlanUrl: focusLocation.floorPlanUrl,
          indoorX: focusLocation.indoorX,
          indoorY: focusLocation.indoorY,
        });
      }
      mapRef.current?.flyTo(focusLocation.latitude, focusLocation.longitude, 17);
    }
  }, [focusLocation, allMarkers]);

  // Handle marker selection
  const handleMarkerPress = useCallback((marker: MapMarker) => {
    setSelectedMarker(marker);
    setActiveRoute(null);
  }, []);

  // Straight-line distance between current location and selected marker
  const straightLineDistanceMeters = useMemo(() => {
    if (!userLocation || !selectedMarker) return null;
    return calculateStraightLineDistanceMeters(userLocation, {
      latitude: selectedMarker.latitude,
      longitude: selectedMarker.longitude,
    });
  }, [userLocation, selectedMarker]);

  // Calculate route from real device location to selected marker
  const handleGetDirections = useCallback(async () => {
    if (!selectedMarker) return;

    if (isOffline) {
      setActiveRoute({
        isAvailable: false,
        coordinates: [],
        distanceMeters: 0,
        durationMinutes: 0,
        summary: 'Live route calculation is unavailable offline. Use Maps App or view cached venue info.',
      });
      return;
    }

    let start = userLocation;
    if (!start) {
      const fresh = await refreshUserLocation();
      if (fresh) {
        start = { latitude: fresh.latitude, longitude: fresh.longitude };
      }
    }

    if (!start) {
      setActiveRoute({
        isAvailable: false,
        coordinates: [],
        distanceMeters: 0,
        durationMinutes: 0,
        summary: 'Grant location permission for an in-app route, or tap Maps App for external directions.',
      });
      return;
    }

    setIsCalculatingRoute(true);
    try {
      const result = await routingService.getRoute(
        start,
        {
          latitude: selectedMarker.latitude,
          longitude: selectedMarker.longitude,
        },
        routeMode
      );
      setActiveRoute(result);
    } finally {
      setIsCalculatingRoute(false);
    }
  }, [selectedMarker, userLocation, routeMode, isOffline, refreshUserLocation]);

  // Fallback to native Maps app
  const handleOpenExternalNavigation = useCallback(() => {
    if (!selectedMarker) return;
    routingService.openExternalNavigation({
      latitude: selectedMarker.latitude,
      longitude: selectedMarker.longitude,
      label: selectedMarker.title,
    });
  }, [selectedMarker]);

  const mapPolyline = useMemo<MapPolyline | null>(() => {
    if (activeRoute && activeRoute.isAvailable && activeRoute.coordinates.length > 0) {
      return {
        coordinates: activeRoute.coordinates,
        color: routeMode === 'walking' ? '#059669' : '#2563eb',
        weight: 5,
      };
    }
    return null;
  }, [activeRoute, routeMode]);

  const mapGeofenceCircle = useMemo<MapGeofenceCircle | null>(() => {
    if (selectedMarker && (selectedMarker.category === 'venue' || selectedMarker.category === 'building')) {
      return {
        latitude: selectedMarker.latitude,
        longitude: selectedMarker.longitude,
        radiusMeters: selectedMarker.category === 'venue' ? 200 : 80,
        color: colors.primary,
      };
    }
    return null;
  }, [selectedMarker, colors.primary]);

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Interactive Campus Map"
        subtitle={conference?.name || 'OpenStreetMap Wayfinding'}
        onBack={() => navigation.goBack()}
      />
      {isOffline && <OfflineBanner />}
      {locationStatus !== 'granted' && locationStatus !== 'not_requested' && (
        <View style={styles.permissionBanner}>
          <View style={styles.permissionBannerTextWrap}>
            <Text style={styles.permissionBannerTitle}>Location access needed for distance</Text>
            <Text style={styles.permissionBannerSub}>
              {locationMessage || 'Grant location permission to see how far you are from the venue.'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.permissionBannerBtn}
            onPress={() => {
              if (locationStatus === 'permanently_denied') {
                void locationService.openAppLocationSettings();
              } else {
                void refreshUserLocation();
              }
            }}
          >
            <Text style={styles.permissionBannerBtnText}>
              {locationStatus === 'permanently_denied' ? 'Settings' : 'Enable'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Category Filter Chips */}
      <View style={styles.filterBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          <TouchableOpacity
            style={[styles.filterChip, selectedCategory === 'all' && styles.filterChipActive]}
            onPress={() => setSelectedCategory('all')}
            accessibilityRole="button"
          >
            <Text style={[styles.filterText, selectedCategory === 'all' && styles.filterTextActive]}>
              🌐 All
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, selectedCategory === 'venues' && styles.filterChipActive]}
            onPress={() => setSelectedCategory('venues')}
            accessibilityRole="button"
          >
            <Text style={[styles.filterText, selectedCategory === 'venues' && styles.filterTextActive]}>
              🏛️ Venues
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, selectedCategory === 'buildings' && styles.filterChipActive]}
            onPress={() => setSelectedCategory('buildings')}
            accessibilityRole="button"
          >
            <Text style={[styles.filterText, selectedCategory === 'buildings' && styles.filterTextActive]}>
              🏢 Buildings
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, selectedCategory === 'rooms' && styles.filterChipActive]}
            onPress={() => setSelectedCategory('rooms')}
            accessibilityRole="button"
          >
            <Text style={[styles.filterText, selectedCategory === 'rooms' && styles.filterTextActive]}>
              🚪 Halls & Rooms
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterChip, selectedCategory === 'amenities' && styles.filterChipActive]}
            onPress={() => setSelectedCategory('amenities')}
            accessibilityRole="button"
          >
            <Text style={[styles.filterText, selectedCategory === 'amenities' && styles.filterTextActive]}>
              ☕ Amenities
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Sub-category pills if Amenities selected */}
      {selectedCategory === 'amenities' ? (
        <View style={styles.subFilterBar}>
          {(['food', 'hotel', 'hospital', 'transit'] as AmenityCategory[]).map((cat) => {
            const labels: Record<AmenityCategory, string> = {
              food: '🍽️ Food & Cafe',
              hotel: '🏨 Hotels',
              hospital: '🏥 Health',
              transit: '🚆 Transit',
            };
            const isActive = amenitySubCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.subFilterChip, isActive && styles.subFilterChipActive]}
                onPress={() => setAmenitySubCategory(cat)}
              >
                <Text style={[styles.subFilterText, isActive && styles.subFilterTextActive]}>
                  {labels[cat]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <Input
          placeholder="Search campus map, buildings, halls..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchInput}
        />
      </View>

      {/* Main Map Canvas */}
      <View style={styles.mapWrapper}>
        <LeafletMapView
          ref={mapRef}
          initialCenter={initialCenter}
          markers={filteredMarkers}
          polyline={mapPolyline}
          geofenceCircle={mapGeofenceCircle}
          userLocation={userLocation}
          onMarkerPress={handleMarkerPress}
        />

        {/* Map Controls: Zoom & Recenter */}
        <View style={styles.mapControls}>
          <TouchableOpacity style={styles.mapControlBtn} onPress={() => mapRef.current?.zoomIn()} accessibilityLabel="Zoom in">
            <Text style={styles.mapControlText}>+</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.mapControlBtn} onPress={() => mapRef.current?.zoomOut()} accessibilityLabel="Zoom out">
            <Text style={styles.mapControlText}>−</Text>
          </TouchableOpacity>
          {selectedMarker && (
            <TouchableOpacity
              style={styles.mapControlBtn}
              onPress={() => mapRef.current?.flyTo(selectedMarker.latitude, selectedMarker.longitude, 17)}
              accessibilityLabel="Recenter on venue"
            >
              <Text style={styles.mapControlText}>📍</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.mapControlBtn}
            onPress={async () => {
              const loc = userLocation ?? (await refreshUserLocation());
              if (loc) mapRef.current?.flyTo(loc.latitude, loc.longitude, 16);
            }}
            accessibilityLabel="Recenter on my location"
          >
            <Text style={styles.mapControlText}>◎</Text>
          </TouchableOpacity>
        </View>

        {/* Map Legend & Attribution */}
        <View style={styles.attributionCard}>
          <Text style={styles.attributionText}>
            © OpenStreetMap contributors | OSRM Navigation
          </Text>
        </View>

        {/* Loading Spinner for Amenities / Route */}
        {(isLoading || isLoadingAmenities || isCalculatingRoute) ? (
          <View style={styles.floatingSpinner}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={styles.spinnerText}>
              {isCalculatingRoute
                ? 'Calculating path...'
                : isLoadingAmenities
                ? 'Loading nearby POIs...'
                : 'Loading campus...'}
            </Text>
          </View>
        ) : null}

        {/* Selected Marker Detail Bottom Sheet */}
        {selectedMarker ? (
          <View style={styles.bottomCard}>
            <View style={styles.bottomHeaderRow}>
              <View style={styles.bottomTitleGroup}>
                <Text style={styles.markerTitle}>{selectedMarker.title}</Text>
                {selectedMarker.subtitle ? (
                  <Text style={styles.markerSubtitle}>{selectedMarker.subtitle}</Text>
                ) : null}
                {straightLineDistanceMeters !== null ? (
                  <Text style={styles.distanceReadout}>
                    Your location → {selectedMarker.title} · {formatDistance(straightLineDistanceMeters)} away (straight-line)
                  </Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={() => {
                  setSelectedMarker(null);
                  setActiveRoute(null);
                }}
                style={styles.closeBtn}
                accessibilityLabel="Close location card"
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Route summary if active */}
            {activeRoute ? (
              <View style={styles.routeSummaryBox}>
                <View style={styles.routeHeaderRow}>
                  <Text style={styles.routeTitle}>
                    {routeMode === 'walking' ? '🚶 Walking Route' : '🚗 Driving Route'}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      setRouteMode(routeMode === 'walking' ? 'driving' : 'walking');
                      handleGetDirections();
                    }}
                  >
                    <Text style={styles.modeToggleText}>
                      Switch to {routeMode === 'walking' ? 'Drive' : 'Walk'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.routeSummaryText}>
                  {activeRoute.isAvailable ? activeRoute.summary : 'No navigable path found.'}
                </Text>
              </View>
            ) : null}

            {/* Action Buttons Row */}
            <View style={styles.actionRow}>
              <Button
                title={
                  activeRoute
                    ? 'Recalculate Route'
                    : `Directions (${routeMode === 'walking' ? 'Walk' : 'Drive'})`
                }
                variant="primary"
                onPress={handleGetDirections}
                style={styles.actionBtn}
              />

              <Button
                title="Maps App"
                variant="outline"
                onPress={handleOpenExternalNavigation}
                style={styles.secondaryBtn}
              />

              {/* Indoor Floor Plan button if floorPlanUrl exists */}
              {selectedMarker.floorPlanUrl ? (
                <Button
                  title="Indoor Plan"
                  variant="secondary"
                  onPress={() => setFloorPlanModalVisible(true)}
                  style={styles.secondaryBtn}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </View>

      {/* Indoor Floor Plan Modal */}
      <Modal
        visible={floorPlanModalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setFloorPlanModalVisible(false)}
      >
        <SafeAreaView style={styles.modalBackdrop}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Indoor Floor Plan</Text>
                <Text style={styles.modalSubtitle}>
                  {selectedMarker?.title} · Normalized Coordinates
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setFloorPlanModalVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.floorPlanCanvas}>
              {selectedMarker?.floorPlanUrl ? (
                <View style={styles.floorPlanImageWrapper}>
                  <Image
                    source={{ uri: selectedMarker.floorPlanUrl }}
                    style={styles.floorPlanImage}
                    resizeMode="contain"
                  />
                  {/* Pin overlay on floor plan if indoor coordinates exist */}
                  {selectedMarker.indoorX != null && selectedMarker.indoorY != null ? (
                    <View
                      style={[
                        styles.floorPlanPin,
                        {
                          left: `${selectedMarker.indoorX}%`,
                          top: `${selectedMarker.indoorY}%`,
                        },
                      ]}
                    >
                      <View style={styles.pinDot} />
                      <Text style={styles.pinLabel}>{selectedMarker.title}</Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={styles.noPlanBox}>
                  <Text style={styles.noPlanText}>
                    Architectural floor plan not uploaded for this building floor.
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.modalFooter}>
              <Text style={styles.modalFooterText}>
                {selectedMarker?.indoorX != null && selectedMarker?.indoorY != null
                  ? `Pin placed at indoor coordinates (${selectedMarker.indoorX}%, ${selectedMarker.indoorY}%)`
                  : 'Indoor pinpoint coordinates not configured.'}
              </Text>
              <Button
                title="Close Viewer"
                variant="primary"
                onPress={() => setFloorPlanModalVisible(false)}
              />
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    filterBarContainer: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: spacing.xs,
    },
    filterScroll: {
      paddingHorizontal: spacing.md,
      gap: spacing.xs,
    },
    filterChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    filterChipActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    filterText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    filterTextActive: {
      color: '#ffffff',
    },
    subFilterBar: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      backgroundColor: colors.surfaceSubtle,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    subFilterChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.sm,
    },
    subFilterChipActive: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subFilterText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.textMuted,
    },
    subFilterTextActive: {
      color: colors.primary,
      fontWeight: '700',
    },
    searchContainer: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      backgroundColor: colors.surface,
    },
    searchInput: {
      marginBottom: 0,
    },
    mapWrapper: {
      flex: 1,
      position: 'relative',
    },
    attributionCard: {
      position: 'absolute',
      bottom: 6,
      left: 10,
      backgroundColor: 'rgba(255, 255, 255, 0.85)',
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: borderRadius.sm,
      zIndex: 10,
    },
    attributionText: {
      fontSize: 9,
      color: colors.textMuted,
      fontWeight: '500',
    },
    floatingSpinner: {
      position: 'absolute',
      top: 12,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: 'rgba(255, 255, 255, 0.95)',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: borderRadius.full,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 4,
      zIndex: 20,
    },
    spinnerText: {
      ...typography.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    bottomCard: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: colors.surface,
      borderTopLeftRadius: borderRadius.lg,
      borderTopRightRadius: borderRadius.lg,
      padding: spacing.md,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: -3 },
      shadowOpacity: 0.15,
      shadowRadius: 6,
      elevation: 8,
      zIndex: 30,
    },
    bottomHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: spacing.xs,
    },
    bottomTitleGroup: {
      flex: 1,
      marginRight: spacing.sm,
    },
    markerTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    markerSubtitle: {
      ...typography.caption,
      color: colors.textMuted,
      marginTop: 2,
    },
    distanceReadout: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
      marginTop: 4,
    },
    permissionBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.warningLight,
      borderBottomWidth: 1,
      borderBottomColor: colors.warningBorder,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      gap: spacing.sm,
    },
    permissionBannerTextWrap: {
      flex: 1,
    },
    permissionBannerTitle: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.warningText,
    },
    permissionBannerSub: {
      ...typography.caption,
      fontSize: 11,
      color: colors.warningText,
    },
    permissionBannerBtn: {
      backgroundColor: colors.brand900,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
    },
    permissionBannerBtnText: {
      ...typography.caption,
      color: '#ffffff',
      fontWeight: '600',
    },
    mapControls: {
      position: 'absolute',
      right: spacing.md,
      top: spacing.md,
      gap: 6,
      zIndex: 25,
    },
    mapControlBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: 'rgba(255,255,255,0.95)',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.15,
      shadowRadius: 3,
      elevation: 3,
    },
    mapControlText: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    closeBtn: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    closeBtnText: {
      fontSize: 14,
      color: colors.textMuted,
      fontWeight: '700',
    },
    routeSummaryBox: {
      backgroundColor: colors.surfaceSubtle,
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      marginVertical: spacing.xs,
      borderWidth: 1,
      borderColor: colors.border,
    },
    routeHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 2,
    },
    routeTitle: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.primary,
    },
    modeToggleText: {
      ...typography.caption,
      fontSize: 11,
      color: colors.primary,
      textDecorationLine: 'underline',
    },
    routeSummaryText: {
      ...typography.bodySmall,
      color: colors.textPrimary,
      fontWeight: '600',
    },
    actionRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    actionBtn: {
      flex: 2,
    },
    secondaryBtn: {
      flex: 1,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.75)',
      justifyContent: 'center',
      padding: spacing.md,
    },
    modalContainer: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.lg,
      padding: spacing.md,
      maxHeight: '85%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    modalSubtitle: {
      ...typography.caption,
      color: colors.textMuted,
    },
    modalCloseBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: colors.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    floorPlanCanvas: {
      height: 320,
      backgroundColor: colors.surfaceSubtle,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      justifyContent: 'center',
      alignItems: 'center',
    },
    floorPlanImageWrapper: {
      width: '100%',
      height: '100%',
      position: 'relative',
    },
    floorPlanImage: {
      width: '100%',
      height: '100%',
    },
    floorPlanPin: {
      position: 'absolute',
      transform: [{ translateX: -12 }, { translateY: -12 }],
      alignItems: 'center',
    },
    pinDot: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.error,
      borderWidth: 3,
      borderColor: '#ffffff',
    },
    pinLabel: {
      ...typography.caption,
      fontSize: 10,
      fontWeight: '700',
      color: colors.textPrimary,
      backgroundColor: 'rgba(255, 255, 255, 0.9)',
      paddingHorizontal: 4,
      borderRadius: 3,
      marginTop: 2,
    },
    noPlanBox: {
      padding: spacing.xl,
      alignItems: 'center',
    },
    noPlanText: {
      ...typography.bodySmall,
      color: colors.textMuted,
      textAlign: 'center',
    },
    modalFooter: {
      marginTop: spacing.md,
      gap: spacing.xs,
    },
    modalFooterText: {
      ...typography.caption,
      color: colors.textMuted,
      textAlign: 'center',
    },
  });
