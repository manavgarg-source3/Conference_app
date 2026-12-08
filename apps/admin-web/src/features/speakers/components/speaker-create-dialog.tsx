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
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';
import type { CreatedExternalSpeaker } from '../api/speaker-types';
import {
  useInviteExternalSpeakerMutation,
  useNextSpeakerIdQuery,
} from '../hooks/use-speakers';
import { inviteExternalSpeakerFormSchema } from '../schemas/speaker-schema';

interface SpeakerCreateDialogProps {
  conferenceEditionId: string;
  isOpen: boolean;
  onClose: () => void;
  canInviteExternal?: boolean;
  canManageStatus?: boolean;
  canManageNotes?: boolean;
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

export function SpeakerCreateDialog({
  conferenceEditionId,
  isOpen,
  onClose,
  canManageStatus = false,
  canManageNotes = false,
}: SpeakerCreateDialogProps) {
  const { notify } = useToast();
  const inviteMutation = useInviteExternalSpeakerMutation(conferenceEditionId);
  const { data: previewData } = useNextSpeakerIdQuery(conferenceEditionId, isOpen);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');

  const [displayName, setDisplayName] = useState('');
  const [designation, setDesignation] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [department, setDepartment] = useState('');
  const [speakerType, setSpeakerType] = useState('');
  const [expertiseInput, setExpertiseInput] = useState('');
  const [experience, setExperience] = useState('');
  const [bio, setBio] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');

  const [registrationId, setRegistrationId] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'INVITED' | 'CONFIRMED'>('INVITED');
  const [internalNotes, setInternalNotes] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<CreatedExternalSpeaker | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  if (!isOpen) return null;

  const hasPassword = password.length > 0;
  const strength = getPasswordStrength(password);

  const resetAndClose = () => {
    setName('');
    setEmail('');
    setPhone('');
    setPhotoUrl('');
    setCountry('');
    setCity('');
    setDisplayName('');
    setDesignation('');
    setAffiliation('');
    setDepartment('');
    setSpeakerType('');
    setExpertiseInput('');
    setExperience('');
    setBio('');
    setLinkedinUrl('');
    setWebsiteUrl('');
    setRegistrationId('');
    setStatus('INVITED');
    setInternalNotes('');
    setPassword('');
    setShowPassword(false);
    setFormErrors({});
    setGeneralError(null);
    setCreatedResult(null);
    setCopiedId(false);
    onClose();
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      notify('Could not copy Speaker ID.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    const parsed = inviteExternalSpeakerFormSchema.safeParse({
      name,
      email,
      phone,
      registrationId,
      displayName,
      bio,
      designation,
      affiliation,
      department,
      country,
      city,
      expertiseInput,
      experience,
      speakerType,
      linkedinUrl,
      websiteUrl,
      photoUrl,
      status: canManageStatus ? status : undefined,
      internalNotes: canManageNotes ? internalNotes : undefined,
      password,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErrors[key] = issue.message;
      }
      setFormErrors(nextErrors);
      return;
    }

    setFormErrors({});
    const expertise = (parsed.data.expertiseInput ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    try {
      const result = await inviteMutation.mutateAsync({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone || undefined,
        registrationId: parsed.data.registrationId || undefined,
        displayName: parsed.data.displayName,
        bio: parsed.data.bio,
        designation: parsed.data.designation,
        affiliation: parsed.data.affiliation,
        department: parsed.data.department,
        country: parsed.data.country,
        city: parsed.data.city,
        expertise,
        experience: parsed.data.experience,
        speakerType: parsed.data.speakerType,
        linkedinUrl: parsed.data.linkedinUrl,
        websiteUrl: parsed.data.websiteUrl,
        photoUrl: parsed.data.photoUrl,
        status: parsed.data.status,
        internalNotes: parsed.data.internalNotes,
        password: parsed.data.password || undefined,
      });

      setCreatedResult(result);
      if (result.creationMethod === 'PASSWORD_CREATED') {
        notify(`Speaker account created for ${result.name} (no invitation sent).`);
      } else if (result.invitationDeliveryStatus === 'FAILED') {
        notify('Speaker registered; activation email delivery failed.');
      } else {
        notify(`Invitation sent to ${result.name}.`);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'ACCOUNT_LINK_REQUIRED' || err.code === 'MEMBER_ALREADY_EXISTS') {
          setGeneralError(err.message);
        } else if (err.code === 'SPEAKER_ALREADY_EXISTS') {
          setGeneralError('A speaker with this email is already registered in this conference.');
        } else if (err.code === 'REGISTRATION_ID_CONFLICT') {
          setGeneralError('That Speaker ID is already in use in this conference edition.');
        } else {
          setGeneralError(err.message || 'Could not invite speaker.');
        }
      } else {
        setGeneralError('An unexpected error occurred while inviting the speaker.');
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-speaker-title"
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
          width: 'min(800px, 100%)',
          maxHeight: '92vh',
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
              <h2 id="invite-speaker-title" style={{ margin: 0, fontSize: '1.12rem', color: '#0f172a' }}>
                Invite Speaker
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#64748b' }}>
                Onboard an external speaker via email invitation or direct account credentials
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close invite speaker dialog"
            className="button"
            disabled={inviteMutation.isPending}
            style={{ padding: '6px', borderRadius: '8px' }}
          >
            <X size={18} />
          </button>
        </header>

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
              <div>
                <strong style={{ fontSize: '1rem', color: '#0f172a', display: 'block' }}>
                  {createdResult.creationMethod === 'PASSWORD_CREATED'
                    ? 'Speaker Account Created'
                    : createdResult.invitationDeliveryStatus === 'FAILED'
                      ? 'Speaker Registered (Email Delivery Failed)'
                      : 'Speaker Invited Successfully'}
                </strong>
                <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#475569' }}>
                  {createdResult.creationMethod === 'PASSWORD_CREATED'
                    ? `${createdResult.name} (${createdResult.email}) can sign in immediately with their assigned password. No invitation email was sent.`
                    : createdResult.invitationDeliveryStatus === 'FAILED'
                      ? `${createdResult.name} was added, but the activation email failed to send. You can resend it from their speaker profile.`
                      : `An activation invitation email has been sent to ${createdResult.email}.`}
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
                  Generated Speaker ID
                </span>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', fontFamily: 'monospace', marginTop: '2px' }}>
                  {createdResult.registrationId}
                </div>
              </div>
              <button type="button" className="button" onClick={() => handleCopyId(createdResult.registrationId)} style={{ gap: '6px' }}>
                {copiedId ? <Check size={15} style={{ color: '#059669' }} /> : <Copy size={15} />}
                {copiedId ? 'Copied' : 'Copy ID'}
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px' }}>
              <Link
                href={`/dashboard/speakers/${createdResult.speakerId}`}
                onClick={resetAndClose}
                style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-brand-700)', textDecoration: 'none' }}
              >
                View Speaker Profile →
              </Link>
              <button type="button" className="button button--primary" onClick={resetAndClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '22px' }}>
              {generalError && (
                <div role="alert" className="form-error" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} />
                  <span>{generalError}</span>
                </div>
              )}

