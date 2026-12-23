import { AppText as Text } from '../../components/AppText';
import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Smartphone,
  Sun,
  Moon,
  Megaphone,
  CalendarDays,
  Clock,
  Bus,
  MessageSquare,
  Users,
  Mail,
  Phone,
  Handshake,
  Type,
  Zap,
} from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Header, Card, Button } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useProfile } from '../../features/profile/hooks/useProfile';
import { useAuth } from '../../features/auth/AuthContext';
import { PreferenceToggle } from '../../features/profile/components';
import type { RootStackParamList } from '../../types/navigation';
import { getBackendMode, setBackendMode, type BackendMode } from '../../services/api-client.service';

interface PreferencesScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Preferences'>;
}

export const PreferencesScreen: React.FC<PreferencesScreenProps> = ({ navigation }) => {
  const { colors, typography, preference: theme, setPreference } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { selectedMembership } = useAuth();
  const [backendMode, setBackendModeState] = useState<BackendMode>('local');
  const editionId = selectedMembership?.conferenceEditionId;
  const { profile, updateProfile, isUpdating } = useProfile(editionId);
  const user = profile?.user;
  const activeMembership = profile?.memberships.find((membership) => membership.conferenceEditionId === editionId)
    || profile?.activeMembership || profile?.memberships[0];
  const existingNotifications =
    activeMembership?.participantProfile?.additionalProfileData?.notificationPreferences;
  const existingPrivacy =
    activeMembership?.participantProfile?.additionalProfileData?.privacyPreferences;

  // Notification states
  const [announcements, setAnnouncements] = useState(
    existingNotifications?.announcements ?? true
  );
  const [scheduleUpdates, setScheduleUpdates] = useState(
    existingNotifications?.scheduleUpdates ?? true
  );
  const [reminders, setReminders] = useState(
    existingNotifications?.reminders ?? true
  );
  const [transportUpdates, setTransportUpdates] = useState(
    existingNotifications?.transportUpdates ?? true
  );
  const [supportUpdates, setSupportUpdates] = useState(
    (existingNotifications as any)?.supportUpdates ?? true
  );

  // Privacy states
  const [directoryVisible, setDirectoryVisible] = useState(
    existingPrivacy?.directoryVisible ?? true
  );
  const [showEmail, setShowEmail] = useState(
    existingPrivacy?.showEmail ?? false
  );
  const [showPhone, setShowPhone] = useState(
    existingPrivacy?.showPhone ?? false
  );
  const [allowNetworking, setAllowNetworking] = useState(
    existingPrivacy?.allowNetworking ?? true
  );

  // Accessibility states
  const [largerText, setLargerText] = useState(
    user?.preferences?.accessibility?.largerText ?? false
  );
  const [reduceMotion, setReduceMotion] = useState(
    user?.preferences?.accessibility?.reduceMotion ?? false
  );

  useEffect(() => {
    getBackendMode().then(setBackendModeState).catch(() => undefined);
  }, []);

  const handleBackendModeChange = async (mode: BackendMode) => {
    try {
      await setBackendMode(mode);
      setBackendModeState(mode);
      Alert.alert(
        'Backend Updated',
        mode === 'ngrok'
          ? 'The app will use the public ngrok tunnel for future API requests.'
          : 'The app will use the local development backend for future API requests.'
      );
    } catch {
      Alert.alert('Error', 'Could not save the backend connection setting.');
    }
  };

  useEffect(() => {
    if (!profile) return;
    const membership = profile.memberships.find((item) => item.conferenceEditionId === editionId) || profile.activeMembership || profile.memberships[0];
    const notifications = membership?.participantProfile?.additionalProfileData?.notificationPreferences;
    const privacy = membership?.participantProfile?.additionalProfileData?.privacyPreferences;
    setAnnouncements(notifications?.announcements ?? true);
    setScheduleUpdates(notifications?.scheduleUpdates ?? true);
    setReminders(notifications?.reminders ?? true);
    setTransportUpdates(notifications?.transportUpdates ?? true);
    setSupportUpdates((notifications as any)?.supportUpdates ?? true);
    setDirectoryVisible(privacy?.directoryVisible ?? true);
    setShowEmail(privacy?.showEmail ?? false);
    setShowPhone(privacy?.showPhone ?? false);
    setAllowNetworking(privacy?.allowNetworking ?? true);
    setLargerText(profile.user.preferences?.accessibility?.largerText ?? false);
    setReduceMotion(profile.user.preferences?.accessibility?.reduceMotion ?? false);
  }, [profile, editionId]);

  const handleSelectTheme = async (selected: 'system' | 'light' | 'dark') => {
    await setPreference(selected);
  };

  const handleSavePreferences = async () => {
    try {
      await updateProfile({
        preferences: {
          theme,
          language: 'en',
          accessibility: {
            largerText,
            reduceMotion,
          },
        },
        conferenceEditionId: activeMembership?.conferenceEditionId,
        notificationPreferences: {
          announcements,
          scheduleUpdates,
          reminders,
          transportUpdates,
          supportUpdates,
        },
        privacyPreferences: {
          directoryVisible,
          showEmail,
          showPhone,
          allowNetworking,
        },
      });

      Alert.alert('Preferences Saved', 'Your preferences have been updated successfully.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update preferences');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Preferences"
        subtitle="App appearance, notifications & privacy"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Theme Preferences */}
        <Text style={styles.sectionHeading}>App Appearance (Theme)</Text>
        <Card style={styles.card} testID="theme-card">
          <Text style={styles.cardDesc}>
            Choose how the companion mobile app renders on your device.
          </Text>

          <View style={styles.themeRow}>
            {(['system', 'light', 'dark'] as const).map((t) => {
              const isSelected = theme === t;
              const label = t === 'system' ? 'System Default' : t === 'light' ? 'Light Mode' : 'Dark Mode';
              const iconColor = isSelected ? colors.primary : colors.textSecondary;
              const iconNode =
                t === 'system' ? (
                  <Smartphone size={20} color={iconColor} strokeWidth={2} />
                ) : t === 'light' ? (
                  <Sun size={20} color={iconColor} strokeWidth={2} />
                ) : (
                  <Moon size={20} color={iconColor} strokeWidth={2} />
                );

              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.themeOption, isSelected && styles.themeOptionSelected]}
                  onPress={() => handleSelectTheme(t)}
                  activeOpacity={0.7}
                  testID={`theme-option-${t}`}
                >
                  <View style={styles.themeIcon}>{iconNode}</View>
                  <Text style={[styles.themeLabel, isSelected && styles.themeLabelSelected]}>
                    {label}
                  </Text>
                  {isSelected && <View style={styles.radioDot} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        <Text style={styles.sectionHeading}>Backend Connection</Text>
        <Card style={styles.card} testID="backend-connection-card">
          <Text style={styles.cardDesc}>
            Choose where the app sends API requests. Use ngrok on a physical phone; local works with the Android emulator on this computer.
          </Text>
          <View style={styles.themeRow}>
            {(['local', 'ngrok'] as const).map((mode) => {
              const selected = backendMode === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  style={[styles.themeOption, selected && styles.themeOptionSelected]}
                  onPress={() => handleBackendModeChange(mode)}
                  activeOpacity={0.7}
                  testID={`backend-option-${mode}`}
                >
                  <Text style={[styles.themeLabel, selected && styles.themeLabelSelected]}>
                    {mode === 'local' ? 'Local / Emulator' : 'Ngrok / Internet'}
                  </Text>
                  {selected && <Text style={styles.radioIndicator}>●</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        {/* Language Preferences */}
        <Text style={styles.sectionHeading}>Language & Region</Text>
        <Card style={styles.card}>
          <View style={styles.languageRow}>
            <View>
              <Text style={styles.languageTitle}>Language</Text>
              <Text style={styles.languageSubtitle}>English (United States / International)</Text>
            </View>
            <Text style={styles.languageBadge}>Default</Text>
          </View>
          <Text style={styles.languageNote}>
            Additional conference language localizations (Hindi, French, Spanish) are scheduled for future editions.
          </Text>
        </Card>

        {/* Notification Preferences */}
        <Text style={styles.sectionHeading}>Notification Preferences</Text>
        <Card style={styles.card} testID="notification-card">
          <PreferenceToggle
            icon={<Megaphone size={17} color={colors.primary} strokeWidth={2} />}
            title="Conference Announcements"
            description="Urgent event alerts and broadcast notices"
            value={announcements}
            onValueChange={setAnnouncements}
            testID="toggle-announcements"
          />

          <PreferenceToggle
            icon={<CalendarDays size={17} color={colors.primary} strokeWidth={2} />}
            title="Schedule Changes"
            description="Room moves, schedule delays, and timing shifts"
            value={scheduleUpdates}
            onValueChange={setScheduleUpdates}
            testID="toggle-schedule"
          />

          <PreferenceToggle
            icon={<Clock size={17} color={colors.primary} strokeWidth={2} />}
            title="Session Reminders"
            description="Receive reminders 5 minutes before your bookmarked sessions start."
            value={reminders}
            onValueChange={setReminders}
            testID="toggle-reminders"
          />

          <PreferenceToggle
            icon={<Bus size={17} color={colors.primary} strokeWidth={2} />}
            title="Transport & Shuttle Logistics"
            description="Vehicle arrival, driver dispatch, and route updates"
            value={transportUpdates}
            onValueChange={setTransportUpdates}
            testID="toggle-transport"
          />

          <PreferenceToggle
            icon={<MessageSquare size={17} color={colors.primary} strokeWidth={2} />}
            title="Support & Ticket Responses"
            description="Direct staff replies and resolution notices on helpdesk tickets"
            value={supportUpdates}
            onValueChange={setSupportUpdates}
            testID="toggle-support"
          />
        </Card>

        {/* Privacy & Directory Preferences */}
        <Text style={styles.sectionHeading}>Privacy & Networking</Text>
        <Card style={styles.card} testID="privacy-card">
          <PreferenceToggle
            icon={<Users size={17} color={colors.primary} strokeWidth={2} />}
            title="Attendee Directory Visibility"
            description="Allow other registered conclave attendees to view your name & institution"
            value={directoryVisible}
            onValueChange={setDirectoryVisible}
            testID="toggle-directory"
          />

          <PreferenceToggle
            icon={<Mail size={17} color={colors.primary} strokeWidth={2} />}
            title="Display Email to Attendees"
            description="Show your contact email on participant lists"
            value={showEmail}
            onValueChange={setShowEmail}
            testID="toggle-show-email"
          />

          <PreferenceToggle
            icon={<Phone size={17} color={colors.primary} strokeWidth={2} />}
            title="Display Phone Number"
            description="Share your phone number for attendee networking"
            value={showPhone}
            onValueChange={setShowPhone}
            testID="toggle-show-phone"
          />

          <PreferenceToggle
            icon={<Handshake size={17} color={colors.primary} strokeWidth={2} />}
            title="Allow 1-on-1 Networking"
            description="Receive connect invitations from speakers and participants"
            value={allowNetworking}
            onValueChange={setAllowNetworking}
            testID="toggle-networking"
          />
        </Card>

        {/* Accessibility Preferences */}
        <Text style={styles.sectionHeading}>Accessibility Settings</Text>
        <Card style={styles.card} testID="accessibility-card">
          <PreferenceToggle
            icon={<Type size={17} color={colors.primary} strokeWidth={2} />}
            title="Larger High-Contrast Text"
            description="Increase baseline font scale for enhanced legibility"
            value={largerText}
            onValueChange={setLargerText}
            testID="toggle-larger-text"
          />

          <PreferenceToggle
            icon={<Zap size={17} color={colors.primary} strokeWidth={2} />}
            title="Reduced Screen Transitions"
            description="Minimize slide and scale animations across the app"
            value={reduceMotion}
            onValueChange={setReduceMotion}
            testID="toggle-reduce-motion"
          />
        </Card>

        {/* Save Button */}
        <View style={styles.saveSection}>
          <Button
            title={isUpdating ? 'Saving Preferences...' : 'Save All Preferences'}
            onPress={handleSavePreferences}
            disabled={isUpdating}
            testID="btn-save-preferences"
          />
        </View>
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
  sectionHeading: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    paddingHorizontal: 2,
  },
  card: {
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  cardDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  themeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  themeOption: {
    flex: 1,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  themeIcon: {
    marginBottom: 6,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginTop: 4,
  },
  themeLabel: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  themeLabelSelected: {
    color: colors.primary,
    fontWeight: '700',
  },
  radioIndicator: {
    color: colors.primary,
    fontSize: 12,
    marginTop: 2,
  },
  languageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  languageTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  languageSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  languageBadge: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.primary,
    backgroundColor: colors.surfaceSubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  languageNote: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.sm,
    lineHeight: 18,
  },
  saveSection: {
    marginTop: spacing.lg,
  },
});
