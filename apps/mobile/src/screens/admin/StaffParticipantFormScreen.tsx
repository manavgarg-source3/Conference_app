import React, { useEffect, useRef, useState } from 'react';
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
  Badge,
  Button,
  Card,
  Header,
  Input,
  StaffAccessGuard,
} from '../../components';
import { adminParticipantsApi } from '../../api/admin-participants.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import { extractParticipantApiError } from '../../features/participants/participant-ui';
import {
  getParticipantPasswordStrength,
  validateParticipantForm,
  type ParticipantFormValues,
} from '../../features/participants/participant-validation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type {
  CreatedParticipant,
  MembershipStatus,
  ParticipantPassType,
} from '../../types/participants';

type StaffParticipantFormRouteProp = RouteProp<
  RootStackParamList,
  'StaffParticipantForm'
>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const EDIT_STATUS_OPTIONS: ReadonlyArray<MembershipStatus> = [
  'PENDING',
  'ACTIVE',
  'SUSPENDED',
  'CANCELLED',
];

const REGISTRATION_TYPE_OPTIONS = [
  'PARTICIPANT',
  'DELEGATE',
  'VIP',
  'SPONSOR',
  'STUDENT',
] as const;

const PASS_TYPE_OPTIONS: ReadonlyArray<{ value: ParticipantPassType; label: string }> = [
  { value: 'BOTH', label: 'Conference + Workshop' },
  { value: 'CONFERENCE_ONLY', label: 'Conference Only' },
  { value: 'WORKSHOP_ONLY', label: 'Workshop Only' },
];

function createEmptyValues(): ParticipantFormValues {
  return {
    name: '',
    email: '',
    phone: '',
    gender: '',
    city: '',
    country: '',
    registrationId: '',
    categoryId: '',
    participantCategory: '',
    passType: 'BOTH',
    registrationType: 'PARTICIPANT',
    membershipStatus: 'ACTIVE',
    affiliation: '',
    designation: '',
    department: '',
    password: '',
  };
}

