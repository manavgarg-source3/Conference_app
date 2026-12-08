import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AppText as Text, AppTextInput as TextInput, Badge, Button, Card, Header, OfflineBanner, StaffAccessGuard } from '../../components';
import { adminAnnouncementsApi } from '../../api/admin-announcements.api';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { useAuth } from '../../features/auth/AuthContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import { borderRadius, spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type { AdminAnnouncementFilters, AdminAnnouncementInput, AdminAnnouncementRecord, AnnouncementAudience, AnnouncementStatus } from '../../types/announcement';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

type ListProps = NativeStackScreenProps<RootStackParamList, 'AdminAnnouncements'>;
type DetailProps = NativeStackScreenProps<RootStackParamList, 'AdminAnnouncementDetail'>;
type FormProps = NativeStackScreenProps<RootStackParamList, 'AdminAnnouncementForm'>;

const STATUS_FILTERS: Array<{ label: string; value: AnnouncementStatus | '' }> = [
  { label: 'All', value: '' }, { label: 'Draft', value: 'DRAFT' }, { label: 'Scheduled', value: 'SCHEDULED' },
  { label: 'Published', value: 'PUBLISHED' }, { label: 'Archived', value: 'ARCHIVED' }, { label: 'Cancelled', value: 'CANCELLED' },
];
const statusVariant = (status: AnnouncementStatus): 'success' | 'warning' | 'error' | 'neutral' | 'primary' => ({
  DRAFT: 'neutral', SCHEDULED: 'warning', PUBLISHED: 'success', ARCHIVED: 'neutral', CANCELLED: 'error',
})[status] as 'success' | 'warning' | 'error' | 'neutral' | 'primary';
const errorMessage = (error: unknown) => {
  const response = error as { response?: { data?: { message?: string; error?: { message?: string } } } };
  return response?.response?.data?.message ?? response?.response?.data?.error?.message ?? (error instanceof Error ? error.message : 'Request failed. Please try again.');
};
const displayDate = (value: string | null, timezone: string) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(value)) : '—';

