import { AppText as Text } from './AppText';
import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Calendar, ChevronRight, MapPin } from 'lucide-react-native';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

const DEFAULT_CONFERENCE_BANNER = require('../assets/conference-banner.jpg');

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
        {/* Banner Artwork Header */}
        <View style={styles.bannerContainer}>
          <Image
            source={coverImageUrl ? { uri: coverImageUrl } : DEFAULT_CONFERENCE_BANNER}
            style={styles.coverImage}
            resizeMode="cover"
          />

          {/* Status and Edition Overlays */}
          <View style={styles.bannerOverlay}>
            <View style={styles.editionPill}>
              <Text style={styles.editionPillText}>{editionCode}</Text>
            </View>
            <View style={[styles.statusPill, isLive ? styles.statusLive : styles.statusUpcoming]}>
              <View style={[styles.statusDot, isLive && styles.statusDotLive]} />
              <Text style={styles.statusPillText}>
                {isLive ? 'LIVE NOW' : status}
              </Text>
            </View>
          </View>
        </View>

        {/* Content Section */}
        <View style={styles.infoContainer}>
          <View style={styles.titleRow}>
            <Text style={styles.conferenceTitle} numberOfLines={1}>
              {name}
            </Text>
            <View style={styles.chevronWrap}>
              <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2.2} />
            </View>
          </View>

          {/* Location Pin Row */}
          <View style={styles.metaRow}>
            <MapPin size={13} color={colors.error} strokeWidth={2.1} />
            <Text style={styles.locationText} numberOfLines={1}>
              {locationText.toUpperCase()}
            </Text>
          </View>

          {/* Calendar Dates Row */}
          {datesFormatted && (
            <View style={styles.metaRow}>
              <Calendar size={13} color={colors.textMuted} strokeWidth={2.1} />
              <Text style={styles.dateText} numberOfLines={1}>
                {datesFormatted}
              </Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    </View>
  );
};

const createStyles = (
  colors: ThemeColors,
  typography: ThemeTypography,
  isDark: boolean
) =>
  StyleSheet.create({
    outerContainer: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.xs,
      paddingBottom: spacing.sm + 2,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.xl,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      shadowColor: '#0f172a',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
      elevation: 2.5,
    },
    bannerContainer: {
      height: 96,
      width: '100%',
      backgroundColor: isDark ? '#1e293b' : '#e2e8f0',
      overflow: 'hidden',
      position: 'relative',
    },
    coverImage: {
      width: '100%',
      height: '100%',
    },
    abstractGraphic: {
      width: '100%',
      height: '100%',
      justifyContent: 'space-between',
      paddingVertical: 4,
    },
    mosaicRowOne: {
      flexDirection: 'row',
      height: 24,
      gap: 3,
      opacity: 0.85,
    },
    mosaicRowTwo: {
      flexDirection: 'row',
      height: 28,
      gap: 3,
      opacity: 0.9,
    },
    mosaicRowThree: {
      flexDirection: 'row',
      height: 24,
      gap: 3,
      opacity: 0.85,
    },
    mosaicBlock: {
      borderRadius: 2,
    },
    bannerOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.14)',
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      padding: spacing.sm,
    },
    editionPill: {
      backgroundColor: 'rgba(15, 23, 42, 0.8)',
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: borderRadius.sm,
    },
    editionPillText: {
      color: '#ffffff',
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: borderRadius.sm,
      gap: 5,
    },
    statusLive: {
      backgroundColor: 'rgba(16, 185, 129, 0.9)',
    },
    statusUpcoming: {
      backgroundColor: 'rgba(245, 158, 11, 0.9)',
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#ffffff',
    },
    statusDotLive: {
      backgroundColor: '#ffffff',
    },
    statusPillText: {
      color: '#ffffff',
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    infoContainer: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md - 2,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    conferenceTitle: {
      ...typography.h3,
      fontSize: 17,
      fontWeight: '800',
      color: colors.textPrimary,
      flex: 1,
      marginRight: spacing.sm,
      letterSpacing: -0.3,
    },
    chevronWrap: {
      width: 24,
      height: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chevron: {
      fontSize: 22,
      lineHeight: 24,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 2,
    },
    metaIcon: {
      fontSize: 11,
    },
    locationText: {
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.3,
      color: colors.textSecondary,
      flex: 1,
    },
    dateText: {
      ...typography.caption,
      color: colors.textMuted,
      fontWeight: '600',
      fontSize: 11.5,
      flex: 1,
    },
  });