              {/* Section A: Basic Information */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                  A. Basic Information
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label className="field-label" htmlFor="spk-name">Full Name *</label>
                    <div className={`field-wrap${formErrors.name ? ' field-wrap--error' : ''}`}>
                      <input id="spk-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dr. Elena Rostova" disabled={inviteMutation.isPending} />
                    </div>
                    {formErrors.name && <p className="field-error">{formErrors.name}</p>}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-email">Email Address *</label>
                    <div className={`field-wrap${formErrors.email ? ' field-wrap--error' : ''}`}>
                      <input id="spk-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="elena@institution.org" disabled={inviteMutation.isPending} />
                    </div>
                    {formErrors.email && <p className="field-error">{formErrors.email}</p>}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-phone">Mobile Number</label>
                    <div className={`field-wrap${formErrors.phone ? ' field-wrap--error' : ''}`}>
                      <input id="spk-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 555 010 2030" disabled={inviteMutation.isPending} />
                    </div>
                    {formErrors.phone && <p className="field-error">{formErrors.phone}</p>}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-city">City</label>
                    <div className="field-wrap">
                      <input id="spk-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Zurich" disabled={inviteMutation.isPending} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-country">Country</label>
                    <div className="field-wrap">
                      <input id="spk-country" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Switzerland" disabled={inviteMutation.isPending} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-photo">Profile Photo URL (HTTPS)</label>
                    <div className={`field-wrap${formErrors.photoUrl ? ' field-wrap--error' : ''}`}>
                      <input id="spk-photo" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} placeholder="https://..." disabled={inviteMutation.isPending} />
                    </div>
                    {formErrors.photoUrl && <p className="field-error">{formErrors.photoUrl}</p>}
                  </div>
                </div>
              </div>

