'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, LoaderCircle, Save, X } from 'lucide-react';
import type { MembershipStatus, ParticipantDetailRecord } from '../api/participant-types';
import { useUpdateParticipantProfileMutation } from '../hooks/use-participants';
import {
  updateParticipantProfileFormSchema,
  type UpdateParticipantProfileFormData,
} from '../schemas/participant-schema';
import { ParticipantCategorySelect } from './participant-category-select';
import { useToast } from '@/components/providers/toast-provider';

interface ParticipantEditDialogProps {
  open: boolean;
  onClose: () => void;
  conferenceEditionId: string;
  participant: ParticipantDetailRecord;
  onOpenCategoryManager?: () => void;
}

function initialValues(participant: ParticipantDetailRecord): UpdateParticipantProfileFormData {
  return {
    name: participant.name ?? '',
    phone: participant.phone ?? '',
    gender: participant.gender ?? '',
    city: participant.city ?? '',
    affiliation: participant.affiliation ?? '',
    designation: participant.designation ?? '',
    department: participant.department ?? '',
    country: participant.country ?? '',
    categoryId: participant.categoryId ?? '',
    participantCategory: participant.participantCategory ?? '',
    passType: participant.passType ?? 'BOTH',
    registrationType: participant.registrationType || 'PARTICIPANT',
    membershipStatus: participant.membershipStatus,
  };
}

