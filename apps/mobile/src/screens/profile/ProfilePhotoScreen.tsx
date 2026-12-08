import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Header, Card, Button } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useProfile } from '../../features/profile/hooks/useProfile';
import { ProfileAvatar } from '../../features/profile/components';
import type { RootStackParamList } from '../../types/navigation';

interface ProfilePhotoScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'ProfilePhoto'>;
}

// Preset avatars using SVG/Base64 patterns
const PRESET_AVATARS = [
  {
    id: 'avatar-tech',
    label: 'Tech Specialist',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&h=200&fit=crop&crop=faces',
  },
  {
    id: 'avatar-researcher',
    label: 'Academic Researcher',
    url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=faces',
  },
  {
    id: 'avatar-developer',
    label: 'Engineer / Developer',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&h=200&fit=crop&crop=faces',
  },
  {
    id: 'avatar-designer',
    label: 'UI/UX Specialist',
    url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&crop=faces',
  },
];

export const ProfilePhotoScreen: React.FC<ProfilePhotoScreenProps> = ({ navigation }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { profile, uploadPhoto, isUploadingPhoto, removePhoto, isRemovingPhoto } = useProfile();
  const currentAvatar = profile?.user?.avatarUrl;
  const userName = profile?.user?.name || 'Attendee';

  const [selectedPreset, setSelectedPreset] = useState<string | null>(null);

  const handleApplyPreset = async (url: string) => {
    try {
      setSelectedPreset(url);
      await uploadPhoto({ photoUrl: url });
      Alert.alert('Photo Updated', 'Your profile photo has been updated successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to update photo';
      Alert.alert('Upload Failed', msg);
    }
  };

  const handleRemovePhoto = () => {
    Alert.alert('Remove Photo', 'Are you sure you want to remove your profile photo?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await removePhoto();
            Alert.alert('Photo Removed', 'Your profile photo has been cleared.');
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to remove photo');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Profile Photo"
        subtitle="Attendee companion avatar"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Current Photo Preview Card */}
        <Card style={styles.previewCard} testID="photo-preview-card">
          <ProfileAvatar
            name={userName}
            avatarUrl={selectedPreset || currentAvatar}
            size="xlarge"
          />

          <Text style={styles.previewName}>{userName}</Text>
          <Text style={styles.previewRole}>Conference Participant</Text>

          {isUploadingPhoto && (
            <View style={styles.uploadingContainer}>
              <ActivityIndicator color={colors.primary} size="small" />
              <Text style={styles.uploadingText}>Updating profile photo...</Text>
            </View>
          )}

          {currentAvatar && (
            <Button
              title={isRemovingPhoto ? 'Removing...' : 'Remove Photo'}
              variant="outline"
              onPress={handleRemovePhoto}
              disabled={isUploadingPhoto || isRemovingPhoto}
              style={styles.removeBtn}
              testID="btn-remove-photo"
            />
          )}
        </Card>

        {/* Preset Avatars Selection */}
        <Text style={styles.sectionHeader}>Choose Companion Avatar</Text>
        <Text style={styles.sectionDesc}>
          Select one of our high-contrast attendee avatars or link a professional profile image.
        </Text>

        <View style={styles.presetGrid}>
          {PRESET_AVATARS.map((preset) => {
            const isSelected = (selectedPreset || currentAvatar) === preset.url;
            return (
              <TouchableOpacity
                key={preset.id}
                style={[styles.presetCard, isSelected && styles.presetCardSelected]}
                onPress={() => handleApplyPreset(preset.url)}
                disabled={isUploadingPhoto}
                activeOpacity={0.7}
                testID={`preset-${preset.id}`}
              >
                <ProfileAvatar name={preset.label} avatarUrl={preset.url} size="medium" />
                <Text style={styles.presetLabel}>{preset.label}</Text>
                {isSelected ? (
                  <View style={styles.activeCheck}>
                    <Text style={styles.activeCheckText}>✓ Active</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Security & File Guidelines Card */}
        <Card style={styles.infoCard}>
          <Text style={styles.infoTitle}>Photo Guidelines & Security</Text>
          <Text style={styles.infoText}>
            • Supported formats: JPEG, PNG, WebP.{'\n'}
            • Maximum file size limit: 2MB.{'\n'}
            • All images are sanitized and validated with magic bytes server-side.{'\n'}
            • Photos are visible on your participant pass and speaker badges.
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  previewCard: {
    alignItems: 'center',
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  previewName: {
    ...typography.h2,
    color: colors.textPrimary,
    marginTop: spacing.md,
  },
  previewRole: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  uploadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  uploadingText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  removeBtn: {
    marginTop: spacing.md,
    borderColor: colors.error,
    minWidth: 160,
  },
  sectionHeader: {
    ...typography.h3,
    color: colors.textPrimary,
    marginBottom: 2,
  },
  sectionDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  presetCard: {
    width: '48%',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  presetCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceSubtle,
  },
  presetLabel: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textPrimary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  activeCheck: {
    marginTop: spacing.xs,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  activeCheckText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  infoCard: {
    padding: spacing.md,
    backgroundColor: colors.surfaceSubtle,
    borderColor: colors.border,
  },
  infoTitle: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  infoText: {
    ...typography.caption,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});
