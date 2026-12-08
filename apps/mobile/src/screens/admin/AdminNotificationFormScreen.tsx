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
import { adminNotificationsApi } from '../../api/admin-notifications.api';
import { adminProgrammeApi } from '../../api/admin-programme.api';
import { adminParticipantsApi } from '../../api/admin-participants.api';
import { Header, Card, Badge, Button, Input, StaffAccessGuard } from '../../components';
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
  AdminNotificationChannel,
  AudiencePreviewResult,
  CreateCampaignInput,
  NotificationCategory,
  NotificationPriority,
  TargetCriteria,
  TargetType,
} from '../../types/notification';
import type { RootStackParamList } from '../../types/navigation';

const CATEGORIES: NotificationCategory[] = [
  'GENERAL',
  'IMPORTANT_ANNOUNCEMENT',
  'PROGRAMME_SCHEDULE',
  'SESSION_REMINDER',
  'TRANSPORT',
  'HELPDESK',
  'VENUE',
  'CERTIFICATE',
  'EMERGENCY',
];

const CHANNELS: AdminNotificationChannel[] = ['PUSH', 'IN_APP', 'EMAIL', 'SMS'];

const TARGET_TYPES: Array<{ code: TargetType; label: string }> = [
  { code: 'ALL', label: 'All Members' },
  { code: 'ROLES', label: 'Conference Roles' },
  { code: 'PARTICIPANT_CATEGORIES', label: 'Participant Categories' },
  { code: 'TRACKS', label: 'Programme Tracks' },
  { code: 'SESSIONS', label: 'Sessions' },
  { code: 'REGISTRATION_IDS', label: 'Registration IDs' },
];

const SAFE_DEEP_LINK_DESTINATIONS = [
  { value: '', label: 'None (Default Inbox)' },
  { value: 'Schedule', label: 'Schedule' },
  { value: 'Announcements', label: 'Announcements' },
  { value: 'Notifications', label: 'Notifications' },
  { value: 'Venues', label: 'Venues' },
  { value: 'Surveys', label: 'Surveys' },
  { value: 'HelpdeskDashboard', label: 'Helpdesk' },
];

type SubmitAction = 'draft' | 'schedule' | 'send';

interface AdminNotificationFormScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AdminNotificationForm'>;
  route: RouteProp<RootStackParamList, 'AdminNotificationForm'>;
}

export const AdminNotificationFormScreen: React.FC<
  AdminNotificationFormScreenProps