export function ParticipantEditDialog({
  open,
  onClose,
  conferenceEditionId,
  participant,
  onOpenCategoryManager,
}: ParticipantEditDialogProps) {
  const mutation = useUpdateParticipantProfileMutation(conferenceEditionId, participant.membershipId);
  const { notify } = useToast();
  const baseline = initialValues(participant);
  const [values, setValues] = useState<UpdateParticipantProfileFormData>(baseline);
  const [errors, setErrors] = useState<Partial<Record<keyof UpdateParticipantProfileFormData, string>>>({});
  const [serverError, setServerError] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (!open) return null;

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

  const updateField = <K extends keyof UpdateParticipantProfileFormData>(
    field: K,
    value: UpdateParticipantProfileFormData[K],
  ) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (confirmDiscard) setConfirmDiscard(false);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError('');
    const parsed = updateParticipantProfileFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof UpdateParticipantProfileFormData, string>> = {};
      for (const issue of parsed.error.issues) {
        nextErrors[issue.path[0] as keyof UpdateParticipantProfileFormData] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    try {
      await mutation.mutateAsync({
        name: parsed.data.name,
        phone: parsed.data.phone || null,
        gender: parsed.data.gender || null,
        city: parsed.data.city || null,
        affiliation: parsed.data.affiliation || null,
        designation: parsed.data.designation || null,
        department: parsed.data.department || null,
        country: parsed.data.country || null,
        categoryId: parsed.data.categoryId || null,
        participantCategory: parsed.data.participantCategory || undefined,
        passType: parsed.data.passType,
        registrationType: parsed.data.registrationType,
        membershipStatus: parsed.data.membershipStatus,
      });
      notify('Participant details updated.');
      setConfirmDiscard(false);
      onClose();
    } catch (cause) {
      setServerError(cause instanceof Error ? cause.message : 'The participant profile could not be updated.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="participant-edit-title"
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
          width: 'min(720px, 100%)',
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
            gap: '12px',
            padding: '18px 24px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div>
            <h2 id="participant-edit-title" style={{ margin: 0, fontSize: '1.1rem', color: '#0f172a' }}>
              Edit Participant
            </h2>
            <p className="muted" style={{ margin: '2px 0 0', fontSize: '0.8rem' }}>
              {participant.name} · <span style={{ fontFamily: 'monospace' }}>{participant.registrationId}</span>
            </p>
          </div>
          <button
            type="button"
            className="button"
            aria-label="Close edit profile"
            onClick={attemptClose}
            disabled={mutation.isPending}
            style={{ padding: '6px', borderRadius: '8px' }}
          >
            <X size={18} />
          </button>
        </header>

        <form onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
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

            {/* Personal & Contact */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                Personal &amp; Contact Information
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                <div>
                  <label className="field-label" htmlFor="edit-name">Full Name *</label>
                  <div className={`field-wrap${errors.name ? ' field-wrap--error' : ''}`}>
                    <input id="edit-name" value={values.name} onChange={(e) => updateField('name', e.target.value)} disabled={mutation.isPending} />
                  </div>
                  {errors.name && <p className="field-error">{errors.name}</p>}
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-phone">Phone Number</label>
                  <div className={`field-wrap${errors.phone ? ' field-wrap--error' : ''}`}>
                    <input id="edit-phone" value={values.phone} onChange={(e) => updateField('phone', e.target.value)} disabled={mutation.isPending} />
                  </div>
                  {errors.phone && <p className="field-error">{errors.phone}</p>}
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-gender">Gender</label>
                  <div className="field-wrap">
                    <select
                      id="edit-gender"
                      value={values.gender}
                      onChange={(e) => updateField('gender', e.target.value)}
                      disabled={mutation.isPending}
                      style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                    >
                      <option value="">Not specified</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Organization */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                Organization &amp; Location
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                <div>
                  <label className="field-label" htmlFor="edit-affiliation">Organization / Institution</label>
                  <div className="field-wrap">
                    <input id="edit-affiliation" value={values.affiliation} onChange={(e) => updateField('affiliation', e.target.value)} disabled={mutation.isPending} />
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-designation">Designation</label>
                  <div className="field-wrap">
                    <input id="edit-designation" value={values.designation} onChange={(e) => updateField('designation', e.target.value)} disabled={mutation.isPending} />
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-department">Department</label>
                  <div className="field-wrap">
                    <input id="edit-department" value={values.department} onChange={(e) => updateField('department', e.target.value)} disabled={mutation.isPending} />
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-city">City</label>
                  <div className="field-wrap">
                    <input id="edit-city" value={values.city} onChange={(e) => updateField('city', e.target.value)} disabled={mutation.isPending} />
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="edit-country">Country</label>
                  <div className="field-wrap">
                    <input id="edit-country" value={values.country} onChange={(e) => updateField('country', e.target.value)} disabled={mutation.isPending} />
                  </div>
                </div>
              </div>
            </div>

            {/* Registration */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '0.88rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                Conference Registration
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                <div>
                  <label className="field-label" htmlFor="edit-category-select">Participant Category *</label>
                  <ParticipantCategorySelect
                    id="edit-category-select"
                    conferenceEditionId={conferenceEditionId}
                    categoryId={values.categoryId ?? ''}
                    participantCategory={values.participantCategory}
                    onChange={({ categoryId, participantCategory }) => {
                      setValues((prev) => ({ ...prev, categoryId, participantCategory }));
                      setErrors((prev) => ({ ...prev, categoryId: undefined, participantCategory: undefined }));
                      if (confirmDiscard) setConfirmDiscard(false);
                    }}
                    onOpenManager={onOpenCategoryManager}
                    disabled={mutation.isPending}
                    error={errors.categoryId || errors.participantCategory}
                  />
                  {(errors.categoryId || errors.participantCategory) && (
                    <p className="field-error">{errors.categoryId || errors.participantCategory}</p>
                  )}
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-registration-type">Registration Type *</label>
                  <div className="field-wrap">
                    <select
                      id="edit-registration-type"
                      value={values.registrationType}
                      onChange={(e) => updateField('registrationType', e.target.value)}
                      disabled={mutation.isPending}
                      style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                    >
                      <option value="PARTICIPANT">Participant</option>
                      <option value="DELEGATE">Delegate</option>
                      <option value="SPEAKER">Speaker</option>
                      <option value="GUEST">Guest</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-pass-type">Pass / Access Type *</label>
                  <div className="field-wrap">
                    <select
                      id="edit-pass-type"
                      value={values.passType ?? 'BOTH'}
                      onChange={(e) => updateField('passType', e.target.value as UpdateParticipantProfileFormData['passType'])}
                      disabled={mutation.isPending}
                      style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                    >
                      <option value="BOTH">Conference + Workshop (Both)</option>
                      <option value="CONFERENCE_ONLY">Conference Only</option>
                      <option value="WORKSHOP_ONLY">Workshop Only</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="field-label" htmlFor="edit-membership-status">Registration Status</label>
                  <div className="field-wrap">
                    <select
                      id="edit-membership-status"
                      value={values.membershipStatus}
                      onChange={(e) => updateField('membershipStatus', e.target.value as MembershipStatus)}
                      disabled={mutation.isPending}
                      style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="PENDING">Pending</option>
                      <option value="SUSPENDED">Suspended</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                </div>
              </div>
              <p className="field-help" style={{ margin: 0 }}>
                Passwords and security credentials cannot be modified from this form. Use Revoke Account in lifecycle actions if access must be terminated.
              </p>
            </div>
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
              {mutation.isPending ? (
                <>
                  <LoaderCircle size={15} className="spin" /> Saving…
                </>
              ) : (
                <>
                  <Save size={15} /> Save Changes
                </>
              )}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
