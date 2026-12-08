import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  StyleSheet
} from 'react-native';
import { Card, Badge, Button } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import {
  formatConferenceDate,
  formatSessionTime,
} from '../../schedule/utils/timezone';
import type { TransportRequestItem } from '../../../types/venue-transport';

interface TransportRequestCardProps {
  request: TransportRequestItem;
  timeZone: string;
  onCancel?: (id: string) => void;
  isCancelling?: boolean;
}

export const TransportRequestCard: React.FC<TransportRequestCardProps> = ({
  request,
  timeZone,
  onCancel,
  isCancelling,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const isCancellable =
    request.status === 'REQUESTED' || request.status === 'APPROVED';

  const badgeVariant =
    request.status === 'CONFIRMED' || request.status === 'ALLOCATED'
      ? 'success'
      : request.status === 'APPROVED'
      ? 'primary'
      : request.status === 'CANCELLED' || request.status === 'REJECTED'
      ? 'error'
      : 'warning';

  const pickupTime = formatSessionTime(request.requestedPickupAt, timeZone);
  const pickupDate = formatConferenceDate(request.requestedPickupAt, timeZone);

  const allocation = request.allocations?.[0];

  return (
    <Card variant="outlined" style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.directionGroup}>
          <Text style={styles.directionIcon}>
            {request.direction === 'PICKUP' ? '🛬' : '🛫'}
          </Text>
          <View>
            <Text style={styles.directionText}>{request.direction}</Text>
            <Text style={styles.dateText}>{pickupDate}</Text>
          </View>
        </View>
        <Badge label={request.status} variant={badgeVariant} />
      </View>

      <View style={styles.divider} />

      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Scheduled Time:</Text>
        <Text style={styles.infoValue}>{`${pickupTime} (${timeZone})`}</Text>
      </View>

      {request.pickupLocation ? (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>From:</Text>
          <Text style={styles.infoValue}>{request.pickupLocation.name}</Text>
        </View>
      ) : null}

      {request.dropLocation ? (
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>To:</Text>
          <Text style={styles.infoValue}>{request.dropLocation.name}</Text>
        </View>
      ) : null}

      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Passengers:</Text>
        <Text style={styles.infoValue}>
          {`${request.passengerCount} passenger${request.passengerCount > 1 ? 's' : ''}${request.baggageCount ? `, ${request.baggageCount} bags` : ''}`}
        </Text>
      </View>

      {/* Driver / Vehicle Allocation details if assigned */}
      {allocation?.trip?.driver || allocation?.trip?.vehicle ? (
        <View style={styles.allocationBox}>
          <Text style={styles.allocationHeader}>Assigned Shuttle & Driver</Text>
          {allocation.trip.vehicle ? (
            <Text style={styles.allocationDetail}>
              {`Vehicle: ${allocation.trip.vehicle.registrationNumber} (${allocation.trip.vehicle.vehicleType})`}
            </Text>
          ) : null}
          {allocation.trip.driver ? (
            <Text style={styles.allocationDetail}>
              {`Driver: ${allocation.trip.driver.name} (Phone: ${allocation.trip.driver.phoneNumber})`}
            </Text>
          ) : null}
        </View>
      ) : null}

      {/* Action to cancel request */}
      {isCancellable && onCancel ? (
        <View style={styles.actionRow}>
          <Button
            title={isCancelling ? 'Cancelling...' : 'Cancel Request'}
            variant="outline"
            onPress={() => onCancel(request.id)}
            disabled={isCancelling}
            style={styles.cancelBtn}
          />
        </View>
      ) : null}
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  directionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  directionIcon: {
    fontSize: 20,
  },
  directionText: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  dateText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 2,
  },
  infoLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  infoValue: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
    textAlign: 'right',
  },
  allocationBox: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.primaryLight,
    borderRadius: borderRadius.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  allocationHeader: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 2,
  },
  allocationDetail: {
    ...typography.caption,
    color: colors.textPrimary,
  },
  actionRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'flex-end',
  },
  cancelBtn: {
    borderColor: colors.error,
  },
});
