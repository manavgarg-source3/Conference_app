'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  useCreateParticipantMutation,
  useNextRegistrationIdQuery,
} from '../hooks/use-participants';
import {
  createParticipantFormSchema,
  type CreateParticipantFormData,
} from '../schemas/participant-schema';
import { ParticipantCategorySelect } from './participant-category-select';
import { ApiError } from '@/lib/api/client';
import { useToast } from '@/components/providers/toast-provider';
import type { CreatedParticipant } from '../api/participant-types';

interface ParticipantCreateDialogProps {
  open: boolean;
  onClose: () => void;
  conferenceEditionId: string;
  conferenceName?: string;
  conferenceEditionCode?: string;
  onOpenCategoryManager?: () => void;
}

function getPasswordStrength(password: string): { label: string; color: string; percent: number } {
  if (!password) return { label: '', color: '#e2e8f0', percent: 0 };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { label: 'Weak', color: '#dc2626', percent: 25 };
  if (score === 2) return { label: 'Fair', color: '#d97706', percent: 55 };
  if (score === 3) return { label: 'Good', color: '#2563eb', percent: 80 };
  return { label: 'Strong', color: '#059669', percent: 100 };
}

export function ParticipantCreateDialog({
  open,
  onClose,
  conferenceEditionId,
  conferenceName,
  conferenceEditionCode,
  onOpenCategoryManager,
}: ParticipantCreateDialogProps) {
  const { notify } = useToast();
  const createMutation = useCreateParticipantMutation(conferenceEditionId);
  const { data: previewData } = useNextRegistrationIdQuery(conferenceEditionId, open);

  const initialForm: CreateParticipantFormData = {
    name: '',
    email: '',
    phone: '',
    gender: '',
    city: '',
    registrationId: '',
    categoryId: '',
    participantCategory: '',
    passType: 'BOTH',
    registrationType: 'PARTICIPANT',
    affiliation: '',
    designation: '',
    department: '',
    country: '',
    password: '',
  };

  const [formData, setFormData] = useState<CreateParticipantFormData>(initialForm);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof CreateParticipantFormData, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [createdResult, setCreatedResult] = useState<CreatedParticipant | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  if (!open) return null;

  const hasPassword = Boolean(formData.password && formData.password.length > 0);
  const passwordStrength = getPasswordStrength(formData.password ?? '');

  const handleClose = () => {
    setFormData(initialForm);
    setFieldErrors({});
    setServerError(null);
    setShowPassword(false);
    setCreatedResult(null);
    setCopiedId(false);
    onClose();
  };

  const updateField = <K extends keyof CreateParticipantFormData>(field: K, value: CreateParticipantFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleCopyRegistrationId = async (regId: string) => {
    try {
      await navigator.clipboard.writeText(regId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      notify('Could not copy Registration ID to clipboard.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError(null);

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
        gender: parsed.data.gender || undefined,
        city: parsed.data.city || undefined,
        registrationId: parsed.data.registrationId || undefined,
        categoryId: parsed.data.categoryId || undefined,
        participantCategory: parsed.data.participantCategory || undefined,
        passType: parsed.data.passType || 'BOTH',
        registrationType: parsed.data.registrationType || 'PARTICIPANT',
        affiliation: parsed.data.affiliation || undefined,
        designation: parsed.data.designation || undefined,
        department: parsed.data.department || undefined,
        country: parsed.data.country || undefined,
        password: parsed.data.password || undefined,
      });

      setCreatedResult(result);
      if (result.creationMethod === 'PASSWORD_CREATED') {
        notify(`Participant ${result.name} created with account credentials.`);
      } else if (result.invitationDeliveryStatus === 'FAILED') {
        notify('Participant created; invitation email delivery failed.');
      } else {
        notify(`Participant ${result.name} created and invitation sent.`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'ACCOUNT_LINK_REQUIRED') {
          setServerError('This email address is already registered in the platform.');
        } else if (err.code === 'REGISTRATION_ID_CONFLICT') {
          setServerError('That registration ID is already used in this conference edition.');
        } else if (err.code === 'CATEGORY_INACTIVE' || err.code === 'CATEGORY_NOT_FOUND') {
          setServerError(err.message);
        } else if (err.code === 'FORBIDDEN') {
          setServerError('You do not have permission to create participants in this conference.');
        } else if (err.code === 'RATE_LIMITED') {
          setServerError('Too many participant creation attempts. Please wait a few minutes.');
        } else {
          setServerError(err.message || 'Failed to create participant.');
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
      aria-labelledby="create-participant-title"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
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
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.25)',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '18px 24px',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                backgroundColor: '#eef2ff',
                color: '#4338ca',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <UserPlus size={19} />
            </div>
            <div>
              <h2 id="create-participant-title" style={{ margin: 0, fontSize: '1.12rem', color: '#0f172a' }}>
                Add Participant
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                {conferenceName ? `${conferenceName}${conferenceEditionCode ? ` (${conferenceEditionCode})` : ''}` : 'Register a new participant for this conference edition'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close create participant dialog"
            className="button"
            disabled={createMutation.isPending}
            style={{ padding: '6px', borderRadius: '8px' }}
          >
            <X size={18} />
          </button>
        </header>

        {/* Body */}
        {createdResult ? (
          <div style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '14px',
                padding: '18px',
                borderRadius: '12px',
                backgroundColor: createdResult.invitationDeliveryStatus === 'FAILED' ? '#fffbeb' : '#f0fdf4',
                border: `1px solid ${createdResult.invitationDeliveryStatus === 'FAILED' ? '#fde68a' : '#bbf7d0'}`,
              }}
            >
              {createdResult.invitationDeliveryStatus === 'FAILED' ? (
                <AlertTriangle size={24} style={{ color: '#d97706', flexShrink: 0 }} />
              ) : (
                <ShieldCheck size={24} style={{ color: '#059669', flexShrink: 0 }} />
              )}
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: '1rem', color: '#0f172a', display: 'block' }}>
                  {createdResult.creationMethod === 'PASSWORD_CREATED'
                    ? 'Participant Account Created'
                    : createdResult.invitationDeliveryStatus === 'FAILED'
                      ? 'Participant Created (Email Delivery Failed)'
                      : 'Participant Created & Invitation Sent'}
                </strong>
                <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#475569' }}>
                  {createdResult.creationMethod === 'PASSWORD_CREATED'
                    ? `${createdResult.name} (${createdResult.email}) can sign in immediately using their assigned credentials. No invitation email was sent.`
                    : createdResult.invitationDeliveryStatus === 'FAILED'
                      ? `${createdResult.name} was registered, but the activation email could not be delivered. You can resend it from the participant detail page.`
                      : `An activation invitation link has been emailed to ${createdResult.email}.`}
                </p>
              </div>
            </div>

            <div
              style={{
                padding: '16px 18px',
                borderRadius: '10px',
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.06em', color: '#64748b', textTransform: 'uppercase' }}>
                  Generated Registration ID
                </span>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', fontFamily: 'monospace', marginTop: '2px' }}>
                  {createdResult.registrationId}
                </div>
              </div>
              <button
                type="button"
                className="button"
                onClick={() => handleCopyRegistrationId(createdResult.registrationId)}
                style={{ gap: '6px' }}
              >
                {copiedId ? <Check size={15} style={{ color: '#059669' }} /> : <Copy size={15} />}
                {copiedId ? 'Copied' : 'Copy ID'}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px' }}>
              <Link
                href={`/dashboard/participants/${createdResult.membershipId}`}
                onClick={handleClose}
                style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-brand-700)', textDecoration: 'none' }}
              >
                View Participant Profile →
              </Link>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    setCreatedResult(null);
                    setFormData(initialForm);
                  }}
                >
                  Add Another
                </button>
                <button type="button" className="button button--primary" onClick={handleClose}>
                  Done
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {serverError && (
                <div role="alert" className="form-error" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} />
                  <span>{serverError}</span>
                </div>
              )}

              {/* Section A: Personal Information */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                  <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a' }}>A. Personal Information</h3>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label className="field-label" htmlFor="create-name">Full Name *</label>
                    <div className={`field-wrap${fieldErrors.name ? ' field-wrap--error' : ''}`}>
                      <input
                        id="create-name"
                        value={formData.name}
                        onChange={(e) => updateField('name', e.target.value)}
                        placeholder="e.g. Dr. Aarav Mehta"
                        disabled={createMutation.isPending}
                      />
                    </div>
                    {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-email">Email Address *</label>
                    <div className={`field-wrap${fieldErrors.email ? ' field-wrap--error' : ''}`}>
                      <input
                        id="create-email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => updateField('email', e.target.value)}
                        placeholder="name@organization.org"
                        disabled={createMutation.isPending}
                      />
                    </div>
                    {fieldErrors.email && <p className="field-error">{fieldErrors.email}</p>}
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-phone">Mobile Number</label>
                    <div className={`field-wrap${fieldErrors.phone ? ' field-wrap--error' : ''}`}>
                      <input
                        id="create-phone"
                        value={formData.phone}
                        onChange={(e) => updateField('phone', e.target.value)}
                        placeholder="+91 98765 43210"
                        disabled={createMutation.isPending}
                      />
                    </div>
                    {fieldErrors.phone && <p className="field-error">{fieldErrors.phone}</p>}
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-gender">Gender</label>
                    <div className="field-wrap">
                      <select
                        id="create-gender"
                        value={formData.gender}
                        onChange={(e) => updateField('gender', e.target.value)}
                        disabled={createMutation.isPending}
                        style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem', padding: '2px 0' }}
                      >
                        <option value="">Prefer not to specify</option>
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                        <option value="Non-binary">Non-binary</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-affiliation">Organization / Institution</label>
                    <div className="field-wrap">
                      <input
                        id="create-affiliation"
                        value={formData.affiliation}
                        onChange={(e) => updateField('affiliation', e.target.value)}
                        placeholder="University or Company"
                        disabled={createMutation.isPending}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-designation">Designation / Title</label>
                    <div className="field-wrap">
                      <input
                        id="create-designation"
                        value={formData.designation}
                        onChange={(e) => updateField('designation', e.target.value)}
                        placeholder="e.g. Professor, Engineer"
                        disabled={createMutation.isPending}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-department">Department</label>
                    <div className="field-wrap">
                      <input
                        id="create-department"
                        value={formData.department}
                        onChange={(e) => updateField('department', e.target.value)}
                        placeholder="e.g. Computer Science"
                        disabled={createMutation.isPending}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-city">City</label>
                    <div className="field-wrap">
                      <input
                        id="create-city"
                        value={formData.city}
                        onChange={(e) => updateField('city', e.target.value)}
                        placeholder="e.g. New Delhi"
                        disabled={createMutation.isPending}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-country">Country</label>
                    <div className="field-wrap">
                      <input
                        id="create-country"
                        value={formData.country}
                        onChange={(e) => updateField('country', e.target.value)}
                        placeholder="e.g. India"
                        disabled={createMutation.isPending}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section B: Conference Registration */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                  <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a' }}>B. Conference Registration</h3>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label className="field-label" htmlFor="participant-category-select">Participant Category *</label>
                    <ParticipantCategorySelect
                      conferenceEditionId={conferenceEditionId}
                      categoryId={formData.categoryId ?? ''}
                      participantCategory={formData.participantCategory ?? ''}
                      onChange={({ categoryId, participantCategory }) => {
                        setFormData((prev) => ({ ...prev, categoryId, participantCategory }));
                        setFieldErrors((prev) => ({ ...prev, categoryId: undefined, participantCategory: undefined }));
                      }}
                      onOpenManager={onOpenCategoryManager}
                      disabled={createMutation.isPending}
                      error={fieldErrors.categoryId || fieldErrors.participantCategory}
                    />
                    {(fieldErrors.categoryId || fieldErrors.participantCategory) && (
                      <p className="field-error">{fieldErrors.categoryId || fieldErrors.participantCategory}</p>
                    )}
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-registration-type">Registration Type</label>
                    <div className="field-wrap">
                      <select
                        id="create-registration-type"
                        value={formData.registrationType}
                        onChange={(e) => updateField('registrationType', e.target.value)}
                        disabled={createMutation.isPending}
                        style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem', padding: '2px 0' }}
                      >
                        <option value="PARTICIPANT">Participant</option>
                        <option value="DELEGATE">Delegate</option>
                        <option value="SPEAKER">Speaker</option>
                        <option value="GUEST">Guest</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-pass-type">Pass / Access Type *</label>
                    <div className="field-wrap">
                      <select
                        id="create-pass-type"
                        value={formData.passType ?? 'BOTH'}
                        onChange={(e) => updateField('passType', e.target.value as CreateParticipantFormData['passType'])}
                        disabled={createMutation.isPending}
                        style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem', padding: '2px 0' }}
                      >
                        <option value="BOTH">Conference + Workshop (Both)</option>
                        <option value="CONFERENCE_ONLY">Conference Only</option>
                        <option value="WORKSHOP_ONLY">Workshop Only</option>
                      </select>
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: '0.73rem', color: '#64748b' }}>
                      Controls QR check-in access for conference vs workshop sessions.
                    </p>
                  </div>

                  <div>
                    <label className="field-label" htmlFor="create-registration-id">
                      Registration ID <span style={{ fontWeight: 400, color: '#64748b' }}>(Auto-generated)</span>
                    </label>
                    <div className={`field-wrap${fieldErrors.registrationId ? ' field-wrap--error' : ''}`}>
                      <input
                        id="create-registration-id"
                        value={formData.registrationId}
                        onChange={(e) => updateField('registrationId', e.target.value)}
                        placeholder={previewData ? `Auto: ${previewData.previewRegistrationId}` : 'Auto-generated on save'}
                        disabled={createMutation.isPending}
                        style={{ fontFamily: 'monospace' }}
                      />
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: '0.73rem', color: '#64748b' }}>
                      Leave blank to auto-generate {previewData ? `(preview: ${previewData.previewRegistrationId})` : 'atomically on save'}.
                    </p>
                    {fieldErrors.registrationId && <p className="field-error">{fieldErrors.registrationId}</p>}
                  </div>
                </div>
              </div>

              {/* Section C: Account Credentials & Onboarding */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                  <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a' }}>C. Account Credentials &amp; Onboarding</h3>
                </div>

                <div>
                  <label className="field-label" htmlFor="create-password">
                    Account Password <span style={{ fontWeight: 400, color: '#64748b' }}>(Optional)</span>
                  </label>
                  <div
                    className={`field-wrap${fieldErrors.password ? ' field-wrap--error' : ''}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <input
                      id="create-password"
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => updateField('password', e.target.value)}
                      placeholder="Leave empty to send an email invitation instead"
                      disabled={createMutation.isPending}
                      autoComplete="new-password"
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#64748b',
                        cursor: 'pointer',
                        display: 'grid',
                        placeItems: 'center',
                        padding: '2px',
                      }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {fieldErrors.password && <p className="field-error">{fieldErrors.password}</p>}

                  {hasPassword && (
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '4px' }}>
                        <span style={{ color: '#64748b' }}>Password strength</span>
                        <span style={{ fontWeight: 600, color: passwordStrength.color }}>{passwordStrength.label}</span>
                      </div>
                      <div style={{ height: '5px', borderRadius: '999px', backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                        <div
                          style={{
                            width: `${passwordStrength.percent}%`,
                            height: '100%',
                            backgroundColor: passwordStrength.color,
                            transition: 'width 150ms ease',
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Clear Explanation Banner */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '10px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    backgroundColor: hasPassword ? '#eef2ff' : '#f8fafc',
                    border: `1px solid ${hasPassword ? '#c7d2fe' : '#e2e8f0'}`,
                  }}
                >
                  {hasPassword ? (
                    <KeyRound size={17} style={{ color: '#4338ca', flexShrink: 0, marginTop: '2px' }} />
                  ) : (
                    <Mail size={17} style={{ color: '#0284c7', flexShrink: 0, marginTop: '2px' }} />
                  )}
                  <div style={{ fontSize: '0.8rem', color: '#334155', lineHeight: 1.45 }}>
                    {hasPassword ? (
                      <>
                        <strong style={{ color: '#312e81' }}>Direct Credential Provisioning:</strong>{' '}
                        Because a password is entered, the participant account will be created as <strong>ACTIVE</strong> immediately and{' '}
                        <strong>no invitation email will be sent</strong>.
                      </>
                    ) : (
                      <>
                        <strong style={{ color: '#0f172a' }}>Invitation Email Onboarding:</strong>{' '}
                        Because the password is empty, a secure single-use activation link will be sent to the participant&apos;s email address.
                      </>
                    )}
                  </div>
                </div>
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
              <button type="button" className="button" onClick={handleClose} disabled={createMutation.isPending}>
                Cancel
              </button>
              <button type="submit" className="button button--primary" disabled={createMutation.isPending}>
                {createMutation.isPending ? (
                  <>
                    <LoaderCircle size={15} className="spin" /> Creating…
                  </>
                ) : hasPassword ? (
                  'Create Account'
                ) : (
                  'Create & Send Invitation'
                )}
              </button>
            </footer>
          </form>
        )}
      </section>
    </div>
  );
}
