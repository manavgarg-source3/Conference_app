import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../features/auth/AuthContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ConferencesScreen } from '../screens/conferences/ConferencesScreen';
import { ConferenceDashboardScreen } from '../screens/dashboard/ConferenceDashboardScreen';
import { LoadingScreen } from '../components/LoadingScreen';
import type { RootStackParamList } from '../types/navigation';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen message="Restoring session..." />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <>
            <Stack.Screen name="Conferences" component={ConferencesScreen} />
            <Stack.Screen
              name="ConferenceDashboard"
              component={ConferenceDashboardScreen}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

