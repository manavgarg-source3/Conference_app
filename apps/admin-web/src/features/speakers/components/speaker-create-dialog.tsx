'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, AlertTriangle, Check, Search, UserPlus, X } from 'lucide-react';
import { useToast } from '@/components/providers/toast-provider';
import { ApiError } from '@/lib/api/client';
import type { EligibleMemberRecord } from '../api/speaker-types';
import {
  useCreateSpeakerFromMemberMutation,
  useEligibleMembersQuery,
  useInviteExternalSpeakerMutation,
} from '../hooks/use-speakers';
import {
  createSpeakerFromMemberFormSchema,
  inviteExternalSpeakerFormSchema,
} from '../schemas/speaker-schema';

interface SpeakerCreateDialogProps {
  conferenceEditionId: string;
  isOpen: boolean;
  onClose: () => void;
  canInviteExternal?: boolean;
  canManageStatus?: boolean;
  canManageNotes?: boolean;
}

export function SpeakerCreateDialog({
  conferenceEditionId,
  isOpen,
  onClose,
  canInviteExternal = false,
  canManageStatus = false,
  canManageNotes = false,
}: SpeakerCreateDialogProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<'existing' | 'external'>('existing');

  // Search state for existing members
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedMember, setSelectedMember] = useState<EligibleMemberRecord | null>(null);

  // Common profile inputs
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [designation, setDesignation] = useState('');
  const [affiliation, setAffiliation] = useState('');
  const [department, setDepartment] = useState('');
  const [country, setCountry] = useState('');
  const [expertiseInput, setExpertiseInput] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [initialStatus, setInitialStatus] = useState<'DRAFT' | 'INVITED' | 'CONFIRMED'>('DRAFT');
  const [internalNotes, setInternalNotes] = useState('');

  // External speaker specific inputs
  const [externalName, setExternalName] = useState('');
  const [externalEmail, setExternalEmail] = useState('');
  const [externalPhone, setExternalPhone] = useState('');
  const [externalRegId, setExternalRegId] = useState('');

  // Form error states
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [deliveryWarning, setDeliveryWarning] = useState<string | null>(null);
  const [deliverySpeakerId, setDeliverySpeakerId] = useState<string | null>(null);

  const { data: eligibleMembers = [], isLoading: isLoadingMembers } = useEligibleMembersQuery(
    conferenceEditionId,
    memberSearch,
  );

  const createFromMemberMutation = useCreateSpeakerFromMemberMutation(conferenceEditionId);
  const inviteExternalMutation = useInviteExternalSpeakerMutation(conferenceEditionId);

  if (!isOpen) return null;

  const parseExpertise = (input: string): string[] => {
    return input
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  };

  const handleSelectMember = (member: EligibleMemberRecord) => {
    setSelectedMember(member);
    if (!affiliation && member.affiliation) setAffiliation(member.affiliation);
    if (!designation && member.designation) setDesignation(member.designation);
    setFormErrors((prev) => {
      const copy = { ...prev };
      delete copy.membershipId;
      return copy;
    });
  };

  const handleReset = () => {
    setSelectedMember(null);
    setMemberSearch('');
    setDisplayName('');
    setBio('');
    setDesignation('');
    setAffiliation('');
    setDepartment('');
    setCountry('');
    setExpertiseInput('');
    setWebsiteUrl('');
    setInitialStatus('DRAFT');
    setInternalNotes('');
    setExternalName('');
    setExternalEmail('');
    setExternalPhone('');
    setExternalRegId('');
    setFormErrors({});
    setGeneralError(null);
    setDeliveryWarning(null);
    setDeliverySpeakerId(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrors({});
    setGeneralError(null);
    setDeliveryWarning(null);

    const expertise = parseExpertise(expertiseInput);

    if (mode === 'existing') {
      if (!selectedMember) {
        setFormErrors({ membershipId: 'Please search and select an eligible conference member' });
        return;
      }

      const parseResult = createSpeakerFromMemberFormSchema.safeParse({
        membershipId: selectedMember.membershipId,
        displayName,
        bio,
        designation,
        affiliation,
        department,
        country,
        websiteUrl,
        status: initialStatus,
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

      try {
        await createFromMemberMutation.mutateAsync({
          membershipId: selectedMember.membershipId,
          displayName: parseResult.data.displayName,
          bio: parseResult.data.bio,
          designation: parseResult.data.designation,
          affiliation: parseResult.data.affiliation,
          department: parseResult.data.department,
          country: parseResult.data.country,
          expertise,
          websiteUrl: parseResult.data.websiteUrl,
          status: parseResult.data.status,
          internalNotes: parseResult.data.internalNotes,
        });

        notify(`${selectedMember.name} has been assigned a speaker profile.`);
        handleReset();
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === 'SPEAKER_ALREADY_EXISTS') {
            setGeneralError('This member is already registered as a speaker in this conference.');
          } else {
            setGeneralError(err.message);
          }
        } else {
          setGeneralError('An unexpected error occurred while creating the speaker profile.');
        }
      }
    } else {
      // External speaker invitation
      const parseResult = inviteExternalSpeakerFormSchema.safeParse({
        name: externalName,
        email: externalEmail,
        phone: externalPhone,
        registrationId: externalRegId,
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

      try {
        const result = await inviteExternalMutation.mutateAsync({
          name: parseResult.data.name,
          email: parseResult.data.email,
          phone: parseResult.data.phone,
          registrationId: parseResult.data.registrationId,
          displayName: parseResult.data.displayName,
          bio: parseResult.data.bio,
          designation: parseResult.data.designation,
          affiliation: parseResult.data.affiliation,
          department: parseResult.data.department,
          country: parseResult.data.country,
          expertise,
          websiteUrl: parseResult.data.websiteUrl,
          internalNotes: parseResult.data.internalNotes,
        });

        if (result.invitationDeliveryStatus === 'FAILED') {
          setDeliverySpeakerId(result.speakerId);
          setDeliveryWarning(
            'The external speaker was registered, but activation email delivery failed. Do not resubmit the invitation.',
          );
          notify('External speaker created, but activation email delivery failed.');
        } else {
          notify(`Invitation email sent to ${result.email}.`);
          handleReset();
        }
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === 'ACCOUNT_LINK_REQUIRED') {
            setGeneralError(
              'This email belongs to an existing user across the platform. In accordance with platform security policy, automatic account linking is not permitted without explicit user verification.',
            );
          } else if (err.code === 'MEMBER_ALREADY_EXISTS') {
            setGeneralError(
              'This user is already a member of this conference. Please assign a speaker profile using the "From Existing Member" tab.',
            );
          } else if (err.code === 'SPEAKER_ALREADY_EXISTS') {
            setGeneralError('This user already has a speaker profile in this conference.');
          } else {
            setGeneralError(err.message);
          }
        } else {
          setGeneralError('An unexpected error occurred while inviting the external speaker.');
        }
      }
    }
  };

  const isSubmitting = createFromMemberMutation.isPending || inviteExternalMutation.isPending;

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
          maxWidth: '680px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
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
              Add Conference Speaker
            </h2>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '2px 0 0 0' }}>
              Assign a speaker profile to an existing member or invite a new speaker.
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              color: '#64748b',
              padding: '4px',
              borderRadius: '4px',
            }}
          >
            <X style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        {/* Tab Selection */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid #e2e8f0',
            backgroundColor: '#ffffff',
            padding: '0 24px',
          }}
        >
          <button
            type="button"
            onClick={() => setMode('existing')}
            style={{
              padding: '12px 16px',
              border: 'none',
              borderBottom: mode === 'existing' ? '2px solid #0b192c' : '2px solid transparent',
              background: 'none',
              fontWeight: mode === 'existing' ? 600 : 500,
              color: mode === 'existing' ? '#0b192c' : '#64748b',
              cursor: 'pointer',
              fontSize: '0.875rem',
            }}
          >
            From Existing Member
          </button>
          {canInviteExternal && (
            <button
              type="button"
              onClick={() => setMode('external')}
              style={{
                padding: '12px 16px',
                border: 'none',
                borderBottom: mode === 'external' ? '2px solid #0b192c' : '2px solid transparent',
                background: 'none',
                fontWeight: mode === 'external' ? 600 : 500,
                color: mode === 'external' ? '#0b192c' : '#64748b',
                cursor: 'pointer',
                fontSize: '0.875rem',
              }}
            >
              Invite External Speaker
            </button>
          )}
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

          {deliveryWarning && (
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: '#fffbeb',
                border: '1px solid #fef3c7',
                borderRadius: 'var(--radius-control)',
                marginBottom: '16px',
                display: 'flex',
                gap: '8px',
                alignItems: 'flex-start',
                color: '#92400e',
                fontSize: '0.85rem',
              }}
            >
              <AlertTriangle style={{ width: '16px', height: '16px', flexShrink: 0, marginTop: '2px' }} />
              <div>
                {deliveryWarning}{' '}
                {deliverySpeakerId && <Link href={`/dashboard/speakers/${deliverySpeakerId}`} style={{ color: '#1d4ed8', fontWeight: 600 }}>Open speaker profile to retry</Link>}
              </div>
            </div>
          )}

          {mode === 'existing' ? (
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                Select Conference Member <span style={{ color: '#dc2626' }}>*</span>
              </label>

              {selectedMember ? (
                <div
                  style={{
                    padding: '10px 14px',
                    backgroundColor: '#f1f5f9',
                    border: '1px solid #cbd5e1',
                    borderRadius: 'var(--radius-control)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.875rem' }}>
                      {selectedMember.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      {selectedMember.email} • ID: {selectedMember.registrationId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedMember(null)}
                    style={{
                      border: 'none',
                      background: 'none',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      color: '#dc2626',
                      fontWeight: 500,
                    }}
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      border: '1px solid #d8e0e9',
                      borderRadius: 'var(--radius-control)',
                      padding: '0 10px',
                      height: '38px',
                      marginBottom: '8px',
                    }}
                  >
                    <Search style={{ width: '14px', height: '14px', color: '#94a3b8' }} />
                    <input
                      type="text"
                      placeholder="Search members by name, email, or registration ID..."
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      style={{ border: 'none', outline: 'none', width: '100%', fontSize: '0.825rem' }}
                    />
                  </div>

                  <div
                    style={{
                      maxHeight: '160px',
                      overflowY: 'auto',
                      border: '1px solid #e2e8f0',
                      borderRadius: 'var(--radius-control)',
                      backgroundColor: '#f8fafc',
                    }}
                  >
                    {isLoadingMembers ? (
                      <div style={{ padding: '12px', fontSize: '0.8rem', color: '#64748b', textAlign: 'center' }}>
                        Loading eligible members...
                      </div>
                    ) : eligibleMembers.length === 0 ? (
                      <div style={{ padding: '12px', fontSize: '0.8rem', color: '#64748b', textAlign: 'center' }}>
                        No eligible members found.
                      </div>
                    ) : (
                      eligibleMembers.map((m) => (
                        <div
                          key={m.membershipId}
                          onClick={() => handleSelectMember(m)}
                          style={{
                            padding: '8px 12px',
                            borderBottom: '1px solid #e2e8f0',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            backgroundColor: '#ffffff',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: '0.825rem', fontWeight: 600, color: '#101d35' }}>
                              {m.name}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              {m.email} • {m.registrationId}
                            </div>
                          </div>
                          <button
                            type="button"
                            style={{
                              padding: '3px 8px',
                              backgroundColor: '#0b192c',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '4px',
                              fontSize: '0.7rem',
                            }}
                          >
                            Select
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
              {formErrors.membershipId && (
                <div style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '4px' }}>
                  {formErrors.membershipId}
                </div>
              )}
            </div>
          ) : (
            /* External Speaker Identity Inputs */
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Full Name <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  value={externalName}
                  onChange={(e) => setExternalName(e.target.value)}
                  placeholder="e.g. Dr. Alan Turing"
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    border: '1px solid #d8e0e9',
                    borderRadius: 'var(--radius-control)',
                    fontSize: '0.825rem',
                  }}
                />
                {formErrors.name && (
                  <div style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '2px' }}>{formErrors.name}</div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Email Address <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="email"
                  value={externalEmail}
                  onChange={(e) => setExternalEmail(e.target.value)}
                  placeholder="alan@cambridge.edu"
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    border: '1px solid #d8e0e9',
                    borderRadius: 'var(--radius-control)',
                    fontSize: '0.825rem',
                  }}
                />
                {formErrors.email && (
                  <div style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '2px' }}>{formErrors.email}</div>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                  Phone Number
                </label>
                <input
                  type="text"
                  value={externalPhone}
                  onChange={(e) => setExternalPhone(e.target.value)}
                  placeholder="+44 1234 567890"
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
                  Custom Registration ID
                </label>
                <input
                  type="text"
                  value={externalRegId}
                  onChange={(e) => setExternalRegId(e.target.value)}
                  placeholder="Leave blank to auto-generate"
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
          )}

          {/* Profile Details */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Display / Stage Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Name as displayed on programme"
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
                placeholder="e.g. Professor & Chair"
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
                placeholder="e.g. Stanford University"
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
                placeholder="e.g. India"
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
              placeholder="Brief professional biography..."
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
                placeholder="AI, Cryptography, Distributed Systems"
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
                placeholder="https://example.com/profile"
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

          {mode === 'existing' && canManageStatus && (
            <div style={{ marginBottom: '14px' }}>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                Initial Speaker Status
              </label>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as 'DRAFT' | 'INVITED' | 'CONFIRMED')}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  border: '1px solid #d8e0e9',
                  borderRadius: 'var(--radius-control)',
                  fontSize: '0.825rem',
                  backgroundColor: '#ffffff',
                }}
              >
                <option value="DRAFT">Draft (Internal record only)</option>
                <option value="INVITED">Invited (Formal invitation pending confirmation)</option>
                <option value="CONFIRMED">Confirmed (Speaker accepted)</option>
              </select>
            </div>
          )}

          {canManageNotes && <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
              Internal Coordination Notes (Private to administrators)
            </label>
            <textarea
              rows={2}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Private travel arrangements, special VIP requirements, coordination log..."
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
          </div>}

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
              onClick={handleReset}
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
              disabled={isSubmitting || Boolean(deliveryWarning)}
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
              {isSubmitting ? (
                'Processing...'
              ) : mode === 'existing' ? (
                <>
                  <Check style={{ width: '16px', height: '16px' }} />
                  Create Speaker Profile
                </>
              ) : (
                <>
                  <UserPlus style={{ width: '16px', height: '16px' }} />
                  Send Speaker Invitation
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
