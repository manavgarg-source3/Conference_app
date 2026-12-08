import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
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
  AppTextInput as TextInput,
  Badge,
  Button,
  Card,
  Header,
  Input,
  StaffAccessGuard,
} from '../../components';
import { adminSpeakersApi } from '../../api/admin-speakers.api';
import { useAuth } from '../../features/auth/AuthContext';
import { useStaffPermissions } from '../../features/auth/PermissionContext';
import {
  extractSpeakerApiError,
  SPEAKER_TYPE_OPTIONS,
} from '../../features/speakers/speaker-ui';
import {
  getSpeakerPasswordStrength,
  isSafeHttpUrl,
  parseExpertiseList,
  validateSpeakerForm,
  type SpeakerFormValues,
} from '../../features/speakers/speaker-validation';
import {
  borderRadius,
  spacing,
  useAppTheme,
  type ThemeColors,
  type ThemeTypography,
} from '../../theme';
import type { RootStackParamList } from '../../types/navigation';
import type { CreatedExternalSpeaker, SpeakerStatus } from '../../types/speakers';

type StaffSpeakerFormRouteProp = RouteProp<RootStackParamList, 'StaffSpeakerForm'>;
type NavProp = NativeStackNavigationProp<RootStackParamList>;

const CREATE_STATUS_OPTIONS: ReadonlyArray<'DRAFT' | 'INVITED' | 'CONFIRMED'> = [
  'INVITED',
  'CONFIRMED',
  'DRAFT',
];

const EDIT_STATUS_OPTIONS: ReadonlyArray<SpeakerStatus> = [
  'DRAFT',
  'INVITED',
  'CONFIRMED',
  'DECLINED',
  'WITHDRAWN',
];

function createEmptyValues(): SpeakerFormValues {
  return {
    name: '',
    email: '',
    phone: '',
    registrationId: '',
    displayName: '',
    bio: '',
    designation: '',
    affiliation: '',
    department: '',
    country: '',
    city: '',
    expertiseInput: '',
    experience: '',
    speakerType: '',
    linkedinUrl: '',
    websiteUrl: '',
    photoUrl: '',
    status: 'INVITED',
    internalNotes: '',
    password: '',
    membershipId: '',
  };
}

