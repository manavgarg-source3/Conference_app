import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Modal,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminNotificationsApi } from '../../api/admin-notifications.api';
import { Header, Card, Badge, Button, Input, KeyboardAwareModalView, StaffAccessGuard } from '../../components';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { STAFF_ROUTE_REQUIRED_PERMISSIONS } from '../../navigation/staff-navigation';
import {
  spacing,
  borderRadius,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type {
  NotificationCategory,
  NotificationTemplateRecord,
} from '../../types/notification';
import type { RootStackParamList } from '../../types/navigation';

const CATEGORIES: NotificationCategory[] = [
  'GENERAL',
  'IMPORTANT_ANNOUNCEMENT',
  'PROGRAMME_SCHEDULE',
  'SESSION_REMINDER',
  'TRANSPORT',
  'EMERGENCY',
];

interface AdminNotificationTemplatesScreenProps {
  navigation: NativeStackNavigationProp<
    RootStackParamList,
    'AdminNotificationTemplates'
  >;
  route: RouteProp<RootStackParamList, 'AdminNotificationTemplates'>;
}

export const AdminNotificationTemplatesScreen: React.FC<
  AdminNotificationTemplatesScreenProps
> = ({ navigation, route }) => {
  const { conferenceEditionId } = route.params;
  const { selectedMembership } = useAuth();

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={STAFF_ROUTE_REQUIRED_PERMISSIONS.AdminNotificationTemplates}
      screenTitle="Notification Templates"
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
      <AdminNotificationTemplatesContent navigation={navigation} route={route} />
    </StaffAccessGuard>
  );
};

const AdminNotificationTemplatesContent: React.FC<
  AdminNotificationTemplatesScreenProps
