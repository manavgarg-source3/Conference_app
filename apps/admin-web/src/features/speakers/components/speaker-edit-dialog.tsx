'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, LoaderCircle, Save, X } from 'lucide-react';
import type { SpeakerRecord, SpeakerStatus } from '../api/speaker-types';
import { useUpdateSpeakerProfileMutation } from '../hooks/use-speakers';
import { updateSpeakerProfileFormSchema, type UpdateSpeakerProfileFormValues } from '../schemas/speaker-schema';
import { useToast } from '@/components/providers/toast-provider';

interface SpeakerEditDialogProps {
  open?: boolean;
  isOpen?: boolean;
  onClose: () => void;
  conferenceEditionId: string;
  speaker: SpeakerRecord;
  canManageNotes?: boolean;
}

function initialValues(speaker: SpeakerRecord): UpdateSpeakerProfileFormValues {
  return {
    name: speaker.name ?? '',
    phone: speaker.phone ?? '',
    displayName: speaker.displayName ?? '',
    bio: speaker.bio ?? '',
    designation: speaker.designation ?? '',
    affiliation: speaker.affiliation ?? '',
    department: speaker.department ?? '',
    country: speaker.country ?? '',
    city: speaker.city ?? '',
    expertiseInput: speaker.expertise.join(', '),
    experience: speaker.experience ?? '',
    speakerType: speaker.speakerType ?? '',
    linkedinUrl: speaker.linkedinUrl ?? '',
    websiteUrl: speaker.websiteUrl ?? '',
    photoUrl: speaker.photoUrl ?? '',
    status: speaker.status,
    internalNotes: speaker.internalNotes ?? '',
  };
}

