import { AppText as Text } from '../../../components/AppText';
import React from 'react';
import {
  View,
  Image,
  StyleSheet,
  TouchableOpacity
} from 'react-native';
import { useAppTheme, type ThemeColors, type ThemeTypography } from '../../../theme';
import { apiClient } from '../../../services/api-client.service';

interface ProfileAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'small' | 'medium' | 'large' | 'xlarge';
  onPress?: () => void;
  showEditBadge?: boolean;
}

const SIZES = {
  small: 40,
  medium: 64,
  large: 96,
  xlarge: 120,
};

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  name,
  avatarUrl,
  size = 'large',
  onPress,
  showEditBadge = false,
}) => {
  const { colors, typography } = useAppTheme();
  const styles = createStyles(colors, typography);
  const dimension = SIZES[size];
  const initial = name ? name.trim().charAt(0).toUpperCase() : 'P';

  const avatarContent = (
    <View
      style={[
        styles.container,
        {
          width: dimension,
          height: dimension,
          borderRadius: dimension / 2,
        },
      ]}
    >
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl.startsWith('/') ? `${apiClient.defaults.baseURL?.replace(/\/api\/v1$/, '')}${avatarUrl}` : avatarUrl }}
          style={[
            styles.image,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
            },
          ]}
          resizeMode="cover"
          testID="profile-avatar-image"
        />
      ) : (
        <View
          style={[
            styles.fallback,
            {
              width: dimension,
              height: dimension,
              borderRadius: dimension / 2,
            },
          ]}
          testID="profile-avatar-fallback"
        >
          <Text
            style={[
              styles.initialText,
              size === 'small' && typography.body,
              size === 'medium' && typography.h3,
              size === 'large' && typography.h2,
              size === 'xlarge' && typography.h1,
            ]}
          >
            {initial}
          </Text>
        </View>
      )}

      {showEditBadge && (
        <View style={styles.editBadge}>
          <Text style={styles.editBadgeIcon}>📷</Text>
        </View>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        testID="profile-avatar-touchable"
      >
        {avatarContent}
      </TouchableOpacity>
    );
  }

  return avatarContent;
};

const createStyles = (colors: ThemeColors, typography: ThemeTypography) => StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: colors.surfaceSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  image: {
    borderWidth: 2,
    borderColor: colors.border,
  },
  fallback: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.border,
  },
  initialText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: colors.surface,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  editBadgeIcon: {
    fontSize: 16,
  },
});
