import React from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../features/auth/AuthContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { ConferencesScreen } from '../screens/conferences/ConferencesScreen';
import { ConferenceDashboardScreen } from '../screens/dashboard/ConferenceDashboardScreen';
import { ScheduleScreen, SessionDetailScreen } from '../screens/schedule';
import { AnnouncementsScreen, AnnouncementDetailScreen } from '../screens/announcements';
import { AttendanceScreen } from '../screens/attendance';
import { VenuesScreen, VenueDetailScreen, ConferenceMapScreen } from '../screens/venues';
import { SurveysScreen, SurveyDetailScreen } from '../screens/surveys';
import {
  ProfileScreen,
  EditProfileScreen,
  ProfilePhotoScreen,
  MyConferencesScreen,
  PreferencesScreen,
  AccountSecurityScreen,
} from '../screens/profile';
import {
  HelpdeskDashboardScreen,
  CreateTicketScreen,
  TicketDetailScreen,
} from '../screens/helpdesk';
import { NotificationsScreen } from '../screens/notifications';
import {
  MyCertificatesScreen,
  CertificateDetailScreen,
} from '../screens/certificates';
import {
  AdminDashboardScreen,
  AdminScannerScreen,
  AdminManualCheckinScreen,
  AdminSessionAttendanceScreen,
  AdminSessionAttendanceDetailScreen,
  AdminAttendanceHubScreen,
  AdminParticipantAttendanceHistoryScreen,
  StaffParticipantsScreen,
  StaffParticipantDetailScreen,
  StaffParticipantFormScreen,
  StaffSpeakersScreen,
  StaffSpeakerDetailScreen,
  StaffSpeakerFormScreen,
  StaffDirectoryScreen,
  StaffDetailScreen,
  StaffFormScreen,
  StaffPermissionsPortalScreen,
  StaffProgrammeScreen,
  StaffProgrammeSessionDetailScreen,
  StaffProgrammeSessionFormScreen,
  StaffProgrammeSpeakerAssignScreen,
  AdminAnnouncementsScreen,
  AdminAnnouncementDetailScreen,
  AdminAnnouncementFormScreen,
  AdminNotificationsScreen,
  AdminNotificationDetailScreen,
  AdminNotificationFormScreen,
  AdminNotificationTemplatesScreen,
} from '../screens/admin';
import { navigationRef } from '../features/notifications/notification-navigation.service';
import { LoadingScreen } from '../components/LoadingScreen';
import type { RootStackParamList } from '../types/navigation';
import { useAppTheme } from '../theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

