'use client';

import { useState, type FormEvent } from 'react';
import { LoaderCircle, X } from 'lucide-react';
import type { ParticipantDetailRecord } from '../api/participant-types';
import { useUpdateParticipantProfileMutation } from '../hooks/use-participants';
import { updateParticipantProfileFormSchema, type UpdateParticipantProfileFormData } from '../schemas/participant-schema';
import { useToast } from '@/components/providers/toast-provider';

interface ParticipantEditDialogProps {
  open: boolean;
  onClose: () => void;
  conferenceEditionId: string;
  participant: ParticipantDetailRecord;
}

function profileValues(participant: ParticipantDetailRecord): UpdateParticipantProfileFormData {
  return {
    affiliation: participant.affiliation ?? '',
    designation: participant.designation ?? '',
    department: participant.department ?? '',
    country: participant.country ?? '',
    participantCategory: participant.participantCategory ?? '',
  };
}

export function ParticipantEditDialog({ open, onClose, conferenceEditionId, participant }: ParticipantEditDialogProps) {
  const mutation = useUpdateParticipantProfileMutation(conferenceEditionId, participant.membershipId);
  const { notify } = useToast();
  const [values, setValues] = useState(() => profileValues(participant));
  const [errors, setErrors] = useState<Partial<Record<keyof UpdateParticipantProfileFormData, string>>>({});
  const [serverError, setServerError] = useState('');

  if (!open) return null;

  const close = () => { if (!mutation.isPending) onClose(); };
  const updateField = (field: keyof UpdateParticipantProfileFormData, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError('');
    const parsed = updateParticipantProfileFormSchema.safeParse(values);
    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof UpdateParticipantProfileFormData, string>> = {};
      for (const issue of parsed.error.issues) nextErrors[issue.path[0] as keyof UpdateParticipantProfileFormData] = issue.message;
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    try {
      await mutation.mutateAsync({
        affiliation: parsed.data.affiliation || null,
        designation: parsed.data.designation || null,
        department: parsed.data.department || null,
        country: parsed.data.country || null,
        participantCategory: parsed.data.participantCategory,
      });
      notify('Conference profile updated.');
      onClose();
    } catch (cause) {
      setServerError(cause instanceof Error ? cause.message : 'The participant profile could not be updated.');
    }
  };

  const fields: Array<[keyof UpdateParticipantProfileFormData, string]> = [
    ['participantCategory', 'Participant category'],
    ['affiliation', 'Affiliation / institution'],
    ['designation', 'Designation'],
    ['department', 'Department'],
    ['country', 'Country'],
  ];

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="participant-edit-title" style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(15,23,42,.52)', display: 'grid', placeItems: 'center', padding: 16 }}>
      <section style={{ width: 'min(560px,100%)', maxHeight: '90vh', overflowY: 'auto', background: '#fff', borderRadius: 12, padding: 24 }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div><h2 id="participant-edit-title" style={{ margin: 0 }}>Edit conference profile</h2><p className="muted">{participant.name} · {participant.registrationId}</p></div>
          <button type="button" className="button" aria-label="Close edit profile" onClick={close} disabled={mutation.isPending}><X size={16} /></button>
        </header>
        <p className="field-help">Email, name, phone, registration ID, account state and roles are not changed by this conference profile form.</p>
        <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 12, marginTop: 16 }}>
          {serverError && <p role="alert" className="form-error">{serverError}</p>}
          {fields.map(([field, label]) => <div key={field}>
            <label className="field-label" htmlFor={`edit-${field}`}>{label}{field === 'participantCategory' ? ' *' : ''}</label>
            <div className={`field-wrap${errors[field] ? ' field-wrap--error' : ''}`}>
              <input id={`edit-${field}`} value={values[field]} onChange={(event) => updateField(field, event.target.value)} disabled={mutation.isPending} aria-invalid={Boolean(errors[field])} aria-describedby={errors[field] ? `edit-${field}-error` : undefined} />
            </div>
            {errors[field] && <p id={`edit-${field}-error`} className="field-error">{errors[field]}</p>}
          </div>)}
          <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
            <button type="button" className="button" onClick={close} disabled={mutation.isPending}>Cancel</button>
            <button type="submit" className="button button--primary" disabled={mutation.isPending}>
              {mutation.isPending ? <><LoaderCircle size={15} className="spin" /> Saving…</> : 'Save profile'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
