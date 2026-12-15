'use client';

import { MapPin } from 'lucide-react';
import { PlannedModuleScreen } from '@/features/participant-web/components/PlannedModuleScreen';

export default function ParticipantVenuesPlaceholderPage() {
  return (
    <PlannedModuleScreen
      title="Venue Map"
      description="Interactive campus map, conference buildings, rooms, and transport details will appear here."
      icon={<MapPin className="h-6 w-6" aria-hidden="true" />}
    />
  );
}
