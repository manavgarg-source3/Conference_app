import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AppText as Text,
  AppTextInput as TextInput,
  Badge,
  Button,
  Card,
  Header,
  Input,
  KeyboardAwareModalView,
  StaffAccessGuard,
} from '../../components';
import { adminProgrammeApi } from '../../api/admin-programme.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  formatProgrammeDate,
  formatProgrammeTimeRange,
} from '../../features/programme/programme-time';
import {
  extractProgrammeApiError,
  getPublishJobBadgeInfo,
  getSessionStatusBadgeVariant,
  getSessionTypeBadgeVariant,
  getTrackAccentColor,
  SESSION_STATUS_LABELS,
  SESSION_TYPE_LABELS,
} from '../../features/programme/programme-ui';
import {
  validateDelayForm,
  validateTrackForm,
} from '../../features/programme/programme-validation';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import {
  SESSION_STATUSES,
  SESSION_TYPES,
  type ApplySessionDelayPayload,
  type CreateTrackPayload,
  type DelayScope,
  type ProgrammeTrack,
  type ScheduleSessionItem,
  type SessionFilters,
  type SessionRecord,
  type SessionStatus,
  type SessionType,
} from '../../types/programme';

const DELAY_PRESET_MINUTES = [10, 15, 20, 30, 60] as const;
const DELAY_SCOPE_OPTIONS: ReadonlyArray<{
  value: DelayScope;
  label: string;
  description: string;
}> = [
  {
    value: 'UPCOMING_FROM_NOW',
    label: 'Upcoming From Now',
    description: 'Active timed sessions starting at or after the current time.',
  },
  {
    value: 'FROM_SESSION',
    label: 'From Specific Session',
    description: 'Selected active session and all later active timed sessions.',
  },
  {
    value: 'ALL_ON_DATE',
    label: 'All On Date',
    description: 'All active timed sessions on the chosen conference date.',
  },
  {
    value: 'ALL_ACTIVE',
    label: 'All Active Sessions',
    description: 'Every timed Draft, Scheduled, and Published session in this edition.',
  },
];

type StaffProgrammeRouteProp = RouteProp<RootStackParamList, 'StaffProgramme'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

type ProgrammeHubTab = 'sessions' | 'schedule' | 'tracks';

function findOverlappingSessionIds(sessions: ScheduleSessionItem[]): Set<string> {
  const timed = sessions
    .filter((s) => s.startTime && s.endTime)
    .map((s) => ({
      id: s.id,
      start: new Date(s.startTime!).getTime(),
      end: new Date(s.endTime!).getTime(),
    }))
    .filter((s) => !Number.isNaN(s.start) && !Number.isNaN(s.end));

  const overlaps = new Set<string>();
  for (let i = 0; i < timed.length; i += 1) {
    for (let j = i + 1; j < timed.length; j += 1) {
      if (timed[i].start < timed[j].end && timed[j].start < timed[i].end) {
        overlaps.add(timed[i].id);
        overlaps.add(timed[j].id);
      }
    }
  }
  return overlaps;
}

