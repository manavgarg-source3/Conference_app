import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors as lightColors, darkColors, type ThemeColors } from './colors';
import { createTypography, type ThemeTypography } from './typography';

export type ThemePreference = 'system' | 'light' | 'dark';

interface AppThemeValue {
  preference: ThemePreference;
  isDark: boolean;
  colors: ThemeColors;
  typography: ThemeTypography;
  setPreference: (preference: ThemePreference) => Promise<void>;
}

const THEME_STORAGE_KEY = '@conference_platform_theme_preference';
const defaultThemeValue: AppThemeValue = {
  preference: 'system',
  isDark: false,
  colors: lightColors,
  typography: createTypography(lightColors),
  setPreference: async () => undefined,
};
const AppThemeContext = createContext<AppThemeValue>(defaultThemeValue);

export const AppThemeProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let isMounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (isMounted && (stored === 'system' || stored === 'light' || stored === 'dark')) {
          setPreferenceState(stored);
        }
      })
      .catch(() => undefined);
    return () => {
      isMounted = false;
    };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    setPreferenceState(next);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Keep the current choice active for this session if persistence is unavailable.
    }
  }, []);

  const isDark = preference === 'system' ? systemColorScheme === 'dark' : preference === 'dark';
  const themeColors = isDark ? darkColors : lightColors;
  const themeTypography = useMemo(() => createTypography(themeColors), [themeColors]);
  const value = useMemo(() => ({
    preference,
    isDark,
    colors: themeColors,
    typography: themeTypography,
    setPreference,
  }), [preference, isDark, themeColors, themeTypography, setPreference]);

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
};

export const useAppTheme = (): AppThemeValue => {
  return useContext(AppThemeContext);
};
