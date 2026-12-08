import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { Card, Badge } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import type { TransportRouteItem } from '../../../types/venue-transport';

interface ShuttleRouteCardProps {
  route: TransportRouteItem;
  onViewOnMap?: (focus: {
    latitude: number;
    longitude: number;
    title: string;
    subtitle?: string;
    category?: string;
  }) => void;
}

function formatMinuteOfDay(minutes: number | null): string {
  if (minutes == null) return '--:--';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  const displayM = m < 10 ? `0${m}` : `${m}`;
  return `${displayH}:${displayM} ${ampm}`;
}

export const ShuttleRouteCard: React.FC<ShuttleRouteCardProps> = ({ route, onViewOnMap }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);

  const firstStopWithCoords = route.stops.find(
    (s) => s.latitude != null || s.location.latitude != null
  );

  return (
    <Card variant="outlined" style={styles.card}>
      {/* Route Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <Text style={styles.routeName}>{route.name}</Text>
          {route.description ? (
            <Text style={styles.routeDesc}>{route.description}</Text>
          ) : null}
        </View>
        <View style={styles.badgeColumn}>
          <Badge label={route.routeCode} variant="primary" />
          {firstStopWithCoords && onViewOnMap ? (
            <TouchableOpacity
              style={styles.mapBtn}
              onPress={() => {
                const sLat = firstStopWithCoords.latitude ?? firstStopWithCoords.location.latitude ?? 0;
                const sLng = firstStopWithCoords.longitude ?? firstStopWithCoords.location.longitude ?? 0;
                onViewOnMap({
                  latitude: Number(sLat),
                  longitude: Number(sLng),
                  title: `${route.name} (${route.routeCode})`,
                  subtitle: `Shuttle Stop: ${firstStopWithCoords.location.name}`,
                  category: 'stop',
                });
              }}
              accessibilityRole="button"
            >
              <Text style={styles.mapBtnText}>📍 View Map</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Origin -> Destination Banner */}
      <View style={styles.endpointBox}>
        <View style={styles.endpointCol}>
          <Text style={styles.endpointLabel}>FROM</Text>
          <Text style={styles.endpointName} numberOfLines={1}>
            {route.originLocation?.name || 'Origin'}
          </Text>
        </View>
        <Text style={styles.arrowIcon}>➔</Text>
        <View style={styles.endpointCol}>
          <Text style={styles.endpointLabel}>TO</Text>
          <Text style={styles.endpointName} numberOfLines={1}>
            {route.destinationLocation?.name || 'Destination'}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Stops Sequence Timeline */}
      <Text style={styles.stopsHeader}>Route Stops & Schedule</Text>
      <View style={styles.stopsList}>
        {route.stops.map((stop, index) => {
          const isFirst = index === 0;
          const isLast = index === route.stops.length - 1;
          const timeText =
            stop.departureMinuteOfDay != null
              ? formatMinuteOfDay(stop.departureMinuteOfDay)
              : stop.arrivalMinuteOfDay != null
              ? formatMinuteOfDay(stop.arrivalMinuteOfDay)
              : null;

          return (
            <View key={stop.id} style={styles.stopRow}>
              <View style={styles.timelineCol}>
                <View
                  style={[
                    styles.timelineDot,
                    isFirst && styles.timelineDotStart,
                    isLast && styles.timelineDotEnd,
                  ]}
                />
                {!isLast ? <View style={styles.timelineLine} /> : null}
              </View>

              <View style={styles.stopDetails}>
                <View style={styles.stopHeaderRow}>
                  <Text style={styles.stopName}>{stop.location.name}</Text>
                  {timeText ? (
                    <Text style={styles.stopTime}>{timeText}</Text>
                  ) : null}
                </View>
                {stop.location.address ? (
                  <Text style={styles.stopAddress}>{stop.location.address}</Text>
                ) : null}
                <View style={styles.stopPillRow}>
                  {stop.allowPickup ? (
                    <Text style={styles.pickupPill}>↑ Pickup</Text>
                  ) : null}
                  {stop.allowDropoff ? (
                    <Text style={styles.dropoffPill}>↓ Drop-off</Text>
                  ) : null}
                </View>
              </View>
            </View>
          );
        })}
      </View>
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  badgeColumn: {
    alignItems: 'flex-end',
    gap: 4,
  },
  mapBtn: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.sm,
  },
  mapBtnText: {
    ...typography.caption,
    fontSize: 10,
    fontWeight: '700',
    color: colors.primary,
  },
  titleGroup: {
    flex: 1,
    marginRight: spacing.sm,
  },
  routeName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  routeDesc: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  endpointBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginVertical: spacing.xs,
  },
  endpointCol: {
    flex: 1,
  },
  endpointLabel: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textMuted,
    fontSize: 9,
    letterSpacing: 0.5,
  },
  endpointName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  arrowIcon: {
    fontSize: 16,
    color: colors.primary,
    marginHorizontal: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  stopsHeader: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textMuted,
    marginBottom: spacing.sm,
    letterSpacing: 0.5,
  },
  stopsList: {
    paddingLeft: spacing.xs,
  },
  stopRow: {
    flexDirection: 'row',
    minHeight: 46,
  },
  timelineCol: {
    width: 20,
    alignItems: 'center',
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.textMuted,
    marginTop: 3,
  },
  timelineDotStart: {
    backgroundColor: colors.success,
  },
  timelineDotEnd: {
    backgroundColor: colors.primary,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  stopDetails: {
    flex: 1,
    paddingLeft: spacing.sm,
    paddingBottom: spacing.sm,
  },
  stopHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stopName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
  },
  stopTime: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primary,
  },
  stopAddress: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  stopPillRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: 3,
  },
  pickupPill: {
    ...typography.caption,
    fontSize: 10,
    color: colors.successText,
    backgroundColor: colors.successLight,
    paddingHorizontal: 4,
    borderRadius: 3,
  },
  dropoffPill: {
    ...typography.caption,
    fontSize: 10,
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 4,
    borderRadius: 3,
  },
});
