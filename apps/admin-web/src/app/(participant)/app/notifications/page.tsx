'use client';

import { Bell } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantNotificationsPlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="Notification Centre"
      description="Your conference notification inbox, unread alerts, and delivery preferences will appear here."
      icon={<Bell className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