const StaffParticipantFormContent: React.FC<{
  conferenceEditionId: string;
  mode: 'create' | 'edit';
  membershipId?: string;
}> = ({ conferenceEditionId, mode, membershipId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { hasPermission, refreshPermissions } = useStaffPermissions();

  const canCreate = hasPermission('participant.create');
  const canUpdate = hasPermission('participant.update');

  const [values, setValues] = useState<ParticipantFormValues>(createEmptyValues);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [createdResult, setCreatedResult] = useState<CreatedParticipant | null>(
    null
  );
  const initializedRef = useRef<string | null>(null);

  const {
    data: existingParticipant,
    isLoading: loadingDetail,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['staff-participant-detail', conferenceEditionId, membershipId],
    queryFn: () =>
      adminParticipantsApi.getParticipantDetail(conferenceEditionId, membershipId!),
    enabled: Boolean(
      mode === 'edit' && conferenceEditionId && membershipId && canUpdate
    ),
  });

  const { data: previewIdData } = useQuery({
    queryKey: ['staff-participant-next-id', conferenceEditionId],
    queryFn: () =>
      adminParticipantsApi.previewNextRegistrationId(conferenceEditionId),
    enabled: Boolean(mode === 'create' && conferenceEditionId && canCreate),
  });

  const {
    data: categories = [],
    isLoading: loadingCategories,
  } = useQuery({
    queryKey: ['staff-participant-categories', conferenceEditionId],
    queryFn: () =>
      adminParticipantsApi.listCategories(conferenceEditionId, {
        includeInactive: false,
      }),
    enabled: Boolean(conferenceEditionId && (canCreate || canUpdate)),
  });

  useEffect(() => {
    if (
      mode === 'edit' &&
      existingParticipant &&
      initializedRef.current !== existingParticipant.membershipId
    ) {
      initializedRef.current = existingParticipant.membershipId;
      setValues({
        name: existingParticipant.name ?? '',
        email: existingParticipant.email ?? '',
        phone: existingParticipant.phone ?? '',
        gender: existingParticipant.gender ?? '',
        city: existingParticipant.city ?? '',
        country: existingParticipant.country ?? '',
        registrationId: existingParticipant.registrationId ?? '',
        categoryId: existingParticipant.categoryId ?? '',
        participantCategory: existingParticipant.participantCategory ?? '',
        passType: existingParticipant.passType ?? 'BOTH',
        registrationType: existingParticipant.registrationType || 'PARTICIPANT',
        membershipStatus: existingParticipant.membershipStatus,
        affiliation: existingParticipant.affiliation ?? '',
        designation: existingParticipant.designation ?? '',
        department: existingParticipant.department ?? '',
        password: '',
      });
    }
  }, [mode, existingParticipant]);

  const invalidateParticipantQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ['staff-participants', conferenceEditionId],
      }),
      ...(membershipId
        ? [
            queryClient.invalidateQueries({
              queryKey: [
                'staff-participant-detail',
                conferenceEditionId,
                membershipId,
              ],
            }),
          ]
        : []),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: () =>
      adminParticipantsApi.createParticipant(conferenceEditionId, {
        name: values.name.trim(),
        email: values.email.trim(),
        ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
        ...(values.gender.trim() ? { gender: values.gender.trim() } : {}),
        ...(values.city.trim() ? { city: values.city.trim() } : {}),
        ...(values.country.trim() ? { country: values.country.trim() } : {}),
        ...(values.registrationId.trim()
          ? { registrationId: values.registrationId.trim().toUpperCase() }
          : {}),
        ...(values.categoryId.trim()
          ? { categoryId: values.categoryId.trim() }
          : {}),
        ...(values.participantCategory.trim()
          ? { participantCategory: values.participantCategory.trim() }
          : {}),
        passType: values.passType,
        ...(values.registrationType.trim()
          ? { registrationType: values.registrationType.trim() }
          : {}),
        ...(values.affiliation.trim()
          ? { affiliation: values.affiliation.trim() }
          : {}),
        ...(values.designation.trim()
          ? { designation: values.designation.trim() }
          : {}),
        ...(values.department.trim()
          ? { department: values.department.trim() }
          : {}),
        ...(values.password ? { password: values.password } : {}),
      }),
    onSuccess: async (result) => {
      await invalidateParticipantQueries();
      setCreatedResult(result);
    },
    onError: (err) => {
      const parsed = extractParticipantApiError(
        err,
        'Could not create participant.'
      );
      if (parsed.status === 403) void refreshPermissions();
      setGeneralError(parsed.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      adminParticipantsApi.updateProfile(conferenceEditionId, membershipId!, {
        name: values.name.trim(),
        phone: values.phone.trim() || null,
        gender: values.gender.trim() || null,
        city: values.city.trim() || null,
        country: values.country.trim() || null,
        affiliation: values.affiliation.trim() || null,
        designation: values.designation.trim() || null,
        department: values.department.trim() || null,
        categoryId: values.categoryId.trim() || null,
        ...(values.participantCategory.trim()
          ? { participantCategory: values.participantCategory.trim() }
          : {}),
        passType: values.passType,
        registrationType: values.registrationType.trim() || 'PARTICIPANT',
        membershipStatus: values.membershipStatus,
      }),
    onSuccess: async () => {
      await invalidateParticipantQueries();
      Alert.alert(
        'Participant Updated',
        'Participant profile updated successfully.'
      );
      navigation.goBack();
    },
    onError: (err) => {
      const parsed = extractParticipantApiError(
        err,
        'Could not update participant profile.'
      );
      if (parsed.status === 403) void refreshPermissions();
      setGeneralError(parsed.message);
    },
  });

  const isPending = createMutation.isPending || updateMutation.isPending;

  const setField = <K extends keyof ParticipantFormValues>(
    field: K,
    value: ParticipantFormValues[K]
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (generalError) setGeneralError(null);
  };

  const handleSubmit = () => {
    if (isPending) return;
    setGeneralError(null);

    const errors = validateParticipantForm(values, { mode });
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setGeneralError(
        'Please fix the highlighted validation errors before saving.'
      );
      return;
    }

    setFormErrors({});
    if (mode === 'edit') {
      updateMutation.mutate();
    } else {
      createMutation.mutate();
    }
  };

  if (mode === 'edit' && loadingDetail) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Participant" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading participant profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (mode === 'edit' && (detailError || !existingParticipant)) {
    const parsedErr = extractParticipantApiError(
      detailError,
      'Failed to load participant for editing.'
    );
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Participant" onBack={() => navigation.goBack()} />
        <Card variant="outlined" style={styles.errorCard}>
          <Text style={styles.errorTitle}>Unable to Load Participant</Text>
          <Text style={styles.helperText}>{parsedErr.message}</Text>
          <Button
            title="Retry"
            variant="outline"
            onPress={() => void refetchDetail()}
          />
        </Card>
      </SafeAreaView>
    );
  }

  if (createdResult) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Participant Created" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Card
            variant="elevated"
            style={styles.successCard}
            testID="participant-created-summary"
          >
            <Text style={styles.successTitle}>
              {createdResult.creationMethod === 'PASSWORD_CREATED'
                ? 'Participant Account Created'
                : createdResult.invitationDeliveryStatus === 'FAILED'
                  ? 'Participant Registered (Email Failed)'
                  : 'Participant Invited Successfully'}
            </Text>
            <Text style={styles.helperTextLeft}>
              {createdResult.creationMethod === 'PASSWORD_CREATED'
                ? `${createdResult.name} (${createdResult.email}) can sign in directly with their configured password.`
                : createdResult.invitationDeliveryStatus === 'FAILED'
                  ? `${createdResult.name} was added, but activation email delivery failed. You can resend the invite from their profile.`
                  : `Activation email sent to ${createdResult.email}.`}
            </Text>
            <View style={styles.generatedIdBox}>
              <Text style={styles.generatedIdLabel}>GENERATED REGISTRATION ID</Text>
              <Text style={styles.generatedIdValue}>
                {createdResult.registrationId}
              </Text>
            </View>
            <View style={styles.summaryActions}>
              <Button
                title="View Participant Profile"
                variant="primary"
                onPress={() =>
                  navigation.replace('StaffParticipantDetail', {
                    conferenceEditionId,
                    membershipId: createdResult.membershipId,
                  })
                }
              />
              <Button
                title="Back to Participants"
                variant="outline"
                onPress={() => navigation.goBack()}
              />
            </View>
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const passwordStrength = getParticipantPasswordStrength(values.password);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={mode === 'edit' ? 'Edit Participant' : 'Add Participant'}
        subtitle={
          mode === 'edit'
            ? existingParticipant?.registrationId
            : 'Register or invite attendee'
        }
        onBack={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {generalError ? (
            <Card
              variant="outlined"
              style={styles.bannerError}
              testID="participant-form-error"
            >
              <Text style={styles.bannerErrorText}>{generalError}</Text>
            </Card>
          ) : null}

          {/* A. Identity & Contact */}
          <Card variant="outlined" style={styles.formSection}>
            <Text style={styles.sectionTitle}>A. Identity & Contact</Text>

            <Input
              label="Full Name *"
              value={values.name}
              onChangeText={(txt) => setField('name', txt)}
              placeholder="e.g. Dr. Aditi Rao"
              error={formErrors.name}
              editable={!isPending}
              testID="participant-input-name"
            />

            {mode === 'create' ? (
              <Input
                label="Email Address *"
                value={values.email}
                onChangeText={(txt) => setField('email', txt)}
                placeholder="aditi@institution.edu"
                keyboardType="email-address"
                autoCapitalize="none"
                error={formErrors.email}
                editable={!isPending}
                testID="participant-input-email"
              />
            ) : (
              <View style={styles.readOnlyField}>
                <Text style={styles.readOnlyLabel}>Email Address (immutable)</Text>
                <Text style={styles.readOnlyValue}>{values.email}</Text>
              </View>
            )}

            <Input
              label="Phone Number"
              value={values.phone}
              onChangeText={(txt) => setField('phone', txt)}
              placeholder="+91 98100 00000"
              keyboardType="phone-pad"
              error={formErrors.phone}
              editable={!isPending}
              testID="participant-input-phone"
            />

            <Input
              label="Gender"
              value={values.gender}
              onChangeText={(txt) => setField('gender', txt)}
              placeholder="Optional"
              error={formErrors.gender}
              editable={!isPending}
            />

            <Input
              label="City"
              value={values.city}
              onChangeText={(txt) => setField('city', txt)}
              placeholder="e.g. Bengaluru"
              error={formErrors.city}
              editable={!isPending}
            />

            <Input
              label="Country"
              value={values.country}
              onChangeText={(txt) => setField('country', txt)}
              placeholder="e.g. India"
              error={formErrors.country}
              editable={!isPending}
            />
          </Card>

          {/* B. Organization */}
          <Card variant="outlined" style={styles.formSection}>
            <Text style={styles.sectionTitle}>B. Organization & Role</Text>

            <Input
              label="Affiliation / Organization"
              value={values.affiliation}
              onChangeText={(txt) => setField('affiliation', txt)}
              placeholder="e.g. IISc Bangalore"
              error={formErrors.affiliation}
              editable={!isPending}
              testID="participant-input-affiliation"
            />

            <Input
              label="Designation / Title"
              value={values.designation}
              onChangeText={(txt) => setField('designation', txt)}
              placeholder="e.g. Professor"
              error={formErrors.designation}
              editable={!isPending}
              testID="participant-input-designation"
            />

            <Input
              label="Department"
              value={values.department}
              onChangeText={(txt) => setField('department', txt)}
              placeholder="e.g. Computer Science"
              error={formErrors.department}
              editable={!isPending}
            />
          </Card>

          {/* C. Registration & Category */}
          <Card variant="outlined" style={styles.formSection}>
            <Text style={styles.sectionTitle}>C. Registration & Category</Text>

            {mode === 'create' ? (
              <Input
                label="Custom Registration ID (Optional)"
                value={values.registrationId}
                onChangeText={(txt) => setField('registrationId', txt)}
                placeholder={
                  previewIdData
                    ? `Auto: ${previewIdData.previewRegistrationId}`
                    : 'Auto-generated on save'
                }
                hint="Leave blank to generate sequentially on save."
                autoCapitalize="characters"
                error={formErrors.registrationId}
                editable={!isPending}
              />
            ) : null}

            <Text style={styles.fieldLabel}>Participant Category *</Text>
            {loadingCategories ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : categories.length > 0 ? (
              <View style={styles.wrapChipsRow}>
                {categories.map((cat) => {
                  const active =
                    values.categoryId === cat.id ||
                    (!values.categoryId && values.participantCategory === cat.name);
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => {
                        setValues((prev) => ({
                          ...prev,
                          categoryId: cat.id,
                          participantCategory: cat.name,
                        }));
                        if (formErrors.category) {
                          setFormErrors((prev) => ({ ...prev, category: '' }));
                        }
                      }}
                      style={[styles.chip, active && styles.chipActive]}
                      testID={`participant-category-option-${cat.id}`}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}

            <Input
              label={
                categories.length > 0
                  ? 'Or Enter Category Name'
                  : 'Participant Category Name *'
              }
              value={values.participantCategory}
              onChangeText={(txt) => {
                setValues((prev) => ({
                  ...prev,
                  categoryId: '',
                  participantCategory: txt,
                }));
                if (formErrors.category) {
                  setFormErrors((prev) => ({ ...prev, category: '' }));
                }
              }}
              placeholder="e.g. Delegate"
              error={formErrors.category}
              editable={!isPending}
              testID="participant-input-category"
            />

            <Text style={styles.fieldLabel}>Pass / Access Type *</Text>
            <View style={styles.wrapChipsRow}>
              {PASS_TYPE_OPTIONS.map((opt) => {
                const active = values.passType === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setField('passType', opt.value)}
                    style={[styles.chip, active && styles.chipActive]}
                    testID={`participant-pass-type-${opt.value}`}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Registration Type</Text>
            <View style={styles.wrapChipsRow}>
              {REGISTRATION_TYPE_OPTIONS.map((regType) => {
                const active = values.registrationType === regType;
                return (
                  <TouchableOpacity
                    key={regType}
                    onPress={() => setField('registrationType', regType)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {regType}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {mode === 'edit' && (
              <>
                <Text style={styles.fieldLabel}>Membership Status</Text>
                <View style={styles.wrapChipsRow}>
                  {EDIT_STATUS_OPTIONS.map((statusOpt) => {
                    const active = values.membershipStatus === statusOpt;
                    return (
                      <TouchableOpacity
                        key={statusOpt}
                        onPress={() => setField('membershipStatus', statusOpt)}
                        style={[styles.chip, active && styles.chipActive]}
                        testID={`participant-edit-status-${statusOpt}`}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {statusOpt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            {mode === 'create' && (
              <View style={styles.passwordSection}>
                <Input
                  label="Account Password (Optional)"
                  value={values.password}
                  onChangeText={(txt) => setField('password', txt)}
                  placeholder="Leave blank to send invitation email instead"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  error={formErrors.password}
                  editable={!isPending}
                />
                <View style={styles.passwordMetaRow}>
                  <TouchableOpacity onPress={() => setShowPassword((prev) => !prev)}>
                    <Text style={styles.togglePasswordText}>
                      {showPassword ? 'Hide Password' : 'Show Password'}
                    </Text>
                  </TouchableOpacity>
                  {passwordStrength.level !== 'none' && (
                    <Badge
                      label={`Strength: ${passwordStrength.label}`}
                      variant={
                        passwordStrength.level === 'strong' ||
                        passwordStrength.level === 'good'
                          ? 'success'
                          : passwordStrength.level === 'fair'
                            ? 'warning'
                            : 'error'
                      }
                    />
                  )}
                </View>
              </View>
            )}
          </Card>

          {/* Footer Submit & Cancel */}
          <View style={styles.footerButtons}>
            <Button
              title={
                isPending
                  ? 'Saving...'
                  : mode === 'edit'
                    ? 'Save Changes'
                    : values.password.length > 0
                      ? 'Create Participant Account'
                      : 'Create & Send Invitation'
              }
              variant="primary"
              isLoading={isPending}
              disabled={isPending}
              onPress={handleSubmit}
              testID="participant-form-submit-btn"
            />
            <Button
              title="Cancel"
              variant="outline"
              disabled={isPending}
              onPress={() => navigation.goBack()}
              testID="participant-form-cancel-btn"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export const StaffParticipantFormScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffParticipantFormRouteProp>();
  const { conferenceEditionId, mode, membershipId } = route.params;
  const { selectedMembership } = useAuth();

  const requiredPermissions =
    mode === 'edit' ? (['participant.update'] as const) : (['participant.create'] as const);

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={requiredPermissions}
      screenTitle={mode === 'edit' ? 'Edit Participant' : 'Add Participant'}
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
      <StaffParticipantFormContent
        conferenceEditionId={conferenceEditionId}
        mode={mode}
        membershipId={membershipId}
      />
    </StaffAccessGuard>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flex1: {
      flex: 1,
    },
    scrollContent: {
      padding: spacing.lg,
      gap: spacing.md,
      paddingBottom: spacing.huge,
    },
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.xl,
    },
    helperText: {
      ...typography.body,
      color: colors.textSecondary,
      marginTop: spacing.xs,
      textAlign: 'center',
    },
    helperTextLeft: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
    },
    errorCard: {
      margin: spacing.lg,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    errorTitle: {
      ...typography.h3,
      color: colors.error,
    },
    bannerError: {
      padding: spacing.md,
      backgroundColor: colors.errorLight,
      borderColor: colors.error,
    },
    bannerErrorText: {
      ...typography.bodySecondary,
      color: colors.errorText,
      fontWeight: '600',
    },
    formSection: {
      padding: spacing.lg,
      gap: spacing.sm,
    },
    sectionTitle: {
      ...typography.h3,
      color: colors.textPrimary,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingBottom: spacing.xs,
      marginBottom: spacing.xs,
    },
    fieldLabel: {
      ...typography.bodySecondary,
      fontWeight: '600',
      color: colors.textPrimary,
      marginTop: spacing.xs,
    },
    readOnlyField: {
      marginBottom: spacing.md,
      padding: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
    },
    readOnlyLabel: {
      ...typography.caption,
      color: colors.textSecondary,
    },
    readOnlyValue: {
      ...typography.body,
      color: colors.textPrimary,
      fontWeight: '600',
      marginTop: 2,
    },
    wrapChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.sm,
    },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: borderRadius.full,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      minHeight: 34,
      justifyContent: 'center',
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    chipText: {
      ...typography.caption,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    chipTextActive: {
      color: colors.primary,
    },
    passwordSection: {
      marginTop: spacing.xs,
    },
    passwordMetaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: -spacing.xs,
    },
    togglePasswordText: {
      ...typography.caption,
      color: colors.primary,
      fontWeight: '700',
    },
    footerButtons: {
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    successCard: {
      padding: spacing.xl,
      gap: spacing.md,
    },
    successTitle: {
      ...typography.h2,
      color: colors.successText,
    },
    generatedIdBox: {
      padding: spacing.md,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 4,
    },
    generatedIdLabel: {
      ...typography.caption,
      fontWeight: '700',
      color: colors.textSecondary,
    },
    generatedIdValue: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    summaryActions: {
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
  });
