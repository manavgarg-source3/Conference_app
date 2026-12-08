import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminAnnouncementsApi } from '../../api/admin-announcements.api';
import { adminProgrammeApi } from '../../api/admin-programme.api';
import { Header, Card, Badge, Button, Input, StaffAccessGuard } from '../../components';
import { PriorityBadge } from '../../features/announcements/components';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  isoToLocalDateTime,
  localDateTimeToIso,
} from '../../features/programme/programme-time';
import {
  spacing,
  borderRadius,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type {
  AdminAnnouncementInput,
  AnnouncementAudience,
  AnnouncementPriority,
  EligibleAnnouncementAudienceOption,
} from '../../types/announcement';
import type { RootStackParamList } from '../../types/navigation';

const DEFAULT_AUDIENCES: EligibleAnnouncementAudienceOption[] = [
  { code: 'ALL_MEMBERS', name: 'All active members' },
  { code: 'PARTICIPANTS', name: 'Participants' },
  { code: 'SPEAKERS', name: 'Speakers' },
  { code: 'VOLUNTEERS', name: 'Volunteers' },
  {
    code: 'ORGANIZERS',
    name: 'Organizers and administrators',
    requiresPermission: 'announcement.target.admin',
  },
  { code: 'TRACK_SPECIFIC', name: 'Track chairs and assigned speakers' },
];

type SubmitMode = 'draft' | 'publish' | 'schedule';

interface AdminAnnouncementFormScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminAnnouncementForm'>;
  route: RouteProp<RootStackParamList, 'AdminAnnouncementForm'>;
}

export const AdminAnnouncementFormScreen: React.FC<
  AdminAnnouncementFormScreenProps
