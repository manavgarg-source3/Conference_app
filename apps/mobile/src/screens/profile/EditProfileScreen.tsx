import { AppText as Text } from '../../components/AppText';
import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { Header, Card, Input, Button, Badge } from '../../components';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useProfile } from '../../features/profile/hooks/useProfile';
import type { RootStackParamList } from '../../types/navigation';

interface EditProfileScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'EditProfile'>;
  route: RouteProp<RootStackParamList, 'EditProfile'>;
}

export const EditProfileScreen: React.FC<EditProfileScreenProps> = ({ navigation, route }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const editionId = route.params?.conferenceEditionId;
  const { profile, updateProfile, isUpdating, saveDraft, getDraft, clearDraft } = useProfile(editionId);

  const user = profile?.user;
  const activeMembership = profile?.activeMembership || (profile?.memberships ? profile.memberships[0] : null);
  const partProfile = activeMembership?.participantProfile;

  // Form State
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [affiliation, setAffiliation] = useState(partProfile?.affiliation || '');
  const [designation, setDesignation] = useState(partProfile?.designation || '');
  const [department, setDepartment] = useState(partProfile?.department || '');
  const [country, setCountry] = useState(partProfile?.country || '');
  const [city, setCity] = useState(partProfile?.additionalProfileData?.city || '');
  const [bio, setBio] = useState(partProfile?.additionalProfileData?.bio || '');

  // Validation State
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);

  // Restore draft if exists
  useEffect(() => {
    getDraft().then((draft) => {
      if (draft) {
        if (draft.name) setName(draft.name);
        if (draft.phone) setPhone(draft.phone);
        if (draft.affiliation) setAffiliation(draft.affiliation);
        if (draft.designation) setDesignation(draft.designation);
        if (draft.department) setDepartment(draft.department);
        if (draft.country) setCountry(draft.country);
        if (draft.city) setCity(draft.city);
        if (draft.bio) setBio(draft.bio);
        setIsDirty(true);
      }
    });
  }, [getDraft]);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};

    if (!name.trim()) {
      errs.name = 'Full name is required';
    } else if (name.trim().length > 200) {
      errs.name = 'Full name cannot exceed 200 characters';
    }

    if (phone.trim() && !/^\+?[0-9][0-9\s().-]*$/.test(phone.trim())) {
      errs.phone = 'Please enter a valid phone number';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;

    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        conferenceEditionId: activeMembership?.conferenceEditionId,
        affiliation: affiliation.trim() || null,
        designation: designation.trim() || null,
        department: department.trim() || null,
        country: country.trim() || null,
        city: city.trim() || null,
        bio: bio.trim() || null,
      });

      await clearDraft();
      setIsDirty(false);
      Alert.alert('Success', 'Your profile information has been saved successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to update profile';
      Alert.alert('Update Failed', msg);
    }
  };

  const handleBack = () => {
    if (isDirty) {
      Alert.alert(
        'Unsaved Changes',
        'You have unsaved edits. Do you want to save them as a draft or discard?',
        [
          {
            text: 'Discard',
            style: 'destructive',
            onPress: () => {
              clearDraft();
              navigation.goBack();
            },
          },
          {
            text: 'Save Draft',
            onPress: async () => {
              await saveDraft({
                name,
                phone,
                affiliation,
                designation,
                department,
                country,
                city,
                bio,
              });
              navigation.goBack();
            },
          },
          { text: 'Keep Editing', style: 'cancel' },
        ]
      );
    } else {
      navigation.goBack();
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Edit Profile"
        subtitle="Manage personal & conference details"
        onBack={handleBack}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {/* Read-Only Admin Controlled Section */}
          <Card style={styles.adminCard} testID="readonly-admin-card">
            <View style={styles.adminHeader}>
              <Text style={styles.adminTitle}>Registration Credentials</Text>
              <Badge label="Registration Managed" variant="neutral" />
            </View>
            <Text style={styles.adminNote}>
              Registration ID, verified email, and assigned conference roles are issued by conference
              organizers and cannot be changed here.
            </Text>

            <View style={styles.adminGrid}>
              <View style={styles.adminItem}>
                <Text style={styles.adminLabel}>Registration ID</Text>
                <Text style={styles.adminValue}>{activeMembership?.registrationId || '—'}</Text>
              </View>
              <View style={styles.adminItem}>
                <Text style={styles.adminLabel}>Email Address</Text>
                <Text style={styles.adminValue}>{user?.email || '—'}</Text>
              </View>
              <View style={styles.adminItem}>
                <Text style={styles.adminLabel}>Category</Text>
                <Text style={styles.adminValue}>
                  {partProfile?.participantCategory || 'Standard Attendee'}
                </Text>
              </View>
            </View>
          </Card>

          {/* Editable Global Account Section */}
          <Text style={styles.sectionHeading}>Global Account Information</Text>

          <Card style={styles.formCard}>
            <Input
              label="Full Name *"
              value={name}
              onChangeText={(val) => {
                setName(val);
                setIsDirty(true);
              }}
              placeholder="e.g. Dr. Jane Smith"
              error={errors.name}
              testID="input-name"
            />

            <Input
              label="Phone Number"
              value={phone}
              onChangeText={(val) => {
                setPhone(val);
                setIsDirty(true);
              }}
              placeholder="e.g. +91 9876543210"
              keyboardType="phone-pad"
              error={errors.phone}
              testID="input-phone"
            />
          </Card>

          {/* Editable Conference-Specific Section */}
          <Text style={styles.sectionHeading}>Conference Affiliation & Details</Text>

          <Card style={styles.formCard}>
            <Input
              label="Institution / Organization"
              value={affiliation}
              onChangeText={(val) => {
                setAffiliation(val);
                setIsDirty(true);
              }}
              placeholder="e.g. Indian Institute of Technology"
              testID="input-affiliation"
            />

            <Input
              label="Designation / Title"
              value={designation}
              onChangeText={(val) => {
                setDesignation(val);
                setIsDirty(true);
              }}
              placeholder="e.g. Professor / Senior Researcher"
              testID="input-designation"
            />

            <Input
              label="Department"
              value={department}
              onChangeText={(val) => {
                setDepartment(val);
                setIsDirty(true);
              }}
              placeholder="e.g. Computer Science & Engineering"
              testID="input-department"
            />

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <Input
                  label="Country"
                  value={country}
                  onChangeText={(val) => {
                    setCountry(val);
                    setIsDirty(true);
                  }}
                  placeholder="e.g. India"
                  testID="input-country"
                />
              </View>
              <View style={styles.halfCol}>
                <Input
                  label="City"
                  value={city}
                  onChangeText={(val) => {
                    setCity(val);
                    setIsDirty(true);
                  }}
                  placeholder="e.g. New Delhi"
                  testID="input-city"
                />
              </View>
            </View>

            <Input
              label="Short Bio / Research Interests"
              value={bio}
              onChangeText={(val) => {
                setBio(val);
                setIsDirty(true);
              }}
              placeholder="Brief summary of your professional focus"
              multiline
              numberOfLines={3}
              testID="input-bio"
            />
          </Card>

          {/* Save Button */}
          <View style={styles.buttonSection}>
            <Button
              title={isUpdating ? 'Saving Profile...' : 'Save Profile Changes'}
              onPress={handleSave}
              disabled={isUpdating}
              testID="btn-save-profile"
            />
            <Button
              title="Cancel"
              variant="outline"
              onPress={handleBack}
              disabled={isUpdating}
              style={styles.cancelBtn}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  adminCard: {
    padding: spacing.md,
    backgroundColor: colors.surfaceSubtle,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  adminHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  adminTitle: {
    ...typography.body,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  adminNote: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  adminGrid: {
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
  },
  adminItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  adminLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  adminValue: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  sectionHeading: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
    paddingHorizontal: 2,
  },
  formCard: {
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  halfCol: {
    flex: 1,
  },
  buttonSection: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  cancelBtn: {
    borderColor: colors.border,
  },
});
