import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Calendar, ChevronRight, MapPin } from 'lucide-react-native';
import { borderRadius, shadows, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface ConferenceHeroCardProps {
  name: string;
  editionCode: string;
  venueName?: string | null;
  venueAddress?: string | null;
  startDate?: string;
  endDate?: string;
  status?: string;
  coverImageUrl?: string | null;
  onPress?: () => void;
  onSwitchConference?: () => void;
}

export const ConferenceHeroCard: React.FC<ConferenceHeroCardProps> = ({
  name,
  editionCode,
  venueName,
  venueAddress,
  startDate,
  endDate,
  status = 'ACTIVE',
  coverImageUrl,
  onPress,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);

  const formatDateRange = (start?: string, end?: string) => {
    if (!start) return null;
    try {
      const s = new Date(start);
      const e = end ? new Date(end) : s;
      const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
      const year = s.getFullYear();
      if (s.toDateString() === e.toDateString()) {
        return `${s.toLocaleDateString(undefined, opts)}, ${year}`;
      }
      return `${s.toLocaleDateString(undefined, opts)} – ${e.toLocaleDateString(undefined, opts)}, ${year}`;
    } catch {
      return start;
    }
  };

  const datesFormatted = formatDateRange(startDate, endDate);
  const locationText = venueAddress || venueName || 'Official Conference Campus';
  const isLive = status === 'ACTIVE';

  return (
    <View style={styles.outerContainer}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPress}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${locationText}, tap to switch or view conference details`}
      >
        {Boolean(coverImageUrl) && (
          <>
            <Image
              source={{ uri: coverImageUrl! }}
              style={styles.coverImage}
              resizeMode="cover"
            />
            <View style={styles.coverScrim} />
          </>
        )}

        {/* Top Accent Strip & Edition Status (mirrors web .welcome-panel) */}
        <View style={styles.topRow}>
          <Text style={styles.eyebrow}>ACTIVE EDITION</Text>
          <View style={styles.pillsRow}>
            <View style={styles.editionPill}>
              <View style={[styles.goldDot, isLive && styles.liveDot]} />
              <Text style={styles.editionPillText}>{editionCode}</Text>
            </View>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>
                {isLive ? 'LIVE NOW' : status}
              </Text>
            </View>
          </View>
        </View>

        {/* Title & Switch Indicator */}
        <View style={styles.titleRow}>
          <Text style={styles.conferenceTitle} numberOfLines={2}>
            {name}
          </Text>
          <View style={styles.chevronWrap}>
            <ChevronRight size={17} color={colors.heroText} strokeWidth={2} />
          </View>
        </View>

        {/* Venue & Date Metadata */}
        <View style={styles.metaStack}>
          <View style={styles.metaRow}>
            <MapPin size={13} color={colors.heroEyebrow} strokeWidth={2} />
            <Text style={styles.locationText} numberOfLines={1}>
              {locationText}
            </Text>
          </View>
          {datesFormatted ? (
            <View style={styles.metaRow}>
              <Calendar size={13} color={colors.heroMuted} strokeWidth={2} />
              <Text style={styles.dateText} numberOfLines={1}>
                {datesFormatted}
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    </View>
  );
};

const createStyles = (
  colors: ThemeColors,
  _typography: ThemeTypography,
  isDark: boolean,
) =>
  StyleSheet.create({
    outerContainer: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    card: {
      backgroundColor: colors.heroBg,
      borderRadius: borderRadius.lg,
      overflow: 'hidden',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.heroBorder : colors.brand800,
      ...(isDark ? {} : shadows.elevated),
      position: 'relative',
    },
    coverImage: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      width: '100%',
      height: '100%',
      opacity: 0.25,
    },
    coverScrim: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(20, 38, 66, 0.72)',
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    eyebrow: {
      fontSize: 10.5,
      fontWeight: '700',
      letterSpacing: 1.25,
      color: colors.heroEyebrow,
    },
    pillsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    editionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.heroBorder,
      backgroundColor: 'rgba(255, 255, 255, 0.08)',
      paddingHorizontal: spacing.sm + 1,
      paddingVertical: 4,
      borderRadius: borderRadius.md,
      gap: 6,
    },
    goldDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.heroEyebrow,
    },
    liveDot: {
      backgroundColor: '#4ade80',
    },
    editionPillText: {
      color: colors.heroText,
      fontSize: 11,
      fontWeight: '600',
      letterSpacing: 0.3,
    },
    statusPill: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      borderRadius: borderRadius.full,
      backgroundColor: 'rgba(212, 183, 127, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(212, 183, 127, 0.35)',
    },
    statusPillText: {
      color: colors.heroEyebrow,
      fontSize: 9.5,
      fontWeight: '700',
      letterSpacing: 0.5,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.sm + 2,
    },
    conferenceTitle: {
      fontSize: 19,
      lineHeight: 25,
      fontWeight: '700',
      color: colors.heroText,
      flex: 1,
      letterSpacing: -0.35,
    },
    chevronWrap: {
      width: 30,
      height: 30,
      borderRadius: borderRadius.md,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
      borderWidth: 1,
      borderColor: colors.heroBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metaStack: {
      gap: 5,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    locationText: {
      fontSize: 12.5,
      fontWeight: '500',
      color: colors.heroMuted,
      flex: 1,
    },
    dateText: {
      fontSize: 12,
      fontWeight: '500',
      color: colors.heroMuted,
      flex: 1,
    },
  });
