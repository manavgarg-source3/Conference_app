export type RootStackParamList = {
  Login: undefined;
  Conferences: undefined;
  ConferenceDashboard: {
    membershipId: string;
    conferenceEditionId: string;
  };
  Schedule: {
    conferenceEditionId: string;
  };
  SessionDetail: {
    conferenceEditionId: string;
    sessionId: string;
    sessionTitle?: string;
  };
  Announcements: {
    conferenceEditionId: string;
  };
  AnnouncementDetail: {
    conferenceEditionId: string;
    announcementId: string;
  };
  Attendance: {
    conferenceEditionId: string;
  };
  Venues: {
    conferenceEditionId: string;
  };
  VenueDetail: {
    conferenceEditionId: string;
    venueId: string;
  };
  ConferenceMap: {
    conferenceEditionId: string;
    focusLocation?: {
      latitude: number;
      longitude: number;
      title: string;
      subtitle?: string;
      category?: string;
      floorPlanUrl?: string | null;
      indoorX?: number | null;
      indoorY?: number | null;
    };
    categoryFilter?: string;
  };
  Surveys: {
    conferenceEditionId: string;
  };
  SurveyDetail: {
    conferenceEditionId: string;
    surveyId: string;
    surveyTitle?: string;
  };
  Profile: {
    conferenceEditionId?: string;
  };
  EditProfile: {
    conferenceEditionId?: string;
  };
  ProfilePhoto: undefined;
  MyConferences: undefined;
  Preferences: undefined;
  AccountSecurity: undefined;
  HelpdeskDashboard: {
    conferenceEditionId: string;
  };
  CreateTicket: {
    conferenceEditionId: string;
    initialCategory?: string;
    sessionId?: string;
    sessionTitle?: string;
  };
  TicketDetail: {
    conferenceEditionId: string;
    ticketId: string;
    ticketNumber?: string;
  };
  Notifications: {
    conferenceEditionId?: string;
  };
  MyCertificates: {
    conferenceEditionId: string;
  };
  CertificateDetail: {
    conferenceEditionId: string;
    certificateId: string;
  };
  AdminDashboard: {
    membershipId: string;
    conferenceEditionId: string;
  };
  AdminScanner: {
    conferenceEditionId: string;
    sessionId?: string;
    sessionTitle?: string;
  };
  AdminManualCheckin: {
    conferenceEditionId: string;
  };
  AdminSessionAttendance: {
    conferenceEditionId: string;
  };
  AdminSessionAttendanceDetail: {
    conferenceEditionId: string;
    sessionId: string;
    sessionTitle?: string;
  };
  AdminAttendanceHub: {
    conferenceEditionId: string;
    initialTab?: 'overview' | 'events' | 'reports';
  };
  AdminParticipantAttendanceHistory: {
    conferenceEditionId: string;
    registrationId: string;
    participantName?: string;
  };
  StaffParticipants: {
    conferenceEditionId: string;
  };
  StaffParticipantDetail: {
    conferenceEditionId: string;
    membershipId: string;
  };
  StaffParticipantForm: {
    conferenceEditionId: string;
    mode: 'create' | 'edit';
    membershipId?: string;
  };
  StaffSpeakers: {
    conferenceEditionId: string;
  };
  StaffSpeakerDetail: {
    conferenceEditionId: string;
    speakerId: string;
  };
  StaffSpeakerForm: {
    conferenceEditionId: string;
    mode: 'create' | 'edit';
    speakerId?: string;
  };
  StaffDirectory: {
    conferenceEditionId: string;
  };
  StaffDetail: {
    conferenceEditionId: string;
    membershipId: string;
  };
  StaffForm: {
    conferenceEditionId: string;
    mode: 'create' | 'edit';
    membershipId?: string;
    availableRoles?: Array<{ code: string; name: string }>;
  };
  StaffPermissionsPortal: {
    conferenceEditionId: string;
    membershipId: string;
  };
  StaffProgramme: {
    conferenceEditionId: string;
    initialTab?: 'sessions' | 'schedule' | 'tracks';
  };
  StaffProgrammeSessionDetail: {
    conferenceEditionId: string;
    sessionId: string;
  };
  StaffProgrammeSessionForm: {
    conferenceEditionId: string;
    mode: 'create' | 'edit';
    sessionId?: string;
  };
  StaffProgrammeSpeakerAssign: {
    conferenceEditionId: string;
    sessionId: string;
  };
  AdminAnnouncements: {
    conferenceEditionId: string;
  };
  AdminAnnouncementDetail: {
    conferenceEditionId: string;
    announcementId: string;
  };
  AdminAnnouncementForm: {
    conferenceEditionId: string;
    mode: 'create' | 'edit';
    announcementId?: string;
  };
  AdminNotifications: {
    conferenceEditionId: string;
  };
  AdminNotificationDetail: {
    conferenceEditionId: string;
    campaignId: string;
  };
  AdminNotificationForm: {
    conferenceEditionId: string;
    mode: 'create' | 'edit';
    campaignId?: string;
  };
  AdminNotificationTemplates: {
    conferenceEditionId: string;
  };
};
