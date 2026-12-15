'use client';

import { Lock } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantSecurityPlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="Account Security & Passwords"
      description="Password management and active device session controls will appear here."
      icon={<Lock className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