export const AdminAnnouncementsScreen: React.FC<ListProps> = ({ navigation, route }) => {
  const { conferenceEditionId } = route.params;
  const { colors, typography } = useAppTheme();
  const styles = makeStyles(colors, typography);
  const { hasPermission, refreshPermissions } = useStaffPermissions();
  const { selectedMembership } = useAuth();
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [publishedFrom, setPublishedFrom] = useState('');
  const [publishedTo, setPublishedTo] = useState('');
  const [appliedPublishedFrom, setAppliedPublishedFrom] = useState('');
  const [appliedPublishedTo, setAppliedPublishedTo] = useState('');
  const [status, setStatus] = useState<AnnouncementStatus | ''>('');
  const [page, setPage] = useState(1);
  const filters: AdminAnnouncementFilters = useMemo(() => ({ page, limit: 20, q: appliedSearch || undefined, status, publishedFrom: appliedPublishedFrom || undefined, publishedTo: appliedPublishedTo || undefined }), [page, appliedSearch, status, appliedPublishedFrom, appliedPublishedTo]);
  const query = useQuery({ queryKey: ['admin-announcements', conferenceEditionId, filters], queryFn: () => adminAnnouncementsApi.list(conferenceEditionId, filters), enabled: hasPermission('announcement.admin.read') || hasPermission('announcement.manage') });
  useEffect(() => { if ((query.error as { response?: { status?: number } } | null)?.response?.status === 403) void refreshPermissions(); }, [query.error, refreshPermissions]);
  const canCreate = hasPermission('announcement.create') || hasPermission('announcement.manage');
  const audienceContract = useQuery({ queryKey: ['admin-announcement-audiences', conferenceEditionId], queryFn: () => adminAnnouncementsApi.eligibleAudiences(conferenceEditionId), enabled: canCreate });
  const timezone = audienceContract.data?.timezone ?? selectedMembership?.conference?.timezone ?? 'UTC';

  return <StaffAccessGuard conferenceEditionId={conferenceEditionId} requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncements} screenTitle="Announcements" onGoBack={() => navigation.goBack()}>
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}><OfflineBanner />
      <Header title="Announcements" subtitle="Manage edition notices" onBack={() => navigation.goBack()} rightAction={canCreate ? { label: 'Create', onPress: () => navigation.navigate('AdminAnnouncementForm', { conferenceEditionId, mode: 'create' }) } : undefined} />
      <FlatList
        data={query.data?.announcements ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} colors={[colors.primary]} />}
        ListHeaderComponent={<View>
          {query.data?.metrics && <View style={styles.metrics}>
            {([['Total', query.data.metrics.total], ['Draft', query.data.metrics.draft], ['Scheduled', query.data.metrics.scheduled], ['Published', query.data.metrics.published]] as const).map(([label, value]) => <Card key={label} style={styles.metricCard}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text></Card>)}
          </View>}
          <TextInput value={search} onChangeText={setSearch} placeholder="Search title or content" returnKeyType="search" onSubmitEditing={() => { setPage(1); setAppliedSearch(search.trim()); }} style={styles.input} accessibilityLabel="Search announcements" />
          <Text style={styles.muted}>Publication date filters use ISO 8601 date-time with timezone offset.</Text>
          <TextInput value={publishedFrom} onChangeText={setPublishedFrom} placeholder="Published from (optional)" autoCapitalize="none" style={styles.input} accessibilityLabel="Published from date" />
          <TextInput value={publishedTo} onChangeText={setPublishedTo} placeholder="Published to (optional)" autoCapitalize="none" style={styles.input} accessibilityLabel="Published to date" />
          <Button title="Apply search and dates" variant="outline" onPress={() => { setPage(1); setAppliedSearch(search.trim()); setAppliedPublishedFrom(publishedFrom.trim()); setAppliedPublishedTo(publishedTo.trim()); }} />
          <View style={styles.chips}>{STATUS_FILTERS.map((option) => <TouchableOpacity key={option.value || 'all'} accessibilityRole="button" onPress={() => { setStatus(option.value); setPage(1); }} style={[styles.chip, status === option.value && styles.chipActive]}><Text style={status === option.value ? styles.chipTextActive : styles.chipText}>{option.label}</Text></TouchableOpacity>)}</View>
          {query.isLoading && <ActivityIndicator style={styles.spinner} color={colors.primary} />}
          {query.isError && <Card><Text style={styles.error}>{errorMessage(query.error)}</Text><Button title="Retry" onPress={() => void query.refetch()} /></Card>}
          {!query.isLoading && !query.isError && (query.data?.pagination.total ?? 0) === 0 && <Card><Text style={styles.heading}>No announcements found</Text><Text style={styles.muted}>Try another search or status filter.</Text></Card>}
        </View>}
        renderItem={({ item }) => <TouchableOpacity onPress={() => navigation.navigate('AdminAnnouncementDetail', { conferenceEditionId, announcementId: item.id })} accessibilityRole="button" accessibilityLabel={`Open announcement ${item.title}`}><Card style={styles.item}>
          <View style={styles.itemTop}><Text style={styles.heading} numberOfLines={2}>{item.title}</Text><Badge label={item.status} variant={statusVariant(item.status)} /></View>
          <Text style={styles.preview} numberOfLines={3}>{item.summary || item.body}</Text>
          <Text style={styles.muted}>Audience: {item.audiences.join(', ') || '—'}</Text>
          <Text style={styles.muted}>{item.authorName ? `By ${item.authorName} · ` : ''}{item.status === 'SCHEDULED' ? `Scheduled ${displayDate(item.scheduledAt, timezone)}` : item.status === 'PUBLISHED' ? `Published ${displayDate(item.publishedAt, timezone)}` : `Created ${displayDate(item.createdAt, timezone)}`}</Text>
        </Card></TouchableOpacity>}
        ListFooterComponent={<View style={styles.pagination}><Button title="Previous" variant="outline" disabled={page <= 1 || query.isFetching} onPress={() => setPage((p) => Math.max(1, p - 1))} /><Text style={styles.muted}>Page {query.data?.pagination.page ?? page} of {query.data?.pagination.totalPages ?? 1}</Text><Button title="Next" variant="outline" disabled={page >= (query.data?.pagination.totalPages ?? 1) || query.isFetching} onPress={() => setPage((p) => p + 1)} /></View>}
      />
    </SafeAreaView>
  </StaffAccessGuard>;
};

