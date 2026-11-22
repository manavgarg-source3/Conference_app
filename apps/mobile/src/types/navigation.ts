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
};
