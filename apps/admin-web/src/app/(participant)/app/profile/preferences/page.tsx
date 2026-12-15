'use client';

import { SlidersHorizontal } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantPreferencesPlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="Preferences & Notifications"
      description="Appearance theme, notification, and email alert preferences will appear here."
      icon={<SlidersHorizontal className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
