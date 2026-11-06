'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Globe,
  IdCard,
  Mail,
  Shield,
  User,
  Briefcase,
} from 'lucide-react';
import type { ParticipantDetailRecord } from '../api/participant-types';
import {
  AccountStatusBadge,
  ActivationStatusBadge,
  MembershipStatusBadge,
} from './participant-status-badge';
import { Card } from '@/components/ui/card';
import { ParticipantLifecycleActions } from './participant-lifecycle-actions';

interface ParticipantDetailViewProps {
  participant: ParticipantDetailRecord;
  conferenceName?: string;
  conferenceEditionCode?: string;
  conferenceEditionId?: string;
  canUpdate?: boolean;
  canInvite?: boolean;
  canRevoke?: boolean;
}

export function ParticipantDetailView({
  participant,
  conferenceName,
  conferenceEditionCode,
  conferenceEditionId,
  canUpdate = false,
  canInvite = false,
  canRevoke = false,
}: ParticipantDetailViewProps) {
  const registeredDate = new Date(participant.createdAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top back navigation and header */}
      <div>
        <Link
          href="/dashboard/participants"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.82rem',
            color: 'var(--color-brand-700)',
            textDecoration: 'none',
            fontWeight: 600,
            marginBottom: '12px',
          }}
        >
          <ArrowLeft size={16} /> Back to Participants
        </Link>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <p className="eyebrow">PARTICIPANT PROFILE</p>
            <h1 style={{ fontSize: '1.6rem', margin: 0, color: 'var(--color-brand-950)' }}>
              {participant.name}
            </h1>
            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '0.85rem' }}>
              Registration ID: <code style={{ backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', color: '#1e293b' }}>{participant.registrationId}</code>
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MembershipStatusBadge status={participant.membershipStatus} />
            <AccountStatusBadge status={participant.accountStatus} />
            <ActivationStatusBadge status={participant.activationStatus} />
          </div>
        </div>
      </div>

      {conferenceEditionId && <ParticipantLifecycleActions
        participant={participant}
        conferenceEditionId={conferenceEditionId}
        canUpdate={canUpdate}
        canInvite={canInvite}
        canRevoke={canRevoke}
      />}

      {/* Grid of info cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {/* Personal & Account Details */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', marginBottom: '14px' }}>
            <User size={18} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 650 }}>Personal Details</h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.84rem' }}>
            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Full Name
              </span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>{participant.name}</span>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Email Address
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Mail size={14} color="#64748b" />
                <span style={{ color: '#1e293b' }}>{participant.email}</span>
              </div>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Account Activation
              </span>
              <div style={{ marginTop: '4px' }}>
                <ActivationStatusBadge status={participant.activationStatus} />
              </div>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Registered Date
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#475569' }}>
                <Calendar size={14} color="#64748b" />
                <span>{registeredDate}</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Conference Membership Details */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', marginBottom: '14px' }}>
            <IdCard size={18} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 650 }}>Conference Membership</h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.84rem' }}>
            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Conference Edition
              </span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>
                {conferenceName ? `${conferenceName} (${conferenceEditionCode})` : (conferenceEditionCode ?? 'Active Conference')}
              </span>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Registration ID
              </span>
              <code style={{ fontSize: '0.85rem', color: '#0f172a', fontWeight: 700 }}>
                {participant.registrationId}
              </code>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Category
              </span>
              <span style={{ color: '#1e293b' }}>
                {participant.participantCategory || 'Not specified'}
              </span>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Membership Status
              </span>
              <div style={{ marginTop: '4px' }}>
                <MembershipStatusBadge status={participant.membershipStatus} />
              </div>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Assigned Role
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#334155', fontWeight: 500 }}>
                <Shield size={14} color="#64748b" />
                <span>PARTICIPANT (Conference Edition Role)</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Professional Profile */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '12px', marginBottom: '14px' }}>
            <Briefcase size={18} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 650 }}>Professional Profile</h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.84rem' }}>
            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Affiliation / Institution
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1e293b' }}>
                <Building2 size={14} color="#64748b" />
                <span>{participant.affiliation || '—'}</span>
              </div>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Designation
              </span>
              <span style={{ color: '#1e293b' }}>{participant.designation || '—'}</span>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Department
              </span>
              <span style={{ color: '#1e293b' }}>{participant.department || '—'}</span>
            </div>

            <div>
              <span style={{ display: 'block', fontSize: '0.74rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>
                Country
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#1e293b' }}>
                <Globe size={14} color="#64748b" />
                <span>{participant.country || '—'}</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Invitation and Activation Information Note */}
      <Card style={{ padding: '16px 20px', backgroundColor: '#f8fafc' }}>
        <h3 style={{ margin: '0 0 6px', fontSize: '0.88rem', fontWeight: 650, color: 'var(--color-brand-950)' }}>
          Invitation & Security State
        </h3>
        <p style={{ margin: 0, fontSize: '0.8rem', color: '#475569', lineHeight: 1.45 }}>
          {participant.activationStatus === 'ACTIVATED' ? (
            'The participant has successfully accepted their conference invitation and activated their platform account.'
          ) : (
            'The participant has not completed account activation. Invitation tokens are single-use and are never shown in this dashboard.'
          )}
        </p>
        <dl style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px 16px', margin: '12px 0 0', fontSize: '0.8rem' }}>
          <div><dt style={{ color: '#64748b' }}>Invitation status</dt><dd style={{ margin: 0, fontWeight: 600 }}>{participant.invitation?.status ?? 'Not issued'}</dd></div>
          <div><dt style={{ color: '#64748b' }}>Expires</dt><dd style={{ margin: 0 }}>{participant.invitation?.expiresAt ? new Date(participant.invitation.expiresAt).toLocaleString() : '—'}</dd></div>
          <div><dt style={{ color: '#64748b' }}>Last delivery result</dt><dd style={{ margin: 0 }}>{participant.invitation?.lastDeliveryStatus ?? 'Not available'}</dd></div>
        </dl>
      </Card>
    </div>
  );
}