              {/* Section B: Professional Information */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                  B. Professional Information
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label className="field-label" htmlFor="spk-display-name">Public Display Name</label>
                    <div className="field-wrap">
                      <input id="spk-display-name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Optional badge/programme name" disabled={inviteMutation.isPending} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-designation">Designation / Role</label>
                    <div className="field-wrap">
                      <input id="spk-designation" value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Chief AI Scientist" disabled={inviteMutation.isPending} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-affiliation">Organization / Affiliation</label>
                    <div className="field-wrap">
                      <input id="spk-affiliation" value={affiliation} onChange={(e) => setAffiliation(e.target.value)} placeholder="e.g. ETH Zurich" disabled={inviteMutation.isPending} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-department">Department</label>
                    <div className="field-wrap">
                      <input id="spk-department" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Computer Science" disabled={inviteMutation.isPending} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-type">Speaker Type / Category</label>
                    <div className="field-wrap">
                      <select
                        id="spk-type"
                        value={speakerType}
                        onChange={(e) => setSpeakerType(e.target.value)}
                        disabled={inviteMutation.isPending}
                        style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                      >
                        <option value="">Select speaker type…</option>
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
                    <label className="field-label" htmlFor="spk-expertise">Areas of Expertise (comma-separated)</label>
                    <div className="field-wrap">
                      <input id="spk-expertise" value={expertiseInput} onChange={(e) => setExpertiseInput(e.target.value)} placeholder="e.g. AI, Distributed Systems" disabled={inviteMutation.isPending} />
                    </div>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-linkedin">LinkedIn Profile URL</label>
                    <div className={`field-wrap${formErrors.linkedinUrl ? ' field-wrap--error' : ''}`}>
                      <input id="spk-linkedin" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/in/..." disabled={inviteMutation.isPending} />
                    </div>
                    {formErrors.linkedinUrl && <p className="field-error">{formErrors.linkedinUrl}</p>}
                  </div>
                  <div>
                    <label className="field-label" htmlFor="spk-website">Website URL</label>
                    <div className={`field-wrap${formErrors.websiteUrl ? ' field-wrap--error' : ''}`}>
                      <input id="spk-website" value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://..." disabled={inviteMutation.isPending} />
                    </div>
                    {formErrors.websiteUrl && <p className="field-error">{formErrors.websiteUrl}</p>}
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="spk-experience">Professional Experience</label>
                  <div className="field-wrap">
                    <input id="spk-experience" value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="e.g. 15+ years leading ML research" disabled={inviteMutation.isPending} />
                  </div>
                </div>
                <div>
                  <label className="field-label" htmlFor="spk-bio">Biography</label>
                  <textarea
                    id="spk-bio"
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={3}
                    placeholder="Speaker biography shown in programme and mobile app…"
                    disabled={inviteMutation.isPending}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
                  />
                </div>
              </div>

              {/* Section C: Conference Information */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                  C. Conference Information
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div>
                    <label className="field-label" htmlFor="spk-reg-id">
                      Speaker ID <span style={{ fontWeight: 400, color: '#64748b' }}>(Auto-generated)</span>
                    </label>
                    <div className={`field-wrap${formErrors.registrationId ? ' field-wrap--error' : ''}`}>
                      <input
                        id="spk-reg-id"
                        value={registrationId}
                        onChange={(e) => setRegistrationId(e.target.value)}
                        placeholder={previewData ? `Auto: ${previewData.previewSpeakerId}` : 'Auto-generated on save'}
                        disabled={inviteMutation.isPending}
                        style={{ fontFamily: 'monospace' }}
                      />
                    </div>
                    <p style={{ margin: '4px 0 0', fontSize: '0.73rem', color: '#64748b' }}>
                      Leave blank to auto-generate {previewData ? `(preview: ${previewData.previewSpeakerId})` : 'atomically on backend'}.
                    </p>
                    {formErrors.registrationId && <p className="field-error">{formErrors.registrationId}</p>}
                  </div>

                  {canManageStatus && (
                    <div>
                      <label className="field-label" htmlFor="spk-status">Participation Status</label>
                      <div className="field-wrap">
                        <select
                          id="spk-status"
                          value={status}
                          onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'INVITED' | 'CONFIRMED')}
                          disabled={inviteMutation.isPending}
                          style={{ width: '100%', border: 'none', background: 'transparent', fontSize: '0.875rem' }}
                        >
                          <option value="INVITED">Invited</option>
                          <option value="CONFIRMED">Confirmed</option>
                          <option value="DRAFT">Draft</option>
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {canManageNotes && (
                  <div>
                    <label className="field-label" htmlFor="spk-notes">Internal Admin Notes (Not visible to speaker)</label>
                    <textarea
                      id="spk-notes"
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      rows={2}
                      placeholder="Travel, AV, or coordination notes…"
                      disabled={inviteMutation.isPending}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
                    />
                  </div>
                )}
              </div>

              {/* Section D: Account Credentials */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '0.92rem', color: '#0f172a', borderBottom: '1px solid #f1f5f9', paddingBottom: '6px' }}>
                  D. Account Credentials
                </h3>
                <div>
                  <label className="field-label" htmlFor="spk-password">
                    Account Password <span style={{ fontWeight: 400, color: '#64748b' }}>(Optional)</span>
                  </label>
                  <div
                    className={`field-wrap${formErrors.password ? ' field-wrap--error' : ''}`}
                    style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                  >
                    <input
                      id="spk-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Leave empty to send an invitation email instead"
                      disabled={inviteMutation.isPending}
                      autoComplete="new-password"
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {formErrors.password && <p className="field-error">{formErrors.password}</p>}

                  {hasPassword && (
                    <div style={{ marginTop: '8px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '4px' }}>
                        <span style={{ color: '#64748b' }}>Password strength</span>
                        <span style={{ fontWeight: 600, color: strength.color }}>{strength.label}</span>
                      </div>
                      <div style={{ height: '5px', borderRadius: '999px', backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                        <div style={{ width: `${strength.percent}%`, height: '100%', backgroundColor: strength.color, transition: 'width 150ms ease' }} />
                      </div>
                    </div>
                  )}
                </div>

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
                        Because a password is entered, the speaker account will be created as <strong>ACTIVE</strong> immediately and{' '}
                        <strong>no invitation email will be sent</strong>.
                      </>
                    ) : (
                      <>
                        <strong style={{ color: '#0f172a' }}>Invitation Email Onboarding:</strong>{' '}
                        Because the password is empty, a secure single-use activation link will be emailed to the speaker.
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
              <button type="button" className="button" onClick={resetAndClose} disabled={inviteMutation.isPending}>
                Cancel
              </button>
              <button type="submit" className="button button--primary" disabled={inviteMutation.isPending}>
                {inviteMutation.isPending ? (
                  <>
                    <LoaderCircle size={15} className="spin" /> Processing…
                  </>
                ) : hasPassword ? (
                  'Create Speaker Account'
                ) : (
                  'Invite Speaker'
                )}
              </button>
            </footer>
          </form>
        )}
      </section>
    </div>
  );
}
