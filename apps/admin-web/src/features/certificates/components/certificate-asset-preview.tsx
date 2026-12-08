'use client';

import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { useSession } from '@/components/providers/session-provider';
import { certificateApi } from '../api/certificate-api';

interface CertificateAssetPreviewProps {
  editionId: string;
  assetId: string | null | undefined;
  alt: string;
  className?: string;
}

export function CertificateAssetPreview({
  editionId,
  assetId,
  alt,
  className = 'h-full w-full object-contain',
}: CertificateAssetPreviewProps) {
  const { accessToken } = useSession();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!accessToken || !editionId || !assetId) {
      setObjectUrl(null);
      return;
    }

    const controller = new AbortController();
    let createdUrl: string | null = null;
    setFailed(false);

    void certificateApi
      .fetchAssetObjectUrl(accessToken, editionId, assetId, controller.signal)
      .then((url) => {
        createdUrl = url;
        setObjectUrl(url);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFailed(true);
      });

    return () => {
      controller.abort();
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [accessToken, editionId, assetId]);

  if (!assetId || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-zinc-100 text-zinc-400">
        <ImageIcon className="h-5 w-5" />
      </div>
    );
  }

  if (!objectUrl) {
    return <div className="h-full w-full animate-pulse bg-zinc-100" />;
  }

  return <img src={objectUrl} alt={alt} className={className} draggable={false} />;
}
