'use client';

import { Users, UserCheck, AlertTriangle, CheckCircle2, Clock, Calendar } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { VolunteerDashboardMetrics } from '../api/volunteer-types';

interface VolunteerOverviewCardsProps {
  metrics?: VolunteerDashboardMetrics | null;
  loading?: boolean;
}

export function VolunteerOverviewCards({ metrics, loading }: VolunteerOverviewCardsProps) {
  const cards = [
    {
      label: 'Total volunteers',
      value: metrics?.totalVolunteers ?? 0,
      icon: Users,
    },
    {
      label: 'Active volunteers',
      value: metrics?.activeVolunteers ?? 0,
      icon: UserCheck,
    },
    {
      label: 'Unfilled duties',
      value: metrics?.unfilledDuties ?? 0,
      icon: AlertTriangle,
    },
    {
      label: 'Confirmed shifts',
      value: metrics?.confirmedAssignments ?? 0,
      icon: CheckCircle2,
    },
    {
      label: 'Pending response',
      value: metrics?.pendingConfirmations ?? 0,
      icon: Clock,
    },
    {
      label: 'Present attendance',
      value: metrics?.attendanceStats ? `${metrics.attendanceStats.present} (${metrics.attendanceStats.late} late)` : '0',
      icon: Calendar,
    },
  ];

  return (
    <section className="transport-metrics" aria-label="Volunteer operations summary">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className="transport-metric">
            <Icon size={18} />
            <div>
              <span>{card.label}</span>
              <strong>{loading ? '...' : card.value}</strong>
            </div>
          </Card>
        );
      })}
    </section>
  );
}

