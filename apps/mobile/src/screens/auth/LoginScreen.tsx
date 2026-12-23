import { AppText as Text } from '../../components/AppText';
import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff } from 'lucide-react-native';
import { useAuth } from '../../features/auth/AuthContext';
import { authApi } from '../../api/auth.api';
import { Button, Input, Card, Badge, KeyboardAwareScrollView } from '../../components';
import { spacing, borderRadius, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { toUserFriendlyError } from '../../utils/error-messages';
import type { ConferenceEditionSummary } from '../../types/auth';

export const LoginScreen: React.FC = () => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { login, isLoading, authError, clearAuthError } = useAuth();

  const [mode, setMode] = useState<'email' | 'registrationId'>('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedEditionId, setSelectedEditionId] = useState<string>('');
  const [availableEditions, setAvailableEditions] = useState<ConferenceEditionSummary[]>([]);
  const [loadingEditions, setLoadingEditions] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError || authError || null;

  const clearErrors = () => {
    if (localError) setLocalError(null);
    clearAuthError?.();
  };

  useEffect(() => {
    if (mode === 'registrationId') {
      setLoadingEditions(true);
      authApi
        .getAvailableConferenceEditions()
        .then((editions) => {
          setAvailableEditions(editions);
          if (editions.length > 0 && editions[0]) {
            setSelectedEditionId(editions[0].id);
          }
        })
        .catch((err) => {
          setLocalError(
            toUserFriendlyError(err, {
              fallback: 'Could not load conference list. Please try again.',
            }),
          );
        })
        .finally(() => {
          setLoadingEditions(false);
        });
    }
  }, [mode]);

  const handleSubmit = async () => {
    clearErrors();
    if (!identifier.trim()) {
      setLocalError(mode === 'email' ? 'Please enter your email address.' : 'Please enter your Registration ID.');
      return;
    }
    if (!password) {
      setLocalError('Please enter your password.');
      return;
    }
    if (mode === 'registrationId' && !selectedEditionId) {
      setLocalError('Please select your conference.');
      return;
    }

    try {
      await login({
        identifier: identifier.trim(),
        password,
        ...(mode === 'registrationId' ? { conferenceEditionId: selectedEditionId } : {}),
      });
    } catch (err: unknown) {
      setLocalError(toUserFriendlyError(err, { context: 'login' }));
    }
  };

  return (
    <SafeAreaView style={styles.keyboardView} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        extraScrollHeight={90}
      >
        <View style={styles.brandContainer}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>C</Text>
          </View>
          <Text style={typography.h1}>Conference Companion</Text>
          <Text style={styles.subtitle}>
            Multi-conference participant mobile companion
          </Text>
        </View>

        <Card style={styles.card}>
          {/* Mode Switcher */}
          <View style={styles.modeTabs}>
            <TouchableOpacity
              style={[styles.tab, mode === 'email' && styles.activeTab]}
              onPress={() => {
                setMode('email');
                clearErrors();
              }}
            >
              <Text
                style={[styles.tabText, mode === 'email' && styles.activeTabText]}
              >
                Email
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === 'registrationId' && styles.activeTab]}
              onPress={() => {
                setMode('registrationId');
                clearErrors();
              }}
            >
              <Text
                style={[
                  styles.tabText,
                  mode === 'registrationId' && styles.activeTabText,
                ]}
              >
                Registration ID
              </Text>
            </TouchableOpacity>
          </View>

          {Boolean(errorMessage) && (
            <View style={styles.errorBanner} accessibilityRole="alert" testID="login-error-banner">
              <Text style={styles.errorBannerText}>{errorMessage}</Text>
            </View>
          )}

          {mode === 'registrationId' && (
            <View style={styles.editionPickerContainer}>
              <Text style={styles.fieldLabel}>Select Conference Edition</Text>
              {loadingEditions ? (
                <Text style={styles.loadingText}>Loading editions...</Text>
              ) : availableEditions.length === 0 ? (
                <Text style={styles.hintText}>No active editions available.</Text>
              ) : (
                <View style={styles.editionsList}>
                  {availableEditions.map((ed) => (
                    <TouchableOpacity
                      key={ed.id}
                      onPress={() => setSelectedEditionId(ed.id)}
                      style={[
                        styles.editionItem,
                        selectedEditionId === ed.id && styles.editionItemSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.editionItemName,
                          selectedEditionId === ed.id && styles.editionItemNameSelected,
                        ]}
                      >
                        {ed.name}
                      </Text>
                      <Badge label={ed.editionCode} variant={selectedEditionId === ed.id ? 'primary' : 'neutral'} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}

          <Input
            label={mode === 'email' ? 'Email Address' : 'Registration ID'}
            placeholder={mode === 'email' ? 'name@example.com' : 'REG-12345'}
            value={identifier}
            onChangeText={(text) => {
              setIdentifier(text);
              clearErrors();
            }}
            autoCapitalize={mode === 'email' ? 'none' : 'characters'}
            keyboardType={mode === 'email' ? 'email-address' : 'default'}
            autoCorrect={false}
          />

          <Input
            label="Password"
            placeholder="••••••••"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              clearErrors();
            }}
            secureTextEntry={!showPassword}
            rightAccessory={
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.passwordToggleBtn}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff size={18} color={colors.textSecondary} strokeWidth={2} />
                ) : (
                  <Eye size={18} color={colors.textSecondary} strokeWidth={2} />
                )}
              </TouchableOpacity>
            }
          />

          <Button
            title="Sign In"
            onPress={handleSubmit}
            isLoading={isLoading}
            style={styles.submitButton}
          />
        </Card>

        <Text style={styles.footerNote}>
          Platform-secured access · Conference Participant Companion
        </Text>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  keyboardView: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: borderRadius.xl,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  logoText: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.textInverse,
  },
  subtitle: {
    ...typography.subtitle,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  card: {
    padding: spacing.xl,
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceSubtle,
    borderRadius: borderRadius.md,
    padding: 3,
    marginBottom: spacing.lg,
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.sm,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: borderRadius.sm,
  },
  passwordToggleBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeTab: {
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  tabText: {
    ...typography.bodySecondary,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  activeTabText: {
    fontWeight: '700',
    color: colors.primary,
  },
  errorBanner: {
    backgroundColor: colors.errorLight,
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorBannerText: {
    ...typography.bodySecondary,
    color: colors.errorText,
    fontWeight: '500',
  },
  editionPickerContainer: {
    marginBottom: spacing.md,
  },
  fieldLabel: {
    ...typography.bodySecondary,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  loadingText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  hintText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  editionsList: {
    gap: spacing.xs,
  },
  editionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  editionItemSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  editionItemName: {
    ...typography.bodySecondary,
    fontWeight: '500',
    flex: 1,
    marginRight: spacing.sm,
  },
  editionItemNameSelected: {
    fontWeight: '700',
    color: colors.primary,
  },
  submitButton: {
    marginTop: spacing.sm,
  },
  footerNote: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.xxl,
    color: colors.textMuted,
  },
});

