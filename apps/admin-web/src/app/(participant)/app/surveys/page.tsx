'use client';

import { ClipboardList } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantSurveysPlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="Feedback & Surveys"
      description="Conference and session feedback forms will appear here."
      icon={<ClipboardList className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