> = ({ navigation, route }) => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
  const { conferenceEditionId } = route.params;
  const queryClient = useQueryClient();
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canManage = hasPermission('notification.campaign.manage');
  const canRead = hasPermission('notification.campaign.read') || canManage;
  const canManageTemplates =
    hasPermission('notification.template.manage') || canManage;

  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<NotificationTemplateRecord | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('GENERAL');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const mutatingRef = useRef(false);
  const editionRef = useRef(conferenceEditionId);

  useEffect(() => {
    editionRef.current = conferenceEditionId;
    mutatingRef.current = false;
    setModalVisible(false);
    setEditing(null);
    setFormError(null);
    setIsMutating(false);
  }, [conferenceEditionId]);

  const templatesQuery = useQuery({
    queryKey: ['admin', 'notifications', conferenceEditionId, 'templates'],
    queryFn: () => adminNotificationsApi.listTemplates(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && canRead),
  });

  useEffect(() => {
    const status = (templatesQuery.error as { response?: { status?: number } } | null)
      ?.response?.status;
    if (status === 403) void refreshPermissions();
  }, [templatesQuery.error, refreshPermissions]);

  const openModal = (tpl: NotificationTemplateRecord | null) => {
    setEditing(tpl);
    setName(tpl?.name || '');
    setDescription(tpl?.description || '');
    setCategory(tpl?.category || 'GENERAL');
    setTitle(tpl?.title || '');
    setBody(tpl?.body || '');
    setFormError(null);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!canManageTemplates || mutatingRef.current) return;
    if (name.trim().length < 2) {
      setFormError('Template name must be at least 2 characters.');
      return;
    }
    if (!title.trim() || !body.trim()) {
      setFormError('Title and body are required.');
      return;
    }

    const reqEdition = conferenceEditionId;
    mutatingRef.current = true;
    setIsMutating(true);
    setFormError(null);

    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        category,
        title: title.trim(),
        body: body.trim(),
      };
      if (editing) {
        await adminNotificationsApi.updateTemplate(reqEdition, editing.id, payload);
      } else {
        await adminNotificationsApi.createTemplate(reqEdition, payload);
      }
      if (editionRef.current !== reqEdition) return;
      setModalVisible(false);
      await queryClient.invalidateQueries({
        queryKey: ['admin', 'notifications', reqEdition, 'templates'],
      });
    } catch (err: any) {
      if (err?.response?.status === 403) void refreshPermissions();
      setFormError(
        err?.response?.data?.message || err?.message || 'Unable to save template.',
      );
    } finally {
      mutatingRef.current = false;
      setIsMutating(false);
    }
  };

  const handleDelete = (tpl: NotificationTemplateRecord) => {
    if (!canManageTemplates || mutatingRef.current) return;
    Alert.alert('Delete template?', `Delete "${tpl.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            mutatingRef.current = true;
            setIsMutating(true);
            try {
              await adminNotificationsApi.deleteTemplate(conferenceEditionId, tpl.id);
              await queryClient.invalidateQueries({
                queryKey: ['admin', 'notifications', conferenceEditionId, 'templates'],
              });
            } catch (err: any) {
              Alert.alert(
                'Delete failed',
                err?.response?.data?.message || err?.message || 'Unable to delete template.',
              );
            } finally {
              mutatingRef.current = false;
              setIsMutating(false);
            }
          })();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title="Notification Templates"
        subtitle="Reusable conference templates"
        onBack={() => navigation.goBack()}
        rightAction={
          canManageTemplates
            ? { label: '+ New', onPress: () => openModal(null) }
            : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={templatesQuery.isRefetching}
            onRefresh={() => {
              void templatesQuery.refetch();
            }}
            tintColor={colors.primary}
          />
        }
      >
        {templatesQuery.isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.mutedText}>Loading notification templates...</Text>
          </View>
        ) : (templatesQuery.data ?? []).length === 0 ? (
          <Card style={styles.card}>
            <Text style={styles.sectionTitle}>No Templates Available</Text>
            <Text style={styles.mutedText}>
              Create a template to standardize recurring updates.
            </Text>
          </Card>
        ) : (
          (templatesQuery.data ?? []).map((tpl) => {
            const isEditionTemplate = Boolean(tpl.conferenceEditionId);
            return (
              <Card key={tpl.id} style={styles.card}>
                <View style={styles.topRow}>
                  <Text style={styles.sectionTitle}>{tpl.name}</Text>
                  <Badge
                    label={isEditionTemplate ? 'Edition' : 'Global'}
                    variant={isEditionTemplate ? 'primary' : 'neutral'}
                  />
                </View>
                <Badge label={tpl.category} variant="neutral" />
                <Text style={styles.titleText}>{tpl.title}</Text>
                <Text style={styles.bodyText} numberOfLines={3}>
                  {tpl.body}
                </Text>
                {canManageTemplates && isEditionTemplate && (
                  <View style={styles.actionsRow}>
                    <Button
                      title="Edit"
                      variant="outline"
                      disabled={isMutating}
                      onPress={() => openModal(tpl)}
                      style={styles.halfBtn}
                    />
                    <Button
                      title="Delete"
                      variant="outline"
                      disabled={isMutating}
                      onPress={() => handleDelete(tpl)}
                      style={styles.halfBtn}
                    />
                  </View>
                )}
              </Card>
            );
          })
        )}
      </ScrollView>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isMutating) setModalVisible(false);
        }}
      >
        <KeyboardAwareModalView style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.sectionTitle}>
              {editing ? 'Edit Template' : 'New Template'}
            </Text>
            <Input value={name} onChangeText={setName} placeholder="Template name" />
            <Input
              value={description}
              onChangeText={setDescription}
              placeholder="Optional description"
            />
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
            <Input
              value={title}
              onChangeText={setTitle}
              placeholder="Default title (supports {{conferenceName}})"
            />
            <TextInput
              value={body}
              onChangeText={setBody}
              placeholder="Default body (supports {{participantName}})"
              placeholderTextColor={colors.textMuted}
              multiline
              style={styles.bodyInput}
            />
            {Boolean(formError) && <Text style={styles.errorText}>{formError}</Text>}
            <View style={styles.actionsRow}>
              <Button
                title="Cancel"
                variant="outline"
                disabled={isMutating}
                onPress={() => setModalVisible(false)}
                style={styles.halfBtn}
              />
              <Button
                title={isMutating ? 'Saving...' : 'Save'}
                variant="primary"
                disabled={isMutating}
                onPress={() => {
                  void handleSave();
                }}
                style={styles.halfBtn}
              />
            </View>
          </Card>
        </KeyboardAwareModalView>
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
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.huge,
      gap: spacing.sm,
    },
    card: {
      padding: spacing.md,
      borderRadius: borderRadius.lg,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#eef2f6',
      gap: spacing.xs,
    },
    topRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.xs,
    },
    sectionTitle: {
      ...typography.h3,
      fontSize: 15,
      color: colors.textPrimary,
      flex: 1,
    },
    titleText: {
      ...typography.body,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    bodyText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    actionsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    halfBtn: {
      flex: 1,
    },
    centerBox: {
      alignItems: 'center',
      paddingVertical: spacing.xl,
      gap: spacing.sm,
    },
    mutedText: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    errorText: {
      ...typography.caption,
      color: colors.error,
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
      gap: spacing.xs,
    },
    chipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.sm,
      paddingVertical: 5,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    chipText: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: '#ffffff',
    },
    bodyInput: {
      minHeight: 88,
      borderWidth: 1,
      borderColor: isDark ? colors.border : '#cbd5e1',
      borderRadius: borderRadius.md,
      padding: spacing.sm,
      color: colors.textPrimary,
      backgroundColor: colors.background,
      textAlignVertical: 'top',
    },
  });