> = ({ navigation, route }) => {
  const { conferenceEditionId, mode } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminNotificationForm}
      screenTitle={mode === 'edit' ? 'Edit Notification' : 'Compose Notification'}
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
      <AdminNotificationFormContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminNotificationFormContent: React.FC<AdminNotificationFormScreenProps> = ({
  navigation,
  route,
}) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId, mode, campaignId } = route.params;
  const isEdit = mode === 'edit' && Boolean(campaignId);
  const queryClient = useQueryClient();
  const { memberships } = useAuth();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canManage = hasPermission('notification.campaign.manage');
  const canRead = hasPermission('notification.campaign.read') || canManage;
  const canCreate = hasPermission('notification.campaign.create') || canManage;
  const canSend = hasPermission('notification.campaign.send') || canManage;
  const canSchedule = hasPermission('notification.campaign.schedule') || canManage;

  const timezone =
    memberships.find((m) => m.conferenceEditionId === conferenceEditionId)?.conference
      ?.timezone || 'UTC';

  const existingQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'detail', campaignId],
    queryFn: () => adminNotificationsApi.getCampaign(conferenceEditionId, campaignId!),
    enabled: Boolean(conferenceEditionId && isEdit && campaignId),
  });

  const templatesQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'templates'],
    queryFn: () => adminNotificationsApi.listTemplates(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canRead),
  });

  const tracksQuery = useQuery({
    queryKey: ['admin', 'programme', 'tracks', conferenceEditionId],
    queryFn: () => adminProgrammeApi.listTracks(conferenceEditionId),
    enabled: Boolean(
      conferenceEditionId &&
        (hasPermission('programme.read') || hasPermission('programme.manage')),
    ),
  });

  const categoriesQuery = useQuery({
    queryKey: ['admin', 'participants', 'categories', conferenceEditionId],
    queryFn: () => adminParticipantsApi.listCategories(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && hasPermission('participant.read')),
  });

  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('GENERAL');
  const [priority, setPriority] = useState<NotificationPriority>('NORMAL');
  const [channels, setChannels] = useState<AdminNotificationChannel[]>(['PUSH', 'IN_APP']);
  const [deepLinkRoute, setDeepLinkRoute] = useState('');
  const [actionButtonText, setActionButtonText] = useState('');
  const [actionButtonUrl, setActionButtonUrl] = useState('');
  const [targetType, setTargetType] = useState<TargetType>('ALL');
  const [rolesInput, setRolesInput] = useState('');
  const [categoriesInput, setCategoriesInput] = useState('');
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);
  const [sessionIdsInput, setSessionIdsInput] = useState('');
  const [registrationIdsInput, setRegistrationIdsInput] = useState('');
  const [excludeOptedOut, setExcludeOptedOut] = useState(true);
  const [scheduledLocal, setScheduledLocal] = useState('');

  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [audiencePreview, setAudiencePreview] = useState<AudiencePreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isPreviewingAudience, setIsPreviewingAudience] = useState(false);
  const [testSendResult, setTestSendResult] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [messagePreviewVisible, setMessagePreviewVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hydratedRef = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const editionRef = useRef(conferenceEditionId);

  useEffect(() => {
    editionRef.current = conferenceEditionId;
    submittingRef.current = false;
    hydratedRef.current = null;
    setName('');
    setTitle('');
    setBody('');
    setCategory('GENERAL');
    setPriority('NORMAL');
    setChannels(['PUSH', 'IN_APP']);
    setDeepLinkRoute('');
    setActionButtonText('');
    setActionButtonUrl('');
    setTargetType('ALL');
    setRolesInput('');
    setCategoriesInput('');
    setSelectedTrackIds([]);
    setSessionIdsInput('');
    setRegistrationIdsInput('');
    setExcludeOptedOut(true);
    setScheduledLocal('');
    setAudiencePreview(null);
    setPreviewError(null);
    setTestSendResult(null);
    setFormError(null);
  }, [conferenceEditionId, mode, campaignId]);

  useEffect(() => {
    const c = existingQuery.data;
    if (isEdit && c && hydratedRef.current !== c.id) {
      hydratedRef.current = c.id;
      setName(c.name);
      setTitle(c.title);
      setBody(c.body);
      setCategory(c.category);
      setPriority(c.priority);
      setChannels(c.channels.length ? c.channels : ['PUSH', 'IN_APP']);
      setDeepLinkRoute(c.deepLink || '');
      setActionButtonText(c.actionButtonText || '');
      setActionButtonUrl(c.actionButtonUrl || '');
      setTargetType(c.targetCriteria?.targetType || 'ALL');
      setRolesInput(c.targetCriteria?.roles?.join(', ') || '');
      setCategoriesInput(c.targetCriteria?.participantCategories?.join(', ') || '');
      setSelectedTrackIds(c.targetCriteria?.trackIds || []);
      setSessionIdsInput(c.targetCriteria?.sessionIds?.join(', ') || '');
      setRegistrationIdsInput(c.targetCriteria?.registrationIds?.join(', ') || '');
      setExcludeOptedOut(c.targetCriteria?.excludeOptedOut !== false);
      setScheduledLocal(
        c.scheduledAt ? isoToLocalDateTime(c.scheduledAt, c.timezone || timezone) : '',
      );
    }
  }, [isEdit, existingQuery.data, timezone]);

  const toggleChannel = (channel: AdminNotificationChannel) => {
    setChannels((prev) => {
      if (prev.includes(channel)) {
        return prev.length > 1 ? prev.filter((c) => c !== channel) : prev;
      }
      return [...prev, channel];
    });
  };

  const buildTargetCriteria = (): TargetCriteria | null => {
    const criteria: TargetCriteria = {
      targetType,
      excludeOptedOut,
    };
    const parseCsv = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    if (targetType === 'ROLES') {
      const roles = parseCsv(rolesInput);
      if (roles.length === 0) {
        setFormError('Enter at least one role code (e.g. PARTICIPANT, SPEAKER).');
        return null;
      }
      criteria.roles = roles;
    } else if (targetType === 'PARTICIPANT_CATEGORIES') {
      const cats = parseCsv(categoriesInput);
      if (cats.length === 0) {
        setFormError('Select or enter at least one participant category.');
        return null;
      }
      criteria.participantCategories = cats;
    } else if (targetType === 'TRACKS') {
      if (selectedTrackIds.length === 0) {
        setFormError('Select at least one programme track.');
        return null;
      }
      criteria.trackIds = selectedTrackIds;
    } else if (targetType === 'SESSIONS') {
      const sids = parseCsv(sessionIdsInput);
      if (sids.length === 0) {
        setFormError('Enter at least one session ID.');
        return null;
      }
      criteria.sessionIds = sids;
    } else if (targetType === 'REGISTRATION_IDS') {
      const regIds = parseCsv(registrationIdsInput);
      if (regIds.length === 0) {
        setFormError('Enter at least one registration ID.');
        return null;
      }
      criteria.registrationIds = regIds;
    }

    return criteria;
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = (templatesQuery.data ?? []).find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedTemplateId(tpl.id);
    setTitle(tpl.title);
    setBody(tpl.body);
    setCategory(tpl.category);
    setPriority(tpl.defaultPriority || 'NORMAL');
    if (tpl.channels?.length) setChannels(tpl.channels);
    if (tpl.deepLink) setDeepLinkRoute(tpl.deepLink);
  };

  const handlePreviewAudience = async () => {
    if (!canRead) return;
    setFormError(null);
    setPreviewError(null);
    const criteria = buildTargetCriteria();
    if (!criteria) return;
    setIsPreviewingAudience(true);
    try {
      const result = await adminNotificationsApi.previewAudience(
        conferenceEditionId,
        criteria,
        10,
      );
      setAudiencePreview(result);
    } catch (err: any) {
      if (err?.response?.status === 403) void refreshPermissions();
      setPreviewError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to calculate audience preview.',
      );
    } finally {
      setIsPreviewingAudience(false);
    }
  };

  const handleTestSend = async () => {
    if (!canCreate) return;
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (!trimmedTitle || !trimmedBody) {
      setFormError('Enter both title and message body before running a test send.');
      return;
    }
    setFormError(null);
    setTestSendResult(null);
    try {
      const res = await adminNotificationsApi.testSend(conferenceEditionId, {
        title: trimmedTitle,
        body: trimmedBody,
        category,
        priority,
        deepLinkRoute: deepLinkRoute.trim() || undefined,
        actionButtonText: actionButtonText.trim() || undefined,
        actionButtonUrl: actionButtonUrl.trim() || undefined,
      });
      setTestSendResult(
        `Test notification sent (in-app recorded, ${res.activeDevicesReached} active admin device(s)).`,
      );
    } catch (err: any) {
      if (err?.response?.status === 403) void refreshPermissions();
      setFormError(err?.response?.data?.message || err?.message || 'Test send failed.');
    }
  };

  const executeSave = async (action: SubmitAction) => {
    if (submittingRef.current) return;
    setFormError(null);

    if (!canCreate) {
      setFormError('You do not have permission to compose notification campaigns.');
      return;
    }
    if (action === 'send' && !canSend) {
      setFormError('You do not have permission to broadcast live notifications.');
      return;
    }
    if (action === 'schedule' && !canSchedule) {
      setFormError('You do not have permission to schedule notifications.');
      return;
    }

    const trimmedName = name.trim();
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (trimmedName.length < 2 || trimmedName.length > 128) {
      setFormError('Campaign name must be between 2 and 128 characters.');
      return;
    }
    if (trimmedTitle.length < 1 || trimmedTitle.length > 128) {
      setFormError('Notification title is required (max 128 characters).');
      return;
    }
    if (trimmedBody.length < 1 || trimmedBody.length > 4000) {
      setFormError('Notification message body is required (max 4,000 characters).');
      return;
    }
    if (channels.length === 0) {
      setFormError('Select at least one delivery channel.');
      return;
    }

    const criteria = buildTargetCriteria();
    if (!criteria) return;

    let scheduledIso: string | undefined;
    if (action === 'schedule') {
      if (!scheduledLocal.trim()) {
        setFormError('Enter schedule time (YYYY-MM-DDTHH:mm) in conference timezone.');
        return;
      }
      try {
        scheduledIso = localDateTimeToIso(scheduledLocal.trim(), timezone);
        if (new Date(scheduledIso).getTime() <= Date.now()) {
          setFormError('Scheduled publication time must be in the future.');
          return;
        }
      } catch (err: any) {
        setFormError(err?.message || 'Invalid scheduled timestamp.');
        return;
      }
    }

    const payload: CreateCampaignInput = {
      name: trimmedName,
      title: trimmedTitle,
      body: trimmedBody,
      category,
      priority,
      channels,
      deepLinkRoute: deepLinkRoute.trim() || undefined,
      actionButtonText: actionButtonText.trim() || undefined,
      actionButtonUrl: actionButtonUrl.trim() || undefined,
      targetCriteria: criteria,
      timezone,
      scheduledAt: scheduledIso,
      sendNow: false,
    };

    const reqEditionId = conferenceEditionId;
    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      let saved =
        isEdit && campaignId
          ? await adminNotificationsApi.updateCampaign(reqEditionId, campaignId, payload)
          : await adminNotificationsApi.createCampaign(reqEditionId, payload);

      if (action === 'schedule' && scheduledIso && isEdit) {
        saved = await adminNotificationsApi.scheduleCampaign(reqEditionId, saved.id, {
          scheduledAt: scheduledIso,
          timezone,
        });
      } else if (action === 'send') {
        saved = await adminNotificationsApi.sendCampaign(reqEditionId, saved.id);
      }

      if (editionRef.current !== reqEditionId) return;
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'notifications', reqEditionId],
      });
      navigation.replace('AdminNotificationDetail', {
        conferenceEditionId: reqEditionId,
        campaignId: saved.id,
      });
    } catch (err: any) {
      if (editionRef.current !== reqEditionId) return;
      if (err?.response?.status === 403) void refreshPermissions();
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          'Notification campaign could not be saved.',
      );
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (isEdit && existingQuery.isLoading) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Campaign" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.mutedText}>Loading campaign...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (
    isEdit &&
    existingQuery.data &&
    existingQuery.data.status !== 'DRAFT' &&
    existingQuery.data.status !== 'SCHEDULED'
  ) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Campaign" onBack={() => navigation.goBack()} />
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>
            Campaigns cannot be edited in status: {existingQuery.data.status}.
          </Text>
          <Button title="Go Back" onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={isEdit ? 'Edit Campaign' : 'Compose Notification'}
        subtitle={`Timezone: ${timezone}`}
        onBack={() => navigation.goBack()}
        rightAction={{
          label: 'Preview',
          onPress: () => setMessagePreviewVisible(true),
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
          {(templatesQuery.data ?? []).length > 0 && (
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Apply Saved Template</Text>
              <View style={styles.chipsRow}>
                {(templatesQuery.data ?? []).map((tpl) => {
                  const selected = selectedTemplateId === tpl.id;
                  return (
                    <TouchableOpacity
                      key={tpl.id}
                      activeOpacity={0.75}
                      onPress={() => handleApplyTemplate(tpl.id)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <Text style={[styles.chipText, selected && styles.chipTextActive]}>
                        {tpl.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>
          )}

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Message Details</Text>
            <Text style={styles.label}>CAMPAIGN NAME (2–128 CHARS)</Text>
            <Input
              value={name}
              onChangeText={setName}
              placeholder="Internal campaign name"
              maxLength={128}
            />

            <Text style={styles.label}>NOTIFICATION TITLE (MAX 128)</Text>
            <Input
              value={title}
              onChangeText={setTitle}
              placeholder="Push / inbox title"
              maxLength={128}
            />

            <Text style={styles.label}>MESSAGE BODY (MAX 4,000)</Text>
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Notification message content..."
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={4000}
              style={styles.bodyInput}
            />

            <Text style={styles.label}>CATEGORY</Text>
            <View style={styles.chipsRow}>
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    activeOpacity={0.75}
                    onPress={() => setCategory(cat)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>PRIORITY</Text>
            <View style={styles.chipsRow}>
              {(['NORMAL', 'HIGH', 'URGENT'] as const).map((level) => {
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

            <Text style={styles.label}>CHANNELS</Text>
            <View style={styles.chipsRow}>
              {CHANNELS.map((ch) => {
                const active = channels.includes(ch);
                return (
                  <TouchableOpacity
                    key={ch}
                    activeOpacity={0.75}
                    onPress={() => toggleChannel(ch)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {ch}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.label}>DEEP-LINK DESTINATION (ALLOWLISTED)</Text>
            <View style={styles.chipsRow}>
              {SAFE_DEEP_LINK_DESTINATIONS.map((dest) => {
                const active = deepLinkRoute === dest.value;
                return (
                  <TouchableOpacity
                    key={dest.label}
                    activeOpacity={0.75}
                    onPress={() => setDeepLinkRoute(dest.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {dest.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>Audience Targeting</Text>
            <View style={styles.chipsRow}>
              {TARGET_TYPES.map((t) => {
                const active = targetType === t.code;
                return (
                  <TouchableOpacity
                    key={t.code}
                    activeOpacity={0.75}
                    onPress={() => {
                      setTargetType(t.code);
                      setAudiencePreview(null);
                    }}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {targetType === 'ROLES' && (
              <>
                <Text style={styles.label}>ROLE CODES (COMMA SEPARATED)</Text>
                <Input
                  value={rolesInput}
                  onChangeText={setRolesInput}
                  placeholder="PARTICIPANT, SPEAKER, VOLUNTEER"
                  autoCapitalize="characters"
                />
              </>
            )}

            {targetType === 'PARTICIPANT_CATEGORIES' && (
              <>
                <Text style={styles.label}>PARTICIPANT CATEGORIES</Text>
                {(categoriesQuery.data ?? []).length > 0 && (
                  <View style={styles.chipsRow}>
                    {(categoriesQuery.data ?? []).map((c) => {
                      const current = categoriesInput
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean);
                      const active = current.includes(c.name);
                      return (
                        <TouchableOpacity
                          key={c.id}
                          activeOpacity={0.75}
                          onPress={() => {
                            const next = active
                              ? current.filter((x) => x !== c.name)
                              : [...current, c.name];
                            setCategoriesInput(next.join(', '));
                          }}
                          style={[styles.chip, active && styles.chipActive]}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {c.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
                <Input
                  value={categoriesInput}
                  onChangeText={setCategoriesInput}
                  placeholder="Delegate, Student, Faculty"
                />
              </>
            )}

            {targetType === 'TRACKS' && (
              <>
                <Text style={styles.label}>SELECT PROGRAMME TRACKS</Text>
                <View style={styles.chipsRow}>
                  {(tracksQuery.data ?? []).map((track) => {
                    const active = selectedTrackIds.includes(track.id);
                    return (
                      <TouchableOpacity
                        key={track.id}
                        activeOpacity={0.75}
                        onPress={() =>
                          setSelectedTrackIds((cur) =>
                            cur.includes(track.id)
                              ? cur.filter((id) => id !== track.id)
                              : [...cur, track.id],
                          )
                        }
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {track.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {targetType === 'SESSIONS' && (
              <>
                <Text style={styles.label}>SESSION IDS (COMMA SEPARATED UUIDS)</Text>
                <Input
                  value={sessionIdsInput}
                  onChangeText={setSessionIdsInput}
                  placeholder="session-uuid-1, session-uuid-2"
                  autoCapitalize="none"
                />
              </>
            )}

            {targetType === 'REGISTRATION_IDS' && (
              <>
                <Text style={styles.label}>REGISTRATION IDS (COMMA SEPARATED)</Text>
                <Input
                  value={registrationIdsInput}
                  onChangeText={setRegistrationIdsInput}
                  placeholder="REG-2027-001, REG-2027-002"
                  autoCapitalize="characters"
                />
              </>
            )}

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setExcludeOptedOut((v) => !v)}
              style={styles.toggleRow}
            >
              <Text style={styles.audienceCheck}>{excludeOptedOut ? '☑' : '☐'}</Text>
              <Text style={styles.mutedText}>
                Respect participant opt-out preferences (bypassed only for EMERGENCY/URGENT)
              </Text>
            </TouchableOpacity>

            {canRead && (
              <Button
                title={isPreviewingAudience ? 'Calculating...' : 'Preview Eligible Audience'}
                variant="outline"
                disabled={isPreviewingAudience}
                onPress={() => {
                  void handlePreviewAudience();
                }}
              />
            )}

            {previewError && <Text style={styles.errorText}>{previewError}</Text>}

            {audiencePreview && (
              <Card style={styles.previewResultBox}>
                <Text style={styles.previewCountTitle}>
                  Server Audience Estimate: {audiencePreview.estimatedEligible} eligible
                </Text>
                <Text style={styles.mutedText}>
                  Active devices: {audiencePreview.estimatedActiveDevices} • Excluded:{' '}
                  {audiencePreview.estimatedExcluded} (Opted out:{' '}
                  {audiencePreview.exclusionBreakdown.optedOut})
                </Text>
              </Card>
            )}
          </Card>

          {canSchedule && (
            <Card style={styles.card}>
              <Text style={styles.sectionTitle}>Schedule Publication ({timezone})</Text>
              <Input
                value={scheduledLocal}
                onChangeText={setScheduledLocal}
                placeholder="Optional YYYY-MM-DDTHH:mm"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </Card>
          )}

          {Boolean(testSendResult) && (
            <Card style={styles.successBanner}>
              <Text style={styles.successText}>{testSendResult}</Text>
            </Card>
          )}

          {Boolean(formError) && (
            <Card style={styles.errorBanner}>
              <Text style={styles.errorText}>{formError}</Text>
            </Card>
          )}

          <View style={styles.actionsStack}>
            <Button
              title="Send Test to My Devices"
              variant="outline"
              disabled={isSubmitting}
              onPress={() => {
                void handleTestSend();
              }}
            />
            <Button
              title={isEdit ? 'Save Changes' : 'Save Draft'}
              variant="secondary"
              disabled={isSubmitting}
              isLoading={isSubmitting}
              onPress={() => {
                void executeSave('draft');
              }}
            />
            {canSchedule && (
              <Button
                title="Schedule Campaign"
                variant="outline"
                disabled={isSubmitting}
                onPress={() => {
                  void executeSave('schedule');
                }}
              />
            )}
            {canSend && (
              <Button
                title="Send Now"
                variant="primary"
                disabled={isSubmitting}
                onPress={() => {
                  const summaryCount =
                    audiencePreview?.estimatedEligible !== undefined
                      ? ` (~${audiencePreview.estimatedEligible} eligible members)`
                      : '';
                  Alert.alert(
                    'Send notification now?',
                    `Target: ${targetType}${summaryCount} over ${channels.join(', ')}.`,
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Send Now',
                        onPress: () => {
                          void executeSave('send');
                        },
                      },
                    ],
                  );
                }}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal
        visible={messagePreviewVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMessagePreviewVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <View style={styles.previewTop}>
              <Badge label={category} variant="neutral" />
              <Badge label={priority} variant="primary" />
            </View>
            <Text style={styles.sectionTitle}>
              {title.trim() || 'Notification Title'}
            </Text>
            <Text style={styles.previewBody}>
              {body.trim() || 'Notification message preview'}
            </Text>
            <Text style={styles.mutedText}>
              Channels: {channels.join(', ')} • Target: {targetType}
            </Text>
            <Button
              title="Close Preview"
              variant="primary"
              onPress={() => setMessagePreviewVisible(false)}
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
    },
    label: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.textSecondary,
      marginTop: spacing.xs,
    },
    bodyInput: {
      minHeight: 110,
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
      fontSize: 11,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: '#ffffff',
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xs,
    },
    audienceCheck: {
      fontSize: 16,
      color: colors.primary,
    },
    previewResultBox: {
      padding: spacing.sm,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.primary,
      gap: 2,
    },
    previewCountTitle: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    actionsStack: {
      gap: spacing.sm,
    },
    successBanner: {
      padding: spacing.md,
      borderColor: colors.success,
      borderWidth: 1,
    },
    successText: {
      ...typography.caption,
      color: colors.success,
      fontWeight: '600',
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
    modalCard: {
      padding: spacing.lg,
      borderRadius: borderRadius.lg,
      gap: spacing.sm,
    },
    previewTop: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    previewBody: {
      ...typography.body,
      color: colors.textPrimary,
      lineHeight: 22,
    },
  });
