import React from 'react';
import { Badge } from '../../../components';
import type { AnnouncementPriority } from '../../../types/announcement';

export interface PriorityBadgeProps {
  priority: AnnouncementPriority;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority }) => {
  switch (priority) {
    case 'URGENT':
      return <Badge label="URGENT" variant="error" />;
    case 'IMPORTANT':
      return <Badge label="IMPORTANT" variant="warning" />;
    case 'NORMAL':
    default:
      return <Badge label="ANNOUNCEMENT" variant="neutral" />;
  }
};