const StaffProgrammeContent: React.FC<{
  conferenceEditionId: string;
  initialTab?: ProgrammeHubTab;
}> = ({ conferenceEditionId, initialTab = 'sessions' }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { selectedMembership } = useAuth();
  const { hasAnyPermission, refreshPermissions } = useStaffPermissions();

  const canCreateSession = hasAnyPermission(['programme.session.create', 'programme.manage']);
  const canUpdateSessions = hasAnyPermission(['programme.session.update', 'programme.manage']);
  const canManageTracks = hasAnyPermission(['programme.track.manage', 'programme.manage']);

  const [activeTab, setActiveTab] = useState<ProgrammeHubTab>(initialTab);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SessionStatus | ''>('');
  const [trackFilter, setTrackFilter] = useState('');
  const [venueFilter, setVenueFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<SessionType | ''>('');
  const [page, setPage] = useState(1);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const [scheduleGroupBy, setScheduleGroupBy] = useState<'date' | 'track' | 'room'>('date');
  const [scheduleDateFilter, setScheduleDateFilter] = useState('');
  const [scheduleTrackFilter, setScheduleTrackFilter] = useState('');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState<SessionStatus | ''>('');

  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<ProgrammeTrack | null>(null);
  const [trackName, setTrackName] = useState('');
  const [trackDesc, setTrackDesc] = useState('');
  const [trackOrder, setTrackOrder] = useState('0');
  const [trackActive, setTrackActive] = useState(true);
  const [trackErrors, setTrackErrors] = useState<Record<string, string>>({});

  const [delayModalOpen, setDelayModalOpen] = useState(false);
  const [delayConfirmStep, setDelayConfirmStep] = useState(false);
  const [delayMinutesText, setDelayMinutesText] = useState('20');
  const [delayScope, setDelayScope] = useState<DelayScope>('UPCOMING_FROM_NOW');
  const [delayFromSessionId, setDelayFromSessionId] = useState('');
  const [delaySessionDate, setDelaySessionDate] = useState('');
  const [delayReason, setDelayReason] = useState('');
  const [delayFieldErrors, setDelayFieldErrors] = useState<Record<string, string>>({});
  const [delayBannerError, setDelayBannerError] = useState<string | null>(null);

  const lastEditionRef = useRef(conferenceEditionId);
  const handledForbiddenRef = useRef(false);
  const delaySubmittingRef = useRef(false);

  useEffect(() => {
    if (lastEditionRef.current !== conferenceEditionId) {
      lastEditionRef.current = conferenceEditionId;
      handledForbiddenRef.current = false;
      setSearchInput('');
      setAppliedSearch('');
      setStatusFilter('');
      setTrackFilter('');
      setVenueFilter('');
      setRoomFilter('');
      setDateFilter('');
      setTypeFilter('');
      setPage(1);
      setScheduleDateFilter('');
      setScheduleTrackFilter('');
      setScheduleStatusFilter('');
      setTrackModalOpen(false);
      setDelayModalOpen(false);
      setDelayConfirmStep(false);
    }
  }, [conferenceEditionId]);

  const overviewQuery = useQuery({
    queryKey: ['staff-programme-overview', conferenceEditionId],
    queryFn: () => adminProgrammeApi.getOverview(conferenceEditionId),
    enabled: Boolean(conferenceEditionId),
    retry: false,
  });

  const tracksQuery = useQuery({
    queryKey: ['staff-programme-tracks', conferenceEditionId],
    queryFn: () => adminProgrammeApi.listTracks(conferenceEditionId),
    enabled: Boolean(conferenceEditionId),
    retry: false,
  });

  const venuesQuery = useQuery({
    queryKey: ['staff-programme-venues', conferenceEditionId],
    queryFn: () => adminProgrammeApi.listVenues(conferenceEditionId, false),
    enabled: Boolean(conferenceEditionId),
    retry: false,
  });

  const sessionFilters: SessionFilters = useMemo(
    () => ({
      page,
      limit: 20,
      q: appliedSearch || undefined,
      trackId: trackFilter || undefined,
      venueId: venueFilter || undefined,
      roomId: roomFilter || undefined,
      sessionDate: dateFilter || undefined,
      status: statusFilter || undefined,
      sessionType: typeFilter || undefined,
    }),
    [appliedSearch, dateFilter, page, roomFilter, statusFilter, trackFilter, typeFilter, venueFilter]
  );

  const delayCandidateQuery = useQuery({
    queryKey: ['staff-programme-delay-candidates', conferenceEditionId],
    queryFn: () => adminProgrammeApi.listSessions(conferenceEditionId, { page: 1, limit: 100 }),
    enabled: Boolean(conferenceEditionId && delayModalOpen && canUpdateSessions),
    retry: false,
  });

  const sessionsQuery = useQuery({
    queryKey: ['staff-programme-sessions', conferenceEditionId, sessionFilters],
    queryFn: () => adminProgrammeApi.listSessions(conferenceEditionId, sessionFilters),
    enabled: Boolean(conferenceEditionId && activeTab === 'sessions'),
    retry: false,
  });

  const scheduleQuery = useQuery({
    queryKey: [
      'staff-programme-schedule',
      conferenceEditionId,
      scheduleGroupBy,
      scheduleDateFilter,
      scheduleTrackFilter,
      scheduleStatusFilter,
    ],
    queryFn: () =>
      adminProgrammeApi.getSchedule(conferenceEditionId, {
        groupBy: scheduleGroupBy,
        date: scheduleDateFilter || undefined,
        trackId: scheduleTrackFilter || undefined,
        status: scheduleStatusFilter || undefined,
      }),
    enabled: Boolean(conferenceEditionId && activeTab === 'schedule'),
    retry: false,
  });

  useEffect(() => {
    const firstError =
      overviewQuery.error || sessionsQuery.error || scheduleQuery.error || tracksQuery.error;
    const status = (firstError as { response?: { status?: number } } | null)?.response?.status;
    if (status === 403 && !handledForbiddenRef.current) {
      handledForbiddenRef.current = true;
      void refreshPermissions();
    } else if (!firstError) {
      handledForbiddenRef.current = false;
    }
  }, [
    overviewQuery.error,
    refreshPermissions,
    scheduleQuery.error,
    sessionsQuery.error,
    tracksQuery.error,
  ]);

  const trackMutation = useMutation({
    mutationFn: (payload: CreateTrackPayload) =>
      editingTrack
        ? adminProgrammeApi.updateTrack(conferenceEditionId, editingTrack.id, payload)
        : adminProgrammeApi.createTrack(conferenceEditionId, payload),
    onSuccess: async () => {
      setTrackModalOpen(false);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['staff-programme-tracks', conferenceEditionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff-programme-overview', conferenceEditionId],
        }),
      ]);
    },
    onError: (err) => {
      const parsed = extractProgrammeApiError(err, 'Could not save programme track.');
      if (parsed.status === 403) void refreshPermissions();
      Alert.alert('Track Error', parsed.message);
    },
  });

  const delayMutation = useMutation({
    mutationFn: (payload: ApplySessionDelayPayload) =>
      adminProgrammeApi.applySessionDelay(conferenceEditionId, payload),
    onSuccess: async (result) => {
      setDelayModalOpen(false);
      setDelayConfirmStep(false);
      setDelayBannerError(null);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['staff-programme-overview', conferenceEditionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff-programme-sessions', conferenceEditionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff-programme-schedule', conferenceEditionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['staff-programme-session', conferenceEditionId],
        }),
      ]);
      Alert.alert(
        'Bulk Delay Applied',
        result.affectedCount > 0
          ? `Shifted ${result.affectedCount} active timed session(s) forward by +${result.delayMinutes} minute(s).`
          : 'No matching active timed sessions required shifting.'
      );
    },
    onError: (err) => {
      setDelayConfirmStep(false);
      const parsed = extractProgrammeApiError(err, 'Failed to apply bulk session delay.');
      if (parsed.status === 403) void refreshPermissions();
      setDelayBannerError(parsed.message);
    },
    onSettled: () => {
      delaySubmittingRef.current = false;
    },
  });

  const editionTimezone =
    overviewQuery.data?.timezone || selectedMembership?.conference?.timezone || 'UTC';
  const tracks = tracksQuery.data ?? [];
  const venues = venuesQuery.data ?? [];

  const filteredRooms = useMemo(() => {
    const activeVenues = venueFilter ? venues.filter((v) => v.id === venueFilter) : venues;
    return activeVenues.flatMap((v) =>
      v.rooms.map((r) => ({ ...r, venueName: v.name }))
    );
  }, [venueFilter, venues]);

  // Server applies venueId + roomId filters alongside pagination; render authoritative server page directly.
  const serverSessions = sessionsQuery.data?.sessions ?? [];

  const delayEligibleSessions = useMemo(() => {
    const pool = delayCandidateQuery.data?.sessions ?? serverSessions;
    return pool.filter(
      (s) =>
        Boolean(s.startTime && s.endTime) &&
        (s.status === 'DRAFT' || s.status === 'SCHEDULED' || s.status === 'PUBLISHED')
    );
  }, [delayCandidateQuery.data?.sessions, serverSessions]);

  const delayEstimatedPreview = useMemo(() => {
    if (delayScope === 'ALL_ACTIVE') {
      return delayEligibleSessions.length;
    }
    if (delayScope === 'ALL_ON_DATE') {
      if (!delaySessionDate.trim()) return 0;
      return delayEligibleSessions.filter((s) => s.sessionDate === delaySessionDate.trim()).length;
    }
    if (delayScope === 'FROM_SESSION') {
      const ref = delayEligibleSessions.find((s) => s.id === delayFromSessionId);
      if (!ref?.startTime) return 0;
      const refMs = new Date(ref.startTime).getTime();
      return delayEligibleSessions.filter(
        (s) => s.startTime && new Date(s.startTime).getTime() >= refMs
      ).length;
    }
    const nowMs = Date.now();
    return delayEligibleSessions.filter(
      (s) => s.startTime && new Date(s.startTime).getTime() >= nowMs
    ).length;
  }, [delayEligibleSessions, delayFromSessionId, delayScope, delaySessionDate]);

  const availableDates = useMemo(
    () => (overviewQuery.data?.byDay ?? []).map((d) => d.date),
    [overviewQuery.data?.byDay]
  );

  const hasActiveSessionFilters = Boolean(
    appliedSearch ||
      statusFilter ||
      trackFilter ||
      venueFilter ||
      roomFilter ||
      dateFilter ||
      typeFilter
  );

  const handleResetSessionFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setStatusFilter('');
    setTrackFilter('');
    setVenueFilter('');
    setRoomFilter('');
    setDateFilter('');
    setTypeFilter('');
    setPage(1);
  };

  const openTrackModal = (track?: ProgrammeTrack) => {
    setEditingTrack(track ?? null);
    setTrackName(track?.name ?? '');
    setTrackDesc(track?.description ?? '');
    setTrackOrder(String(track?.displayOrder ?? 0));
    setTrackActive(track?.isActive ?? true);
    setTrackErrors({});
    setTrackModalOpen(true);
  };

  const handleSaveTrack = () => {
    const errors = validateTrackForm({
      name: trackName,
      description: trackDesc,
      displayOrder: trackOrder,
      isActive: trackActive,
    });
    if (Object.keys(errors).length > 0) {
      setTrackErrors(errors);
      return;
    }
    trackMutation.mutate({
      name: trackName.trim(),
      description: trackDesc.trim() || null,
      displayOrder: Number.parseInt(trackOrder.trim() || '0', 10),
      isActive: trackActive,
    });
  };

  const renderSessionCard = ({ item }: { item: SessionRecord }) => {
    const publishBadge = getPublishJobBadgeInfo(item.publishJobStatus);
    const trackAccent = getTrackAccentColor(item.track?.id);
    const locationText = item.room
      ? `${item.room.venueName || item.room.venue?.name || 'Venue'} • ${item.room.name}${
          item.room.capacity ? ` (Cap ${item.room.capacity})` : ''
        }`
      : 'Venue / Room TBA';

    return (
      <TouchableOpacity
        activeOpacity={0.82}
        onPress={() =>
          navigation.navigate('StaffProgrammeSessionDetail', {
            conferenceEditionId,
            sessionId: item.id,
          })
        }
        testID={`programme-session-card-${item.id}`}
      >
        <Card style={[styles.sessionCard, { borderLeftColor: trackAccent }]}>
          <View style={styles.cardBadgeRow}>
            <Badge
              label={SESSION_STATUS_LABELS[item.status]}
              variant={getSessionStatusBadgeVariant(item.status)}
            />
            <Badge
              label={SESSION_TYPE_LABELS[item.sessionType]}
              variant={getSessionTypeBadgeVariant(item.sessionType)}
            />
            {publishBadge && (
              <Badge label={publishBadge.label} variant={publishBadge.variant} />
            )}
          </View>

          <Text style={styles.sessionTitle} numberOfLines={2}>
            {item.title}
          </Text>

          <Text style={styles.metaText}>
            {formatProgrammeDate(item.sessionDate, item.timezone || editionTimezone)} •{' '}
            {formatProgrammeTimeRange(
              item.startTime,
              item.endTime,
              item.timezone || editionTimezone
            )}
          </Text>

          <Text style={styles.metaText} numberOfLines={1}>
            {item.track ? `Track: ${item.track.name}` : 'Unassigned Track'} • {locationText}
          </Text>

          {item.speakers.length > 0 ? (
            <View style={styles.speakersChipRow}>
              {item.speakers.slice(0, 3).map((sp) => (
                <View key={sp.assignmentId} style={styles.speakerMiniChip}>
                  <Text style={styles.speakerMiniText}>
                    {sp.name}
                    {sp.isModerator ? ' (Mod)' : ''}
                  </Text>
                </View>
              ))}
              {item.speakers.length > 3 && (
                <Text style={styles.moreSpeakersText}>
                  +{item.speakers.length - 3} more
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.unassignedText}>No speakers assigned</Text>
          )}
        </Card>
      </TouchableOpacity>
    );
  };

  const renderOverviewStrip = () => {
    const ov = overviewQuery.data;
    if (!ov) return null;
    return (
      <View style={styles.overviewWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.kpiRow}
        >
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{ov.totalSessions}</Text>
            <Text style={styles.kpiLabel}>Sessions</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: colors.successText }]}>
              {ov.publishedSessions}
            </Text>
            <Text style={styles.kpiLabel}>Published</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={[styles.kpiValue, { color: colors.warningText }]}>
              {ov.scheduledSessions}
            </Text>
            <Text style={styles.kpiLabel}>Scheduled</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{ov.draftSessions}</Text>
            <Text style={styles.kpiLabel}>Drafts</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>{ov.tracksCount}</Text>
            <Text style={styles.kpiLabel}>Tracks</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiValue}>
              {ov.venuesCount}/{ov.roomsCount}
            </Text>
            <Text style={styles.kpiLabel}>Venues/Rooms</Text>
          </View>
        </ScrollView>
        <View style={styles.overviewMetaRow}>
          <Text style={styles.timezoneNote}>Edition timezone: {editionTimezone}</Text>
          {canUpdateSessions && (
            <TouchableOpacity
              onPress={() => {
                setDelayConfirmStep(false);
                setDelayFieldErrors({});
                setDelayBannerError(null);
                setDelayModalOpen(true);
              }}
              style={styles.delayTriggerBtn}
              testID="programme-set-delay-btn"
            >
              <Text style={styles.delayTriggerText}>Set Delay</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const sessionsHeaderElement = (
    <View style={styles.listHeader}>
      {renderOverviewStrip()}

      <View style={styles.searchRow}>
        <TextInput
          value={searchInput}
          onChangeText={setSearchInput}
          onSubmitEditing={() => {
            setPage(1);
            setAppliedSearch(searchInput.trim());
          }}
          returnKeyType="search"
          placeholder="Search sessions by title or description..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchInput}
          testID="programme-search-input"
        />
        {Boolean(searchInput || appliedSearch) && (
          <TouchableOpacity
            onPress={() => {
              setSearchInput('');
              setAppliedSearch('');
              setPage(1);
            }}
            style={styles.searchClearBtn}
            testID="programme-search-clear"
          >
            <Text style={styles.searchClearText}>Clear</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          onPress={() => {
            setPage(1);
            setAppliedSearch(searchInput.trim());
          }}
          style={styles.searchSubmitBtn}
          testID="programme-search-submit"
        >
          <Text style={styles.searchSubmitText}>Search</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterToolbar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          <TouchableOpacity
            style={[styles.chip, statusFilter === '' && styles.chipActive]}
            onPress={() => {
              setStatusFilter('');
              setPage(1);
            }}
            testID="programme-status-all"
          >
            <Text style={[styles.chipText, statusFilter === '' && styles.chipTextActive]}>
              All
            </Text>
          </TouchableOpacity>
          {SESSION_STATUSES.map((st) => {
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                testID={`programme-status-${st}`}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {SESSION_STATUS_LABELS[st]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <TouchableOpacity
          onPress={() => setShowMoreFilters((prev) => !prev)}
          style={[styles.moreButton, showMoreFilters && styles.moreButtonActive]}
          testID="programme-more-filters-toggle"
        >
          <Text style={[styles.moreButtonText, showMoreFilters && styles.moreButtonTextActive]}>
            {showMoreFilters ? 'Less' : 'Filters'}
          </Text>
        </TouchableOpacity>
      </View>

      {showMoreFilters && (
        <Card style={styles.advancedFiltersCard}>
          {availableDates.length > 0 && (
            <>
              <Text style={styles.filterSectionLabel}>Date</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[styles.chip, dateFilter === '' && styles.chipActive]}
                  onPress={() => {
                    setDateFilter('');
                    setPage(1);
                  }}
                >
                  <Text style={[styles.chipText, dateFilter === '' && styles.chipTextActive]}>
                    All Dates
                  </Text>
                </TouchableOpacity>
                {availableDates.map((d) => {
                  const active = dateFilter === d;
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setDateFilter(d);
                        setPage(1);
                      }}
                      testID={`programme-date-filter-${d}`}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {formatProgrammeDate(d, editionTimezone)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          {tracks.length > 0 && (
            <>
              <Text style={[styles.filterSectionLabel, styles.filterGap]}>Track</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[styles.chip, trackFilter === '' && styles.chipActive]}
                  onPress={() => {
                    setTrackFilter('');
                    setPage(1);
                  }}
                >
                  <Text style={[styles.chipText, trackFilter === '' && styles.chipTextActive]}>
                    All Tracks
                  </Text>
                </TouchableOpacity>
                {tracks.map((tr) => {
                  const active = trackFilter === tr.id;
                  return (
                    <TouchableOpacity
                      key={tr.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setTrackFilter(tr.id);
                        setPage(1);
                      }}
                      testID={`programme-track-filter-${tr.id}`}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {tr.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          {venues.length > 0 && (
            <>
              <Text style={[styles.filterSectionLabel, styles.filterGap]}>Venue</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[styles.chip, venueFilter === '' && styles.chipActive]}
                  onPress={() => {
                    setVenueFilter('');
                    setRoomFilter('');
                    setPage(1);
                  }}
                  testID="programme-venue-filter-all"
                >
                  <Text style={[styles.chipText, venueFilter === '' && styles.chipTextActive]}>
                    All Venues
                  </Text>
                </TouchableOpacity>
                {venues.map((v) => {
                  const active = venueFilter === v.id;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        const roomStillMatches =
                          !roomFilter || v.rooms.some((r) => r.id === roomFilter);
                        setVenueFilter(v.id);
                        if (!roomStillMatches) {
                          setRoomFilter('');
                        }
                        setPage(1);
                      }}
                      testID={`programme-venue-filter-${v.id}`}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {v.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          {filteredRooms.length > 0 && (
            <>
              <Text style={[styles.filterSectionLabel, styles.filterGap]}>Room</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[styles.chip, roomFilter === '' && styles.chipActive]}
                  onPress={() => {
                    setRoomFilter('');
                    setPage(1);
                  }}
                >
                  <Text style={[styles.chipText, roomFilter === '' && styles.chipTextActive]}>
                    All Rooms
                  </Text>
                </TouchableOpacity>
                {filteredRooms.map((r) => {
                  const active = roomFilter === r.id;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => {
                        setRoomFilter(r.id);
                        setPage(1);
                      }}
                      testID={`programme-room-filter-${r.id}`}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {r.name} ({r.venueName})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </>
          )}

          <Text style={[styles.filterSectionLabel, styles.filterGap]}>Session Type</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            <TouchableOpacity
              style={[styles.chip, typeFilter === '' && styles.chipActive]}
              onPress={() => {
                setTypeFilter('');
                setPage(1);
              }}
            >
              <Text style={[styles.chipText, typeFilter === '' && styles.chipTextActive]}>
                All Types
              </Text>
            </TouchableOpacity>
            {SESSION_TYPES.map((tp) => {
              const active = typeFilter === tp;
              return (
                <TouchableOpacity
                  key={tp}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setTypeFilter(tp);
                    setPage(1);
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {SESSION_TYPE_LABELS[tp]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {hasActiveSessionFilters && (
            <Button
              title="Reset Filters"
              variant="outline"
              onPress={handleResetSessionFilters}
              style={styles.resetFiltersBtn}
            />
          )}
        </Card>
      )}
    </View>
  );

  const activeError =
    activeTab === 'sessions'
      ? sessionsQuery.error
      : activeTab === 'schedule'
        ? scheduleQuery.error
        : tracksQuery.error;
  const parsedError = activeError
    ? extractProgrammeApiError(activeError, 'Could not load programme data.')
    : null;

  const pagination = sessionsQuery.data?.pagination;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title="Programme Management"
        subtitle={
          pagination
            ? `${pagination.total} session(s) • ${editionTimezone}`
            : `Edition timezone: ${editionTimezone}`
        }
        onBack={() => navigation.goBack()}
        rightAction={
          canCreateSession
            ? {
                label: '+ Add',
                onPress: () =>
                  navigation.navigate('StaffProgrammeSessionForm', {
                    conferenceEditionId,
                    mode: 'create',
                  }),
              }
            : undefined
        }
      />

      <View style={styles.tabBar}>
        {(
          [
            { key: 'sessions', label: 'Sessions' },
            { key: 'schedule', label: 'Schedule' },
            { key: 'tracks', label: `Tracks (${tracks.length})` },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tabButton, active && styles.tabButtonActive]}
              onPress={() => setActiveTab(tab.key)}
              testID={`programme-tab-${tab.key}`}
            >
              <Text style={[styles.tabButtonText, active && styles.tabButtonTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {parsedError ? (
        <View style={styles.centerState}>
          <Card style={styles.stateCard}>
            <Text style={styles.errorTitle}>
              {parsedError.status === 403 ? 'Access Denied' : 'Unable to Load Programme'}
            </Text>
            <Text style={styles.stateMessage}>{parsedError.message}</Text>
            <Button
              title="Retry"
              onPress={() => {
                void overviewQuery.refetch();
                if (activeTab === 'sessions') void sessionsQuery.refetch();
                else if (activeTab === 'schedule') void scheduleQuery.refetch();
                else void tracksQuery.refetch();
              }}
            />
          </Card>
        </View>
      ) : activeTab === 'sessions' ? (
        sessionsQuery.isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.stateMessage}>Loading programme sessions...</Text>
          </View>
        ) : (
          <FlatList
            data={serverSessions}
            keyExtractor={(item) => item.id}
            renderItem={renderSessionCard}
            ListHeaderComponent={sessionsHeaderElement}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={sessionsQuery.isRefetching}
                onRefresh={() => {
                  void overviewQuery.refetch();
                  void sessionsQuery.refetch();
                }}
                tintColor={colors.primary}
              />
            }
            ListEmptyComponent={
              <Card style={styles.stateCard}>
                <Text style={styles.emptyTitle}>
                  {hasActiveSessionFilters ? 'No Matching Sessions' : 'No Programme Sessions'}
                </Text>
                <Text style={styles.stateMessage}>
                  {hasActiveSessionFilters
                    ? 'Adjust search or filters to see other sessions.'
                    : 'Create sessions to build the conference programme.'}
                </Text>
                {hasActiveSessionFilters ? (
                  <Button
                    title="Reset Filters"
                    variant="outline"
                    onPress={handleResetSessionFilters}
                  />
                ) : canCreateSession ? (
                  <Button
                    title="+ Create Session"
                    onPress={() =>
                      navigation.navigate('StaffProgrammeSessionForm', {
                        conferenceEditionId,
                        mode: 'create',
                      })
                    }
                  />
                ) : null}
              </Card>
            }
            ListFooterComponent={
              pagination && pagination.totalPages > 1 ? (
                <View style={styles.paginationRow}>
                  <Button
                    title="Previous"
                    variant="outline"
                    disabled={pagination.page <= 1}
                    onPress={() => setPage((p) => Math.max(1, p - 1))}
                    style={styles.pageBtn}
                  />
                  <Text style={styles.pageIndicator}>
                    Page {pagination.page} of {pagination.totalPages}
                  </Text>
                  <Button
                    title="Next"
                    variant="outline"
                    disabled={pagination.page >= pagination.totalPages}
                    onPress={() => setPage((p) => p + 1)}
                    style={styles.pageBtn}
                  />
                </View>
              ) : undefined
            }
          />
        )
      ) : activeTab === 'schedule' ? (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={scheduleQuery.isRefetching}
              onRefresh={() => void scheduleQuery.refetch()}
              tintColor={colors.primary}
            />
          }
        >
          <View style={styles.scheduleControls}>
            <Text style={styles.filterSectionLabel}>Group Schedule By</Text>
            <View style={styles.groupSwitchRow}>
              {(['date', 'track', 'room'] as const).map((mode) => {
                const active = scheduleGroupBy === mode;
                return (
                  <TouchableOpacity
                    key={mode}
                    style={[styles.groupPill, active && styles.groupPillActive]}
                    onPress={() => setScheduleGroupBy(mode)}
                    testID={`schedule-groupby-${mode}`}
                  >
                    <Text
                      style={[styles.groupPillText, active && styles.groupPillTextActive]}
                    >
                      {mode === 'date' ? 'By Date' : mode === 'track' ? 'By Track' : 'By Room'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {availableDates.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <TouchableOpacity
                  style={[styles.chip, scheduleDateFilter === '' && styles.chipActive]}
                  onPress={() => setScheduleDateFilter('')}
                >
                  <Text
                    style={[
                      styles.chipText,
                      scheduleDateFilter === '' && styles.chipTextActive,
                    ]}
                  >
                    All Days
                  </Text>
                </TouchableOpacity>
                {availableDates.map((d) => {
                  const active = scheduleDateFilter === d;
                  return (
                    <TouchableOpacity
                      key={d}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setScheduleDateFilter(d)}
                      testID={`schedule-day-${d}`}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {formatProgrammeDate(d, editionTimezone)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              <TouchableOpacity
                style={[styles.chip, scheduleTrackFilter === '' && styles.chipActive]}
                onPress={() => setScheduleTrackFilter('')}
              >
                <Text
                  style={[
                    styles.chipText,
                    scheduleTrackFilter === '' && styles.chipTextActive,
                  ]}
                >
                  All Tracks
                </Text>
              </TouchableOpacity>
              {tracks.map((tr) => {
                const active = scheduleTrackFilter === tr.id;
                return (
                  <TouchableOpacity
                    key={tr.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setScheduleTrackFilter(tr.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {tr.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {scheduleQuery.isLoading ? (
            <View style={styles.inlineLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.stateMessage}>Loading schedule...</Text>
            </View>
          ) : (scheduleQuery.data?.groups ?? []).length === 0 ? (
            <Card style={styles.stateCard}>
              <Text style={styles.emptyTitle}>No Scheduled Sessions</Text>
              <Text style={styles.stateMessage}>
                Sessions in SCHEDULED, PUBLISHED, or CANCELLED status appear in this timeline.
              </Text>
            </Card>
          ) : (
            (scheduleQuery.data?.groups ?? []).map((group) => {
              const overlapIds = findOverlappingSessionIds(group.sessions);
              return (
                <View key={group.label} style={styles.scheduleGroup}>
                  <View style={styles.scheduleGroupHeader}>
                    <Text style={styles.scheduleGroupTitle}>
                      {scheduleGroupBy === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(group.label)
                        ? formatProgrammeDate(group.label, editionTimezone)
                        : group.label}
                    </Text>
                    <Badge label={`${group.sessions.length}`} variant="neutral" />
                  </View>

                  {group.sessions.map((s) => {
                    const isOverlapping = overlapIds.has(s.id);
                    const accent = getTrackAccentColor(s.track?.id);
                    return (
                      <TouchableOpacity
                        key={s.id}
                        activeOpacity={0.82}
                        onPress={() =>
                          navigation.navigate('StaffProgrammeSessionDetail', {
                            conferenceEditionId,
                            sessionId: s.id,
                          })
                        }
                        testID={`schedule-item-${s.id}`}
                      >
                        <Card style={[styles.timelineCard, { borderLeftColor: accent }]}>
                          <View style={styles.timelineTopRow}>
                            <Text style={styles.timelineTime}>
                              {formatProgrammeTimeRange(
                                s.startTime,
                                s.endTime,
                                s.timezone || editionTimezone
                              )}
                            </Text>
                            <View style={styles.timelineBadges}>
                              {isOverlapping && (
                                <Badge label="Overlapping Slot" variant="warning" />
                              )}
                              <Badge
                                label={SESSION_STATUS_LABELS[s.status]}
                                variant={getSessionStatusBadgeVariant(s.status)}
                              />
                            </View>
                          </View>

                          <Text style={styles.sessionTitle}>{s.title}</Text>
                          <Text style={styles.metaText}>
                            {SESSION_TYPE_LABELS[s.sessionType]}
                            {s.track ? ` • ${s.track.name}` : ''}
                            {s.room ? ` • ${s.room.venueName} / ${s.room.name}` : ''}
                          </Text>

                          {s.speakers.length > 0 && (
                            <Text style={styles.metaText} numberOfLines={1}>
                              Speakers: {s.speakers.map((sp) => sp.name).join(', ')}
                            </Text>
                          )}
                        </Card>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              );
            })
          )}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={tracksQuery.isRefetching}
              onRefresh={() => void tracksQuery.refetch()}
              tintColor={colors.primary}
            />
          }
        >
          {canManageTracks && (
            <Button
              title="+ Create Track"
              onPress={() => openTrackModal()}
              style={styles.createTrackBtn}
              testID="programme-create-track-btn"
            />
          )}

          {tracksQuery.isLoading ? (
            <View style={styles.inlineLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : tracks.length === 0 ? (
            <Card style={styles.stateCard}>
              <Text style={styles.emptyTitle}>No Tracks Yet</Text>
              <Text style={styles.stateMessage}>
                Organize sessions into thematic tracks for your conference.
              </Text>
            </Card>
          ) : (
            tracks.map((tr) => (
              <Card
                key={tr.id}
                style={[styles.trackCard, { borderLeftColor: getTrackAccentColor(tr.id) }]}
              >
                <View style={styles.trackHeaderRow}>
                  <View style={styles.flexOne}>
                    <Text style={styles.sessionTitle}>{tr.name}</Text>
                    <Text style={styles.metaText}>
                      Order #{tr.displayOrder} • {tr.sessionCount} session(s)
                    </Text>
                  </View>
                  <Badge
                    label={tr.isActive ? 'Active' : 'Inactive'}
                    variant={tr.isActive ? 'success' : 'error'}
                  />
                </View>
                {Boolean(tr.description) && (
                  <Text style={styles.metaText}>{tr.description}</Text>
                )}
                {canManageTracks && (
                  <Button
                    title="Edit Track"
                    variant="outline"
                    onPress={() => openTrackModal(tr)}
                    style={styles.editTrackBtn}
                  />
                )}
              </Card>
            ))
          )}
        </ScrollView>
      )}

      <Modal visible={trackModalOpen} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingTrack ? 'Edit Programme Track' : 'Create Programme Track'}
            </Text>
            <Input
              label="Track Name *"
              value={trackName}
              onChangeText={(t) => {
                setTrackName(t);
                if (trackErrors.name) setTrackErrors((p) => ({ ...p, name: '' }));
              }}
              error={trackErrors.name || undefined}
              placeholder="e.g. Clinical Innovations"
              testID="track-name-input"
            />
            <Input
              label="Description"
              value={trackDesc}
              onChangeText={setTrackDesc}
              multiline
              placeholder="Track focus or theme"
            />
            <Input
              label="Display Order"
              value={trackOrder}
              onChangeText={setTrackOrder}
              keyboardType="number-pad"
              error={trackErrors.displayOrder || undefined}
            />
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Active Track</Text>
              <Switch value={trackActive} onValueChange={setTrackActive} />
            </View>
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setTrackModalOpen(false)}
                style={styles.flexOne}
              />
              <Button
                title="Save Track"
                isLoading={trackMutation.isPending}
                onPress={handleSaveTrack}
                style={styles.flexOne}
                testID="track-save-btn"
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
      </Modal>

      <Modal visible={delayModalOpen} transparent animationType="fade">
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <ScrollView style={styles.delayModalScroll}>
              <Text style={styles.modalTitle}>Bulk Session Delay</Text>
              <Text style={styles.metaText}>
                Shifts active timed sessions (Draft, Scheduled, Published) forward in{' '}
                {editionTimezone}. Cancelled and Completed sessions are not changed.
              </Text>

              {Boolean(delayBannerError) && (
                <Card style={styles.bannerErrorCard}>
                  <Text style={styles.bannerErrorText} testID="delay-modal-error">
                    {delayBannerError}
                  </Text>
                </Card>
              )}

              {!delayConfirmStep ? (
                <View style={styles.delayFormStack}>
                  <Input
                    label="Delay Forward (minutes, 1–720) *"
                    value={delayMinutesText}
                    onChangeText={(t) => {
                      setDelayMinutesText(t);
                      setDelayFieldErrors((p) => ({ ...p, delayMinutesText: '' }));
                      setDelayBannerError(null);
                    }}
                    keyboardType="number-pad"
                    placeholder="20"
                    error={delayFieldErrors.delayMinutesText || undefined}
                    testID="delay-minutes-input"
                  />

                  <View style={styles.chipRow}>
                    {DELAY_PRESET_MINUTES.map((preset) => {
                      const active = Number(delayMinutesText) === preset;
                      return (
                        <TouchableOpacity
                          key={preset}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() => {
                            setDelayMinutesText(String(preset));
                            setDelayFieldErrors((p) => ({ ...p, delayMinutesText: '' }));
                          }}
                          testID={`delay-preset-${preset}`}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            +{preset}m
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={styles.filterSectionLabel}>Apply Delay To</Text>
                  <View style={styles.delayScopeList}>
                    {DELAY_SCOPE_OPTIONS.map((opt) => {
                      const active = delayScope === opt.value;
                      return (
                        <TouchableOpacity
                          key={opt.value}
                          style={[styles.delayScopeCard, active && styles.delayScopeCardActive]}
                          onPress={() => {
                            setDelayScope(opt.value);
                            setDelayFieldErrors({});
                            setDelayBannerError(null);
                          }}
                          testID={`delay-scope-${opt.value}`}
                        >
                          <Text
                            style={[
                              styles.delayScopeTitle,
                              active && { color: colors.primary },
                            ]}
                          >
                            {opt.label}
                          </Text>
                          <Text style={styles.metaText}>{opt.description}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {delayScope === 'FROM_SESSION' && (
                    <View style={styles.delaySubSection}>
                      <Text style={styles.filterSectionLabel}>Select Starting Session *</Text>
                      {delayFieldErrors.fromSessionId ? (
                        <Text style={styles.bannerErrorText}>
                          {delayFieldErrors.fromSessionId}
                        </Text>
                      ) : null}
                      {delayEligibleSessions.length === 0 ? (
                        <Text style={styles.metaText}>
                          No active timed sessions found to start from.
                        </Text>
                      ) : (
                        delayEligibleSessions.slice(0, 15).map((s) => {
                          const active = delayFromSessionId === s.id;
                          return (
                            <TouchableOpacity
                              key={s.id}
                              style={[
                                styles.delaySessionOption,
                                active && styles.delayScopeCardActive,
                              ]}
                              onPress={() => {
                                setDelayFromSessionId(s.id);
                                setDelayFieldErrors((p) => ({ ...p, fromSessionId: '' }));
                              }}
                              testID={`delay-from-session-${s.id}`}
                            >
                              <Text style={styles.delaySessionTitle} numberOfLines={1}>
                                {s.title}
                              </Text>
                              <Text style={styles.metaText}>
                                {formatProgrammeDate(s.sessionDate, editionTimezone)} •{' '}
                                {formatProgrammeTimeRange(s.startTime, s.endTime, editionTimezone)}
                              </Text>
                            </TouchableOpacity>
                          );
                        })
                      )}
                    </View>
                  )}

                  {delayScope === 'ALL_ON_DATE' && (
                    <View style={styles.delaySubSection}>
                      {availableDates.length > 0 && (
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.chipRow}
                        >
                          {availableDates.map((d) => {
                            const active = delaySessionDate === d;
                            return (
                              <TouchableOpacity
                                key={d}
                                style={[styles.chip, active && styles.chipActive]}
                                onPress={() => {
                                  setDelaySessionDate(d);
                                  setDelayFieldErrors((p) => ({ ...p, sessionDate: '' }));
                                }}
                              >
                                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                  {formatProgrammeDate(d, editionTimezone)}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                      )}
                      <Input
                        label="Session Date * (YYYY-MM-DD)"
                        value={delaySessionDate}
                        onChangeText={(t) => {
                          setDelaySessionDate(t);
                          setDelayFieldErrors((p) => ({ ...p, sessionDate: '' }));
                        }}
                        placeholder="2027-01-10"
                        error={delayFieldErrors.sessionDate || undefined}
                        testID="delay-date-input"
                      />
                    </View>
                  )}

                  <Input
                    label="Reason (Optional)"
                    value={delayReason}
                    onChangeText={(t) => {
                      setDelayReason(t);
                      setDelayFieldErrors((p) => ({ ...p, reason: '' }));
                    }}
                    placeholder="e.g. Opening keynote ran 20 mins over"
                    error={delayFieldErrors.reason || undefined}
                    testID="delay-reason-input"
                  />

                  <View style={styles.delayPreviewBox}>
                    <Text style={styles.delayPreviewText}>
                      Preview estimate: {delayEstimatedPreview} loaded active timed session(s)
                      match (+{Number(delayMinutesText) || 0} min forward shift).
                    </Text>
                  </View>

                  <View style={styles.modalButtons}>
                    <Button
                      title="Cancel"
                      variant="outline"
                      disabled={delayMutation.isPending}
                      onPress={() => setDelayModalOpen(false)}
                      style={styles.flexOne}
                    />
                    <Button
                      title="Review Delay"
                      onPress={() => {
                        const errs = validateDelayForm({
                          delayMinutesText,
                          scope: delayScope,
                          fromSessionId: delayFromSessionId,
                          sessionDate: delaySessionDate,
                          reason: delayReason,
                        });
                        if (Object.keys(errs).length > 0) {
                          setDelayFieldErrors(errs);
                          return;
                        }
                        setDelayFieldErrors({});
                        setDelayBannerError(null);
                        setDelayConfirmStep(true);
                      }}
                      style={styles.flexOne}
                      testID="delay-review-btn"
                    />
                  </View>
                </View>
              ) : (
                <View style={styles.delayFormStack}>
                  <Card style={styles.delayConfirmSummary}>
                    <Text style={styles.delayScopeTitle}>Confirm Schedule Shift</Text>
                    <Text style={styles.metaText}>
                      Direction & Amount: Forward by +{Number(delayMinutesText)} minutes
                    </Text>
                    <Text style={styles.metaText}>
                      Scope:{' '}
                      {DELAY_SCOPE_OPTIONS.find((o) => o.value === delayScope)?.label ??
                        delayScope}
                    </Text>
                    {delayScope === 'ALL_ON_DATE' && (
                      <Text style={styles.metaText}>Target Date: {delaySessionDate}</Text>
                    )}
                    {delayScope === 'FROM_SESSION' && (
                      <Text style={styles.metaText}>
                        Starting From:{' '}
                        {delayEligibleSessions.find((s) => s.id === delayFromSessionId)?.title ??
                          delayFromSessionId}
                      </Text>
                    )}
                    <Text style={styles.metaText}>
                      Estimated Matching Sessions (loaded): {delayEstimatedPreview}
                    </Text>
                    {Boolean(delayReason.trim()) && (
                      <Text style={styles.metaText}>Reason: {delayReason.trim()}</Text>
                    )}
                    <Text style={styles.metaText}>
                      Pending session reminders for shifted sessions will be cancelled and
                      re-evaluated.
                    </Text>
                  </Card>

                  <View style={styles.modalButtons}>
                    <Button
                      title="Back"
                      variant="outline"
                      disabled={delayMutation.isPending}
                      onPress={() => setDelayConfirmStep(false)}
                      style={styles.flexOne}
                    />
                    <Button
                      title={`Confirm +${Number(delayMinutesText)}m`}
                      isLoading={delayMutation.isPending}
                      disabled={delayMutation.isPending}
                      onPress={() => {
                        if (delayMutation.isPending || delaySubmittingRef.current) return;
                        delaySubmittingRef.current = true;
                        delayMutation.mutate({
                          delayMinutes: Number(delayMinutesText.trim()),
                          scope: delayScope,
                          ...(delayScope === 'FROM_SESSION'
                            ? { fromSessionId: delayFromSessionId }
                            : {}),
                          ...(delayScope === 'ALL_ON_DATE'
                            ? { sessionDate: delaySessionDate.trim() }
                            : {}),
                          ...(delayReason.trim() ? { reason: delayReason.trim() } : {}),
                        });
                      }}
                      style={styles.flexOne}
                      testID="delay-confirm-submit-btn"
                    />
                  </View>
                </View>
              )}
            </ScrollView>
          </Card>
        </KeyboardAwareModalView>
      </Modal>
    </SafeAreaView>
  );
};

export const StaffProgrammeScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffProgrammeRouteProp>();
  const { selectedMembership } = useAuth();
  const conferenceEditionId =
    route.params?.conferenceEditionId ?? selectedMembership?.conferenceEditionId ?? '';

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.StaffProgramme}
      screenTitle="Programme Management"
      onGoBack={() => navigation.goBack()}
    >
      <StaffProgrammeContent
        conferenceEditionId={conferenceEditionId}
        initialTab={route.params?.initialTab ?? 'sessions'}
      />
    </StaffAccessGuard>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flexOne: {
      flex: 1,
    },
    tabBar: {
      flexDirection: 'row',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      gap: spacing.xs,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    tabButton: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: borderRadius.md,
      alignItems: 'center',
      backgroundColor: colors.surfaceSubtle,
    },
    tabButtonActive: {
      backgroundColor: colors.primary,
    },
    tabButtonText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    tabButtonTextActive: {
      color: colors.textInverse,
    },
    listContent: {
      padding: spacing.md,
      paddingBottom: spacing.xxl,
    },
    listHeader: {
      marginBottom: spacing.md,
      gap: spacing.sm,
    },
    overviewWrap: {
      gap: 4,
    },
    kpiRow: {
      gap: spacing.sm,
      paddingBottom: 2,
    },
    kpiCard: {
      backgroundColor: colors.surface,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      minWidth: 88,
    },
    kpiValue: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    kpiLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    timezoneNote: {
      ...typography.caption,
      color: colors.textMuted,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    searchInput: {
      flex: 1,
      height: 44,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.sm,
      color: colors.textPrimary,
    },
    searchClearBtn: {
      paddingHorizontal: spacing.xs,
      height: 44,
      justifyContent: 'center',
    },
    searchClearText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    searchSubmitBtn: {
      backgroundColor: colors.primary,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      height: 44,
      justifyContent: 'center',
    },
    searchSubmitText: {
      ...typography.caption,
      color: colors.textInverse,
      fontWeight: '700',
    },
    filterToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    chipRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingRight: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.full,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    chipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    chipTextActive: {
      color: colors.primary,
    },
    moreButton: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    moreButtonActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    moreButtonText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '700',
    },
    moreButtonTextActive: {
      color: colors.primary,
    },
    advancedFiltersCard: {
      padding: spacing.md,
    },
    filterSectionLabel: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
      marginBottom: spacing.xs,
    },
    filterGap: {
      marginTop: spacing.sm,
    },
    resetFiltersBtn: {
      marginTop: spacing.md,
    },
    sessionCard: {
      marginBottom: spacing.sm,
      padding: spacing.md,
      borderLeftWidth: 4,
      gap: 6,
    },
    cardBadgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    sessionTitle: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    metaText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    speakersChipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 2,
      alignItems: 'center',
    },
    speakerMiniChip: {
      backgroundColor: colors.surfaceSubtle,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: borderRadius.sm,
    },
    speakerMiniText: {
      ...typography.caption,
      color: colors.textPrimary,
      fontWeight: '600',
    },
    moreSpeakersText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '600',
    },
    unassignedText: {
      ...typography.caption,
      color: colors.textMuted,
      fontStyle: 'italic',
    },
    scheduleControls: {
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    groupSwitchRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    groupPill: {
      flex: 1,
      paddingVertical: 8,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    groupPillActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    groupPillText: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    groupPillTextActive: {
      color: colors.primary,
    },
    scheduleGroup: {
      marginBottom: spacing.md,
      gap: spacing.xs,
    },
    scheduleGroupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    scheduleGroupTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    timelineCard: {
      padding: spacing.md,
      borderLeftWidth: 4,
      gap: 6,
      marginBottom: spacing.xs,
    },
    timelineTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 6,
    },
    timelineTime: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.primary,
    },
    timelineBadges: {
      flexDirection: 'row',
      gap: 6,
      flexWrap: 'wrap',
    },
    createTrackBtn: {
      marginBottom: spacing.md,
    },
    trackCard: {
      padding: spacing.md,
      borderLeftWidth: 4,
      gap: 6,
      marginBottom: spacing.sm,
    },
    trackHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    editTrackBtn: {
      marginTop: spacing.xs,
    },
    paginationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
      gap: spacing.sm,
    },
    pageBtn: {
      minWidth: 96,
    },
    pageIndicator: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    inlineLoading: {
      paddingVertical: spacing.xl,
      alignItems: 'center',
      gap: spacing.sm,
    },
    centerState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    stateCard: {
      padding: spacing.lg,
      alignItems: 'center',
      width: '100%',
      gap: spacing.sm,
    },
    emptyTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      textAlign: 'center',
    },
    errorTitle: {
      ...typography.h3,
      color: colors.errorText,
      textAlign: 'center',
    },
    stateMessage: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.55)',
      justifyContent: 'center',
      padding: spacing.md,
    },
    modalCard: {
      padding: spacing.lg,
      gap: spacing.sm,
    },
    modalTitle: {
      ...typography.h3,
      color: colors.textPrimary,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    switchLabel: {
      ...typography.bodySmall,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    modalButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    overviewMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    delayTriggerBtn: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 5,
      borderRadius: borderRadius.md,
      backgroundColor: colors.warningLight,
      borderWidth: 1,
      borderColor: colors.warning,
    },
    delayTriggerText: {
      ...typography.caption,
      color: colors.warningText,
      fontWeight: '700',
    },
    delayModalScroll: {
      maxHeight: 540,
    },
    delayFormStack: {
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    delayScopeList: {
      gap: spacing.xs,
    },
    delayScopeCard: {
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
      gap: 2,
    },
    delayScopeCardActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    delayScopeTitle: {
      ...typography.bodySmall,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    delaySubSection: {
      gap: spacing.xs,
    },
    delaySessionOption: {
      padding: spacing.xs,
      borderRadius: borderRadius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surfaceSubtle,
    },
    delaySessionTitle: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    delayPreviewBox: {
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      backgroundColor: colors.warningLight,
      borderWidth: 1,
      borderColor: colors.warning,
    },
    delayPreviewText: {
      ...typography.caption,
      color: colors.warningText,
      fontWeight: '600',
    },
    delayConfirmSummary: {
      padding: spacing.md,
      backgroundColor: colors.surfaceSubtle,
      gap: 4,
    },
    bannerErrorCard: {
      padding: spacing.sm,
      backgroundColor: colors.errorLight,
      borderColor: colors.error,
      marginTop: spacing.xs,
    },
    bannerErrorText: {
      ...typography.caption,
      color: colors.errorText,
      fontWeight: '600',
    },
  });
