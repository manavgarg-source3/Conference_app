'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  History,
  Mail,
  Shield,
} from 'lucide-react';
import type { SpeakerDetailRecord } from '../api/speaker-types';
import { SpeakerStatusBadge } from './speaker-status-badge';
import { SpeakerLifecycleActions } from './speaker-lifecycle-actions';
import { SpeakerEditDialog } from './speaker-edit-dialog';
import { Card } from '@/components/ui/card';

interface SpeakerDetailViewProps {
  speaker: SpeakerDetailRecord;
  conferenceEditionId: string;
  conferenceName?: string;
  conferenceEditionCode?: string;
  canUpdate?: boolean;
  canManageStatus?: boolean;
  canResendInvitation?: boolean;
  canRevokeAccount?: boolean;
  canManageNotes?: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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

export function SpeakerDetailView({
  speaker,
  conferenceEditionId,
  conferenceName,
  conferenceEditionCode,
  canUpdate = false,
  canManageStatus = false,
  canResendInvitation = false,
  canRevokeAccount = false,
  canManageNotes = false,
}: SpeakerDetailViewProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(speaker.registrationId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Link
          href="/dashboard/speakers"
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
          <ArrowLeft size={16} /> Back to Speakers
        </Link>
      </div>

      {/* Overview Header */}
      <Card style={{ padding: '22px 24px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            {speaker.photoUrl ? (
              <img
                src={speaker.photoUrl}
                alt={speaker.name}
                style={{ width: '60px', height: '60px', borderRadius: '14px', objectFit: 'cover', flexShrink: 0 }}
              />
            ) : (
              <div
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '14px',
                  backgroundColor: '#eef2ff',
                  color: '#3730a3',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: '1.2rem',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {getInitials(speaker.displayName || speaker.name)}
              </div>
            )}

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '1.45rem', margin: 0, color: '#0f172a' }}>
                  {speaker.displayName || speaker.name}
                </h1>
                {speaker.speakerType && (
                  <span style={{ fontSize: '0.73rem', fontWeight: 600, padding: '3px 9px', borderRadius: '999px', backgroundColor: '#eef2ff', color: '#4338ca' }}>
                    {speaker.speakerType}
                  </span>
                )}
              </div>
              {(speaker.designation || speaker.affiliation) && (
                <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#475569' }}>
                  {[speaker.designation, speaker.affiliation].filter(Boolean).join(' · ')}
                </p>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  Speaker ID:{' '}
                  <code style={{ backgroundColor: '#f1f5f9', padding: '2px 7px', borderRadius: '5px', color: '#0f172a', fontWeight: 600 }}>
                    {speaker.registrationId}
                  </code>
                </span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="button"
                  style={{ padding: '2px 8px', fontSize: '0.73rem', gap: '4px' }}
                >
                  {copiedId ? <Check size={12} style={{ color: '#059669' }} /> : <Copy size={12} />}
                  {copiedId ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <SpeakerStatusBadge status={speaker.status} />
            <span
              style={{
                fontSize: '0.74rem',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: '999px',
                backgroundColor: speaker.accountStatus === 'ACTIVE' ? '#dcfce7' : speaker.accountStatus === 'SUSPENDED' ? '#fee2e2' : '#fef3c7',
                color: speaker.accountStatus === 'ACTIVE' ? '#166534' : speaker.accountStatus === 'SUSPENDED' ? '#b91c1c' : '#92400e',
              }}
            >
              Account: {speaker.accountStatus}
            </span>
          </div>
        </div>

        <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px solid #f1f5f9', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
          {canUpdate && (
            <button type="button" className="button" onClick={() => setEditOpen(true)} style={{ gap: '6px', fontSize: '0.8rem', padding: '6px 12px' }}>
              <Edit2 size={14} /> Edit Profile
            </button>
          )}
          <SpeakerLifecycleActions
            conferenceEditionId={conferenceEditionId}
            speaker={speaker}
            canManageStatus={canManageStatus}
            canResendInvitation={canResendInvitation}
            canRevokeAccount={canRevokeAccount}
          />
        </div>
      </Card>

      {/* Detail Sections Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {/* Professional Profile */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <Briefcase size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Professional Profile</h2>
          </div>
          <InfoRow label="Full Name" value={speaker.name} />
          <InfoRow label="Email" value={<span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}><Mail size={13} /> {speaker.email}</span>} />
          <InfoRow label="Mobile" value={speaker.phone} />
          <InfoRow label="Organization" value={speaker.affiliation} />
          <InfoRow label="Designation" value={speaker.designation} />
          <InfoRow label="Department" value={speaker.department} />
          <InfoRow label="Location" value={[speaker.city, speaker.country].filter(Boolean).join(', ')} />
          <InfoRow label="Experience" value={speaker.experience} />
          <InfoRow
            label="LinkedIn"
            value={
              speaker.linkedinUrl ? (
                <a href={speaker.linkedinUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-brand-700)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Profile <ExternalLink size={12} />
                </a>
              ) : null
            }
          />
          <InfoRow
            label="Website"
            value={
              speaker.websiteUrl ? (
                <a href={speaker.websiteUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-brand-700)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  Visit <ExternalLink size={12} />
                </a>
              ) : null
            }
          />
          {speaker.expertise.length > 0 && (
            <div style={{ marginTop: '12px' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginBottom: '6px' }}>Areas of Expertise</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {speaker.expertise.map((item) => (
                  <span key={item} style={{ fontSize: '0.74rem', padding: '2px 8px', borderRadius: '999px', backgroundColor: '#f1f5f9', color: '#1e293b' }}>
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}
          {speaker.bio && (
            <div style={{ marginTop: '12px' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>Biography</span>
              <p style={{ margin: 0, fontSize: '0.84rem', color: '#334155', lineHeight: 1.5 }}>{speaker.bio}</p>
            </div>
          )}
        </Card>

        {/* Conference Participation & Assigned Sessions */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <Calendar size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>
              Assigned Sessions ({speaker.assignedSessions?.length ?? speaker.assignedSessionsCount ?? 0})
            </h2>
          </div>
          {conferenceName && (
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: 0 }}>
              Conference: <strong>{conferenceName}</strong>{conferenceEditionCode ? ` (${conferenceEditionCode})` : ''}
            </p>
          )}
          {!speaker.assignedSessions || speaker.assignedSessions.length === 0 ? (
            <div style={{ padding: '18px', textAlign: 'center', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1', fontSize: '0.82rem', color: '#64748b' }}>
              No sessions assigned yet. Assign sessions from the Programme &amp; Schedule view.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {speaker.assignedSessions.map((sess) => (
                <div key={sess.id} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <strong style={{ fontSize: '0.86rem', color: '#0f172a' }}>{sess.title}</strong>
                    <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '2px 7px', borderRadius: '999px', backgroundColor: '#eef2ff', color: '#4338ca' }}>
                      {sess.role}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '4px' }}>
                    {sess.sessionType} · {sess.status}
                    {sess.startsAt ? ` · ${formatDateTime(sess.startsAt)}` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Invitation & Account Information */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <Shield size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Account &amp; Invitation</h2>
          </div>
          <InfoRow label="Account Status" value={speaker.accountStatus} />
          <InfoRow label="Activation Status" value={speaker.activationStatus} />
          <InfoRow label="Invitation Status" value={speaker.invitation?.status ?? 'Not invited (Direct Credentials)'} />
          <InfoRow label="Invitation Sent" value={formatDateTime(speaker.invitation?.sentAt)} />
          <InfoRow label="Invitation Expires" value={formatDateTime(speaker.invitation?.expiresAt)} />
          <InfoRow label="Last Sign-In" value={formatDateTime(speaker.lastLoginAt)} />
          {canManageNotes && speaker.internalNotes && (
            <div style={{ marginTop: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: '#fffbeb', border: '1px solid #fde68a' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#92400e', display: 'block' }}>Internal Notes</span>
              <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: '#78350f' }}>{speaker.internalNotes}</p>
            </div>
          )}
        </Card>

        {/* Activity History */}
        <Card style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderBottom: '1px solid #f1f5f9', paddingBottom: '10px', marginBottom: '10px' }}>
            <History size={16} style={{ color: 'var(--color-brand-700)' }} />
            <h2 style={{ margin: 0, fontSize: '0.95rem', color: '#0f172a' }}>Activity History</h2>
          </div>
          {!speaker.auditHistory || speaker.auditHistory.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0 }}>No activity records found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
              {speaker.auditHistory.map((entry) => (
                <div key={entry.id} style={{ fontSize: '0.8rem', padding: '6px 0', borderBottom: '1px solid #f8fafc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                    <strong style={{ color: '#1e293b' }}>{entry.action}</strong>
                    <span style={{ fontSize: '0.73rem', color: '#64748b' }}>{formatDateTime(entry.createdAt)}</span>
                  </div>
                  {entry.actorName && (
                    <span style={{ fontSize: '0.74rem', color: '#64748b' }}>By {entry.actorName}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {editOpen && (
        <SpeakerEditDialog
          open
          onClose={() => setEditOpen(false)}
          conferenceEditionId={conferenceEditionId}
          speaker={speaker}
          canManageNotes={canManageNotes}
        />
      )}
    </div>
  );
}