export const AdminAnnouncementDetailScreen: React.FC<DetailProps> = ({ navigation, route }) => {
  const { conferenceEditionId, announcementId } = route.params;
  const { colors, typography } = useAppTheme();
  const styles = makeStyles(colors, typography);
  const queryClient = useQueryClient();
  const { hasPermission, refreshPermissions } = useStaffPermissions();
  const { selectedMembership } = useAuth();
  const [actionBusy, setActionBusy] = useState(false);
  const query = useQuery({ queryKey: ['admin-announcement', conferenceEditionId, announcementId], queryFn: () => adminAnnouncementsApi.get(conferenceEditionId, announcementId), enabled: hasPermission('announcement.admin.read') || hasPermission('announcement.manage') });
  const canAnalytics = hasPermission('announcement.analytics.read') || hasPermission('announcement.manage');
  const analytics = useQuery({ queryKey: ['admin-announcement-analytics', conferenceEditionId, announcementId], queryFn: () => adminAnnouncementsApi.analytics(conferenceEditionId, announcementId), enabled: canAnalytics && query.data?.status === 'PUBLISHED' });
  useEffect(() => { if ((query.error as { response?: { status?: number } } | null)?.response?.status === 403) void refreshPermissions(); }, [query.error, refreshPermissions]);
  const runAction = async (label: string, action: () => Promise<AdminAnnouncementRecord>) => {
    if (actionBusy) return;
    setActionBusy(true);
    try { await action(); await Promise.all([queryClient.invalidateQueries({ queryKey: ['admin-announcement', conferenceEditionId, announcementId] }), queryClient.invalidateQueries({ queryKey: ['admin-announcements', conferenceEditionId] }), queryClient.invalidateQueries({ queryKey: ['admin-announcement-analytics', conferenceEditionId, announcementId] })]); }
    catch (error) { Alert.alert(`${label} failed`, errorMessage(error)); if ((error as { response?: { status?: number } })?.response?.status === 403) void refreshPermissions(); }
    finally { setActionBusy(false); }
  };
  const confirmAction = (label: string, message: string, action: () => Promise<AdminAnnouncementRecord>) => Alert.alert(label, message, [{ text: 'Cancel', style: 'cancel' }, { text: label, style: label === 'Archive' ? 'destructive' : 'default', onPress: () => void runAction(label, action) }]);
  const item = query.data;
  const conferenceTimezone = selectedMembership?.conference?.timezone ?? 'UTC';
  const canEdit = hasPermission('announcement.update') || hasPermission('announcement.manage');
  const canPublish = hasPermission('announcement.publish') || hasPermission('announcement.manage');
  const canSchedule = hasPermission('announcement.schedule') || hasPermission('announcement.manage');
  const canArchive = hasPermission('announcement.archive') || hasPermission('announcement.manage');
  return <StaffAccessGuard conferenceEditionId={conferenceEditionId} requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncementDetail} screenTitle="Announcement" onGoBack={() => navigation.goBack()}>
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}><OfflineBanner /><Header title="Announcement" onBack={() => navigation.goBack()} />
      {query.isLoading ? <ActivityIndicator style={styles.spinner} color={colors.primary} /> : query.isError ? <Card style={styles.content}><Text style={styles.error}>{errorMessage(query.error)}</Text><Button title="Retry" onPress={() => void query.refetch()} /></Card> : item && <ScrollView contentContainerStyle={styles.content}>
        <Card><View style={styles.itemTop}><Text style={styles.heading}>{item.title}</Text><Badge label={item.status} variant={statusVariant(item.status)} /></View>
          <Text style={styles.muted}>{item.priority} · {item.authorName ?? 'Unknown author'}</Text>
          {item.summary ? <Text style={styles.summary}>{item.summary}</Text> : null}<Text style={styles.body}>{item.body}</Text>
          <Text style={styles.muted}>Audience: {item.audiences.join(', ')}</Text>{item.tracks.length > 0 && <Text style={styles.muted}>Tracks: {item.tracks.map((track) => track.name).join(', ')}</Text>}
          <Text style={styles.muted}>Recipients: {item.recipientCount}</Text>
          {item.status === 'SCHEDULED' && <Text style={styles.muted}>Scheduled: {displayDate(item.scheduledAt, conferenceTimezone)} ({conferenceTimezone})</Text>}
          {item.status === 'PUBLISHED' && <Text style={styles.muted}>Published: {displayDate(item.publishedAt, conferenceTimezone)} ({conferenceTimezone})</Text>}
        </Card>
        {canAnalytics && item.status === 'PUBLISHED' && <Card><Text style={styles.heading}>Read analytics</Text>{analytics.isLoading ? <ActivityIndicator color={colors.primary} /> : analytics.data ? <Text style={styles.muted}>{analytics.data.readCount} read · {analytics.data.unreadCount} unread · {analytics.data.readPercentage}% read</Text> : <Text style={styles.muted}>{analytics.isError ? errorMessage(analytics.error) : 'No analytics available.'}</Text>}</Card>}
        {item.status === 'DRAFT' && canEdit && <Button title="Edit draft" variant="outline" disabled={actionBusy} onPress={() => navigation.navigate('AdminAnnouncementForm', { conferenceEditionId, mode: 'edit', announcementId })} />}
        {item.status === 'DRAFT' && canPublish && <Button title="Publish now" isLoading={actionBusy} disabled={actionBusy} onPress={() => confirmAction('Publish', 'Publish this announcement to its selected audience now?', () => adminAnnouncementsApi.publish(conferenceEditionId, item.id))} />}
        {item.status === 'DRAFT' && canSchedule && <ScheduleAction busy={actionBusy} onSchedule={(iso) => runAction('Schedule', () => adminAnnouncementsApi.schedule(conferenceEditionId, item.id, iso))} />}
        {item.status === 'SCHEDULED' && canSchedule && <><ScheduleAction busy={actionBusy} onSchedule={(iso) => runAction('Reschedule', () => adminAnnouncementsApi.schedule(conferenceEditionId, item.id, iso))} /><Button title="Cancel schedule" variant="outline" disabled={actionBusy} onPress={() => confirmAction('Cancel schedule', 'Cancel this scheduled announcement?', () => adminAnnouncementsApi.cancel(conferenceEditionId, item.id))} /></>}
        {item.status === 'PUBLISHED' && canArchive && <Button title="Archive announcement" variant="danger" isLoading={actionBusy} disabled={actionBusy} onPress={() => confirmAction('Archive', 'Archive this published announcement? It will no longer appear in member feeds.', () => adminAnnouncementsApi.archive(conferenceEditionId, item.id))} />}
      </ScrollView>}
    </SafeAreaView>
  </StaffAccessGuard>;
};