> = ({ navigation, route }) => {
  const { conferenceEditionId, mode } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncementForm}
      screenTitle={mode === 'edit' ? 'Edit Draft Announcement' : 'Create Announcement'}
      onGoBack={() => navigation.goBack()}
      onSwitchToParticipant={() => {
        if (selectedMembership) {
          navigation.navigate('ConferenceDashboard', {
            membershipId: selectedMembership.id,
            conferenceEditionId: selectedMembership.conferenceEditionId,
          });
        }
      }}
    >
      <AdminAnnouncementFormContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminAnnouncementFormContent: React.FC<AdminAnnouncementFormScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId, mode, announcementId } = route.params;
  const isEdit = mode === 'edit' && Boolean(announcementId);
  const queryClient = useQueryClient();
  const { memberships } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canManage = hasPermission('announcement.manage');
  const canCreate = hasPermission('announcement.create') || canManage;
  const canUpdate = hasPermission('announcement.update') || canManage;
  const canPublish = hasPermission('announcement.publish') || canManage;
  const canSchedule = hasPermission('announcement.schedule') || canManage;
  const canTargetAdmin = hasPermission('announcement.target.admin') || canManage;
  const canImmediatePublish = isEdit
    ? canPublish
    : canManage || (canCreate && canPublish);

  const fallbackTimezone =
    memberships.find((m) => m.conferenceEditionId === conferenceEditionId)?.conference
      ?.timezone || 'UTC';

  const existingQuery = useQuery({
    queryKey: ['admin', 'announcements', conferenceEditionId, 'detail', announcementId],
    queryFn: () => adminAnnouncementsApi.get(conferenceEditionId, announcementId!),
    enabled: Boolean(conferenceEditionId && isEdit && announcementId),
  });

  const audiencesQuery = useQuery({
    queryKey: ['admin', 'announcements', conferenceEditionId, 'audiences'],
    queryFn: () => adminAnnouncementsApi.eligibleAudiences(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canCreate),
  });

  const tracksFallbackQuery = useQuery({
    queryKey: ['admin', 'programme', 'tracks', conferenceEditionId],
    queryFn: () => adminProgrammeApi.listTracks(conferenceEditionId),
    enabled: Boolean(
      conferenceEditionId &&
        !canCreate &&
        (hasPermission('programme.read') || hasPermission('programme.manage')),
    ),
  });

  const timezone = audiencesQuery.data?.timezone || fallbackTimezone;
  const canTargetOrganizers =
    audiencesQuery.data?.canTargetOrganizers ?? canTargetAdmin;
  const availableAudiences = (audiencesQuery.data?.audiences ?? DEFAULT_AUDIENCES).filter(
    (opt) => opt.code !== 'ORGANIZERS' || canTargetOrganizers,
  );
  const availableTracks =
    audiencesQuery.data?.tracks ??
    (tracksFallbackQuery.data ?? []).map((t) => ({ id: t.id, name: t.name })) ??
    [];

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('NORMAL');
  const [audiences, setAudiences] = useState<AnnouncementAudience[]>([]);
  const [trackIds, setTrackIds] = useState<string[]>([]);
  const [scheduledLocal, setScheduledLocal] = useState('');
  const [expiresLocal, setExpiresLocal] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [previewVisible, setPreviewVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hydratedIdRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const editionRef = useRef(conferenceEditionId);

  useEffect(() => {
    editionRef.current = conferenceEditionId;
    submittingRef.current = false;
    hydratedIdRef.current = null;
    setTitle('');
    setSummary('');
    setBody('');
    setPriority('NORMAL');
    setAudiences([]);
    setTrackIds([]);
    setScheduledLocal('');
    setExpiresLocal('');
    setFormError(null);
    setPreviewVisible(false);
    setIsSubmitting(false);
  }, [conferenceEditionId, mode, announcementId]);

  useEffect(() => {
    const record = existingQuery.data;
    if (isEdit && record && hydratedIdRef.current !== record.id) {
      hydratedIdRef.current = record.id;
      setTitle(record.title);
      setSummary(record.summary ?? '');
      setBody(record.body);
      setPriority(record.priority);
      setAudiences(record.audiences);
      setTrackIds(record.tracks.map((t) => t.id));
      setExpiresLocal(
        record.expiresAt ? isoToLocalDateTime(record.expiresAt, timezone) : '',
      );
      setScheduledLocal(
        record.scheduledAt ? isoToLocalDateTime(record.scheduledAt, timezone) : '',
      );
    }
  }, [isEdit, existingQuery.data, timezone]);

  useEffect(() => {
    const errors = [existingQuery.error, audiencesQuery.error];
    for (const err of errors) {
      const status = (err as { response?: { status?: number } } | null)?.response?.status;
      if (status === 403) {
        void refreshPermissions();
        break;
      }
    }
  }, [existingQuery.error, audiencesQuery.error, refreshPermissions]);

  const toggleAudience = (code: AnnouncementAudience) => {
    setAudiences((current) => {
      const exists = current.includes(code);
      const next = exists ? current.filter((c) => c !== code) : [...current, code];
      if (!next.includes('TRACK_SPECIFIC')) {
        setTrackIds([]);
      }
      return next;
    });
  };

  const toggleTrack = (trackId: string) => {
    setTrackIds((current) =>
      current.includes(trackId)
        ? current.filter((id) => id !== trackId)
        : [...current, trackId],
    );
  };

  const mergedTracks = (() => {
    const map = new Map<string, string>();
    for (const t of availableTracks) map.set(t.id, t.name);
    for (const t of existingQuery.data?.tracks ?? []) map.set(t.id, t.name);
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  })();

  const validateAndBuildInput = (
    submitMode: SubmitMode,
  ): { input: AdminAnnouncementInput; scheduledAtIso?: string } | null => {
    const trimmedTitle = title.trim();
    const trimmedSummary = summary.trim();
    const trimmedBody = body.trim();

    if (trimmedTitle.length < 3 || trimmedTitle.length > 180) {
      setFormError('Title must be between 3 and 180 characters.');
      return null;
    }
    if (trimmedSummary.length > 0 && trimmedSummary.length < 2) {
      setFormError('Summary must be at least 2 characters when provided.');
      return null;
    }
    if (trimmedSummary.length > 300) {
      setFormError('Summary must not exceed 300 characters.');
      return null;
    }
    if (trimmedBody.length < 1 || trimmedBody.length > 20_000) {
      setFormError('Announcement body is required (max 20,000 characters).');
      return null;
    }
    if (audiences.length === 0) {
      setFormError('Select at least one target audience.');
      return null;
    }
    if (audiences.includes('TRACK_SPECIFIC') && trackIds.length === 0) {
      setFormError('Select at least one track for track-specific targeting.');
      return null;
    }
    if (audiences.includes('ORGANIZERS') && !canTargetOrganizers) {
      setFormError('You are not authorized to target organizers.');
      return null;
    }

    let scheduledAtIso: string | undefined;
    if (submitMode === 'schedule') {
      if (!scheduledLocal.trim()) {
        setFormError('Enter scheduled publication time (YYYY-MM-DDTHH:mm).');
        return null;
      }
      try {
        scheduledAtIso = localDateTimeToIso(scheduledLocal.trim(), timezone);
        if (new Date(scheduledAtIso).getTime() <= Date.now()) {
          setFormError('Scheduled publication time must be in the future.');
          return null;
        }
      } catch (err: any) {
        setFormError(err?.message || 'Invalid scheduled date/time.');
        return null;
      }
    }

    let expiresAtIso: string | null = null;
    if (expiresLocal.trim()) {
      try {
        expiresAtIso = localDateTimeToIso(expiresLocal.trim(), timezone);
        const baseMs = scheduledAtIso
          ? new Date(scheduledAtIso).getTime()
          : Date.now();
        if (new Date(expiresAtIso).getTime() <= baseMs) {
          setFormError('Expiry must be later than publication time.');
          return null;
        }
      } catch (err: any) {
        setFormError(err?.message || 'Invalid expiry date/time.');
        return null;
      }
    }

    return {
      input: {
        title: trimmedTitle,
        summary: trimmedSummary || null,
        body: trimmedBody,
        priority,
        audiences,
        trackIds: audiences.includes('TRACK_SPECIFIC') ? trackIds : [],
        expiresAt: expiresAtIso,
      },
      scheduledAtIso,
    };
  };

  const executeSubmit = async (submitMode: SubmitMode) => {
    if (submittingRef.current) return;
    setFormError(null);

    if (isEdit && !canUpdate) {
      setFormError('You do not have permission to edit announcements.');
      return;
    }
    if (!isEdit && !canCreate) {
      setFormError('You do not have permission to create announcements.');
      return;
    }

    const built = validateAndBuildInput(submitMode);
    if (!built) return;

    const reqEditionId = conferenceEditionId;
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      let saved;
      if (!isEdit && submitMode === 'publish') {
        saved = await adminAnnouncementsApi.createAndPublish(reqEditionId, built.input);
      } else {
        saved = isEdit && announcementId
          ? await adminAnnouncementsApi.update(reqEditionId, announcementId, built.input)
          : await adminAnnouncementsApi.create(reqEditionId, built.input);

        if (submitMode === 'publish') {
          saved = await adminAnnouncementsApi.publish(reqEditionId, saved.id);
        } else if (submitMode === 'schedule' && built.scheduledAtIso) {
          saved = await adminAnnouncementsApi.schedule(
            reqEditionId,
            saved.id,
            built.scheduledAtIso,
          );
        }
      }

      if (editionRef.current !== reqEditionId) return;
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'announcements', reqEditionId],
      });
      navigation.replace('AdminAnnouncementDetail', {
        conferenceEditionId: reqEditionId,
        announcementId: saved.id,
      });
    } catch (err: any) {
      if (editionRef.current !== reqEditionId) return;
      if (err?.response?.status === 403) {
        void refreshPermissions();
      }
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Announcement could not be saved.';
      setFormError(message);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handlePublishPress = () => {
    const built = validateAndBuildInput('publish');
    if (!built) return;
    Alert.alert(
      'Publish announcement now?',
      `Targeted audiences: ${audiences.join(', ')}. Recipients will receive this update immediately.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Publish Now',
          onPress: () => {
            void executeSubmit('publish');
          },
        },
      ],
    );
  };

  if (isEdit && existingQuery.isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Draft Announcement" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.mutedText}>Loading draft details...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isEdit && existingQuery.data && existingQuery.data.status !== 'DRAFT') {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Announcement" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>
            Only DRAFT announcements can be edited. Current status: {existingQuery.data.status}.
          </Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  const audienceSummaryText =
    audiences.length > 0 ? audiences.join(', ') : 'None selected';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={isEdit ? 'Edit Draft Announcement' : 'New Announcement'}
        subtitle={`Conference timezone: ${timezone}`}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Preview',
          onPress: () => setPreviewVisible(true),
        }}
      />

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Card style={styles.card}>
            <Text style={styles.label}>TITLE (3–180 CHARS)</Text>
            <Input
              value={title}
              onChangeText={setTitle}
              placeholder="Announcement title"
              maxLength={180}
            />

            <Text style={styles.label}>SHORT SUMMARY (OPTIONAL, MAX 300)</Text>
            <Input
              value={summary}
              onChangeText={setSummary}
              placeholder="Brief summary for feed cards"
              maxLength={300}
            />

            <Text style={styles.label}>ANNOUNCEMENT BODY (PLAIN TEXT)</Text>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Write plain-text notice content (HTML and attachments are not used)..."
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={20_000}
              style={styles.bodyInput}
            />

            <Text style={styles.label}>PRIORITY</Text>
            <View style={styles.chipsRow}>
              {(['NORMAL', 'IMPORTANT', 'URGENT'] as const).map((level) => {
                const active = priority === level;
                return (
                  <TouchableOpacity
                    key={level}
                    activeOpacity={0.75}
                    onPress={() => setPriority(level)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {level}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Target Audience</Text>
            <View style={styles.audienceList}>
              {availableAudiences.map((item) => {
                const checked = audiences.includes(item.code);
                return (
                  <TouchableOpacity
                    key={item.code}
                    activeOpacity={0.75}
                    onPress={() => toggleAudience(item.code)}
                    style={[styles.audienceRow, checked && styles.audienceRowSelected]}
                  >
                    <Text style={styles.audienceCheck}>{checked ? '☑' : '☐'}</Text>
                    <Text style={styles.audienceName}>{item.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {audiences.includes('TRACK_SPECIFIC') && (
              <View style={styles.tracksBlock}>
                <Text style={styles.label}>SELECT TARGET TRACKS</Text>
                {mergedTracks.length === 0 ? (
                  <Text style={styles.mutedText}>No active tracks available.</Text>
                ) : (
                  <View style={styles.chipsRow}>
                    {mergedTracks.map((track) => {
                      const active = trackIds.includes(track.id);
                      return (
                        <TouchableOpacity
                          key={track.id}
                          activeOpacity={0.75}
                          onPress={() => toggleTrack(track.id)}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {track.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            )}

            <Text style={styles.summaryNotice}>
              Target summary: {audienceSummaryText}
            </Text>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Timing ({timezone})</Text>
            {canSchedule && (
              <>
                <Text style={styles.label}>
                  SCHEDULED PUBLICATION (YYYY-MM-DDTHH:mm)
                </Text>
                <Input
                  value={scheduledLocal}
                  onChangeText={setScheduledLocal}
                  placeholder="e.g. 2027-01-10T09:00"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </>
            )}

            <Text style={styles.label}>
              EXPIRY (OPTIONAL, YYYY-MM-DDTHH:mm)
            </Text>
            <Input
              value={expiresLocal}
              onChangeText={setExpiresLocal}
              placeholder="e.g. 2027-01-12T18:00"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </Card>

          {Boolean(formError) && (
            <Card style={styles.errorBanner}>
              <Text style={styles.errorText}>{formError}</Text>
            </Card>
          )}

          <View style={styles.actionsStack}>
            <Button
              title="Preview Notice"
              variant="outline"
              disabled={isSubmitting}
              onPress={() => setPreviewVisible(true)}
            />
            <Button
              title={isEdit ? 'Save Draft Changes' : 'Save Draft'}
              variant="secondary"
              disabled={isSubmitting}
              isLoading={isSubmitting}
              onPress={() => {
                void executeSubmit('draft');
              }}
            />
            {canSchedule && (
              <Button
                title="Schedule Publication"
                variant="outline"
                disabled={isSubmitting}
                onPress={() => {
                  void executeSubmit('schedule');
                }}
              />
            )}
            {canImmediatePublish && (
              <Button
                title="Publish Now"
                variant="primary"
                disabled={isSubmitting}
                onPress={handlePublishPress}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={previewVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPreviewVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <Text style={styles.sectionTitle}>Mobile Notice Preview</Text>
              <PriorityBadge priority={priority} />
            </View>
            <Text style={styles.previewTitle}>
              {title.trim() || 'Announcement Title'}
            </Text>
            {Boolean(summary.trim()) && (
              <Text style={styles.previewSummary}>{summary.trim()}</Text>
            )}
            <Text style={styles.previewBody}>
              {body.trim() || 'Announcement body preview'}
            </Text>
            <View style={styles.previewMeta}>
              <Badge label={`Audience: ${audienceSummaryText}`} variant="neutral" />
              <Text style={styles.mutedText}>
                Plain-text preview. Rich HTML formatting and file attachments are not supported.
              </Text>
            </View>
            <Button
              title="Close Preview"
              variant="primary"
              onPress={() => setPreviewVisible(false)}
            />
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const createStyles = (
  colors: ThemeColors,
  typography: ThemeTypography,
  isDark: boolean,
) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flexOne: {
      flex: 1,
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
      gap: spacing.md,
    },
    card: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: spacing.xs,
    },
    sectionTitle: {
      ...typography.h3,
      fontSize: 15,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    label: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.6,
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    bodyInput: {
      minHeight: 140,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      color: colors.textPrimary,
      backgroundColor: colors.background,
      textAlignVertical: 'top',
    },
    chipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 6,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    chipText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: '#ffffff',
    },
    audienceList: {
      gap: spacing.xs,
    },
    audienceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#e2e8f0',
    },
    audienceRowSelected: {
      borderColor: colors.primary,
      backgroundColor: isDark ? '#1e293b' : '#eff6ff',
    },
    audienceCheck: {
      fontSize: 16,
      color: colors.primary,
    },
    audienceName: {
      ...typography.body,
      color: colors.textPrimary,
      flex: 1,
    },
    tracksBlock: {
      marginTop: spacing.xs,
      gap: spacing.xs,
    },
    summaryNotice: {
      ...typography.caption,
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    actionsStack: {
      gap: spacing.sm,
    },
    errorBanner: {
      padding: spacing.md,
      borderColor: colors.error,
      borderWidth: 1,
    },
    errorText: {
      ...typography.caption,
      color: colors.error,
      fontWeight: '600',
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.sm,
    },
    mutedText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      justifyContent: 'center',
      padding: spacing.md,
    },
    previewCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      gap: spacing.sm,
    },
    previewHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    previewTitle: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    previewSummary: {
      ...typography.subtitle,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    previewBody: {
      ...typography.body,
      color: colors.textPrimary,
      lineHeight: 22,
    },
    previewMeta: {
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
  });
