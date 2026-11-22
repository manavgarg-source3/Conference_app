import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Card, Badge } from '../../../components';
import { colors, spacing, borderRadius, typography } from '../../../theme';
import type { VenueHierarchyItem, BuildingItem, RoomItem } from '../../../types/venue-transport';

interface VenueCardProps {
  venue: VenueHierarchyItem;
}

export const VenueCard: React.FC<VenueCardProps> = ({ venue }) => {
  const [expandedBuildingId, setExpandedBuildingId] = useState<string | null>(
    venue.buildings[0]?.id || null
  );

  const toggleBuilding = (id: string) => {
    setExpandedBuildingId((prev) => (prev === id ? null : id));
  };

  return (
    <Card variant="elevated" style={styles.card}>
      {/* Venue Header */}
      <View style={styles.venueHeader}>
        <View style={styles.venueTitleRow}>
          <Text style={styles.venueIcon}>🏛️</Text>
          <View style={styles.venueTitleGroup}>
            <Text style={styles.venueName}>{venue.name}</Text>
            {venue.address ? (
              <Text style={styles.venueAddress}>
                {`${venue.address}${venue.city ? `, ${venue.city}` : ''}`}
              </Text>
            ) : null}
          </View>
        </View>
        <Badge label={venue.venueCode} variant="primary" />
      </View>

      {/* Venue Facilities */}
      {venue.facilities.length > 0 ? (
        <View style={styles.facilityPillRow}>
          {venue.facilities.map((f) => (
            <View key={f.id} style={styles.facilityPill}>
              <Text style={styles.facilityText}>{`📍 ${f.name}`}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.divider} />

      {/* Buildings & Halls Section */}
      <Text style={styles.sectionTitle}>Buildings & Halls</Text>

      {venue.buildings.length === 0 ? (
        <Text style={styles.emptyNote}>No buildings registered for this venue.</Text>
      ) : (
        venue.buildings.map((b) => {
          const isExpanded = expandedBuildingId === b.id;
          return (
            <View key={b.id} style={styles.buildingContainer}>
              <TouchableOpacity
                onPress={() => toggleBuilding(b.id)}
                style={styles.buildingHeader}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Building ${b.name}, ${b.rooms.length} rooms`}
              >
                <View style={styles.buildingTitleGroup}>
                  <Text style={styles.buildingIcon}>🏢</Text>
                  <Text style={styles.buildingName}>{b.name}</Text>
                  <Badge label={b.buildingCode} variant="neutral" />
                </View>
                <Text style={styles.chevron}>{isExpanded ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {isExpanded ? (
                <View style={styles.roomsList}>
                  {b.rooms.length === 0 ? (
                    <Text style={styles.emptyRoomNote}>
                      No specific halls or rooms assigned.
                    </Text>
                  ) : (
                    b.rooms.map((room) => (
                      <View key={room.id} style={styles.roomRow}>
                        <View style={styles.roomMain}>
                          <Text style={styles.roomName}>{room.name}</Text>
                          <View style={styles.roomMetaRow}>
                            <Text style={styles.roomCodeBadge}>{room.roomCode}</Text>
                            <Text style={styles.roomMetaText}>
                              {`Floor ${room.floorNumber}`}
                            </Text>
                            <Text style={styles.roomMetaText}>
                              {`Capacity: ${room.capacity}`}
                            </Text>
                            {room.isAccessible ? (
                              <Text style={styles.accessibleBadge}>♿ Accessible</Text>
                            ) : null}
                          </View>
                        </View>
                      </View>
                    ))
                  )}

                  {b.facilities.length > 0 ? (
                    <View style={styles.buildingFacilities}>
                      <Text style={styles.facilitiesSubhead}>Amenities:</Text>
                      <View style={styles.facilityPillRow}>
                        {b.facilities.map((f) => (
                          <View key={f.id} style={styles.facilityPill}>
                            <Text style={styles.facilityText}>{f.name}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })
      )}
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.surface,
  },
  venueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  venueTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flex: 1,
    marginRight: spacing.sm,
  },
  venueIcon: {
    fontSize: 22,
    marginRight: spacing.sm,
    marginTop: 2,
  },
  venueTitleGroup: {
    flex: 1,
  },
  venueName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  venueAddress: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  facilityPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  facilityPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  facilityText: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  sectionTitle: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  emptyNote: {
    ...typography.caption,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  buildingContainer: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  buildingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.surfaceSubtle,
  },
  buildingTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  buildingIcon: {
    fontSize: 16,
  },
  buildingName: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
    marginRight: spacing.xs,
  },
  chevron: {
    fontSize: 12,
    color: colors.textMuted,
  },
  roomsList: {
    padding: spacing.md,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  emptyRoomNote: {
    ...typography.caption,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  roomRow: {
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  roomMain: {
    gap: 2,
  },
  roomName: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  roomMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  roomCodeBadge: {
    ...typography.caption,
    fontFamily: 'monospace',
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    fontSize: 10,
  },
  roomMetaText: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 11,
  },
  accessibleBadge: {
    ...typography.caption,
    color: colors.successText,
    backgroundColor: colors.successLight,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 3,
    fontSize: 10,
    fontWeight: '600',
  },
  buildingFacilities: {
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
  },
  facilitiesSubhead: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '600',
    marginBottom: 2,
  },
});
