'use client';

import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  participantAttendanceApi,
  type AttendanceTokenResponse,
  type GeofenceCheckInPayload,
  type GeofenceCheckInResponse,
  type ParticipantAttendanceResponse,
} from '../api/participant-attendance';
import { ParticipantApiError } from '../api/participant-client';

export const participantAttendanceQueryKeys = {
  token: (editionId?: string, userId?: string) =>
    ['participant', 'attendance-token', editionId, userId] as const,
  myAttendance: (editionId?: string, userId?: string) =>
    ['participant', 'me-attendance', editionId, userId] as const,
};

export type GeofenceOutcome =
  | {
      status: 'success';
      message: string;
      result: GeofenceCheckInResponse;
    }
  | {
      status: 'error';
      code: string;
      message: string;
    };

function mapGeolocationError(err: GeolocationPositionError): { code: string; message: string } {
  switch (err.code) {
    case 1: // PERMISSION_DENIED
      return {
        code: 'LOCATION_PERMISSION_DENIED',
        message:
          'Location access was denied. Allow location permission in your browser settings to verify venue proximity, or present your QR pass at the desk.',
      };
    case 2: // POSITION_UNAVAILABLE
      return {
        code: 'LOCATION_UNAVAILABLE',
        message:
          'Unable to determine your location right now. Move near an open window or entrance and try again.',
      };
    case 3: // TIMEOUT
      return {
        code: 'LOCATION_TIMEOUT',
        message:
          'Location request timed out before GPS accuracy stabilized. Please retry when ready.',
      };
    default:
      return {
        code: 'LOCATION_ERROR',
        message: err.message || 'Location could not be verified.',
      };
  }
}

export function useParticipantAttendance(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const tokenQuery = useQuery<AttendanceTokenResponse>({
    queryKey: participantAttendanceQueryKeys.token(conferenceEditionId, userId),
    queryFn: ({ signal }) => participantAttendanceApi.getToken(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 60_000,
    gcTime: 0, // Never keep signed pass credentials cached after unmount
    refetchInterval: 90_000,
    retry: (failureCount, err) => {
      if (err instanceof ParticipantApiError && (err.status === 404 || err.status === 403 || err.status === 401)) {
        return false;
      }
      return failureCount < 1;
    },
  });

  const attendanceQuery = useQuery<ParticipantAttendanceResponse>({
    queryKey: participantAttendanceQueryKeys.myAttendance(conferenceEditionId, userId),
    queryFn: ({ signal }) =>
      participantAttendanceApi.getMyAttendance(conferenceEditionId!, signal),
    enabled: Boolean(conferenceEditionId && userId),
    staleTime: 60_000,
    retry: (failureCount, err) => {
      if (err instanceof ParticipantApiError && (err.status === 404 || err.status === 403 || err.status === 401)) {
        return false;
      }
      return failureCount < 1;
    },
  });

  useEffect(() => {
    const expiresIn = tokenQuery.data?.expiresIn;
    if (!tokenQuery.data?.token || !expiresIn || expiresIn <= 0) {
      return;
    }

    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [tokenQuery.data?.token, tokenQuery.data?.expiresIn, tokenQuery.dataUpdatedAt]);

  const rawToken = tokenQuery.data?.token ?? null;
  const expiresIn = tokenQuery.data?.expiresIn ?? 0;
  const issuedAt = tokenQuery.dataUpdatedAt > 0 ? tokenQuery.dataUpdatedAt : nowMs;
  const elapsedSec = Math.max(0, Math.floor((nowMs - issuedAt) / 1000));
  const remainingSeconds =
    rawToken && expiresIn > 0 ? Math.max(0, expiresIn - elapsedSec) : 0;
  const hasValidToken = Boolean(rawToken && remainingSeconds > 0);
  const isTokenExpired = Boolean(rawToken && remainingSeconds <= 0);

  const refetchAll = useCallback(async () => {
    await Promise.all([tokenQuery.refetch(), attendanceQuery.refetch()]);
  }, [tokenQuery, attendanceQuery]);

  return {
    token: hasValidToken ? rawToken : null,
    isLiveToken: hasValidToken,
    isTokenExpired,
    remainingSeconds,
    tokenQuery,
    attendanceData: attendanceQuery.data ?? null,
    attendanceQuery,
    refetchAll,
    invalidateAttendance: () =>
      queryClient.invalidateQueries({
        queryKey: participantAttendanceQueryKeys.myAttendance(conferenceEditionId, userId),
      }),
  };
}

export function useGeofenceCheckIn(
  conferenceEditionId: string | undefined,
  userId: string | undefined,
) {
  const queryClient = useQueryClient();
  const [isLocating, setIsLocating] = useState(false);
  const [outcome, setOutcome] = useState<GeofenceOutcome | null>(null);

  useEffect(() => {
    setOutcome(null);
    setIsLocating(false);
  }, [conferenceEditionId, userId]);

  const mutation = useMutation<GeofenceCheckInResponse, unknown, GeofenceCheckInPayload>({
    mutationFn: async (payload) => {
      if (!conferenceEditionId) {
        throw new Error('Conference edition context is required.');
      }
      return participantAttendanceApi.geofenceCheckIn(conferenceEditionId, payload);
    },
    onSuccess: (result) => {
      setOutcome({
        status: 'success',
        message: `Checked in at ${result.geofenceName} (${result.distanceMeters}m from checkpoint).`,
        result,
      });
      void queryClient.invalidateQueries({
        queryKey: participantAttendanceQueryKeys.myAttendance(conferenceEditionId, userId),
      });
    },
    onError: (err) => {
      const code = err instanceof ParticipantApiError ? err.code : 'GEOFENCE_CHECKIN_FAILED';
      const message =
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not verify location check-in. Your attendance has not been recorded.';
      setOutcome({
        status: 'error',
        code,
        message,
      });
    },
  });

  const startLocationCheckIn = useCallback(() => {
    if (!conferenceEditionId || !userId || isLocating || mutation.isPending) {
      return;
    }

    const geolocation =
      typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    if (!geolocation || typeof geolocation.getCurrentPosition !== 'function') {
      setOutcome({
        status: 'error',
        code: 'GEOLOCATION_UNSUPPORTED',
        message:
          'Browser location services are not supported or disabled in this browser.',
      });
      return;
    }

    setOutcome(null);
    setIsLocating(true);

    geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const accuracyMeters =
          Number.isFinite(position.coords.accuracy) && position.coords.accuracy > 0
            ? position.coords.accuracy
            : undefined;
        mutation.mutate({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          ...(accuracyMeters !== undefined ? { accuracyMeters } : {}),
        });
      },
      (geoErr) => {
        setIsLocating(false);
        const mapped = mapGeolocationError(geoErr);
        setOutcome({
          status: 'error',
          code: mapped.code,
          message: mapped.message,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 12_000,
        maximumAge: 0,
      },
    );
  }, [conferenceEditionId, isLocating, mutation, userId]);

  return {
    isPending: isLocating || mutation.isPending,
    isLocating,
    isSubmitting: mutation.isPending,
    outcome,
    clearOutcome: () => setOutcome(null),
    startLocationCheckIn,
  };
}
