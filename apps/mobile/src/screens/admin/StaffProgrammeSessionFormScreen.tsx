import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AppText as Text,
  Button,
  Card,
  Header,
  Input,
  StaffAccessGuard,
} from '../../components';
import { adminProgrammeApi } from '../../api/admin-programme.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  extractLocalDatePart,
  extractLocalTimePart,
  localDateTimeToIso,
} from '../../features/programme/programme-time';
import {
  extractProgrammeApiError,
  SESSION_TYPE_LABELS,
} from '../../features/programme/programme-ui';
import {
  validateSessionForm,
  type SessionFormValues,
} from '../../features/programme/programme-validation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import {
  SESSION_TYPES,
  type CreateSessionPayload,
  type UpdateSessionPayload,
} from '../../types/programme';

type RouteProps = RouteProp<RootStackParamList, 'StaffProgrammeSessionForm'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

function createInitialValues(): SessionFormValues {
  return {
    title: '',
    shortDescription: '',
    description: '',
    sessionType: 'PRESENTATION',
    trackId: '',
    roomId: '',
    sessionDate: '',
    startTimeText: '',
    endTimeText: '',
    status: 'DRAFT',
    displayOrder: '0',
  };
}

const StaffProgrammeSessionFormContent: React.FC<{
  conferenceEditionId: string;
  mode: 'create' | 'edit';
  sessionId?: string;
}> = ({ conferenceEditionId, mode, sessionId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { selectedMembership } = useAuth();
  const { hasAnyPermission, refreshPermissions } = useStaffPermissions();

  // Matches backend OR-mode check (`['programme.session.publish', 'programme.manage'], 'ANY'`).
  const canCreateScheduled = hasAnyPermission([
    'programme.session.publish',
    'programme.manage',
  ]);

  const [values, setValues] = useState<SessionFormValues>(createInitialValues);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);

  const hydratedIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const handledForbiddenRef = useRef(false);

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
    queryKey: ['staff-programme-venues', conferenceEditionId, 'active'],
    queryFn: () => adminProgrammeApi.listVenues(conferenceEditionId, true),
    enabled: Boolean(conferenceEditionId),
    retry: false,
  });

  const sessionQuery = useQuery({
    queryKey: ['staff-programme-session', conferenceEditionId, sessionId],
    queryFn: () => adminProgrammeApi.getSession(conferenceEditionId, sessionId ?? ''),
    enabled: mode === 'edit' && Boolean(conferenceEditionId && sessionId),
    retry: false,
  });

  const editionTimezone =
    sessionQuery.data?.timezone ||
    overviewQuery.data?.timezone ||
    selectedMembership?.conference?.timezone ||
    'UTC';

  useEffect(() => {
    if (mode !== 'edit' || !sessionQuery.data) return;
    const s = sessionQuery.data;
    const hydrateKey = `${s.id}:${s.updatedAt}`;
    if (hydratedIdRef.current === hydrateKey) return;
    hydratedIdRef.current = hydrateKey;

    const tz = s.timezone || editionTimezone;
    const derivedDate =
      s.sessionDate || extractLocalDatePart(s.startTime, tz) || '';
    const startText = extractLocalTimePart(s.startTime, tz);
    const endText = extractLocalTimePart(s.endTime, tz);

    setValues({
      title: s.title,
      shortDescription: s.shortDescription ?? '',
      description: s.description ?? '',
      sessionType: s.sessionType,
      trackId: s.track?.id ?? '',
      roomId: s.room?.id ?? '',
      sessionDate: derivedDate,
      startTimeText: startText,
      endTimeText: endText,
      status: s.status,
      displayOrder: String(s.displayOrder),
    });

    if (s.room?.venue?.id) {
      setSelectedVenueId(s.room.venue.id);
    }
  }, [editionTimezone, mode, sessionQuery.data]);

  useEffect(() => {
    const err = sessionQuery.error as { response?: { status?: number } } | null;
    if (err?.response?.status === 403 && !handledForbiddenRef.current) {
      handledForbiddenRef.current = true;
      void refreshPermissions();
    } else if (!sessionQuery.error) {
      handledForbiddenRef.current = false;
    }
  }, [refreshPermissions, sessionQuery.error]);

  const activeTracks = useMemo(
    () => (tracksQuery.data ?? []).filter((t) => t.isActive || t.id === values.trackId),
    [tracksQuery.data, values.trackId]
  );

  const venues = venuesQuery.data ?? [];
  const availableRooms = useMemo(() => {
    const scopedVenues = selectedVenueId
      ? venues.filter((v) => v.id === selectedVenueId)
      : venues;
    return scopedVenues.flatMap((v) =>
      v.rooms
        .filter((r) => r.isActive || r.id === values.roomId)
        .map((r) => ({ ...r, venueName: v.name, venueId: v.id }))
    );
  }, [selectedVenueId, values.roomId, venues]);

  const setField = <K extends keyof SessionFormValues>(
    key: K,
    val: SessionFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (bannerError) setBannerError(null);
  };

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-sessions', conferenceEditionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-schedule', conferenceEditionId],
      }),
      queryClient.invalidateQueries({
        queryKey: ['staff-programme-overview', conferenceEditionId],
      }),
      sessionId
        ? queryClient.invalidateQueries({
            queryKey: ['staff-programme-session', conferenceEditionId, sessionId],
          })
        : Promise.resolve(),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateSessionPayload) =>
      adminProgrammeApi.createSession(conferenceEditionId, payload),
    onSuccess: async () => {
      await invalidateAll();
      Alert.alert('Session Created', 'Programme session created cleanly.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => {
      const parsed = extractProgrammeApiError(err, 'Could not create session.');
      if (parsed.status === 403) void refreshPermissions();
      setBannerError(parsed.message);
    },
    onSettled: () => {
      submittingRef.current = false;
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateSessionPayload) =>
      adminProgrammeApi.updateSession(conferenceEditionId, sessionId ?? '', payload),
    onSuccess: async () => {
      await invalidateAll();
      Alert.alert('Session Updated', 'Changes saved to the conference programme.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    },
    onError: (err) => {
      const parsed = extractProgrammeApiError(err, 'Could not update session.');
      if (parsed.status === 403) void refreshPermissions();
      setBannerError(parsed.message);
    },
    onSettled: () => {
      submittingRef.current = false;
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = () => {
    if (isPending || submittingRef.current) return;

    const errors = validateSessionForm(values, { mode });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setBannerError('Please fix the highlighted fields before saving.');
      return;
    }

    let startIso: string | null = null;
    let endIso: string | null = null;
    try {
      if (values.sessionDate.trim() && values.startTimeText.trim()) {
        startIso = localDateTimeToIso(
          `${values.sessionDate.trim()}T${values.startTimeText.trim()}`,
          editionTimezone
        );
      }
      if (values.sessionDate.trim() && values.endTimeText.trim()) {
        endIso = localDateTimeToIso(
          `${values.sessionDate.trim()}T${values.endTimeText.trim()}`,
          editionTimezone
        );
      }
    } catch (tzErr) {
      setBannerError(tzErr instanceof Error ? tzErr.message : 'Invalid local time.');
      return;
    }

    submittingRef.current = true;
    setBannerError(null);
    const parsedOrder = Number.parseInt(values.displayOrder.trim() || '0', 10);

    if (mode === 'create') {
      createMutation.mutate({
        title: values.title.trim(),
        shortDescription: values.shortDescription.trim() || null,
        description: values.description.trim() || null,
        sessionType: values.sessionType,
        trackId: values.trackId || null,
        roomId: values.roomId || null,
        sessionDate: values.sessionDate.trim() || null,
        startTime: startIso,
        endTime: endIso,
        timezone: editionTimezone,
        status: canCreateScheduled && values.status === 'SCHEDULED' ? 'SCHEDULED' : 'DRAFT',
        displayOrder: parsedOrder,
      });
    } else {
      updateMutation.mutate({
        title: values.title.trim(),
        shortDescription: values.shortDescription.trim() || null,
        description: values.description.trim() || null,
        sessionType: values.sessionType,
        trackId: values.trackId || null,
        roomId: values.roomId || null,
        sessionDate: values.sessionDate.trim() || null,
        startTime: startIso,
        endTime: endIso,
        displayOrder: parsedOrder,
      });
    }
  };

  if (mode === 'edit' && sessionQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <Header title="Edit Session" onBack={() => navigation.goBack()} />
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateMessage}>Loading session details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <Header
        title={mode === 'create' ? 'Create Session' : 'Edit Session'}
        subtitle={`Edition timezone: ${editionTimezone}`}
        onBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {Boolean(bannerError) && (
            <Card style={styles.bannerErrorCard}>
              <Text style={styles.bannerErrorText} testID="session-form-banner-error">
                {bannerError}
              </Text>
            </Card>
          )}

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Session Information</Text>
            <Input
              label="Session Title *"
              value={values.title}
              onChangeText={(t) => setField('title', t)}
              placeholder="e.g. Opening Keynote: AI in Healthcare"
              error={fieldErrors.title}
              testID="session-title-input"
            />
            <Input
              label="Short Summary"
              value={values.shortDescription}
              onChangeText={(t) => setField('shortDescription', t)}
              placeholder="Brief 1-line summary shown in lists"
              error={fieldErrors.shortDescription}
              testID="session-short-desc-input"
            />
            <Input
              label="Full Description"
              value={values.description}
              onChangeText={(t) => setField('description', t)}
              placeholder="Detailed session abstract or agenda notes"
              multiline
              error={fieldErrors.description}
              testID="session-desc-input"
            />

            <Text style={styles.selectorLabel}>Session Type</Text>
            <View style={styles.wrapChips}>
              {SESSION_TYPES.map((tp) => {
                const active = values.sessionType === tp;
                return (
                  <TouchableOpacity
                    key={tp}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setField('sessionType', tp)}
                    testID={`session-type-${tp}`}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        active && styles.choiceChipTextActive,
                      ]}
                    >
                      {SESSION_TYPE_LABELS[tp]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Date & Time ({editionTimezone})</Text>
            <Input
              label="Session Date (YYYY-MM-DD)"
              value={values.sessionDate}
              onChangeText={(t) => setField('sessionDate', t)}
              placeholder="2027-01-10"
              error={fieldErrors.sessionDate}
              testID="session-date-input"
            />
            <Input
              label="Start Time (24h HH:MM)"
              value={values.startTimeText}
              onChangeText={(t) => setField('startTimeText', t)}
              placeholder="09:30"
              error={fieldErrors.startTimeText}
              testID="session-start-time-input"
            />
            <Input
              label="End Time (24h HH:MM)"
              value={values.endTimeText}
              onChangeText={(t) => setField('endTimeText', t)}
              placeholder="11:00"
              error={fieldErrors.endTimeText}
              testID="session-end-time-input"
            />
            <Input
              label="Display Order"
              value={values.displayOrder}
              onChangeText={(t) => setField('displayOrder', t)}
              keyboardType="number-pad"
              error={fieldErrors.displayOrder}
              testID="session-display-order-input"
            />
          </Card>

          <Card style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Track & Location</Text>
            <Text style={styles.selectorLabel}>Programme Track</Text>
            <View style={styles.wrapChips}>
              <TouchableOpacity
                style={[styles.choiceChip, values.trackId === '' && styles.choiceChipActive]}
                onPress={() => setField('trackId', '')}
                testID="session-track-none"
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    values.trackId === '' && styles.choiceChipTextActive,
                  ]}
                >
                  Unassigned
                </Text>
              </TouchableOpacity>
              {activeTracks.map((tr) => {
                const active = values.trackId === tr.id;
                return (
                  <TouchableOpacity
                    key={tr.id}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setField('trackId', tr.id)}
                    testID={`session-track-${tr.id}`}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        active && styles.choiceChipTextActive,
                      ]}
                    >
                      {tr.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {venues.length > 0 && (
              <>
                <Text style={[styles.selectorLabel, styles.selectorGap]}>
                  Filter Rooms by Venue
                </Text>
                <View style={styles.wrapChips}>
                  <TouchableOpacity
                    style={[styles.choiceChip, selectedVenueId === '' && styles.choiceChipActive]}
                    onPress={() => setSelectedVenueId('')}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        selectedVenueId === '' && styles.choiceChipTextActive,
                      ]}
                    >
                      All Venues
                    </Text>
                  </TouchableOpacity>
                  {venues.map((v) => {
                    const active = selectedVenueId === v.id;
                    return (
                      <TouchableOpacity
                        key={v.id}
                        style={[styles.choiceChip, active && styles.choiceChipActive]}
                        onPress={() => setSelectedVenueId(v.id)}
                        testID={`session-venue-${v.id}`}
                      >
                        <Text
                          style={[
                            styles.choiceChipText,
                            active && styles.choiceChipTextActive,
                          ]}
                        >
                          {v.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={[styles.selectorLabel, styles.selectorGap]}>Room</Text>
            <View style={styles.wrapChips}>
              <TouchableOpacity
                style={[styles.choiceChip, values.roomId === '' && styles.choiceChipActive]}
                onPress={() => setField('roomId', '')}
                testID="session-room-none"
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    values.roomId === '' && styles.choiceChipTextActive,
                  ]}
                >
                  Unassigned
                </Text>
              </TouchableOpacity>
              {availableRooms.map((r) => {
                const active = values.roomId === r.id;
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setField('roomId', r.id)}
                    testID={`session-room-${r.id}`}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        active && styles.choiceChipTextActive,
                      ]}
                    >
                      {r.name} ({r.venueName}
                      {r.capacity ? `, Cap ${r.capacity}` : ''})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          {mode === 'create' && canCreateScheduled && (
            <Card style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Initial Lifecycle Status</Text>
              <Text style={styles.helperCopy}>
                Sessions must be created as Draft or Scheduled, speakers assigned, then
                explicitly published.
              </Text>
              <View style={styles.wrapChips}>
                {(['DRAFT', 'SCHEDULED'] as const).map((st) => {
                  const active = values.status === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[styles.choiceChip, active && styles.choiceChipActive]}
                      onPress={() => setField('status', st)}
                      testID={`session-init-status-${st}`}
                    >
                      <Text
                        style={[
                          styles.choiceChipText,
                          active && styles.choiceChipTextActive,
                        ]}
                      >
                        {st === 'DRAFT' ? 'Draft' : 'Scheduled'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>
          )}

          <Button
            title={mode === 'create' ? 'Create Session' : 'Save Changes'}
            isLoading={isPending}
            disabled={isPending}
            onPress={handleSubmit}
            testID="session-form-submit-btn"
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export const StaffProgrammeSessionFormScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RouteProps>();
  const { selectedMembership } = useAuth();
  const conferenceEditionId =
    route.params?.conferenceEditionId ?? selectedMembership?.conferenceEditionId ?? '';
  const mode = route.params?.mode ?? 'create';
  const sessionId = route.params?.sessionId;
  const requiredPermissions =
    mode === 'create'
      ? ['programme.session.create', 'programme.manage']
      : ['programme.session.update', 'programme.manage'];

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={requiredPermissions}
      screenTitle={mode === 'create' ? 'Create Session' : 'Edit Session'}
      onGoBack={() => navigation.goBack()}
    >
      <StaffProgrammeSessionFormContent
        conferenceEditionId={conferenceEditionId}
        mode={mode}
        sessionId={sessionId}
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
    scrollContent: {
      padding: spacing.md,
      gap: spacing.md,
      paddingBottom: spacing.xxl,
    },
    sectionCard: {
      padding: spacing.md,
      gap: spacing.xs,
    },
    sectionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    selectorLabel: {
      ...typography.bodySmall,
      fontWeight: '600',
      color: colors.textPrimary,
      marginBottom: 4,
    },
    selectorGap: {
      marginTop: spacing.xs,
    },
    helperCopy: {
      ...typography.caption,
      color: colors.textSecondary,
      marginBottom: 4,
    },
    wrapChips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.xs,
    },
    choiceChip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 8,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    choiceChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    choiceChipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    choiceChipTextActive: {
      color: colors.primary,
    },
    bannerErrorCard: {
      padding: spacing.md,
      backgroundColor: colors.errorLight,
      borderColor: colors.error,
    },
    bannerErrorText: {
      ...typography.bodySmall,
      color: colors.errorText,
      fontWeight: '600',
    },
    centerState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    stateMessage: {
      ...typography.bodySmall,
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
  });