const StaffSpeakerFormContent: React.FC<{
  conferenceEditionId: string;
  mode: 'create' | 'edit';
  speakerId?: string;
}> = ({ conferenceEditionId, mode, speakerId }) => {
  const navigation = useNavigation<NavProp>();
  const queryClient = useQueryClient();
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { hasAnyPermission, refreshPermissions } = useStaffPermissions();

  const canCreate = hasAnyPermission(['speaker.create', 'speaker.manage']);
  const canUpdate = hasAnyPermission(['speaker.update', 'speaker.manage']);
  const canManageStatus = hasAnyPermission(['speaker.status.manage', 'speaker.manage']);
  const canManageNotes = canUpdate || canManageStatus;

  const [createSource, setCreateSource] = useState<'external' | 'member'>('external');
  const [values, setValues] = useState<SpeakerFormValues>(createEmptyValues);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [createdResult, setCreatedResult] = useState<CreatedExternalSpeaker | null>(null);
  const initializedRef = useRef<string | null>(null);

  const {
    data: existingSpeaker,
    isLoading: loadingDetail,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['staff-speaker-detail', conferenceEditionId, speakerId],
    queryFn: () => adminSpeakersApi.getSpeakerDetail(conferenceEditionId, speakerId!),
    enabled: Boolean(mode === 'edit' && conferenceEditionId && speakerId && canUpdate),
  });

  const { data: previewIdData } = useQuery({
    queryKey: ['staff-speaker-next-id', conferenceEditionId],
    queryFn: () => adminSpeakersApi.previewNextSpeakerId(conferenceEditionId),
    enabled: Boolean(mode === 'create' && createSource === 'external' && canCreate),
  });

  const {
    data: eligibleMembers = [],
    isLoading: loadingMembers,
  } = useQuery({
    queryKey: ['staff-speaker-eligible-members', conferenceEditionId, memberSearch],
    queryFn: () => adminSpeakersApi.getEligibleMembers(conferenceEditionId, memberSearch),
    enabled: Boolean(mode === 'create' && createSource === 'member' && canCreate),
  });

  useEffect(() => {
    if (
      mode === 'edit' &&
      existingSpeaker &&
      initializedRef.current !== existingSpeaker.id
    ) {
      initializedRef.current = existingSpeaker.id;
      setValues({
        name: existingSpeaker.name ?? '',
        email: existingSpeaker.email ?? '',
        phone: existingSpeaker.phone ?? '',
        registrationId: existingSpeaker.registrationId ?? '',
        displayName: existingSpeaker.displayName ?? '',
        bio: existingSpeaker.bio ?? '',
        designation: existingSpeaker.designation ?? '',
        affiliation: existingSpeaker.affiliation ?? '',
        department: existingSpeaker.department ?? '',
        country: existingSpeaker.country ?? '',
        city: existingSpeaker.city ?? '',
        expertiseInput: (existingSpeaker.expertise ?? []).join(', '),
        experience: existingSpeaker.experience ?? '',
        speakerType: existingSpeaker.speakerType ?? '',
        linkedinUrl: existingSpeaker.linkedinUrl ?? '',
        websiteUrl: existingSpeaker.websiteUrl ?? '',
        photoUrl: existingSpeaker.photoUrl ?? '',
        status: existingSpeaker.status,
        internalNotes: existingSpeaker.internalNotes ?? '',
        password: '',
        membershipId: existingSpeaker.membershipId,
      });
    }
  }, [mode, existingSpeaker]);

  const invalidateSpeakerQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['staff-speakers', conferenceEditionId] }),
      queryClient.invalidateQueries({ queryKey: ['staff-speakers-overview', conferenceEditionId] }),
      ...(speakerId
        ? [
            queryClient.invalidateQueries({
              queryKey: ['staff-speaker-detail', conferenceEditionId, speakerId],
            }),
          ]
        : []),
    ]);
  };

  const inviteExternalMutation = useMutation({
    mutationFn: () => {
      const expertise = parseExpertiseList(values.expertiseInput);
      return adminSpeakersApi.inviteExternal(conferenceEditionId, {
        name: values.name.trim(),
        email: values.email.trim(),
        ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
        ...(values.registrationId.trim()
          ? { registrationId: values.registrationId.trim().toUpperCase() }
          : {}),
        ...(values.displayName.trim() ? { displayName: values.displayName.trim() } : {}),
        ...(values.bio.trim() ? { bio: values.bio.trim() } : {}),
        ...(values.designation.trim() ? { designation: values.designation.trim() } : {}),
        ...(values.affiliation.trim() ? { affiliation: values.affiliation.trim() } : {}),
        ...(values.department.trim() ? { department: values.department.trim() } : {}),
        ...(values.country.trim() ? { country: values.country.trim() } : {}),
        ...(values.city.trim() ? { city: values.city.trim() } : {}),
        ...(expertise.length > 0 ? { expertise } : {}),
        ...(values.experience.trim() ? { experience: values.experience.trim() } : {}),
        ...(values.speakerType.trim() ? { speakerType: values.speakerType.trim() } : {}),
        ...(values.linkedinUrl.trim() ? { linkedinUrl: values.linkedinUrl.trim() } : {}),
        ...(values.websiteUrl.trim() ? { websiteUrl: values.websiteUrl.trim() } : {}),
        ...(values.photoUrl.trim() ? { photoUrl: values.photoUrl.trim() } : {}),
        ...(canManageStatus &&
        (values.status === 'DRAFT' || values.status === 'INVITED' || values.status === 'CONFIRMED')
          ? { status: values.status }
          : {}),
        ...(canManageNotes && values.internalNotes.trim()
          ? { internalNotes: values.internalNotes.trim() }
          : {}),
        ...(values.password ? { password: values.password } : {}),
      });
    },
    onSuccess: async (result) => {
      await invalidateSpeakerQueries();
      setCreatedResult(result);
    },
    onError: (err) => {
      const parsed = extractSpeakerApiError(err, 'Could not add speaker.');
      if (parsed.status === 403) void refreshPermissions();
      setGeneralError(parsed.message);
    },
  });

  const createFromMemberMutation = useMutation({
    mutationFn: () => {
      const expertise = parseExpertiseList(values.expertiseInput);
      return adminSpeakersApi.createFromMember(conferenceEditionId, {
        membershipId: values.membershipId,
        ...(values.displayName.trim() ? { displayName: values.displayName.trim() } : {}),
        ...(values.bio.trim() ? { bio: values.bio.trim() } : {}),
        ...(values.designation.trim() ? { designation: values.designation.trim() } : {}),
        ...(values.affiliation.trim() ? { affiliation: values.affiliation.trim() } : {}),
        ...(values.department.trim() ? { department: values.department.trim() } : {}),
        ...(values.country.trim() ? { country: values.country.trim() } : {}),
        ...(values.city.trim() ? { city: values.city.trim() } : {}),
        ...(expertise.length > 0 ? { expertise } : {}),
        ...(values.experience.trim() ? { experience: values.experience.trim() } : {}),
        ...(values.speakerType.trim() ? { speakerType: values.speakerType.trim() } : {}),
        ...(values.linkedinUrl.trim() ? { linkedinUrl: values.linkedinUrl.trim() } : {}),
        ...(values.websiteUrl.trim() ? { websiteUrl: values.websiteUrl.trim() } : {}),
        ...(values.photoUrl.trim() ? { photoUrl: values.photoUrl.trim() } : {}),
        status:
          canManageStatus &&
          (values.status === 'DRAFT' || values.status === 'INVITED' || values.status === 'CONFIRMED')
            ? values.status
            : 'DRAFT',
        ...(canManageNotes && values.internalNotes.trim()
          ? { internalNotes: values.internalNotes.trim() }
          : {}),
      });
    },
    onSuccess: async (speaker) => {
      await invalidateSpeakerQueries();
      Alert.alert('Speaker Added', `${speaker.displayName || speaker.name} was added as a speaker.`, [
        {
          text: 'View Profile',
          onPress: () =>
            navigation.replace('StaffSpeakerDetail', {
              conferenceEditionId,
              speakerId: speaker.id,
            }),
        },
        {
          text: 'Done',
          onPress: () => navigation.goBack(),
        },
      ]);
    },
    onError: (err) => {
      const parsed = extractSpeakerApiError(err, 'Could not promote conference member to speaker.');
      if (parsed.status === 403) void refreshPermissions();
      setGeneralError(parsed.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      const expertise = parseExpertiseList(values.expertiseInput);
      return adminSpeakersApi.updateProfile(conferenceEditionId, speakerId!, {
        name: values.name.trim(),
        phone: values.phone.trim() || null,
        displayName: values.displayName.trim() || null,
        bio: values.bio.trim() || null,
        designation: values.designation.trim() || null,
        affiliation: values.affiliation.trim() || null,
        department: values.department.trim() || null,
        country: values.country.trim() || null,
        city: values.city.trim() || null,
        expertise,
        experience: values.experience.trim() || null,
        speakerType: values.speakerType.trim() || null,
        linkedinUrl: values.linkedinUrl.trim() || null,
        websiteUrl: values.websiteUrl.trim() || null,
        photoUrl: values.photoUrl.trim() || null,
        status: values.status,
        ...(canManageNotes ? { internalNotes: values.internalNotes.trim() || null } : {}),
      });
    },
    onSuccess: async () => {
      await invalidateSpeakerQueries();
      Alert.alert('Profile Updated', 'Speaker profile saved successfully.');
      navigation.goBack();
    },
    onError: (err) => {
      const parsed = extractSpeakerApiError(err, 'Could not update speaker profile.');
      if (parsed.status === 403) void refreshPermissions();
      setGeneralError(parsed.message);
    },
  });

  const isPending =
    inviteExternalMutation.isPending ||
    createFromMemberMutation.isPending ||
    updateMutation.isPending;

  const setField = <K extends keyof SpeakerFormValues>(
    field: K,
    value: SpeakerFormValues[K]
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

    const validationMode =
      mode === 'edit'
        ? 'edit'
        : createSource === 'member'
          ? 'create-from-member'
          : 'create-external';

    const errors = validateSpeakerForm(values, { mode: validationMode });
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      setGeneralError('Please fix the highlighted validation errors before saving.');
      return;
    }

    setFormErrors({});
    if (validationMode === 'edit') {
      updateMutation.mutate();
    } else if (validationMode === 'create-from-member') {
      createFromMemberMutation.mutate();
    } else {
      inviteExternalMutation.mutate();
    }
  };

  if (mode === 'edit' && loadingDetail) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Speaker" onBack={() => navigation.goBack()} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.helperText}>Loading speaker profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (mode === 'edit' && (detailError || !existingSpeaker)) {
    const parsedErr = extractSpeakerApiError(detailError, 'Failed to load speaker for editing.');
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Edit Speaker" onBack={() => navigation.goBack()} />
        <Card variant="outlined" style={styles.errorCard}>
          <Text style={styles.errorTitle}>Unable to Load Speaker</Text>
          <Text style={styles.helperText}>{parsedErr.message}</Text>
          <Button title="Retry" variant="outline" onPress={() => void refetchDetail()} />
        </Card>
      </SafeAreaView>
    );
  }

  if (createdResult) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <Header title="Speaker Added" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Card variant="elevated" style={styles.successCard} testID="speaker-created-summary">
            <Text style={styles.successTitle}>
              {createdResult.creationMethod === 'PASSWORD_CREATED'
                ? 'Speaker Account Created'
                : createdResult.invitationDeliveryStatus === 'FAILED'
                  ? 'Speaker Registered (Email Failed)'
                  : 'Speaker Invited Successfully'}
            </Text>
            <Text style={styles.helperTextLeft}>
              {createdResult.creationMethod === 'PASSWORD_CREATED'
                ? `${createdResult.name} (${createdResult.email}) can sign in directly with the configured password.`
                : createdResult.invitationDeliveryStatus === 'FAILED'
                  ? `${createdResult.name} was created, but activation email delivery failed. You can resend the invite from their profile.`
                  : `Activation email sent to ${createdResult.email}.`}
            </Text>
            <View style={styles.generatedIdBox}>
              <Text style={styles.generatedIdLabel}>GENERATED SPEAKER ID</Text>
              <Text style={styles.generatedIdValue}>{createdResult.registrationId}</Text>
            </View>
            <View style={styles.summaryActions}>
              <Button
                title="View Speaker Profile"
                variant="primary"
                onPress={() =>
                  navigation.replace('StaffSpeakerDetail', {
                    conferenceEditionId,
                    speakerId: createdResult.speakerId,
                  })
                }
              />
              <Button
                title="Back to Speakers"
                variant="outline"
                onPress={() => navigation.goBack()}
              />
            </View>
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const passwordStrength = getSpeakerPasswordStrength(values.password);
  const validPhotoPreview = isSafeHttpUrl(values.photoUrl.trim(), true);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <Header
        title={mode === 'edit' ? 'Edit Speaker' : 'Add Speaker'}
        subtitle={
          mode === 'edit'
            ? existingSpeaker?.registrationId
            : 'Conference speaker onboarding'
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
            <Card variant="outlined" style={styles.bannerError} testID="speaker-form-error">
              <Text style={styles.bannerErrorText}>{generalError}</Text>
            </Card>
          ) : null}

          {mode === 'create' && (
            <View style={styles.modeTabs}>
              <TouchableOpacity
                onPress={() => setCreateSource('external')}
                style={[styles.modeTab, createSource === 'external' && styles.modeTabActive]}
                testID="speaker-source-external-tab"
              >
                <Text
                  style={[
                    styles.modeTabText,
                    createSource === 'external' && styles.modeTabTextActive,
                  ]}
                >
                  Invite External
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setCreateSource('member')}
                style={[styles.modeTab, createSource === 'member' && styles.modeTabActive]}
                testID="speaker-source-member-tab"
              >
                <Text
                  style={[
                    styles.modeTabText,
                    createSource === 'member' && styles.modeTabTextActive,
                  ]}
                >
                  Existing Member
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {mode === 'create' && createSource === 'member' ? (
            <Card variant="outlined" style={styles.formSection}>
              <Text style={styles.sectionTitle}>Select Eligible Conference Member *</Text>
              <TextInput
                value={memberSearch}
                onChangeText={setMemberSearch}
                placeholder="Filter members by name, email, or Reg ID"
                placeholderTextColor={colors.textMuted}
                style={styles.plainInput}
              />
              {formErrors.membershipId ? (
                <Text style={styles.fieldErrorText}>{formErrors.membershipId}</Text>
              ) : null}
              {loadingMembers ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : eligibleMembers.length === 0 ? (
                <Text style={styles.helperTextLeft}>
                  No eligible members without speaker profiles found.
                </Text>
              ) : (
                <View style={styles.membersList}>
                  {eligibleMembers.slice(0, 12).map((member) => {
                    const selected = values.membershipId === member.membershipId;
                    return (
                      <TouchableOpacity
                        key={member.membershipId}
                        onPress={() => {
                          setField('membershipId', member.membershipId);
                          if (!values.designation && member.designation) {
                            setField('designation', member.designation);
                          }
                          if (!values.affiliation && member.affiliation) {
                            setField('affiliation', member.affiliation);
                          }
                        }}
                        style={[styles.memberOption, selected && styles.memberOptionSelected]}
                        testID={`eligible-member-${member.membershipId}`}
                      >
                        <Text style={styles.memberName}>{member.name}</Text>
                        <Text style={styles.memberMeta}>
                          {member.email} · {member.registrationId}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </Card>
          ) : (
            <Card variant="outlined" style={styles.formSection}>
              <Text style={styles.sectionTitle}>A. Identity & Contact</Text>

              <Input
                label="Full Name *"
                value={values.name}
                onChangeText={(txt) => setField('name', txt)}
                placeholder="e.g. Dr. Elena Rostova"
                error={formErrors.name}
                editable={!isPending}
                testID="speaker-input-name"
              />

              {mode === 'create' ? (
                <Input
                  label="Email Address *"
                  value={values.email}
                  onChangeText={(txt) => setField('email', txt)}
                  placeholder="elena@institution.org"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  error={formErrors.email}
                  editable={!isPending}
                  testID="speaker-input-email"
                />
              ) : (
                <View style={styles.readOnlyField}>
                  <Text style={styles.readOnlyLabel}>Email Address (immutable)</Text>
                  <Text style={styles.readOnlyValue}>{values.email}</Text>
                </View>
              )}

              <Input
                label="Mobile Number"
                value={values.phone}
                onChangeText={(txt) => setField('phone', txt)}
                placeholder="+91 98100 00000"
                keyboardType="phone-pad"
                error={formErrors.phone}
                editable={!isPending}
                testID="speaker-input-phone"
              />

              <Input
                label="City"
                value={values.city}
                onChangeText={(txt) => setField('city', txt)}
                placeholder="e.g. New Delhi"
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

              <Input
                label="Profile Photo URL (HTTPS)"
                value={values.photoUrl}
                onChangeText={(txt) => setField('photoUrl', txt)}
                placeholder="https://example.com/photo.jpg"
                autoCapitalize="none"
                error={formErrors.photoUrl}
                editable={!isPending}
                testID="speaker-input-photo"
              />
              {validPhotoPreview ? (
                <View style={styles.photoPreviewRow}>
                  <Image
                    source={{ uri: values.photoUrl.trim() }}
                    style={styles.photoPreview}
                  />
                  <Text style={styles.helperTextLeft}>HTTPS photo preview loaded</Text>
                </View>
              ) : null}
            </Card>
          )}

          {/* Professional Information */}
          <Card variant="outlined" style={styles.formSection}>
            <Text style={styles.sectionTitle}>B. Professional Profile</Text>

            <Input
              label="Public Display Name"
              value={values.displayName}
              onChangeText={(txt) => setField('displayName', txt)}
              placeholder="Optional programme/badge name"
              error={formErrors.displayName}
              editable={!isPending}
            />

            <Input
              label="Designation / Role"
              value={values.designation}
              onChangeText={(txt) => setField('designation', txt)}
              placeholder="e.g. Chief AI Scientist"
              error={formErrors.designation}
              editable={!isPending}
              testID="speaker-input-designation"
            />

            <Input
              label="Organization / Affiliation"
              value={values.affiliation}
              onChangeText={(txt) => setField('affiliation', txt)}
              placeholder="e.g. IIT Delhi"
              error={formErrors.affiliation}
              editable={!isPending}
              testID="speaker-input-affiliation"
            />

            <Input
              label="Department"
              value={values.department}
              onChangeText={(txt) => setField('department', txt)}
              placeholder="e.g. Computer Science"
              error={formErrors.department}
              editable={!isPending}
            />

            <Text style={styles.fieldLabel}>Speaker Type</Text>
            <View style={styles.wrapChipsRow}>
              <TouchableOpacity
                onPress={() => setField('speakerType', '')}
                style={[styles.chip, !values.speakerType && styles.chipActive]}
              >
                <Text style={[styles.chipText, !values.speakerType && styles.chipTextActive]}>
                  None
                </Text>
              </TouchableOpacity>
              {SPEAKER_TYPE_OPTIONS.map((opt) => {
                const active = values.speakerType === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setField('speakerType', opt.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Input
              label="Areas of Expertise (comma-separated)"
              value={values.expertiseInput}
              onChangeText={(txt) => setField('expertiseInput', txt)}
              placeholder="e.g. AI, Distributed Systems"
              editable={!isPending}
            />

            <Input
              label="Professional Experience"
              value={values.experience}
              onChangeText={(txt) => setField('experience', txt)}
              placeholder="e.g. 15+ years in ML research"
              error={formErrors.experience}
              editable={!isPending}
            />

            <Input
              label="LinkedIn URL"
              value={values.linkedinUrl}
              onChangeText={(txt) => setField('linkedinUrl', txt)}
              placeholder="https://linkedin.com/in/..."
              autoCapitalize="none"
              error={formErrors.linkedinUrl}
              editable={!isPending}
            />

            <Input
              label="Website URL"
              value={values.websiteUrl}
              onChangeText={(txt) => setField('websiteUrl', txt)}
              placeholder="https://..."
              autoCapitalize="none"
              error={formErrors.websiteUrl}
              editable={!isPending}
            />

            <Input
              label="Biography"
              value={values.bio}
              onChangeText={(txt) => setField('bio', txt)}
              placeholder="Speaker biography shown in programme..."
              multiline
              numberOfLines={4}
              style={styles.multilineInput}
              error={formErrors.bio}
              editable={!isPending}
              testID="speaker-input-bio"
            />
          </Card>

          {/* Conference Metadata & Credentials */}
          <Card variant="outlined" style={styles.formSection}>
            <Text style={styles.sectionTitle}>C. Conference Settings</Text>

            {mode === 'create' && createSource === 'external' ? (
              <Input
                label="Custom Speaker ID (Optional)"
                value={values.registrationId}
                onChangeText={(txt) => setField('registrationId', txt)}
                placeholder={
                  previewIdData
                    ? `Auto: ${previewIdData.previewSpeakerId}`
                    : 'Auto-generated on save'
                }
                hint="Leave blank to auto-generate sequentially."
                autoCapitalize="characters"
                error={formErrors.registrationId}
                editable={!isPending}
              />
            ) : null}

            {(mode === 'edit' || canManageStatus) && (
              <>
                <Text style={styles.fieldLabel}>Participation Status</Text>
                <View style={styles.wrapChipsRow}>
                  {(mode === 'edit' ? EDIT_STATUS_OPTIONS : CREATE_STATUS_OPTIONS).map(
                    (statusOpt) => {
                      const active = values.status === statusOpt;
                      return (
                        <TouchableOpacity
                          key={statusOpt}
                          onPress={() => setField('status', statusOpt)}
                          style={[styles.chip, active && styles.chipActive]}
                          testID={`speaker-form-status-${statusOpt}`}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {statusOpt}
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                  )}
                </View>
              </>
            )}

            {canManageNotes && (
              <Input
                label="Internal Admin Notes (Not visible to speaker)"
                value={values.internalNotes}
                onChangeText={(txt) => setField('internalNotes', txt)}
                placeholder="Travel, AV, or coordination notes..."
                multiline
                numberOfLines={3}
                style={styles.multilineInput}
                error={formErrors.internalNotes}
                editable={!isPending}
              />
            )}

            {mode === 'create' && createSource === 'external' && (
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
                        passwordStrength.level === 'strong' || passwordStrength.level === 'good'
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
                    : createSource === 'member'
                      ? 'Add Member as Speaker'
                      : values.password.length > 0
                        ? 'Create Speaker Account'
                        : 'Save & Send Invite'
              }
              variant="primary"
              isLoading={isPending}
              disabled={isPending}
              onPress={handleSubmit}
              testID="speaker-form-submit-btn"
            />
            <Button
              title="Cancel"
              variant="outline"
              disabled={isPending}
              onPress={() => navigation.goBack()}
              testID="speaker-form-cancel-btn"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export const StaffSpeakerFormScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const route = useRoute<StaffSpeakerFormRouteProp>();
  const { conferenceEditionId, mode, speakerId } = route.params;
  const { selectedMembership } = useAuth();

  const requiredPermissions =
    mode === 'edit'
      ? (['speaker.update', 'speaker.manage'] as const)
      : (['speaker.create', 'speaker.manage'] as const);

  return (
    <StaffAccessGuard
      conferenceEditionId={conferenceEditionId}
      requiredPermissions={requiredPermissions}
      screenTitle={mode === 'edit' ? 'Edit Speaker' : 'Add Speaker'}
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
      <StaffSpeakerFormContent
        conferenceEditionId={conferenceEditionId}
        mode={mode}
        speakerId={speakerId}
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
    modeTabs: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSubtle,
      borderRadius: borderRadius.md,
      padding: 4,
      gap: 4,
    },
    modeTab: {
      flex: 1,
      minHeight: 40,
      borderRadius: borderRadius.sm,
      justifyContent: 'center',
      alignItems: 'center',
    },
    modeTabActive: {
      backgroundColor: colors.surface,
    },
    modeTabText: {
      ...typography.bodySecondary,
      color: colors.textSecondary,
      fontWeight: '600',
    },
    modeTabTextActive: {
      color: colors.primary,
      fontWeight: '700',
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
    fieldErrorText: {
      ...typography.caption,
      color: colors.error,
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
    plainInput: {
      minHeight: 46,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      paddingHorizontal: spacing.md,
      color: colors.textPrimary,
      backgroundColor: colors.background,
    },
    multilineInput: {
      minHeight: 92,
      textAlignVertical: 'top',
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
    photoPreviewRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      marginBottom: spacing.sm,
    },
    photoPreview: {
      width: 48,
      height: 48,
      borderRadius: borderRadius.md,
      backgroundColor: colors.surfaceSubtle,
    },
    membersList: {
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    memberOption: {
      padding: spacing.md,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    memberOptionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    memberName: {
      ...typography.bodySecondary,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    memberMeta: {
      ...typography.caption,
      color: colors.textSecondary,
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