export const RootNavigator: React.FC = () => {
  const { isAuthenticated, isInitializing, isLoading } = useAuth();
  const { colors, isDark } = useAppTheme();

  if (isInitializing ?? isLoading) {
    return <LoadingScreen message="Restoring session..." />;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={{
        ...(isDark ? DarkTheme : DefaultTheme),
        colors: {
          ...(isDark ? DarkTheme : DefaultTheme).colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.textPrimary,
          border: colors.border,
          notification: colors.error,
        },
      }}
    >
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
            <Stack.Screen
              name="Schedule"
              component={ScheduleScreen}
            />
            <Stack.Screen
              name="SessionDetail"
              component={SessionDetailScreen}
            />
            <Stack.Screen
              name="Announcements"
              component={AnnouncementsScreen}
            />
            <Stack.Screen
              name="AnnouncementDetail"
              component={AnnouncementDetailScreen}
            />
            <Stack.Screen
              name="Attendance"
              component={AttendanceScreen}
            />
            <Stack.Screen
              name="Venues"
              component={VenuesScreen}
            />
            <Stack.Screen
              name="VenueDetail"
              component={VenueDetailScreen}
            />
            <Stack.Screen
              name="ConferenceMap"
              component={ConferenceMapScreen}
            />
            <Stack.Screen
              name="Surveys"
              component={SurveysScreen}
            />
            <Stack.Screen
              name="SurveyDetail"
              component={SurveyDetailScreen}
            />
            <Stack.Screen
              name="Profile"
              component={ProfileScreen}
            />
            <Stack.Screen
              name="EditProfile"
              component={EditProfileScreen}
            />
            <Stack.Screen
              name="ProfilePhoto"
              component={ProfilePhotoScreen}
            />
            <Stack.Screen
              name="MyConferences"
              component={MyConferencesScreen}
            />
            <Stack.Screen
              name="Preferences"
              component={PreferencesScreen}
            />
            <Stack.Screen
              name="AccountSecurity"
              component={AccountSecurityScreen}
            />
            <Stack.Screen
              name="HelpdeskDashboard"
              component={HelpdeskDashboardScreen}
            />
            <Stack.Screen
              name="CreateTicket"
              component={CreateTicketScreen}
            />
            <Stack.Screen
              name="TicketDetail"
              component={TicketDetailScreen}
            />
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
            />
            <Stack.Screen
              name="MyCertificates"
              component={MyCertificatesScreen}
            />
            <Stack.Screen
              name="CertificateDetail"
              component={CertificateDetailScreen}
            />
            {/* Admin & Staff Role-Based Screens */}
            <Stack.Screen
              name="AdminDashboard"
              component={AdminDashboardScreen}
            />
            <Stack.Screen
              name="AdminScanner"
              component={AdminScannerScreen}
            />
            <Stack.Screen
              name="AdminManualCheckin"
              component={AdminManualCheckinScreen}
            />
            <Stack.Screen
              name="AdminSessionAttendance"
              component={AdminSessionAttendanceScreen}
            />
            <Stack.Screen
              name="StaffParticipants"
              component={StaffParticipantsScreen}
            />
            <Stack.Screen
              name="StaffParticipantDetail"
              component={StaffParticipantDetailScreen}
            />
            <Stack.Screen
              name="StaffParticipantForm"
              component={StaffParticipantFormScreen}
            />
            <Stack.Screen
              name="StaffSpeakers"
              component={StaffSpeakersScreen}
            />
            <Stack.Screen
              name="StaffSpeakerDetail"
              component={StaffSpeakerDetailScreen}
            />
            <Stack.Screen
              name="StaffSpeakerForm"
              component={StaffSpeakerFormScreen}
            />
            <Stack.Screen
              name="StaffDirectory"
              component={StaffDirectoryScreen}
            />
            <Stack.Screen
              name="StaffDetail"
              component={StaffDetailScreen}
            />
            <Stack.Screen
              name="StaffForm"
              component={StaffFormScreen}
            />
            <Stack.Screen
              name="StaffPermissionsPortal"
              component={StaffPermissionsPortalScreen}
            />
            <Stack.Screen
              name="StaffProgramme"
              component={StaffProgrammeScreen}
            />
            <Stack.Screen
              name="StaffProgrammeSessionDetail"
              component={StaffProgrammeSessionDetailScreen}
            />
            <Stack.Screen
              name="StaffProgrammeSessionForm"
              component={StaffProgrammeSessionFormScreen}
            />
            <Stack.Screen
              name="StaffProgrammeSpeakerAssign"
              component={StaffProgrammeSpeakerAssignScreen}
            />
            <Stack.Screen
              name="AdminSessionAttendanceDetail"
              component={AdminSessionAttendanceDetailScreen}
            />
            <Stack.Screen
              name="AdminAttendanceHub"
              component={AdminAttendanceHubScreen}
            />
            <Stack.Screen
              name="AdminParticipantAttendanceHistory"
              component={AdminParticipantAttendanceHistoryScreen}
            />
            <Stack.Screen name="AdminAnnouncements" component={AdminAnnouncementsScreen} />
            <Stack.Screen name="AdminAnnouncementDetail" component={AdminAnnouncementDetailScreen} />
            <Stack.Screen name="AdminAnnouncementForm" component={AdminAnnouncementFormScreen} />
            <Stack.Screen name="AdminNotifications" component={AdminNotificationsScreen} />
            <Stack.Screen
              name="AdminNotificationDetail"
              component={AdminNotificationDetailScreen}
            />
            <Stack.Screen name="AdminNotificationForm" component={AdminNotificationFormScreen} />
            <Stack.Screen
              name="AdminNotificationTemplates"
              component={AdminNotificationTemplatesScreen}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
