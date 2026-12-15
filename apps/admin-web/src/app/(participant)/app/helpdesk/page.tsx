'use client';

import { LifeBuoy } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantHelpdeskPlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="Help & Support"
      description="Your support tickets, helpdesk messages, and conference assistance will appear here."
      icon={<LifeBuoy className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
