import { AppText as Text } from '../../components/AppText';
import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Eye, EyeOff, KeyRound, LockKeyhole, Mail } from 'lucide-react-native';
import { useAuth } from '../../features/auth/AuthContext';
import { authApi } from '../../api/auth.api';
import { Button, Input, Card, Badge, KeyboardAwareScrollView } from '../../components';
import { spacing, borderRadius, shadows, useAppTheme, type ThemeColors, type ThemeTypography } from '../../theme';
import { toUserFriendlyError } from '../../utils/error-messages';
import type { ConferenceEditionSummary } from '../../types/auth';

export const LoginScreen: React.FC = () => {
  const { colors, typography, isDark } = useAppTheme();
  const styles = createStyles(colors, typography, isDark);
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
        <View style={styles.cardWrapper}>
          <Card variant="elevated" style={styles.card}>
            {/* Brand Header matching web LoginPage */}
            <View style={styles.brandContainer}>
              <View style={styles.logoBadge}>
                <Text style={styles.logoText}>C</Text>
              </View>
              <Text style={styles.eyebrow}>CONFERENCE PLATFORM</Text>
              <Text style={styles.brandTitle}>Conference Companion</Text>
              <Text style={styles.subtitle}>
                Sign in to your conference workspace.
              </Text>
            </View>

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
                        <Badge
                          label={ed.editionCode}
                          variant={selectedEditionId === ed.id ? 'primary' : 'neutral'}
                        />
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}

            <Input
              label={mode === 'email' ? 'Email Address' : 'Registration ID'}
              placeholder={mode === 'email' ? 'name@organization.org' : 'REG-12345'}
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                clearErrors();
              }}
              autoCapitalize={mode === 'email' ? 'none' : 'characters'}
              keyboardType={mode === 'email' ? 'email-address' : 'default'}
              autoCorrect={false}
              leftAccessory={
                mode === 'email' ? (
                  <Mail size={16} color={colors.textMuted} strokeWidth={1.9} />
                ) : (
                  <KeyRound size={16} color={colors.textMuted} strokeWidth={1.9} />
                )
              }
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                clearErrors();
              }}
              secureTextEntry={!showPassword}
              leftAccessory={
                <LockKeyhole size={16} color={colors.textMuted} strokeWidth={1.9} />
              }
              rightAccessory={
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.passwordToggleBtn}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff size={17} color={colors.textSecondary} strokeWidth={1.9} />
                  ) : (
                    <Eye size={17} color={colors.textSecondary} strokeWidth={1.9} />
                  )}
                </TouchableOpacity>
              }
            />

            {Boolean(errorMessage) && (
              <View style={styles.errorBanner} accessibilityRole="alert" testID="login-error-banner">
                <Text style={styles.errorBannerText}>{errorMessage}</Text>
              </View>
            )}

            <Button
              title="Sign In"
              onPress={handleSubmit}
              isLoading={isLoading}
              style={styles.submitButton}
            />

            <View style={styles.securityRow}>
              <LockKeyhole size={13} color={colors.textMuted} strokeWidth={2} />
              <Text style={styles.securityText}>
                Platform-secured access · Conference Companion
              </Text>
            </View>

            <View style={styles.footnoteBorder}>
              <Text style={styles.footerNote}>
                Access is provided by your conference administrator.
              </Text>
            </View>
          </Card>
        </View>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography, isDark: boolean) =>
  StyleSheet.create({
    keyboardView: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: spacing.lg,
    },
    cardWrapper: {
      width: '100%',
      maxWidth: 440,
      alignSelf: 'center',
    },
    card: {
      padding: spacing.xl + 2,
      borderRadius: borderRadius.xl,
      ...(isDark ? {} : shadows.elevated),
    },
    brandContainer: {
      alignItems: 'flex-start',
      marginBottom: spacing.xl,
    },
    logoBadge: {
      width: 46,
      height: 46,
      borderRadius: 13,
      backgroundColor: colors.brand900,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.lg,
      ...(isDark ? {} : shadows.card),
    },
    logoText: {
      fontSize: 21,
      fontWeight: '700',
      color: '#ffffff',
    },
    eyebrow: {
      ...typography.eyebrow,
      marginBottom: spacing.xs + 1,
    },
    brandTitle: {
      ...typography.h1,
      fontSize: 24,
      lineHeight: 30,
    },
    subtitle: {
      ...typography.subtitle,
      fontSize: 13.5,
      marginTop: spacing.xs,
    },
    modeTabs: {
      flexDirection: 'row',
      backgroundColor: colors.surfaceSubtle,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: borderRadius.md,
      padding: 3,
      marginBottom: spacing.lg,
    },
    tab: {
      flex: 1,
      paddingVertical: spacing.sm,
      minHeight: 38,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: borderRadius.sm + 1,
    },
    passwordToggleBtn: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
    },
    activeTab: {
      backgroundColor: colors.surface,
      ...(isDark ? {} : shadows.card),
    },
    tabText: {
      ...typography.bodySecondary,
      fontSize: 13,
      fontWeight: '500',
      color: colors.textSecondary,
    },
    activeTabText: {
      fontWeight: '600',
      color: colors.primaryText,
    },
    errorBanner: {
      backgroundColor: colors.errorLight,
      borderWidth: 1,
      borderColor: colors.errorBorder,
      borderRadius: borderRadius.md,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    errorBannerText: {
      ...typography.bodySecondary,
      fontSize: 13,
      color: colors.errorText,
      fontWeight: '500',
    },
    editionPickerContainer: {
      marginBottom: spacing.md,
    },
    fieldLabel: {
      ...typography.bodySecondary,
      fontSize: 12.5,
      fontWeight: '600',
      color: colors.textPrimary,
      marginBottom: spacing.xs + 2,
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
      gap: spacing.xs + 2,
    },
    editionItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.sm + 2,
      borderRadius: borderRadius.md,
      borderWidth: 1,
      borderColor: colors.borderInput,
      backgroundColor: colors.surface,
    },
    editionItemSelected: {
      borderColor: colors.borderFocus,
      backgroundColor: colors.primaryLight,
    },
    editionItemName: {
      ...typography.bodySecondary,
      fontWeight: '500',
      color: colors.textPrimary,
      flex: 1,
      marginRight: spacing.sm,
    },
    editionItemNameSelected: {
      fontWeight: '600',
      color: colors.primaryText,
    },
    submitButton: {
      marginTop: spacing.xs,
    },
    securityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: spacing.md,
    },
    securityText: {
      ...typography.caption,
      fontSize: 11.5,
      color: colors.textMuted,
    },
    footnoteBorder: {
      marginTop: spacing.lg,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    footerNote: {
      ...typography.caption,
      fontSize: 11.5,
      textAlign: 'center',
      color: colors.textMuted,
    },
  });
