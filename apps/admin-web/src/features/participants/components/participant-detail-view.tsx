'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  IdCard,
  Mail,
  QrCode,
  Shield,
  User,
} from 'lucide-react';
import type { ParticipantDetailRecord } from '../api/participant-types';
import {
  AccountStatusBadge,
  ActivationStatusBadge,
  MembershipStatusBadge,
  PassTypeBadge,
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', padding: '6px 0', borderBottom: '1px solid #f8fafc' }}>
      <span style={{ fontSize: '0.8rem', color: '#64748b', flexShrink: 0 }}>{label}</span>
      <span style={{ fontSize: '0.84rem', color: '#0f172a', fontWeight: 500, textAlign: 'right', wordBreak: 'break-word' }}>
        {value || <span style={{ color: '#94a3b8', fontWeight: 400 }}>Not provided</span>}
      </span>
    </div>
  );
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
  const [copiedRegId, setCopiedRegId] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(participant.registrationId);
      setCopiedRegId(true);
      setTimeout(() => setCopiedRegId(false), 1800);
    } catch {
      // Clipboard may be unavailable in test env
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Top back link */}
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
          }}
        >
          <ArrowLeft size={16} /> Back to Participants
        </Link>
      </div>

      {/* Overview Card */}
      <Card style={{ padding: '22px 24px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '14px',
                backgroundColor: '#eef2ff',
                color: '#3730a3',
                display: 'grid',
                placeItems: 'center',
                fontSize: '1.15rem',
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {getInitials(participant.name)}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '1.45rem', margin: 0, color: '#0f172a' }}>
                  {participant.name}
                </h1>
                {participant.participantCategory && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.74rem',
                      fontWeight: 600,
                      padding: '3px 10px',
                      borderRadius: '999px',
                      backgroundColor: '#f1f5f9',
                      color: '#1e293b',
                      border: '1px solid #e2e8f0',
                    }}
                  >
                    <span
                      style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: participant.categoryColor || '#475569',
                      }}
                    />
                    {participant.participantCategory}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                  Registration ID:{' '}
                  <code style={{ backgroundColor: '#f1f5f9', padding: '2px 7px', borderRadius: '5px', color: '#0f172a', fontWeight: 600 }}>
                    {participant.registrationId}
                  </code>
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy registration ID"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    border: '1px solid #e2e8f0',
                    background: '#ffffff',
                    borderRadius: '6px',
                    padding: '2px 8px',
                    fontSize: '0.73rem',
                    color: '#475569',
                    cursor: 'pointer',
                  }}
                >
                  {copiedRegId ? <Check size={12} style={{ color: '#059669' }} /> : <Copy size={12} />}
                  {copiedRegId ? 'Copied' : 'Copy'}
                </button>
                {conferenceName && (
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                    · {conferenceName}{conferenceEditionCode ? ` (${conferenceEditionCode})` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <PassTypeBadge passType={participant.passType} />
            <MembershipStatusBadge status={participant.membershipStatus} />
            <AccountStatusBadge status={participant.accountStatus} />
            <ActivationStatusBadge status={participant.activationStatus} />
          </div>
        </div>

        {conferenceEditionId && (
          <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px solid #f1f5f9' }}>
            <ParticipantLifecycleActions
              participant={participant}
              conferenceEditionId={conferenceEditionId}
              canUpdate={canUpdate}
              canInvite={canInvite}
              canRevoke={canRevoke}
            />
          </div>
        )}
      </Card>

      {/* Structured Sections Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '16px' }}>
        {/* Personal Information */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <User size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Personal Information</h2>
          </div>
          <InfoRow label="Full Name" value={participant.name} />
          <InfoRow
            label="Email"
            value={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Mail size={13} style={{ color: '#64748b' }} /> {participant.email}
              </span>
            }
          />
          <InfoRow label="Phone" value={participant.phone} />
          <InfoRow label="Gender" value={participant.gender} />
          <InfoRow label="City" value={participant.city} />
          <InfoRow label="Country" value={participant.country} />
        </Card>

        {/* Organization Information */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <Building2 size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Organization Information</h2>
          </div>
          <InfoRow label="Organization / Affiliation" value={participant.affiliation} />
          <InfoRow label="Designation / Title" value={participant.designation} />
          <InfoRow label="Department" value={participant.department} />
        </Card>

        {/* Registration Information */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <IdCard size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Registration Information</h2>
          </div>
          <InfoRow label="Conference Edition" value={conferenceName ? `${conferenceName}${conferenceEditionCode ? ` (${conferenceEditionCode})` : ''}` : 'Current Edition'} />
          <InfoRow label="Registration ID" value={<code style={{ fontFamily: 'monospace' }}>{participant.registrationId}</code>} />
          <InfoRow label="Category" value={participant.participantCategory} />
          <InfoRow label="Pass / Access Type" value={<PassTypeBadge passType={participant.passType} />} />
          <InfoRow label="Registration Type" value={participant.registrationType || 'PARTICIPANT'} />
          <InfoRow label="Registration Status" value={<MembershipStatusBadge status={participant.membershipStatus} />} />
          <InfoRow
            label="Registered On"
            value={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Calendar size={13} style={{ color: '#64748b' }} /> {formatDateTime(participant.createdAt)}
              </span>
            }
          />
        </Card>

        {/* Account & Invitation Information */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <Shield size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Account &amp; Invitation</h2>
          </div>
          <InfoRow label="Account Status" value={<AccountStatusBadge status={participant.accountStatus} />} />
          <InfoRow label="Activation Status" value={<ActivationStatusBadge status={participant.activationStatus} />} />
          <InfoRow label="Invitation Status" value={participant.invitation?.status ?? 'Not sent (Direct Credentials)'} />
          <InfoRow label="Invitation Sent" value={formatDateTime(participant.invitation?.sentAt)} />
          <InfoRow label="Invitation Expires" value={formatDateTime(participant.invitation?.expiresAt)} />
          <InfoRow label="Last Sign-In" value={formatDateTime(participant.lastLoginAt)} />
        </Card>

        {/* Attendance Summary */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <QrCode size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Attendance Summary</h2>
          </div>
          <InfoRow
            label="Event Check-In"
            value={
              participant.attendance?.eventCheckedIn ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#059669', fontWeight: 600 }}>
                  <CheckCircle2 size={14} /> Checked In
                </span>
              ) : (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', color: '#64748b' }}>
                  <Clock size={14} /> Not Checked In
                </span>
              )
            }
          />
          <InfoRow label="Check-In Timestamp" value={formatDateTime(participant.attendance?.eventCheckedInAt)} />
          <InfoRow label="Sessions Attended" value={String(participant.attendance?.sessionsAttendedCount ?? 0)} />
        </Card>
      </div>
    </div>
  );
}
