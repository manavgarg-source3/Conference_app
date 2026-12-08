import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AppText as Text } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { useAuth } from '../features/auth/AuthContext';
import { useStaffPermissions } from '../features/auth/PermissionContext';
import { spacing, useAppTheme, type ThemeColors, type ThemeTypography } from '../theme';

interface StaffAccessGuardProps {
  conferenceEditionId?: string;
  requiredPermissions?: readonly string[];
  requireAll?: boolean;
  screenTitle?: string;
  onGoBack?: () => void;
  onSwitchToParticipant?: () => void;
  children: React.ReactNode;
}

/**
 * Screen-level authorization gate for all Staff/Admin mobile screens.
 * Prevents unauthorized rendering and downstream protected API queries until
 * conference edition scope, active staff status, and permissions are verified.
 */
export const StaffAccessGuard: React.FC<StaffAccessGuardProps> = ({
  conferenceEditionId,
  requiredPermissions = [],
  requireAll = false,
  screenTitle = 'Staff Module',
  onGoBack,
  onSwitchToParticipant,
  children,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const { selectedMembership, setInterfaceMode } = useAuth();
  const {
    activeConferenceEditionId,
    isStaff,
    isStaffActive,
    effectivePermissions,
    permissionsLoading,
    permissionsError,
    hasAnyPermission,
    hasAllPermissions,
    refreshPermissions,
  } = useStaffPermissions();

  if (permissionsLoading && !effectivePermissions) {
    return (
      <View style={styles.centeredContainer} testID="staff-guard-loading">
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Verifying staff access...</Text>
      </View>
    );
  }

  const editionMatches =
    Boolean(selectedMembership) &&
    selectedMembership?.status === 'ACTIVE' &&
    (!conferenceEditionId || activeConferenceEditionId === conferenceEditionId);

  const hasRequiredPermissions =
    requiredPermissions.length === 0
      ? true
      : requireAll
        ? hasAllPermissions(requiredPermissions)
        : hasAnyPermission(requiredPermissions);

  let deniedTitle: string | null = null;
  let deniedMessage: string | null = null;

  if (!editionMatches) {
    deniedTitle = 'Conference Context Mismatch';
    deniedMessage =
      'Please select the active conference edition matching this screen before continuing.';
  } else if (permissionsError) {
    deniedTitle = 'Permission Verification Failed';
    deniedMessage = permissionsError;
  } else if (!isStaff || !isStaffActive) {
    deniedTitle = 'Staff Access Inactive';
    deniedMessage =
      'Administrative access is disabled or not assigned to your membership for this conference edition.';
  } else if (!hasRequiredPermissions) {
    deniedTitle = 'Access Restricted';
    deniedMessage = `Your current staff role does not include permission to open ${screenTitle}.`;
  }

  if (deniedTitle) {
    return (
      <View style={styles.centeredContainer} testID="staff-guard-denied">
        <Card variant="elevated" style={styles.card}>
          <Text style={styles.title}>{deniedTitle}</Text>
          <Text style={styles.message}>{deniedMessage}</Text>

          {requiredPermissions.length > 0 && !permissionsError && isStaffActive && (
            <Text style={styles.metaText}>
              Required: {requiredPermissions.join(', ')}
            </Text>
          )}

          <View style={styles.actions}>
            <Button
              title="Refresh Permissions"
              variant="outline"
              onPress={() => {
                void refreshPermissions();
              }}
            />

            {onSwitchToParticipant && (
              <Button
                title="Switch to Participant Experience"
                variant="secondary"
                onPress={() => {
                  setInterfaceMode?.('participant');
                  onSwitchToParticipant();
                }}
              />
            )}

            {onGoBack && (
              <Button title="Go Back" variant="primary" onPress={onGoBack} />
            )}
          </View>
        </Card>
      </View>
    );
  }

  return <>{children}</>;
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) =>
  StyleSheet.create({
    centeredContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.xl,
      backgroundColor: colors.background,
    },
    loadingText: {
      ...typography.body,
      color: colors.textSecondary,
      marginTop: spacing.md,
    },
    card: {
      width: '100%',
      padding: spacing.xl,
      gap: spacing.md,
    },
    title: {
      ...typography.h2,
      color: colors.textPrimary,
    },
    message: {
      ...typography.body,
      color: colors.textSecondary,
    },
    metaText: {
      ...typography.caption,
      color: colors.textMuted,
    },
    actions: {
      marginTop: spacing.sm,
      gap: spacing.sm,
    },
  });
