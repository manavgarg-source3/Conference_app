'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AlertCircle, AlertTriangle, LoaderCircle, UserPlus, X } from 'lucide-react';
import { useCreateParticipantMutation } from '../hooks/use-participants';
import {
  createParticipantFormSchema,
  type CreateParticipantFormData,
} from '../schemas/participant-schema';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/providers/toast-provider';
import type { CreatedParticipant } from '../api/participant-types';

interface ParticipantCreateDialogProps {
  open: boolean;
  onClose: () => void;
  conferenceEditionId: string;
  conferenceName?: string;
  conferenceEditionCode?: string;
}

export function ParticipantCreateDialog({
  open,
  onClose,
  conferenceEditionId,
  conferenceName,
  conferenceEditionCode,
}: ParticipantCreateDialogProps) {
  const { notify } = useToast();
  const createMutation = useCreateParticipantMutation(conferenceEditionId);

  const initialForm: CreateParticipantFormData = {
    name: '',
    email: '',
    phone: '',
    registrationId: '',
    participantCategory: 'DELEGATE',
    affiliation: '',
    designation: '',
    department: '',
    country: '',
  };

  const [formData, setFormData] = useState<CreateParticipantFormData>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof CreateParticipantFormData, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [deliveryFailedResult, setDeliveryFailedResult] = useState<CreatedParticipant | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setFormData(initialForm);
    setFieldErrors({});
    setServerError(null);
    setDeliveryFailedResult(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setDeliveryFailedResult(null);

    const parsed = createParticipantFormSchema.safeParse(formData);
    if (!parsed.success) {
      const errors: Partial<Record<keyof CreateParticipantFormData, string>> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path[0] as keyof CreateParticipantFormData;
        errors[path] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});

    try {
      const result = await createMutation.mutateAsync({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone || undefined,
        registrationId: parsed.data.registrationId,
        participantCategory: parsed.data.participantCategory,
        affiliation: parsed.data.affiliation || undefined,
        designation: parsed.data.designation || undefined,
        department: parsed.data.department || undefined,
        country: parsed.data.country || undefined,
      });

      if (result.invitationDeliveryStatus === 'FAILED') {
        // Participant created, but email delivery failed!
        // MUST NOT let admin re-submit form, as that would cause a duplicate conflict!
        setDeliveryFailedResult(result);
        notify('Participant created; invitation email delivery failed.');
      } else {
        notify(`Participant ${result.name} created and invitation sent successfully.`);
        handleClose();
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'ACCOUNT_LINK_REQUIRED') {
          setServerError('This email address is already registered in the platform. Account linking across conferences is not supported yet.');
        } else if (err.code === 'REGISTRATION_ID_CONFLICT') {
          setServerError('That registration ID is already used by another participant in this conference edition.');
        } else if (err.code === 'FORBIDDEN') {
          setServerError('You do not have permission to create participants in this conference.');
        } else if (err.code === 'RATE_LIMITED') {
          setServerError('Too many participant creation attempts. Please wait a few minutes before trying again.');
        } else {
          setServerError(err.message || 'Failed to create participant. Please check the details and try again.');
        }
      } else {
        setServerError('An unexpected error occurred while creating the participant.');
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialog-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        backgroundColor: 'rgba(16, 29, 53, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: 'var(--radius-card)',
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          border: '1px solid #e5e7eb',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid #e5e7eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '8px',
                backgroundColor: 'var(--color-brand-100)',
                color: 'var(--color-brand-900)',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <UserPlus size={18} />
            </div>
            <div>
              <h2 id="dialog-title" style={{ margin: 0, fontSize: '1.05rem', fontWeight: 650, color: 'var(--color-brand-950)' }}>
                Create Participant
              </h2>
              <p style={{ margin: 0, fontSize: '0.74rem', color: '#6b7280' }}>
                {conferenceName ? `${conferenceName} (${conferenceEditionCode})` : 'Selected Conference Edition'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            style={{
              background: 'none',
              border: 'none',
              padding: '6px',
              borderRadius: '6px',
              cursor: 'pointer',
              color: '#6b7280',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '20px 24px', overflowY: 'auto' }}>
          {deliveryFailedResult ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                backgroundColor: '#fffbeb',
                border: '1px solid #fde68a',
                borderRadius: '8px',
                padding: '16px',
                color: '#92400e',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <AlertTriangle size={22} style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong style={{ fontSize: '0.9rem', color: '#b45309' }}>
                    Participant Created; Invitation Delivery Failed
                  </strong>
                  <p style={{ margin: '6px 0 0', fontSize: '0.82rem', lineHeight: 1.45 }}>
                    Participant <strong>{deliveryFailedResult.name}</strong> was created with registration ID{' '}
                    <strong>{deliveryFailedResult.registrationId}</strong>. However, the system could not deliver the email invitation.
                  </p>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: '#ffffff',
                  padding: '10px 14px',
                  borderRadius: '6px',
                  border: '1px solid #fef3c7',
                  fontSize: '0.78rem',
                  lineHeight: 1.4,
                }}
              >
                <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#b45309' }}>Important:</p>
                <ul style={{ margin: 0, paddingLeft: '18px', color: '#78350f' }}>
                  <li><strong>Do not resubmit this form.</strong> The participant is already recorded in the database.</li>
                  <li>Invitation resend is not currently supported by the backend API.</li>
                  <li>The failure event has been recorded in the administrative security audit log.</li>
                </ul>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
                <Link
                  href={`/dashboard/participants/${deliveryFailedResult.membershipId}`}
                  className="button"
                  style={{
                    backgroundColor: '#1f2937',
                    color: '#ffffff',
                    fontSize: '0.8rem',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    textDecoration: 'none',
                  }}
                  onClick={handleClose}
                >
                  View Participant Details
                </Link>
                <button
                  type="button"
                  onClick={handleClose}
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #d1d5db',
                    padding: '6px 14px',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {serverError && (
                <div
                  role="alert"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 14px',
                    borderRadius: '6px',
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#991b1b',
                    fontSize: '0.8rem',
                  }}
                >
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{serverError}</span>
                </div>
              )}

              {/* Personal Information */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label htmlFor="create-name" className="field-label" style={{ display: 'block' }}>
                    Full Name <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div className={`field-wrap${fieldErrors.name ? ' field-wrap--error' : ''}`}>
                    <input
                      id="create-name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Dr. Jane Doe"
                      disabled={createMutation.isPending}
                    />
                  </div>
                  {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
                </div>

                <div>
                  <label htmlFor="create-email" className="field-label" style={{ display: 'block' }}>
                    Email Address <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div className={`field-wrap${fieldErrors.email ? ' field-wrap--error' : ''}`}>
                    <input
                      id="create-email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="jane.doe@university.edu"
                      disabled={createMutation.isPending}
                    />
                  </div>
                  {fieldErrors.email && <p className="field-error">{fieldErrors.email}</p>}
                </div>
              </div>

              {/* Registration & Category */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label htmlFor="create-regId" className="field-label" style={{ display: 'block' }}>
                    Registration ID <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div className={`field-wrap${fieldErrors.registrationId ? ' field-wrap--error' : ''}`}>
                    <input
                      id="create-regId"
                      value={formData.registrationId}
                      onChange={(e) => setFormData({ ...formData, registrationId: e.target.value.toUpperCase() })}
                      placeholder="e.g. REG-2027-042"
                      disabled={createMutation.isPending}
                    />
                  </div>
                  {fieldErrors.registrationId && <p className="field-error">{fieldErrors.registrationId}</p>}
                </div>

                <div>
                  <label htmlFor="create-category" className="field-label" style={{ display: 'block' }}>
                    Participant Category <span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div className={`field-wrap${fieldErrors.participantCategory ? ' field-wrap--error' : ''}`}>
                    <input
                      id="create-category"
                      value={formData.participantCategory}
                      onChange={(e) => setFormData({ ...formData, participantCategory: e.target.value })}
                      placeholder="RESEARCHER, STUDENT, DELEGATE…"
                      disabled={createMutation.isPending}
                    />
                  </div>
                  {fieldErrors.participantCategory && <p className="field-error">{fieldErrors.participantCategory}</p>}
                </div>
              </div>

              {/* Optional Phone & Affiliation */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label htmlFor="create-phone" className="field-label" style={{ display: 'block' }}>
                    Phone Number
                  </label>
                  <div className={`field-wrap${fieldErrors.phone ? ' field-wrap--error' : ''}`}>
                    <input
                      id="create-phone"
                      value={formData.phone ?? ''}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      disabled={createMutation.isPending}
                    />
                  </div>
                  {fieldErrors.phone && <p className="field-error">{fieldErrors.phone}</p>}
                </div>

                <div>
                  <label htmlFor="create-affiliation" className="field-label" style={{ display: 'block' }}>
                    Affiliation / Institution
                  </label>
                  <div className={`field-wrap${fieldErrors.affiliation ? ' field-wrap--error' : ''}`}>
                    <input
                      id="create-affiliation"
                      value={formData.affiliation ?? ''}
                      onChange={(e) => setFormData({ ...formData, affiliation: e.target.value })}
                      placeholder="Institution or University"
                      disabled={createMutation.isPending}
                    />
                  </div>
                  {fieldErrors.affiliation && <p className="field-error">{fieldErrors.affiliation}</p>}
                </div>
              </div>

              {/* Optional Designation, Department, Country */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div>
                  <label htmlFor="create-designation" className="field-label" style={{ display: 'block' }}>
                    Designation
                  </label>
                  <div className="field-wrap">
                    <input
                      id="create-designation"
                      value={formData.designation ?? ''}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      placeholder="e.g. Fellow"
                      disabled={createMutation.isPending}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="create-department" className="field-label" style={{ display: 'block' }}>
                    Department
                  </label>
                  <div className="field-wrap">
                    <input
                      id="create-department"
                      value={formData.department ?? ''}
                      onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                      placeholder="e.g. Computer Science"
                      disabled={createMutation.isPending}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="create-country" className="field-label" style={{ display: 'block' }}>
                    Country
                  </label>
                  <div className="field-wrap">
                    <input
                      id="create-country"
                      value={formData.country ?? ''}
                      onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                      placeholder="e.g. India"
                      disabled={createMutation.isPending}
                    />
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: '10px',
                  paddingTop: '16px',
                  borderTop: '1px solid #e5e7eb',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                }}
              >
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={createMutation.isPending}
                  style={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #d1d5db',
                    padding: '8px 16px',
                    borderRadius: 'var(--radius-control)',
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="button button--primary"
                  style={{ minHeight: '38px', padding: '0 18px' }}
                >
                  {createMutation.isPending ? (
                    <>
                      <LoaderCircle className="spin" size={16} /> Creating…
                    </>
                  ) : (
                    'Create & Send Invitation'
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
