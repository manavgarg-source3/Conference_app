import { AppText as Text } from '../../components/AppText';
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  TouchableOpacity
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Smartphone, Monitor } from 'lucide-react-native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Header, Card, Input, Button, Badge, KeyboardAwareScrollView } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { useAccountSecurity } from '../../features/profile/hooks/useAccountSecurity';
import { useAuth } from '../../features/auth/AuthContext';
import type { RootStackParamList } from '../../types/navigation';

interface AccountSecurityScreenProps {
  navigation: NativeStackNavigationProp<RootStackParamList, 'AccountSecurity'>;
}

export const AccountSecurityScreen: React.FC<AccountSecurityScreenProps> = ({ navigation }) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { logout } = useAuth();
  const {
    sessions,
    changePassword,
    isChangingPassword,
    revokeSession,
    isRevokingSession,
    logoutAll,
    isLoggingOutAll,
  } = useAccountSecurity();

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validatePasswordForm = (): boolean => {
    const errs: Record<string, string> = {};

    if (!currentPassword) {
      errs.current = 'Current password is required';
    }

    if (!newPassword) {
      errs.next = 'New password is required';
    } else if (newPassword.length < 8) {
      errs.next = 'Password must be at least 8 characters long';
    }

    if (newPassword !== confirmPassword) {
      errs.confirm = 'Passwords do not match';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleChangePassword = async () => {
    if (!validatePasswordForm()) return;

    try {
      await changePassword({ current: currentPassword, next: newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setErrors({});
      Alert.alert(
        'Password Updated',
        'Your password has been changed successfully. All other active sessions have been signed out for security.',
        [{ text: 'OK' }]
      );
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to change password';
      Alert.alert('Update Failed', msg);
    }
  };

  const handleRevokeSession = (sessionId: string, deviceName: string) => {
    Alert.alert('Revoke Session', `Sign out session on "${deviceName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          try {
            await revokeSession(sessionId);
            Alert.alert('Session Revoked', 'The device has been disconnected.');
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to revoke session');
          }
        },
      },
    ]);
  };

  const handleLogoutAll = () => {
    Alert.alert(
      'Sign Out All Devices',
      'This will revoke all active sessions across all your mobile and web devices. You will need to log in again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out Everywhere',
          style: 'destructive',
          onPress: async () => {
            try {
              await logoutAll();
              await logout();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to log out all devices');
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header
        title="Account Security"
        subtitle="Password & device session management"
        onBack={() => navigation.goBack()}
      />

      <KeyboardAwareScrollView headerOffset={56} contentContainerStyle={styles.scrollContent}>
        {/* Change Password Card */}
        <Text style={styles.sectionHeading}>Update Account Password</Text>
        <Card style={styles.card} testID="password-card">
          <Input
            label="Current Password *"
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Enter current password"
            secureTextEntry
            error={errors.current}
            testID="input-current-password"
          />

          <Input
            label="New Password *"
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimum 8 characters"
            secureTextEntry
            error={errors.next}
            testID="input-new-password"
          />

          <Input
            label="Confirm New Password *"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Re-enter new password"
            secureTextEntry
            error={errors.confirm}
            testID="input-confirm-password"
          />

          <Button
            title={isChangingPassword ? 'Updating Password...' : 'Change Password'}
            onPress={handleChangePassword}
            disabled={isChangingPassword}
            style={styles.actionBtn}
            testID="btn-change-password"
          />
        </Card>

        {/* Active Devices / Sessions */}
        <Text style={styles.sectionHeading}>Active Signed-In Devices</Text>

        {sessions.map((sess) => {
          const isCurrent = sess.current;
          const deviceLabel = sess.deviceName || sess.platform || 'Mobile Companion Device';

          return (
            <Card
              key={sess.id}
              style={[styles.sessionCard, isCurrent && styles.sessionCardCurrent]}
              testID={`session-card-${sess.id}`}
            >
              <View style={styles.sessionHeader}>
                <View style={styles.sessionTitleRow}>
                  <View style={styles.deviceIconBox}>
                    {sess.platform?.toLowerCase().includes('ios') ? (
                      <Smartphone size={20} color={colors.primary} strokeWidth={2} />
                    ) : (
                      <Monitor size={20} color={colors.primary} strokeWidth={2} />
                    )}
                  </View>
                  <View style={styles.deviceInfoCol}>
                    <Text style={styles.deviceTitle}>{deviceLabel}</Text>
                    <Text style={styles.deviceMeta}>
                      Last active: {formatDate(sess.lastUsedAt)}
                    </Text>
                  </View>
                </View>

                {isCurrent ? (
                  <Badge label="Current Device" variant="success" />
                ) : (
                  <TouchableOpacity
                    onPress={() => handleRevokeSession(sess.id, deviceLabel)}
                    disabled={isRevokingSession}
                    style={styles.revokeTouch}
                    testID={`btn-revoke-${sess.id}`}
                  >
                    <Text style={styles.revokeText}>Revoke</Text>
                  </TouchableOpacity>
                )}
              </View>

              {sess.ipAddress ? (
                <Text style={styles.ipText}>IP Address: {sess.ipAddress}</Text>
              ) : null}
            </Card>
          );
        })}

        {/* Sign Out Actions */}
        <Text style={styles.sectionHeading}>Device Sign-Out</Text>
        <Card style={styles.card}>
          <Button
            title="Sign Out from This Device"
            variant="outline"
            onPress={logout}
            style={styles.logoutBtn}
            testID="btn-logout-device"
          />

          <Button
            title={isLoggingOutAll ? 'Signing Out Everywhere...' : 'Sign Out Everywhere (All Devices)'}
            variant="outline"
            onPress={handleLogoutAll}
            disabled={isLoggingOutAll}
            style={styles.logoutAllBtn}
            testID="btn-logout-all"
          />
        </Card>
      </KeyboardAwareScrollView>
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
    marginBottom: spacing.md,
  },
  actionBtn: {
    marginTop: spacing.sm,
  },
  sessionCard: {
    padding: spacing.md,
    marginBottom: spacing.xs,
  },
  sessionCardCurrent: {
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  sessionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sessionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  deviceIconBox: {
    width: 38,
    height: 38,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  deviceTitle: {
    ...typography.body,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  deviceMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  revokeTouch: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceSubtle,
    borderWidth: 1,
    borderColor: colors.border,
  },
  revokeText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.error,
  },
  ipText: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  logoutBtn: {
    marginBottom: spacing.sm,
    borderColor: colors.border,
  },
  logoutAllBtn: {
    borderColor: colors.error,
  },
});
