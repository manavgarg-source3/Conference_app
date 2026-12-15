'use client';

import { UserCog } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantProfilePlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="Profile & Settings"
      description="Your participant profile details, organization info, and app preferences will appear here."
      icon={<UserCog className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
