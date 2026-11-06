'use client';

import { useState } from 'react';
import { AlertCircle, Check, X } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';
import type { SpeakerRecord } from '../api/speaker-types';
import { useUpdateSpeakerProfileMutation } from '../hooks/use-speakers';
import { updateSpeakerProfileFormSchema } from '../schemas/speaker-schema';

interface SpeakerEditDialogProps {
  conferenceEditionId: string;
  speaker: SpeakerRecord;
  isOpen: boolean;
  onClose: () => void;
  canEditNotes?: boolean;
}

export function SpeakerEditDialog({
  conferenceEditionId,
  speaker,
  isOpen,
  onClose,
  canEditNotes = true,
}: SpeakerEditDialogProps) {
  const { notify } = useToast();

  const [displayName, setDisplayName] = useState(speaker.displayName ?? '');
  const [bio, setBio] = useState(speaker.bio ?? '');
  const [designation, setDesignation] = useState(speaker.designation ?? '');
  const [affiliation, setAffiliation] = useState(speaker.affiliation ?? '');
  const [department, setDepartment] = useState(speaker.department ?? '');
  const [country, setCountry] = useState(speaker.country ?? '');
  const [expertiseInput, setExpertiseInput] = useState(speaker.expertise?.join(', ') ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(speaker.websiteUrl ?? '');
  const [internalNotes, setInternalNotes] = useState(speaker.internalNotes ?? '');

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const updateMutation = useUpdateSpeakerProfileMutation(conferenceEditionId, speaker.id);

  if (!isOpen) return null;

  const parseExpertise = (input: string): string[] => {
    return input
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    setGeneralError(null);

    const parseResult = updateSpeakerProfileFormSchema.safeParse({
      displayName,
      bio,
      designation,
      affiliation,
      department,
      country,
      websiteUrl,
      internalNotes,
    });

    if (!parseResult.success) {
      const errors: Record<string, string> = {};
      for (const issue of parseResult.error.issues) {
        if (issue.path[0]) errors[String(issue.path[0])] = issue.message;
      }
      setFormErrors(errors);
      return;
    }

    const expertise = parseExpertise(expertiseInput);

    try {
      await updateMutation.mutateAsync({
        displayName: parseResult.data.displayName ?? null,
        bio: parseResult.data.bio ?? null,
        designation: parseResult.data.designation ?? null,
        affiliation: parseResult.data.affiliation ?? null,
        department: parseResult.data.department ?? null,
        country: parseResult.data.country ?? null,
        expertise,
        websiteUrl: parseResult.data.websiteUrl ?? null,
        internalNotes: canEditNotes ? (parseResult.data.internalNotes ?? null) : undefined,
      });

      notify('Speaker profile details have been successfully saved.');
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setGeneralError(err.message);
      } else {
        setGeneralError('An unexpected error occurred while updating the speaker profile.');
      }
    }
  };

  const isSubmitting = updateMutation.isPending;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(11, 25, 44, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: '16px',
        backdropFilter: 'blur(2px)',
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '640px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 24px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#f8fafc',
          }}
        >
          <div>
            <h2 style={{ fontSize: '1.125rem', fontWeight: 600, color: '#0b192c', margin: 0 }}>
              Edit Speaker Profile
            </h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '2px 0 0 0' }}>
              Updating profile for {speaker.name} ({speaker.email})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}
          >
            <X style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ overflowY: 'auto', padding: '20px 24px', flex: 1 }}>
          {generalError && (
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: '#fef2f2',
                border: '1px solid #fee2e2',
                borderRadius: 'var(--radius-control)',
                marginBottom: '16px',
                display: 'flex',
                gap: '8px',
                alignItems: 'flex-start',
                color: '#991b1b',
                fontSize: '0.85rem',
              }}
            >
              <AlertCircle style={{ width: '16px', height: '16px', flexShrink: 0, marginTop: '2px' }} />
              <div>{generalError}</div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Display / Stage Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={speaker.name}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Designation / Title
              </label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Lead Researcher"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Organization / Affiliation
              </label>
              <input
                type="text"
                value={affiliation}
                onChange={(e) => setAffiliation(e.target.value)}
                placeholder="e.g. Oxford University"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Department of Computer Science"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Country
              </label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="e.g. United Kingdom"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                }}
              />
            </div>
          </div>

          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Biography
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Speaker professional biography..."
              style={{
                width: '100%',
                padding: '8px 10px',
                border: '1px solid #d8e0e9',
                borderRadius: 'var(--radius-control)',
                fontSize: '0.825rem',
                fontFamily: 'inherit',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Areas of Expertise (Comma-separated)
              </label>
              <input
                type="text"
                value={expertiseInput}
                onChange={(e) => setExpertiseInput(e.target.value)}
                placeholder="e.g. Cloud, Security, AI"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Website / Profile URL
              </label>
              <input
                type="url"
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com"
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                }}
              />
              {formErrors.websiteUrl && (
                <div style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '2px' }}>{formErrors.websiteUrl}</div>
              )}
            </div>
          </div>

          {canEditNotes && (
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Internal Coordination Notes (Private to administrators)
              </label>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Private travel arrangements, VIP notes..."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                  fontFamily: 'inherit',
                  backgroundColor: '#fffdf5',
                }}
              />
            </div>
          )}

          {/* Footer Controls */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '10px',
              paddingTop: '16px',
              borderTop: '1px solid #e2e8f0',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              style={{
                padding: '8px 16px',
                border: '1px solid #d1d5db',
                backgroundColor: '#ffffff',
                borderRadius: 'var(--radius-control)',
                fontSize: '0.85rem',
                fontWeight: 500,
                color: '#374151',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                padding: '8px 18px',
                backgroundColor: isSubmitting ? '#94a3b8' : '#0b192c',
                color: '#ffffff',
                border: 'none',
                borderRadius: 'var(--radius-control)',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Check style={{ width: '16px', height: '16px' }} />
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
