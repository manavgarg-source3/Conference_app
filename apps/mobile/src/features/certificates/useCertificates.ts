import { useQuery } from '@tanstack/react-query';
import { certificateMobileApi } from '../../api/certificate.api';
import { useAuth } from '../auth/AuthContext';

export function useMyCertificates(
  conferenceEditionId: string | undefined,
  params: { page?: number; limit?: number; q?: string } = {}
) {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['certificates', user?.id, conferenceEditionId, params],
    queryFn: () => certificateMobileApi.listMyCertificates(conferenceEditionId!, params),
    enabled: Boolean(isAuthenticated && user?.id && conferenceEditionId),
    staleTime: 60 * 1000,
  });
}

export function useMyCertificateDetail(
  conferenceEditionId: string | undefined,
  certificateId: string | undefined
) {
  const { user, isAuthenticated } = useAuth();
  return useQuery({
    queryKey: ['certificates', 'detail', user?.id, conferenceEditionId, certificateId],
    queryFn: async () => {
      const detail = await certificateMobileApi.getMyCertificate(
        conferenceEditionId!,
        certificateId!
      );
      if (detail.status === 'REVOKED' && user?.id) {
        await certificateMobileApi.removeCachedCertificatePdf(user.id, detail.id);
      }
      return detail;
    },
    enabled: Boolean(isAuthenticated && user?.id && conferenceEditionId && certificateId),
    staleTime: 30 * 1000,
  });
}
