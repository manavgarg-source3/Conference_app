'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  Edit3,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { ParticipantAppShell } from '@/features/participant-web/components/ParticipantAppShell';
import { ParticipantBadge } from '@/features/participant-web/components/ParticipantPrimitives';
import {
  ProfileAvatar,
  ProfileCompletionCard,
  ProfilePageSkeleton,
} from '@/features/participant-web/components/ProfileComponents';
import { ParticipantApiError } from '@/features/participant-web/api/participant-client';
import {
  useParticipantProfile,
  useRemoveParticipantPhoto,
  useUpdateParticipantProfile,
  useUploadParticipantPhoto,
} from '@/features/participant-web/hooks/useParticipantProfile';
import { useParticipantSession } from '@/features/participant-web/providers/participant-session-provider';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;
type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME)[number];

interface EditFormState {
  name: string;
  phone: string;
  affiliation: string;
  designation: string;
  department: string;
  country: string;
  city: string;
  bio: string;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Could not read selected image file.'));
        return;
      }
      const commaIndex = reader.result.indexOf(',');
      resolve(commaIndex >= 0 ? reader.result.slice(commaIndex + 1) : reader.result);
    };
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}

export default function ParticipantProfilePage() {
  const router = useRouter();
  const { user: sessionUser, activeConference, logout, refreshCurrentUser } =
    useParticipantSession();
  const editionId = activeConference?.id;

  const profileQuery = useParticipantProfile(editionId, sessionUser?.id);
  const updateMutation = useUpdateParticipantProfile(
    editionId,
    sessionUser?.id,
    refreshCurrentUser,
  );
  const uploadPhotoMutation = useUploadParticipantPhoto(
    editionId,
    sessionUser?.id,
    refreshCurrentUser,
  );
  const removePhotoMutation = useRemoveParticipantPhoto(sessionUser?.id, refreshCurrentUser);

  const [isEditing, setIsEditing] = useState(false);
  const [formState, setFormState] = useState<EditFormState>({
    name: '',
    phone: '',
    affiliation: '',
    designation: '',
    department: '',
    country: '',
    city: '',
    bio: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const profile = profileQuery.data;
  const user = profile?.user;
  const activeMembership =
    profile?.activeMembership ??
    profile?.memberships.find((m) => m.conferenceEditionId === editionId) ??
    profile?.memberships[0] ??
    null;
  const partProfile = activeMembership?.participantProfile ?? null;

  useEffect(() => {
    if (!profile || isEditing) return;
    setFormState({
      name: profile.user.name || '',
      phone: profile.user.phone || '',
      affiliation: activeMembership?.participantProfile?.affiliation || '',
      designation: activeMembership?.participantProfile?.designation || '',
      department: activeMembership?.participantProfile?.department || '',
      country: activeMembership?.participantProfile?.country || '',
      city: activeMembership?.participantProfile?.additionalProfileData?.city || '',
      bio: activeMembership?.participantProfile?.additionalProfileData?.bio || '',
    });
  }, [profile, activeMembership, isEditing]);

  const validateEditForm = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = formState.name.trim();
    const trimmedPhone = formState.phone.trim();

    if (!trimmedName) {
      errors.name = 'Full name is required.';
    } else if (trimmedName.length > 200) {
      errors.name = 'Full name cannot exceed 200 characters.';
    }

    if (trimmedPhone) {
      if (trimmedPhone.length < 6 || trimmedPhone.length > 32) {
        errors.phone = 'Phone number must be between 6 and 32 characters.';
      } else if (!/^\+?[0-9][0-9\s().-]*$/.test(trimmedPhone)) {
        errors.phone = 'Please enter a valid phone number.';
      }
    }

    if (formState.affiliation.trim().length > 240) {
      errors.affiliation = 'Institution / affiliation cannot exceed 240 characters.';
    }
    if (formState.designation.trim().length > 160) {
      errors.designation = 'Designation cannot exceed 160 characters.';
    }
    if (formState.department.trim().length > 200) {
      errors.department = 'Department cannot exceed 200 characters.';
    }
    if (formState.country.trim().length > 100) {
      errors.country = 'Country cannot exceed 100 characters.';
    }
    if (formState.city.trim().length > 120) {
      errors.city = 'City cannot exceed 120 characters.';
    }
    if (formState.bio.trim().length > 500) {
      errors.bio = 'Biography cannot exceed 500 characters.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (updateMutation.isPending) return;
    setFeedbackError(null);
    setFeedbackSuccess(null);

    if (!validateEditForm()) return;

    const targetEditionId = activeMembership?.conferenceEditionId ?? editionId;
    try {
      await updateMutation.mutateAsync({
        name: formState.name.trim(),
        phone: formState.phone.trim() || null,
        ...(targetEditionId
          ? {
              conferenceEditionId: targetEditionId,
              affiliation: formState.affiliation.trim() || null,
              designation: formState.designation.trim() || null,
              department: formState.department.trim() || null,
              country: formState.country.trim() || null,
              city: formState.city.trim() || null,
              bio: formState.bio.trim() || null,
            }
          : {}),
      });
      setIsEditing(false);
      setFieldErrors({});
      setFeedbackSuccess('Profile updated successfully.');
    } catch (err) {
      setFeedbackError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not update profile. Your edits have been preserved.',
      );
    }
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setFieldErrors({});
    setFeedbackError(null);
    if (profile) {
      setFormState({
        name: profile.user.name || '',
        phone: profile.user.phone || '',
        affiliation: activeMembership?.participantProfile?.affiliation || '',
        designation: activeMembership?.participantProfile?.designation || '',
        department: activeMembership?.participantProfile?.department || '',
        country: activeMembership?.participantProfile?.country || '',
        city: activeMembership?.participantProfile?.additionalProfileData?.city || '',
        bio: activeMembership?.participantProfile?.additionalProfileData?.bio || '',
      });
    }
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFeedbackError(null);
    setFeedbackSuccess(null);

    if (!ALLOWED_IMAGE_MIME.includes(file.type as AllowedImageMime)) {
      setFeedbackError('Please choose a JPEG, PNG, or WebP image file.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setFeedbackError('Profile photo must be 2 MB or smaller.');
      return;
    }

    try {
      const photoBase64 = await readFileAsBase64(file);
      await uploadPhotoMutation.mutateAsync({
        photoBase64,
        mimeType: file.type as AllowedImageMime,
      });
      setFeedbackSuccess('Profile photo updated successfully.');
    } catch (err) {
      setFeedbackError(
        err instanceof ParticipantApiError
          ? err.message
          : 'Could not upload profile photo. Please try again.',
      );
    }
  };

  const handleRemovePhoto = async () => {
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      await removePhotoMutation.mutateAsync();
      setFeedbackSuccess('Profile photo removed.');
    } catch (err) {
      setFeedbackError(
        err instanceof ParticipantApiError ? err.message : 'Could not remove profile photo.',
      );
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/app/login');
  };

  return (
    <ParticipantAppShell activeTab="menu">
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className="text-xl font-bold tracking-tight sm:text-2xl"
              style={{ color: 'var(--p-text-primary)' }}
            >
              My Profile
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm" style={{ color: 'var(--p-text-secondary)' }}>
              {activeMembership?.conference.name ?? 'Personal information and account settings'}
            </p>
          </div>

          {!profileQuery.isLoading && !profileQuery.isError && profile && !isEditing ? (
            <button
              type="button"
              onClick={() => {
                setFeedbackError(null);
                setFeedbackSuccess(null);
                setIsEditing(true);
              }}
              className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-xs font-semibold"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          ) : null}
        </div>

        {/* Feedback Banners */}
        {feedbackError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--p-error-light)',
              borderColor: 'var(--p-error)',
              color: 'var(--p-error-text)',
            }}
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="font-medium">{feedbackError}</p>
          </div>
        ) : null}
        {feedbackSuccess ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--p-success-light)',
              borderColor: 'var(--p-success)',
              color: 'var(--p-success-text)',
            }}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="font-medium">{feedbackSuccess}</p>
          </div>
        ) : null}

        {profileQuery.isLoading ? (
          <ProfilePageSkeleton />
        ) : profileQuery.isError || !user ? (
          <div className="p-card flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--p-error-light)',
                color: 'var(--p-error-text)',
              }}
            >
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                Could not load profile
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--p-text-secondary)' }}>
                {profileQuery.error instanceof ParticipantApiError
                  ? profileQuery.error.message
                  : 'Please check your connection and try again.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => profileQuery.refetch()}
              className="p-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 px-4 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <>
            {/* Hero Identity + Photo Controls */}
            <section className="p-card space-y-4 p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4 min-w-0">
                  <ProfileAvatar name={user.name} avatarUrl={user.avatarUrl} size="xl" />
                  <div className="min-w-0 space-y-1">
                    <h2
                      className="truncate text-lg font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      {user.name}
                    </h2>
                    <p className="truncate text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      {user.email}
                    </p>
                    {user.phone ? (
                      <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                        {user.phone}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <ParticipantBadge
                        label={user.status}
                        variant={user.status === 'ACTIVE' ? 'success' : 'warning'}
                      />
                      <ParticipantBadge
                        label={user.emailVerified ? 'Verified Email' : 'Email Unverified'}
                        variant={user.emailVerified ? 'primary' : 'warning'}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Upload profile photo"
                    onChange={handlePhotoFileChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={uploadPhotoMutation.isPending || removePhotoMutation.isPending}
                    onClick={() => fileInputRef.current?.click()}
                    className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-semibold disabled:opacity-60"
                  >
                    {uploadPhotoMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {uploadPhotoMutation.isPending ? 'Uploading...' : 'Change Photo'}
                    </span>
                  </button>

                  {user.avatarUrl ? (
                    <button
                      type="button"
                      disabled={uploadPhotoMutation.isPending || removePhotoMutation.isPending}
                      onClick={handleRemovePhoto}
                      className="p-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 px-3 text-xs font-semibold disabled:opacity-60"
                      style={{ color: 'var(--p-error-text)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  ) : null}
                </div>
              </div>
              <p className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                Supports JPEG, PNG, or WebP images up to 2 MB.
              </p>
            </section>

            {/* Completion Bar */}
            {activeMembership ? (
              <ProfileCompletionCard percentage={activeMembership.completionPercentage} />
            ) : null}

            {/* Personal & Professional Information (View vs Edit) */}
            {isEditing ? (
              <form
                onSubmit={handleSaveProfile}
                noValidate
                className="p-card space-y-4 p-4 sm:p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                    Edit Personal &amp; Conference Profile
                  </h2>
                  <ParticipantBadge label="Editable" variant="primary" />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="mb-1 block text-xs font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      Full Name *
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      value={formState.name}
                      onChange={(e) => {
                        setFormState((s) => ({ ...s, name: e.target.value }));
                        setFieldErrors((fe) => ({ ...fe, name: '' }));
                      }}
                      disabled={updateMutation.isPending}
                      maxLength={200}
                      className="p-input text-sm"
                    />
                    {fieldErrors.name ? (
                      <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                        {fieldErrors.name}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-phone"
                      className="mb-1 block text-xs font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      Phone Number
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={formState.phone}
                      onChange={(e) => {
                        setFormState((s) => ({ ...s, phone: e.target.value }));
                        setFieldErrors((fe) => ({ ...fe, phone: '' }));
                      }}
                      disabled={updateMutation.isPending}
                      maxLength={32}
                      placeholder="+91 9876543210"
                      className="p-input text-sm"
                    />
                    {fieldErrors.phone ? (
                      <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                        {fieldErrors.phone}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-affiliation"
                      className="mb-1 block text-xs font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      Institution / Organization
                    </label>
                    <input
                      id="profile-affiliation"
                      type="text"
                      value={formState.affiliation}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, affiliation: e.target.value }))
                      }
                      disabled={updateMutation.isPending}
                      maxLength={240}
                      className="p-input text-sm"
                    />
                    {fieldErrors.affiliation ? (
                      <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                        {fieldErrors.affiliation}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-designation"
                      className="mb-1 block text-xs font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      Designation / Title
                    </label>
                    <input
                      id="profile-designation"
                      type="text"
                      value={formState.designation}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, designation: e.target.value }))
                      }
                      disabled={updateMutation.isPending}
                      maxLength={160}
                      className="p-input text-sm"
                    />
                    {fieldErrors.designation ? (
                      <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                        {fieldErrors.designation}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="profile-department"
                      className="mb-1 block text-xs font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      Department
                    </label>
                    <input
                      id="profile-department"
                      type="text"
                      value={formState.department}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, department: e.target.value }))
                      }
                      disabled={updateMutation.isPending}
                      maxLength={200}
                      className="p-input text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="profile-city"
                        className="mb-1 block text-xs font-bold"
                        style={{ color: 'var(--p-text-primary)' }}
                      >
                        City
                      </label>
                      <input
                        id="profile-city"
                        type="text"
                        value={formState.city}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, city: e.target.value }))
                        }
                        disabled={updateMutation.isPending}
                        maxLength={120}
                        className="p-input text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="profile-country"
                        className="mb-1 block text-xs font-bold"
                        style={{ color: 'var(--p-text-primary)' }}
                      >
                        Country
                      </label>
                      <input
                        id="profile-country"
                        type="text"
                        value={formState.country}
                        onChange={(e) =>
                          setFormState((s) => ({ ...s, country: e.target.value }))
                        }
                        disabled={updateMutation.isPending}
                        maxLength={100}
                        className="p-input text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor="profile-bio"
                      className="block text-xs font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      Short Biography
                    </label>
                    <span className="text-[11px]" style={{ color: 'var(--p-text-muted)' }}>
                      {formState.bio.length}/500
                    </span>
                  </div>
                  <textarea
                    id="profile-bio"
                    rows={3}
                    maxLength={500}
                    value={formState.bio}
                    onChange={(e) => setFormState((s) => ({ ...s, bio: e.target.value }))}
                    disabled={updateMutation.isPending}
                    placeholder="Brief academic or professional bio..."
                    className="p-input min-h-[88px] resize-y text-sm"
                  />
                  {fieldErrors.bio ? (
                    <p className="mt-1 text-xs font-medium" style={{ color: 'var(--p-error-text)' }}>
                      {fieldErrors.bio}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={updateMutation.isPending}
                    className="p-btn-secondary min-h-[40px] px-4 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updateMutation.isPending}
                    className="p-btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-5 text-xs font-semibold disabled:opacity-60"
                  >
                    {updateMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : null}
                    <span>{updateMutation.isPending ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <section className="p-card space-y-3 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                    Personal &amp; Professional Details
                  </h2>
                  <ParticipantBadge label="Editable via Edit Profile" variant="neutral" />
                </div>

                <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>Institution / Organization</dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {partProfile?.affiliation || 'Not specified'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>Designation</dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {partProfile?.designation || 'Not specified'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>Department</dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {partProfile?.department || 'Not specified'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>City / Country</dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {[
                        partProfile?.additionalProfileData?.city,
                        partProfile?.country,
                      ]
                        .filter(Boolean)
                        .join(', ') || 'Not specified'}
                    </dd>
                  </div>
                  {partProfile?.additionalProfileData?.bio ? (
                    <div className="sm:col-span-2">
                      <dt style={{ color: 'var(--p-text-muted)' }}>Biography</dt>
                      <dd
                        className="mt-0.5 whitespace-pre-line leading-relaxed"
                        style={{ color: 'var(--p-text-primary)' }}
                      >
                        {partProfile.additionalProfileData.bio}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </section>
            )}

            {/* Read-Only Conference Registration Info */}
            {activeMembership ? (
              <section className="p-card space-y-3 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold" style={{ color: 'var(--p-text-primary)' }}>
                    Conference Registration (Read-Only)
                  </h2>
                  <ParticipantBadge label={activeMembership.membershipType} variant="primary" />
                </div>

                <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>Registration ID</dt>
                    <dd
                      className="mt-0.5 font-mono font-bold"
                      style={{ color: 'var(--p-text-primary)' }}
                    >
                      {activeMembership.registrationId || 'Pending assignment'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>Account Email (Read-Only)</dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {user.email}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>Participant Category</dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {partProfile?.participantCategory || 'Standard Attendee'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ color: 'var(--p-text-muted)' }}>Membership Status</dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      {activeMembership.status}
                    </dd>
                  </div>
                </dl>

                {activeMembership.roles.length > 0 ? (
                  <div
                    className="flex flex-wrap items-center gap-1.5 border-t pt-3"
                    style={{ borderColor: 'var(--p-border)' }}
                  >
                    <span className="mr-1 text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      Assigned Roles:
                    </span>
                    {activeMembership.roles.map((r) => (
                      <ParticipantBadge key={r.code} label={r.name} variant="neutral" />
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {/* Account Hub Links & Sign Out */}
            <section className="p-card divide-y overflow-hidden" style={{ borderColor: 'var(--p-border)' }}>
              <Link
                href="/app/conferences"
                className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--p-surface-subtle)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
                  >
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      My Conferences
                    </p>
                    <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      Switch between {profile?.memberships.length ?? 1} registered conference{' '}
                      {(profile?.memberships.length ?? 1) === 1 ? 'edition' : 'editions'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--p-text-muted)' }} aria-hidden="true" />
              </Link>

              <Link
                href="/app/profile/preferences"
                className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--p-surface-subtle)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
                  >
                    <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      Account Settings &amp; Preferences
                    </p>
                    <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      Theme, notification preferences, and directory privacy
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--p-text-muted)' }} aria-hidden="true" />
              </Link>

              <Link
                href="/app/profile/security"
                className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[var(--p-surface-subtle)]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--p-primary-light)', color: 'var(--p-primary)' }}
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold" style={{ color: 'var(--p-text-primary)' }}>
                      Password &amp; Security
                    </p>
                    <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      Change password and manage active device sessions
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0" style={{ color: 'var(--p-text-muted)' }} aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-red-50/50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--p-error-light)', color: 'var(--p-error-text)' }}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: 'var(--p-error-text)' }}>
                      Sign Out
                    </p>
                    <p className="text-xs" style={{ color: 'var(--p-text-secondary)' }}>
                      End your current session on this browser
                    </p>
                  </div>
                </div>
              </button>
            </section>
          </>
        )}
      </div>
    </ParticipantAppShell>
  );
}
