'use client';

import { Award } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantCertificatesPlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="My Certificates"
      description="Your issued conference certificates and downloadable PDF credentials will appear here."
      icon={<Award className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