export function SpeakerEditDialog({
  open,
  isOpen,
  onClose,
  conferenceEditionId,
  speaker,
  canManageNotes = true,
}: SpeakerEditDialogProps) {
  const { notify } = useToast();
  const mutation = useUpdateSpeakerProfileMutation(conferenceEditionId, speaker.id);
  const baseline = initialValues(speaker);
  const [values, setValues] = useState<UpdateSpeakerProfileFormValues>(baseline);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (!open && !isOpen) return null;

  const isDirty = JSON.stringify(values) !== JSON.stringify(baseline);

  const attemptClose = () => {
    if (mutation.isPending) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onClose();
  };

  const updateField = <K extends keyof UpdateSpeakerProfileFormValues>(
    field: K,
    value: UpdateSpeakerProfileFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (confirmDiscard) setConfirmDiscard(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    const parsed = updateSpeakerProfileFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        nextErrors[String(issue.path[0] ?? 'form')] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const expertise = (parsed.data.expertiseInput ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    try {
      await mutation.mutateAsync({
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        displayName: parsed.data.displayName || null,
        bio: parsed.data.bio || null,
        designation: parsed.data.designation || null,
        affiliation: parsed.data.affiliation || null,
        department: parsed.data.department || null,
        country: parsed.data.country || null,
        city: parsed.data.city || null,
        expertise,
        experience: parsed.data.experience || null,
        speakerType: parsed.data.speakerType || null,
        linkedinUrl: parsed.data.linkedinUrl || null,
        websiteUrl: parsed.data.websiteUrl || null,
        photoUrl: parsed.data.photoUrl || null,
        status: parsed.data.status,
        ...(canManageNotes ? { internalNotes: parsed.data.internalNotes || null } : {}),
      });
      notify('Speaker profile updated.');
      setConfirmDiscard(false);
      onClose();
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not update speaker profile.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-speaker-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        backgroundColor: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(2px)',
        display: 'grid',
        placeItems: 'center',
        padding: '16px',
      }}
    >
      <section
        style={{
          width: 'min(760px, 100%)',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.25)',
          overflow: 'hidden',
        }}
      >
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '18px 24px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div>
            <h2 id="edit-speaker-title" style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>
              Edit Speaker Profile
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
              {speaker.name} · <span style={{ fontFamily: 'monospace' }}>{speaker.registrationId}</span>
            </p>
          </div>
          <button
            type="button"
            className="button"
            onClick={attemptClose}
            aria-label="Close edit speaker dialog"
            disabled={mutation.isPending}
            style={{ padding: '6px', borderRadius: '8px' }}
          >
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {serverError && (
              <div role="alert" className="form-error" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertCircle size={16} />
                <span>{serverError}</span>
              </div>
            )}

            {confirmDiscard && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '10px 14px',
                  borderRadius: '8px',
                  backgroundColor: '#fffbeb',
                  border: '1px solid #fde68a',
                  fontSize: '0.82rem',
                  color: '#92400e',
                }}
              >
                <span>You have unsaved changes. Discard them?</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="button" onClick={() => setConfirmDiscard(false)}>Keep Editing</button>
                  <button
                    type="button"
                    className="button"
                    onClick={() => {
                      setConfirmDiscard(false);
                      onClose();
                    }}
                    style={{ color: '#b91c1c', borderColor: '#fecaca' }}
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
              <div>
                <label className="field-label" htmlFor="edit-spk-name">Full Name *</label>
                <div className={`field-wrap${errors.name ? ' field-wrap--error' : ''}`}>
                  <input id="edit-spk-name" value={values.name} onChange={(e) => updateField('name', e.target.value)} disabled={mutation.isPending} />
                </div>
                {errors.name && <p className="field-error">{errors.name}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-phone">Mobile Number</label>
                <div className={`field-wrap${errors.phone ? ' field-wrap--error' : ''}`}>
                  <input id="edit-spk-phone" value={values.phone ?? ''} onChange={(e) => updateField('phone', e.target.value)} disabled={mutation.isPending} />
                </div>
                {errors.phone && <p className="field-error">{errors.phone}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-display">Display Name</label>
                <div className="field-wrap">
                  <input id="edit-spk-display" value={values.displayName ?? ''} onChange={(e) => updateField('displayName', e.target.value)} disabled={mutation.isPending} />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-designation">Designation</label>
                <div className="field-wrap">
                  <input id="edit-spk-designation" value={values.designation ?? ''} onChange={(e) => updateField('designation', e.target.value)} disabled={mutation.isPending} />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-affiliation">Organization</label>
                <div className="field-wrap">
                  <input id="edit-spk-affiliation" value={values.affiliation ?? ''} onChange={(e) => updateField('affiliation', e.target.value)} disabled={mutation.isPending} />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-department">Department</label>
                <div className="field-wrap">
                  <input id="edit-spk-department" value={values.department ?? ''} onChange={(e) => updateField('department', e.target.value)} disabled={mutation.isPending} />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-city">City</label>
                <div className="field-wrap">
                  <input id="edit-spk-city" value={values.city ?? ''} onChange={(e) => updateField('city', e.target.value)} disabled={mutation.isPending} />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-country">Country</label>
                <div className="field-wrap">
                  <input id="edit-spk-country" value={values.country ?? ''} onChange={(e) => updateField('country', e.target.value)} disabled={mutation.isPending} />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-type">Speaker Type</label>
                <div className="field-wrap">
                  <select
                    id="edit-spk-type"
                    value={values.speakerType ?? ''}
                    onChange={(e) => updateField('speakerType', e.target.value)}
                    disabled={mutation.isPending}
                    style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                  >
                    <option value="">Unspecified</option>
                    <option value="KEYNOTE">Keynote Speaker</option>
                    <option value="PANELIST">Panelist</option>
                    <option value="WORKSHOP_LEAD">Workshop Lead</option>
                    <option value="MODERATOR">Moderator</option>
                    <option value="PRESENTER">Presenter</option>
                    <option value="GUEST">Guest Speaker</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-status">Participation Status</label>
                <div className="field-wrap">
                  <select
                    id="edit-spk-status"
                    value={values.status}
                    onChange={(e) => updateField('status', e.target.value as SpeakerStatus)}
                    disabled={mutation.isPending}
                    style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="INVITED">Invited</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="DECLINED">Declined</option>
                    <option value="WITHDRAWN">Withdrawn</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-linkedin">LinkedIn URL</label>
                <div className={`field-wrap${errors.linkedinUrl ? ' field-wrap--error' : ''}`}>
                  <input id="edit-spk-linkedin" value={values.linkedinUrl ?? ''} onChange={(e) => updateField('linkedinUrl', e.target.value)} disabled={mutation.isPending} />
                </div>
                {errors.linkedinUrl && <p className="field-error">{errors.linkedinUrl}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-website">Website URL</label>
                <div className={`field-wrap${errors.websiteUrl ? ' field-wrap--error' : ''}`}>
                  <input id="edit-spk-website" value={values.websiteUrl ?? ''} onChange={(e) => updateField('websiteUrl', e.target.value)} disabled={mutation.isPending} />
                </div>
                {errors.websiteUrl && <p className="field-error">{errors.websiteUrl}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-photo">Photo URL (HTTPS)</label>
                <div className={`field-wrap${errors.photoUrl ? ' field-wrap--error' : ''}`}>
                  <input id="edit-spk-photo" value={values.photoUrl ?? ''} onChange={(e) => updateField('photoUrl', e.target.value)} disabled={mutation.isPending} />
                </div>
                {errors.photoUrl && <p className="field-error">{errors.photoUrl}</p>}
              </div>
              <div>
                <label className="field-label" htmlFor="edit-spk-expertise">Expertise (comma-separated)</label>
                <div className="field-wrap">
                  <input id="edit-spk-expertise" value={values.expertiseInput ?? ''} onChange={(e) => updateField('expertiseInput', e.target.value)} disabled={mutation.isPending} />
                </div>
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="edit-spk-experience">Professional Experience</label>
              <div className="field-wrap">
                <input id="edit-spk-experience" value={values.experience ?? ''} onChange={(e) => updateField('experience', e.target.value)} disabled={mutation.isPending} />
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="edit-spk-bio">Biography</label>
              <textarea
                id="edit-spk-bio"
                value={values.bio ?? ''}
                onChange={(e) => updateField('bio', e.target.value)}
                rows={3}
                disabled={mutation.isPending}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
              />
            </div>

            {canManageNotes && (
              <div>
                <label className="field-label" htmlFor="edit-spk-notes">Internal Notes</label>
                <textarea
                  id="edit-spk-notes"
                  value={values.internalNotes ?? ''}
                  onChange={(e) => updateField('internalNotes', e.target.value)}
                  rows={2}
                  disabled={mutation.isPending}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
                />
              </div>
            )}

            <p className="field-help" style={{ margin: 0 }}>
              Passwords cannot be edited from this form. Session assignments remain preserved when updating speaker details.
            </p>
          </div>

          <footer
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              padding: '16px 24px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
            }}
          >
            <button type="button" className="button" onClick={attemptClose} disabled={mutation.isPending}>
              Cancel
            </button>
            <button type="submit" className="button button--primary" disabled={mutation.isPending || !isDirty}>
              {mutation.isPending ? <><LoaderCircle size={15} className="spin" /> Saving…</> : <><Save size={15} /> Save Changes</>}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
