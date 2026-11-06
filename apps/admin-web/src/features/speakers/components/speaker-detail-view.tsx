'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Edit,
  ExternalLink,
  Globe,
  Lock,
  Mail,
  Tag,
  User,
} from 'lucide-react';
import type { SpeakerRecord } from '../api/speaker-types';
import { ExpertiseBadge, SpeakerStatusBadge } from './speaker-status-badge';
import { SpeakerEditDialog } from './speaker-edit-dialog';
import { SpeakerLifecycleActions } from './speaker-lifecycle-actions';

interface SpeakerDetailViewProps {
  conferenceEditionId: string;
  speaker: SpeakerRecord;
  canUpdate: boolean;
  canManageStatus: boolean;
  canResendInvitation?: boolean;
}

export function SpeakerDetailView({
  conferenceEditionId,
  speaker,
  canUpdate,
  canManageStatus,
  canResendInvitation = false,
}: SpeakerDetailViewProps) {
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const displayName = speaker.displayName || speaker.name;
  const isDifferentDisplayName = Boolean(speaker.displayName && speaker.displayName !== speaker.name);

  return (
    <div>
      {/* Top Navigation & Breadcrumb */}
      <div style={{ marginBottom: '20px' }}>
        <Link
          href="/dashboard/speakers"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.825rem',
            color: '#64748b',
            textDecoration: 'none',
            fontWeight: 500,
            marginBottom: '12px',
          }}
        >
          <ArrowLeft style={{ width: '14px', height: '14px' }} />
          Back to Speakers
        </Link>

        {/* Header Banner */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            backgroundColor: '#ffffff',
            padding: '20px 24px',
            borderRadius: 'var(--radius-card)',
            border: '1px solid #e2e8f0',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0b192c', margin: 0 }}>
                {displayName}
              </h1>
              <SpeakerStatusBadge status={speaker.status} />
            </div>

            {isDifferentDisplayName && (
              <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '4px 0 0 0' }}>
                Account Name: {speaker.name}
              </p>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginTop: '8px', fontSize: '0.825rem', color: '#64748b', flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Mail style={{ width: '14px', height: '14px' }} />
                {speaker.email}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                <User style={{ width: '14px', height: '14px' }} />
                Reg ID: <code style={{ backgroundColor: '#f1f5f9', padding: '1px 5px', borderRadius: '3px' }}>{speaker.registrationId}</code>
              </span>
              {speaker.affiliation && (
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Building2 style={{ width: '14px', height: '14px' }} />
                  {speaker.affiliation}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {canUpdate && (
              <button
                type="button"
                onClick={() => setIsEditDialogOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 14px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #d1d5db',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: '#0b192c',
                  cursor: 'pointer',
                }}
              >
                <Edit style={{ width: '14px', height: '14px' }} />
                Edit Profile
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Lifecycle Actions Bar */}
      {(canManageStatus || (canResendInvitation && speaker.membershipStatus === 'PENDING')) && (
        <div
          style={{
            backgroundColor: '#ffffff',
            padding: '14px 20px',
            borderRadius: 'var(--radius-card)',
            border: '1px solid #e2e8f0',
            marginBottom: '20px',
          }}
        >
          <SpeakerLifecycleActions
            conferenceEditionId={conferenceEditionId}
            speaker={speaker}
            canManageStatus={canManageStatus}
            canResendInvitation={canResendInvitation}
          />
        </div>
      )}

      {/* Grid of Profile Details */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        {/* Card 1: Professional Information */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: 'var(--radius-card)',
            border: '1px solid #e2e8f0',
            padding: '20px',
          }}
        >
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0b192c', margin: '0 0 16px 0', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
            Professional Background
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.85rem' }}>
            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Designation
              </span>
              <span style={{ color: '#0f172a', fontWeight: 500 }}>{speaker.designation || 'Not specified'}</span>
            </div>

            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Affiliation
              </span>
              <span style={{ color: '#0f172a', fontWeight: 500 }}>{speaker.affiliation || 'Not specified'}</span>
            </div>

            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Department
              </span>
              <span style={{ color: '#0f172a', fontWeight: 500 }}>{speaker.department || 'Not specified'}</span>
            </div>

            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Country
              </span>
              <span style={{ color: '#0f172a', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '4px' }}>
                {speaker.country ? (
                  <>
                    <Globe style={{ width: '13px', height: '13px', color: '#64748b' }} />
                    {speaker.country}
                  </>
                ) : (
                  'Not specified'
                )}
              </span>
            </div>

            {speaker.websiteUrl && (
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                  Professional Website
                </span>
                <a
                  href={speaker.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: '#1d4ed8',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    wordBreak: 'break-all',
                  }}
                >
                  {speaker.websiteUrl}
                  <ExternalLink style={{ width: '12px', height: '12px' }} />
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Conference Membership */}
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: 'var(--radius-card)',
            border: '1px solid #e2e8f0',
            padding: '20px',
          }}
        >
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0b192c', margin: '0 0 16px 0', borderBottom: '1px solid #f1f5f9', paddingBottom: '8px' }}>
            Conference Membership
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.85rem' }}>
            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Registration ID
              </span>
              <code style={{ fontSize: '0.85rem', color: '#0f172a', backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                {speaker.registrationId}
              </code>
            </div>

            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Membership Status
              </span>
              <span style={{ color: '#0f172a', fontWeight: 500 }}>{speaker.membershipStatus}</span>
            </div>

            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Speaker Profile Created
              </span>
              <span style={{ color: '#0f172a', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Calendar style={{ width: '13px', height: '13px', color: '#64748b' }} />
                {new Date(speaker.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </span>
            </div>

            <div>
              <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
                Last Profile Update
              </span>
              <span style={{ color: '#0f172a' }}>
                {new Date(speaker.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Biography & Expertise */}
      <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: 'var(--radius-card)',
            border: '1px solid #e2e8f0',
            padding: '20px',
          }}
        >
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0b192c', margin: '0 0 12px 0' }}>
            Biography
          </h2>
          <p style={{ fontSize: '0.875rem', color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: 0 }}>
            {speaker.bio || 'No biography provided for this speaker.'}
          </p>
        </div>

        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: 'var(--radius-card)',
            border: '1px solid #e2e8f0',
            padding: '20px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
            <Tag style={{ width: '16px', height: '16px', color: '#64748b' }} />
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#0b192c', margin: 0 }}>
              Areas of Expertise
            </h2>
          </div>
          {speaker.expertise && speaker.expertise.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {speaker.expertise.map((tag) => (
                <ExpertiseBadge key={tag} tag={tag} />
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '0.85rem', color: '#94a3b8', margin: 0 }}>No areas of expertise listed.</p>
          )}
        </div>

        {/* Internal Coordination Notes */}
        {speaker.internalNotes !== null && (
          <div
            style={{
              backgroundColor: '#fffdf5',
              borderRadius: 'var(--radius-card)',
              border: '1px solid #fef08a',
              padding: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Lock style={{ width: '15px', height: '15px', color: '#854d0e' }} />
              <h2 style={{ fontSize: '0.95rem', fontWeight: 600, color: '#854d0e', margin: 0 }}>
                Internal Coordination Notes
              </h2>
              <span style={{ fontSize: '0.7rem', color: '#a16207', fontWeight: 500, backgroundColor: '#fef9c3', padding: '1px 6px', borderRadius: '4px' }}>
                Administrator Only
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#713f12', lineHeight: 1.6, whiteSpace: 'pre-wrap', margin: 0 }}>
              {speaker.internalNotes || 'No internal coordination notes recorded.'}
            </p>
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      {isEditDialogOpen && (
        <SpeakerEditDialog
          conferenceEditionId={conferenceEditionId}
          speaker={speaker}
          isOpen={isEditDialogOpen}
          onClose={() => setIsEditDialogOpen(false)}
          canEditNotes={canUpdate}
        />
      )}
    </div>
  );
}
