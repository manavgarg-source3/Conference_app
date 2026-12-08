'use client';

import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Mail,
  ShieldBan,
  Users,
} from 'lucide-react';
import type { SpeakerDirectoryFilters, SpeakerOverviewAnalytics } from '../api/speaker-types';
import { Card } from '@/components/ui/card';

interface SpeakerOverviewDashboardProps {
  analytics: SpeakerOverviewAnalytics | undefined;
  isLoading: boolean;
  onApplyQuickFilter: (filter: Partial<SpeakerDirectoryFilters>) => void;
}

export function SpeakerOverviewDashboard({
  analytics,
  isLoading,
  onApplyQuickFilter,
}: SpeakerOverviewDashboardProps) {
  if (isLoading) {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} style={{ height: '84px', borderRadius: '12px', backgroundColor: '#f1f5f9' }} />
        ))}
      </div>
    );
  }

  if (!analytics) return null;

  const { kpis, distribution, sessions, needsAttention, recentActivity } = analytics;

  const kpiCards: Array<{
    label: string;
    value: number;
    icon: React.ComponentType<{ size?: number }>;
    color: string;
    bg: string;
    filter: Partial<SpeakerDirectoryFilters>;
  }> = [
    {
      label: 'Total Speakers',
      value: kpis.totalSpeakers,
      icon: Users,
      color: '#4338ca',
      bg: '#eef2ff',
      filter: { status: undefined, invitationStatus: undefined, sessionFilter: undefined, accountStatus: undefined, missingProfile: undefined },
    },
    {
      label: 'Confirmed Speakers',
      value: kpis.activeSpeakers,
      icon: CheckCircle2,
      color: '#059669',
      bg: '#ecfdf5',
      filter: { status: 'CONFIRMED', invitationStatus: undefined, sessionFilter: undefined, accountStatus: undefined, missingProfile: undefined },
    },
    {
      label: 'Pending Invitations',
      value: kpis.pendingInvitations,
      icon: Mail,
      color: '#0284c7',
      bg: '#e0f2fe',
      filter: { invitationStatus: 'SENT', status: undefined, sessionFilter: undefined, accountStatus: undefined, missingProfile: undefined },
    },
    {
      label: 'Assigned to Sessions',
      value: kpis.speakersWithSessions,
      icon: Calendar,
      color: '#7c3aed',
      bg: '#f5f3ff',
      filter: { sessionFilter: 'ASSIGNED', status: undefined, invitationStatus: undefined, accountStatus: undefined, missingProfile: undefined },
    },
    {
      label: 'Unassigned Speakers',
      value: kpis.speakersWithoutSessions,
      icon: Clock,
      color: '#d97706',
      bg: '#fef3c7',
      filter: { sessionFilter: 'UNASSIGNED', status: undefined, invitationStatus: undefined, accountStatus: undefined, missingProfile: undefined },
    },
    {
      label: 'Revoked Accounts',
      value: kpis.revokedAccounts,
      icon: ShieldBan,
      color: '#dc2626',
      bg: '#fef2f2',
      filter: { accountStatus: 'SUSPENDED', status: undefined, invitationStatus: undefined, sessionFilter: undefined, missingProfile: undefined },
    },
  ];

  const attentionItems = [
    {
      label: `${needsAttention.pendingInvitationsCount} pending invitations`,
      count: needsAttention.pendingInvitationsCount,
      filter: { invitationStatus: 'SENT' as const },
    },
    {
      label: `${needsAttention.expiredOrFailedInvitationsCount} expired/failed invitations`,
      count: needsAttention.expiredOrFailedInvitationsCount,
      filter: { invitationStatus: 'FAILED' as const },
    },
    {
      label: `${needsAttention.missingProfilesCount} incomplete profiles`,
      count: needsAttention.missingProfilesCount,
      filter: { missingProfile: 'true' as const },
    },
    {
      label: `${needsAttention.unassignedSpeakersCount} without sessions`,
      count: needsAttention.unassignedSpeakersCount,
      filter: { sessionFilter: 'UNASSIGNED' as const },
    },
    {
      label: `${needsAttention.revokedAccountsCount} revoked accounts`,
      count: needsAttention.revokedAccountsCount,
      filter: { accountStatus: 'SUSPENDED' as const },
    },
  ].filter((item) => item.count > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* KPI Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onApplyQuickFilter(kpi.filter)}
              style={{
                textAlign: 'left',
                backgroundColor: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '12px',
                padding: '14px 16px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                transition: 'border-color 120ms ease, box-shadow 120ms ease',
              }}
            >
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  backgroundColor: kpi.bg,
                  color: kpi.color,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={18} />
              </div>
              <div>
                <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.1 }}>{kpi.value}</div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>{kpi.label}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Needs Attention Bar */}
      {attentionItems.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '8px',
            padding: '10px 14px',
            borderRadius: '10px',
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700, color: '#92400e' }}>
            <AlertTriangle size={15} /> Needs Attention:
          </span>
          {attentionItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onApplyQuickFilter(item.filter)}
              style={{
                border: '1px solid #fcd34d',
                backgroundColor: '#ffffff',
                color: '#78350f',
                fontSize: '0.75rem',
                fontWeight: 600,
                padding: '3px 10px',
                borderRadius: '999px',
                cursor: 'pointer',
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* Compact Breakdown & Recent Activity */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
        <Card style={{ padding: '14px 16px' }}>
          <strong style={{ fontSize: '0.84rem', color: '#0f172a', display: 'block', marginBottom: '10px' }}>
            Speaker Distribution &amp; Sessions
          </strong>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
            {distribution.byType.map((t) => (
              <button
                key={t.speakerType}
                type="button"
                onClick={() => onApplyQuickFilter({ speakerType: t.speakerType === 'Unspecified' ? undefined : t.speakerType })}
                style={{
                  fontSize: '0.73rem',
                  padding: '3px 9px',
                  borderRadius: '999px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                  color: '#334155',
                  cursor: 'pointer',
                }}
              >
                {t.speakerType}: <strong>{t.count}</strong>
              </button>
            ))}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#64748b', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
            <span>Total Assignments: <strong style={{ color: '#0f172a' }}>{sessions.totalSessionAssignments}</strong></span>
            <span>Upcoming Sessions: <strong style={{ color: '#0f172a' }}>{sessions.upcomingSessionsCount}</strong></span>
            <span>Multi-Session: <strong style={{ color: '#0f172a' }}>{sessions.multiSessionSpeakersCount}</strong></span>
          </div>
        </Card>

        <Card style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <History size={14} style={{ color: '#64748b' }} />
            <strong style={{ fontSize: '0.84rem', color: '#0f172a' }}>Recent Speaker Activity</strong>
          </div>
          {recentActivity.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>No recent speaker activity recorded.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '110px', overflowY: 'auto' }}>
              {recentActivity.slice(0, 5).map((act) => (
                <div key={act.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: '#334155' }}>
                  <span>
                    <strong>{act.action}</strong>
                    {act.actorName ? ` · ${act.actorName}` : ''}
                  </span>
                  <span style={{ color: '#94a3b8' }}>
                    {new Date(act.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
