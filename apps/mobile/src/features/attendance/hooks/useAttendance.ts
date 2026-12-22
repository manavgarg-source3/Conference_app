import { useQuery } from '@tanstack/react-query';
import { attendanceApi } from '../../../api/attendance.api';
import { useAuth } from '../../auth/AuthContext';
import { useNetworkStatus } from '../../network/useNetworkStatus';
import type { ParticipantAttendanceData, AttendanceTokenData } from '../../../types/attendance';

export const attendanceQueryKeys = {
  token: (editionId: string, userId: string) => ['attendance', 'token', editionId, userId] as const,
  myAttendance: (editionId: string, userId: string) => ['attendance', 'me', editionId, userId] as const,
};

export function useAttendance(conferenceEditionId: string) {
  const { user, memberships } = useAuth();
  const { isConnected } = useNetworkStatus();
  const userId = user?.id || 'anonymous';

  const activeMembership = memberships.find(
    (m) =>
      m.conferenceEditionId === conferenceEditionId ||
      m.conference?.id === conferenceEditionId
  );

  // 1. Live Signed Attendance Token (JWT with 2-minute validity)
  const tokenQuery = useQuery<AttendanceTokenData>({
    queryKey: attendanceQueryKeys.token(conferenceEditionId, userId),
    queryFn: () => attendanceApi.getToken(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && user?.id && isConnected),
    staleTime: 1000 * 60, // 60 seconds
    refetchInterval: isConnected ? 1000 * 90 : false, // Auto-refresh before 120s expiration
    retry: 1,
  });

  // 2. Participant Attendance History & Certificate Progress
  const attendanceQuery = useQuery<ParticipantAttendanceData>({
    queryKey: attendanceQueryKeys.myAttendance(conferenceEditionId, userId),
    queryFn: () => attendanceApi.getMyAttendance(conferenceEditionId),
    enabled: Boolean(conferenceEditionId && user?.id),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const isLiveToken = Boolean(tokenQuery.data?.token && isConnected);
  const passType =
    attendanceQuery.data?.participantProfile?.passType ??
    tokenQuery.data?.passType ??
    activeMembership?.passType ??
    'BOTH';

  // Deterministic fallback QR code string when offline or token call is unavailable
  const fallbackQRValue = activeMembership
    ? `OFFLINE_PASS:${conferenceEditionId}:${activeMembership.registrationId}:${activeMembership.id}:${passType}`
    : `OFFLINE_PASS:${conferenceEditionId}:${userId}:${passType}`;

  const qrValue = isLiveToken && tokenQuery.data?.token ? tokenQuery.data.token : fallbackQRValue;

  const refetch = async () => {
    await Promise.all([
      tokenQuery.refetch(),
      attendanceQuery.refetch(),
    ]);
  };

  return {
    qrValue,
    isLiveToken,
    passType,
    expiresIn: tokenQuery.data?.expiresIn ?? 0,
    attendanceData: attendanceQuery.data,
    membership: activeMembership,
    isLoading: tokenQuery.isLoading || attendanceQuery.isLoading,
    isRefetching: tokenQuery.isRefetching || attendanceQuery.isRefetching,
    refetch,
  };
}
