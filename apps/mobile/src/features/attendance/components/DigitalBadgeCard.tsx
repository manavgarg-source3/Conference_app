import { AppText as Text } from '../../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Switch,
} from 'react-native';
import { Card, Badge, Button } from '../../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import { QRCodeDisplay } from './QRCodeDisplay';
import type { ConferenceMembership } from '../../../types/conference';
import type { ParticipantPassType } from '../../../types/attendance';

function formatPassTypeBadge(passType?: ParticipantPassType): {
  label: string;
  variant: 'success' | 'primary' | 'warning' | 'neutral';
} {
  switch (passType) {
    case 'WORKSHOP_ONLY':
      return { label: 'Workshop Only', variant: 'warning' };
    case 'CONFERENCE_ONLY':
      return { label: 'Conference Only', variant: 'primary' };
    default:
      return { label: 'Conference + Workshop', variant: 'success' };
  }
}

interface DigitalBadgeCardProps {
  user: { name: string; email: string } | null;
  membership?: ConferenceMembership;
  affiliation?: string | null;
  passType?: ParticipantPassType;
  qrValue: string;
  isLiveToken: boolean;
  onRefresh: () => void;
  isRefreshing?: boolean;
}

export const DigitalBadgeCard: React.FC<DigitalBadgeCardProps> = ({
  user,
  membership,
  affiliation,
  passType,
  qrValue,
  isLiveToken,
  onRefresh,
  isRefreshing,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const [highContrast, setHighContrast] = useState(false);

  const conference = membership?.conference;
  const registrationId = membership?.registrationId || 'PENDING';
  const membershipType = membership?.membershipType || 'PARTICIPANT';
  const passBadge = formatPassTypeBadge(passType ?? membership?.passType);

  return (
    <Card
      variant="elevated"
      style={[
        styles.card,
        highContrast ? styles.cardHighContrast : styles.cardNormal,
      ]}
    >
      {/* Top Header: Conference & Mode Toggle */}
      <View style={styles.topHeader}>
        <View style={styles.confInfo}>
          <Text
            style={[
              styles.confEdition,
              highContrast && styles.textHighContrast,
            ]}
          >
            {conference?.editionCode || 'CONCLAVE'}
          </Text>
          <Text
            style={[styles.confName, highContrast && styles.textHighContrast]}
            numberOfLines={1}
          >
            {conference?.name || 'Innovation Conclave'}
          </Text>
        </View>

        <View style={styles.contrastToggleRow}>
          <Text
            style={[
              styles.contrastLabel,
              highContrast && styles.textHighContrast,
            ]}
          >
            High Contrast
          </Text>
          <Switch
            value={highContrast}
            onValueChange={setHighContrast}
            trackColor={{ false: colors.border, true: '#000000' }}
            thumbColor={highContrast ? '#FFFFFF' : '#F1F5F9'}
            accessibilityLabel="Toggle high-contrast scanner mode"
          />
        </View>
      </View>

      <View style={styles.divider} />

      {/* Participant Identity Information */}
      <View style={styles.participantSection}>
        <Text
          style={[styles.userName, highContrast && styles.textHighContrast]}
        >
          {user?.name || 'Conference Attendee'}
        </Text>
        {affiliation ? (
          <Text
            style={[
              styles.affiliation,
              highContrast && styles.textHighContrastMuted,
            ]}
          >
            {affiliation}
          </Text>
        ) : null}

        <View style={styles.badgeRow}>
          <View
            style={[
              styles.regIdPill,
              highContrast && styles.regIdPillHighContrast,
            ]}
          >
            <Text
              style={[
                styles.regIdText,
                highContrast && styles.textHighContrast,
              ]}
            >
              {registrationId}
            </Text>
          </View>
          <Badge
            label={membershipType}
            variant={highContrast ? 'neutral' : 'primary'}
          />
          <Badge
            label={passBadge.label}
            variant={highContrast ? 'neutral' : passBadge.variant}
          />
        </View>
      </View>

      {/* QR Code Container */}
      <View style={styles.qrSection}>
        <QRCodeDisplay
          value={qrValue}
          size={280}
          highContrast={highContrast}
        />

        {/* Live / Offline Token Status Banner */}
        <View style={styles.tokenStatusRow}>
          <View
            style={[
              styles.statusIndicator,
              { backgroundColor: isLiveToken ? colors.success : colors.textMuted },
            ]}
          />
          <Text
            style={[
              styles.tokenStatusText,
              highContrast && styles.textHighContrast,
            ]}
          >
            {isLiveToken
              ? '● Live Secure QR Token'
              : '○ Offline Pass (Manual Verification)'}
          </Text>
        </View>

        <Text
          style={[
            styles.scannerAdvice,
            highContrast && styles.textHighContrastMuted,
          ]}
        >
          {isLiveToken
            ? 'Rotate brightness up when presenting to registration scanners.'
            : 'If scanner is offline, staff will verify by Registration Code.'}
        </Text>
      </View>

      <View style={styles.divider} />

      {/* Footer Refresh Action */}
      <View style={styles.footerRow}>
        <Text
          style={[
            styles.footerHint,
            highContrast && styles.textHighContrastMuted,
          ]}
        >
          {`Code: ${registrationId}`}
        </Text>
        <Button
          title={isRefreshing ? 'Refreshing...' : 'Refresh Pass'}
          variant="outline"
          onPress={onRefresh}
          disabled={isRefreshing}
          style={highContrast ? styles.btnHighContrast : undefined}
        />
      </View>
    </Card>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  card: {
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.lg,
  },
  cardNormal: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  cardHighContrast: {
    backgroundColor: '#FFFFFF',
    borderColor: '#000000',
    borderWidth: 3,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  confInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  confEdition: {
    ...typography.caption,
    color: colors.primaryText,
    fontWeight: '700',
    letterSpacing: 1,
  },
  confName: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  contrastToggleRow: {
    alignItems: 'center',
  },
  contrastLabel: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: 2,
    fontSize: 10,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  participantSection: {
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  userName: {
    ...typography.h2,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  affiliation: {
    ...typography.bodySmall,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  regIdPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  regIdPillHighContrast: {
    backgroundColor: '#000000',
    borderColor: '#000000',
  },
  regIdText: {
    ...typography.caption,
    fontFamily: 'monospace',
    fontWeight: '700',
    color: colors.textPrimary,
    letterSpacing: 0.5,
  },
  qrSection: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  tokenStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tokenStatusText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  scannerAdvice: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerHint: {
    ...typography.caption,
    fontFamily: 'monospace',
    color: colors.textMuted,
  },
  textHighContrast: {
    color: '#000000',
  },
  textHighContrastMuted: {
    color: '#334155',
  },
  btnHighContrast: {
    borderColor: '#000000',
    borderWidth: 2,
  },
});