const ScheduleAction: React.FC<{ onSchedule: (iso: string) => Promise<void>; busy: boolean }> = ({ onSchedule, busy }) => {
  const [date, setDate] = useState('');
  const { colors, typography } = useAppTheme();
  const styles = makeStyles(colors, typography);
  return <View><Text style={styles.fieldLabel}>Schedule date/time (ISO 8601 with timezone offset)</Text><TextInput value={date} onChangeText={setDate} placeholder="2027-01-02T10:00:00+05:30" autoCapitalize="none" style={styles.input} accessibilityLabel="Schedule date and time" /><Button title="Schedule" variant="outline" isLoading={busy} disabled={busy || !Number.isFinite(Date.parse(date)) || !/[zZ]|[+-]\d\d:\d\d$/.test(date)} onPress={() => Alert.alert('Schedule announcement?', `Publication is set for ${date}.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Schedule', onPress: () => { void onSchedule(date); } }])} /></View>;
};

const emptyInput: AdminAnnouncementInput = { title: '', summary: '', body: '', priority: 'NORMAL', audiences: [], trackIds: [] };
export const AdminAnnouncementFormScreen: React.FC<FormProps> = ({ navigation, route }) => {
  const { conferenceEditionId, mode, announcementId } = route.params;
  const { colors, typography } = useAppTheme();
  const styles = makeStyles(colors, typography);
  const queryClient = useQueryClient();
  const { hasPermission, refreshPermissions } = useStaffPermissions();
  const isEdit = mode === 'edit' && Boolean(announcementId);
  const canCreate = hasPermission('announcement.create') || hasPermission('announcement.manage');
  const canUpdate = hasPermission('announcement.update') || hasPermission('announcement.manage');
  const record = useQuery({ queryKey: ['admin-announcement', conferenceEditionId, announcementId], queryFn: () => adminAnnouncementsApi.get(conferenceEditionId, announcementId!), enabled: Boolean(isEdit && announcementId && canUpdate) });
  const audiencesQuery = useQuery({ queryKey: ['admin-announcement-audiences', conferenceEditionId], queryFn: () => adminAnnouncementsApi.eligibleAudiences(conferenceEditionId), enabled: canCreate });
  const [values, setValues] = useState<AdminAnnouncementInput>(emptyInput);
  const [scheduleAt, setScheduleAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [createdDraftId, setCreatedDraftId] = useState<string | null>(null);
  useEffect(() => { const value = record.data; if (value) { setValues({ title: value.title, summary: value.summary, body: value.body, priority: value.priority, audiences: value.audiences, trackIds: value.tracks.map((track) => track.id), expiresAt: value.expiresAt }); setExpiresAt(value.expiresAt ?? ''); } }, [record.data]);
  useEffect(() => { if ((record.error as { response?: { status?: number } } | null)?.response?.status === 403 || (audiencesQuery.error as { response?: { status?: number } } | null)?.response?.status === 403) void refreshPermissions(); }, [record.error, audiencesQuery.error, refreshPermissions]);
  const catalog = audiencesQuery.data;
  const audienceOptions = catalog?.audiences ?? [];
  const toggleAudience = (code: AnnouncementAudience) => setValues((current) => { const selected = current.audiences.includes(code); const audiences = selected ? current.audiences.filter((value) => value !== code) : [...current.audiences, code]; return { ...current, audiences, trackIds: audiences.includes('TRACK_SPECIFIC') ? current.trackIds : [] }; });
  const save = async (action: 'draft' | 'publish' | 'schedule') => {
    setError('');
    if (!isEdit && !canCreate) return;
    if (isEdit && !canUpdate) return;
    if (values.title.trim().length < 3) { setError('Title must be at least 3 characters.'); return; }
    if (!values.body.trim()) { setError('Announcement body is required.'); return; }
    if (!values.audiences.length) { setError('Select at least one audience.'); return; }
    if (values.audiences.includes('TRACK_SPECIFIC') !== (values.trackIds.length > 0)) { setError('Select tracks only when using track-specific targeting.'); return; }
    if (expiresAt && (!Number.isFinite(Date.parse(expiresAt)) || !/[zZ]|[+-]\d\d:\d\d$/.test(expiresAt))) { setError('Enter a valid expiry time in ISO 8601 with timezone offset.'); return; }
    if (action === 'publish' && !(hasPermission('announcement.publish') || hasPermission('announcement.manage') || (!isEdit && hasPermission('announcement.create') && hasPermission('announcement.publish')))) { setError('You do not have permission to publish.'); return; }
    if (action === 'schedule' && !(hasPermission('announcement.schedule') || hasPermission('announcement.manage'))) { setError('You do not have permission to schedule.'); return; }
    if (action === 'schedule' && (!Number.isFinite(Date.parse(scheduleAt)) || !/[zZ]|[+-]\d\d:\d\d$/.test(scheduleAt))) { setError('Enter a valid ISO 8601 time with timezone offset.'); return; }
    setSaving(true);
    try {
      let item: AdminAnnouncementRecord;
      const payload = { ...values, expiresAt: expiresAt || null };
      if (isEdit) item = await adminAnnouncementsApi.update(conferenceEditionId, announcementId!, payload);
      else if (action === 'publish') item = await adminAnnouncementsApi.createAndPublish(conferenceEditionId, payload);
      else if (createdDraftId) item = await adminAnnouncementsApi.update(conferenceEditionId, createdDraftId, payload);
      else {
        item = await adminAnnouncementsApi.create(conferenceEditionId, payload);
        if (action === 'schedule') setCreatedDraftId(item.id);
      }
      if (action === 'schedule') item = await adminAnnouncementsApi.schedule(conferenceEditionId, item.id, scheduleAt);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['admin-announcements', conferenceEditionId] }), queryClient.invalidateQueries({ queryKey: ['admin-announcement', conferenceEditionId, item.id] })]);
      navigation.replace('AdminAnnouncementDetail', { conferenceEditionId, announcementId: item.id });
    } catch (cause) { const message = errorMessage(cause); setError(message); if ((cause as { response?: { status?: number } })?.response?.status === 403) void refreshPermissions(); }
    finally { setSaving(false); }
  };
  const existing = record.data;
  const editable = !isEdit || existing?.status === 'DRAFT';
  const canPublish = hasPermission('announcement.publish') || hasPermission('announcement.manage');
  const canSchedule = hasPermission('announcement.schedule') || hasPermission('announcement.manage');
  return <StaffAccessGuard conferenceEditionId={conferenceEditionId} requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminAnnouncementForm} screenTitle="Announcement form" onGoBack={() => navigation.goBack()}>
    <SafeAreaView style={styles.page} edges={['top', 'left', 'right']}><OfflineBanner /><Header title={isEdit ? 'Edit draft' : 'Create announcement'} onBack={() => navigation.goBack()} />
      {((isEdit && record.isLoading) || (canCreate && audiencesQuery.isLoading)) ? <ActivityIndicator style={styles.spinner} color={colors.primary} /> : record.isError || audiencesQuery.isError ? <View style={styles.content}><Card><Text style={styles.error}>{errorMessage(record.error ?? audiencesQuery.error)}</Text><Button title="Retry" onPress={() => { void record.refetch(); void audiencesQuery.refetch(); }} /></Card></View> : !editable ? <View style={styles.content}><Card><Text style={styles.heading}>This announcement cannot be edited</Text><Text style={styles.muted}>Only draft announcements can be changed.</Text></Card></View> : <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Card><Text style={styles.fieldLabel}>Title</Text><TextInput value={values.title} onChangeText={(title) => setValues((v) => ({ ...v, title }))} maxLength={180} style={styles.input} accessibilityLabel="Announcement title" />
          <Text style={styles.fieldLabel}>Short summary (optional)</Text><TextInput value={values.summary ?? ''} onChangeText={(summary) => setValues((v) => ({ ...v, summary }))} maxLength={300} style={styles.input} accessibilityLabel="Announcement summary" />
          <Text style={styles.fieldLabel}>Body</Text><TextInput value={values.body} onChangeText={(body) => setValues((v) => ({ ...v, body }))} multiline maxLength={20_000} textAlignVertical="top" style={[styles.input, styles.bodyInput]} accessibilityLabel="Announcement body" />
          <Text style={styles.fieldLabel}>Priority</Text><View style={styles.chips}>{(['NORMAL', 'IMPORTANT', 'URGENT'] as const).map((priority) => <TouchableOpacity key={priority} onPress={() => setValues((v) => ({ ...v, priority }))} style={[styles.chip, values.priority === priority && styles.chipActive]}><Text style={values.priority === priority ? styles.chipTextActive : styles.chipText}>{priority}</Text></TouchableOpacity>)}</View>
        </Card>
        <Card><Text style={styles.heading}>Audience</Text><Text style={styles.muted}>Select one or more server-supported groups. Selections are combined.</Text>
          {audienceOptions.map((option) => <TouchableOpacity key={option.code} onPress={() => toggleAudience(option.code)} style={styles.option} accessibilityRole="checkbox" accessibilityState={{ checked: values.audiences.includes(option.code) }}><Text style={styles.optionMark}>{values.audiences.includes(option.code) ? '☑' : '☐'}</Text><Text style={styles.body}>{option.name}</Text></TouchableOpacity>)}
          {values.audiences.includes('TRACK_SPECIFIC') && <View><Text style={styles.fieldLabel}>Tracks</Text>{(catalog?.tracks ?? []).map((track) => <TouchableOpacity key={track.id} onPress={() => setValues((v) => ({ ...v, trackIds: v.trackIds.includes(track.id) ? v.trackIds.filter((id) => id !== track.id) : [...v.trackIds, track.id] }))} style={styles.option} accessibilityRole="checkbox" accessibilityState={{ checked: values.trackIds.includes(track.id) }}><Text style={styles.optionMark}>{values.trackIds.includes(track.id) ? '☑' : '☐'}</Text><Text style={styles.body}>{track.name}</Text></TouchableOpacity>)}</View>}
          {catalog && <Text style={styles.muted}>Conference timezone: {catalog.timezone}</Text>}
        </Card>
        <Card><Text style={styles.heading}>Timing</Text><Text style={styles.muted}>Use ISO 8601 including the conference timezone offset{catalog ? ` (${catalog.timezone})` : ''}.</Text>{!isEdit && <><Text style={styles.fieldLabel}>Schedule publication (optional)</Text><TextInput value={scheduleAt} onChangeText={setScheduleAt} placeholder="2027-01-02T10:00:00+05:30" autoCapitalize="none" style={styles.input} accessibilityLabel="Publication schedule" /></>}<Text style={styles.fieldLabel}>Expiry (optional)</Text><TextInput value={expiresAt} onChangeText={setExpiresAt} placeholder="2027-01-03T18:00:00+05:30" autoCapitalize="none" style={styles.input} accessibilityLabel="Announcement expiry" /></Card>
        <Card><Text style={styles.heading}>Preview</Text><Badge label={values.priority} variant={values.priority === 'URGENT' ? 'error' : 'primary'} /><Text style={styles.heading}>{values.title || 'Announcement title'}</Text>{values.summary ? <Text style={styles.summary}>{values.summary}</Text> : null}<Text style={styles.body}>{values.body || 'Announcement body preview'}</Text><Text style={styles.muted}>Audience: {values.audiences.join(', ') || 'Select an audience'}</Text></Card>
        {error ? <Card><Text style={styles.error} accessibilityRole="alert">{error}</Text></Card> : null}
        <Button title="Save draft" isLoading={saving} disabled={saving} variant="outline" onPress={() => void save('draft')} />
        {!isEdit && canSchedule && scheduleAt.trim() ? <Button title="Save and schedule" isLoading={saving} disabled={saving} variant="secondary" onPress={() => Alert.alert('Schedule announcement?', `Publication is set for ${scheduleAt}.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Schedule', onPress: () => void save('schedule') }])} /> : null}
        {!isEdit && canPublish && <Button title="Publish now" isLoading={saving} disabled={saving} onPress={() => Alert.alert('Publish announcement?', 'This will publish to the selected audience now.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Publish', onPress: () => void save('publish') }])} />}
      </ScrollView>}
    </SafeAreaView>
  </StaffAccessGuard>;
};

const makeStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background }, content: { padding: spacing.md, paddingBottom: spacing.huge, gap: spacing.md },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }, metricCard: { flexGrow: 1, minWidth: '22%', padding: spacing.sm, alignItems: 'center' },
  metricValue: { ...typography.h3, color: colors.textPrimary }, metricLabel: { ...typography.caption, color: colors.textSecondary },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: borderRadius.md, color: colors.textPrimary, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 48, marginTop: spacing.xs },
  bodyInput: { minHeight: 150, textAlignVertical: 'top' }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginVertical: spacing.sm }, chip: { borderRadius: borderRadius.full, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }, chipActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight }, chipText: { ...typography.caption, color: colors.textSecondary }, chipTextActive: { ...typography.caption, color: colors.primaryDark, fontWeight: '700' },
  item: { marginBottom: spacing.sm, gap: spacing.xs }, itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm }, heading: { ...typography.h3, color: colors.textPrimary, flexShrink: 1 }, preview: { ...typography.bodySecondary, color: colors.textPrimary }, body: { ...typography.body, color: colors.textPrimary }, summary: { ...typography.bodySecondary, color: colors.textSecondary, fontWeight: '600' }, muted: { ...typography.caption, color: colors.textSecondary }, fieldLabel: { ...typography.bodySecondary, color: colors.textPrimary, fontWeight: '700', marginTop: spacing.sm },
  pagination: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md }, spinner: { margin: spacing.xl }, error: { ...typography.body, color: colors.error }, option: { flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: spacing.sm }, optionMark: { color: colors.primary, fontSize: 20 },
});
