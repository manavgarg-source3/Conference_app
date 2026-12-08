import type { SpeakerStatus } from '../../types/speakers';

export interface SpeakerFormValues {
  name: string;
  email: string;
  phone: string;
  registrationId: string;
  displayName: string;
  bio: string;
  designation: string;
  affiliation: string;
  department: string;
  country: string;
  city: string;
  expertiseInput: string;
  experience: string;
  speakerType: string;
  linkedinUrl: string;
  websiteUrl: string;
  photoUrl: string;
  status: SpeakerStatus;
  internalNotes: string;
  password: string;
  membershipId: string;
}

const PHONE_PATTERN = /^\+?[0-9][0-9\s().-]*$/;
const REG_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isSafeHttpUrl(value: string, httpsOnly = false): boolean {
  try {
    const url = new URL(value);
    if (url.username || url.password) return false;
    if (httpsOnly) return url.protocol === 'https:';
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

export function parseExpertiseList(input: string): string[] {
  return input
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, 20);
}

export function validateSpeakerForm(
  values: SpeakerFormValues,
  options: { mode: 'create-external' | 'create-from-member' | 'edit' }
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (options.mode === 'create-from-member') {
    if (!values.membershipId.trim()) {
      errors.membershipId = 'Please select an eligible member.';
    }
  } else {
    const name = values.name.trim();
    if (!name) {
      errors.name = 'Full name is required.';
    } else if (name.length > 200) {
      errors.name = 'Full name must not exceed 200 characters.';
    }
  }

  if (options.mode === 'create-external') {
    const email = values.email.trim();
    if (!email) {
      errors.email = 'Email address is required.';
    } else if (email.length > 320 || !EMAIL_PATTERN.test(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    const regId = values.registrationId.trim();
    if (regId) {
      if (regId.length > 80 || !REG_ID_PATTERN.test(regId)) {
        errors.registrationId = 'Speaker ID may only use letters, numbers, and . _ - /';
      }
    }

    if (values.password.length > 0) {
      if (values.password.length < 8 || values.password.length > 128) {
        errors.password = 'Password must be between 8 and 128 characters.';
      } else if (!/[A-Za-z]/.test(values.password) || !/[0-9]/.test(values.password)) {
        errors.password = 'Password must include at least one letter and one number.';
      }
    }
  }

  const phone = values.phone.trim();
  if (phone && options.mode !== 'create-from-member') {
    if (phone.length < 6 || phone.length > 32 || !PHONE_PATTERN.test(phone)) {
      errors.phone = 'Invalid mobile number format (min 6 digits).';
    }
  }

  const photoUrl = values.photoUrl.trim();
  if (photoUrl) {
    if (photoUrl.length > 2048 || !isSafeHttpUrl(photoUrl, true)) {
      errors.photoUrl = 'Photo URL must be a valid HTTPS link.';
    }
  }

  const linkedinUrl = values.linkedinUrl.trim();
  if (linkedinUrl) {
    if (linkedinUrl.length > 2048 || !isSafeHttpUrl(linkedinUrl, false)) {
      errors.linkedinUrl = 'LinkedIn URL must start with http:// or https://';
    }
  }

  const websiteUrl = values.websiteUrl.trim();
  if (websiteUrl) {
    if (websiteUrl.length > 2048 || !isSafeHttpUrl(websiteUrl, false)) {
      errors.websiteUrl = 'Website URL must start with http:// or https://';
    }
  }

  if (values.displayName.trim().length > 200) {
    errors.displayName = 'Display name must not exceed 200 characters.';
  }
  if (values.designation.trim().length > 160) {
    errors.designation = 'Designation must not exceed 160 characters.';
  }
  if (values.affiliation.trim().length > 240) {
    errors.affiliation = 'Organization must not exceed 240 characters.';
  }
  if (values.department.trim().length > 200) {
    errors.department = 'Department must not exceed 200 characters.';
  }
  if (values.country.trim().length > 100) {
    errors.country = 'Country must not exceed 100 characters.';
  }
  if (values.city.trim().length > 120) {
    errors.city = 'City must not exceed 120 characters.';
  }
  if (values.experience.trim().length > 3000) {
    errors.experience = 'Experience must not exceed 3000 characters.';
  }
  if (values.bio.trim().length > 5000) {
    errors.bio = 'Biography must not exceed 5000 characters.';
  }
  if (values.internalNotes.trim().length > 5000) {
    errors.internalNotes = 'Internal notes must not exceed 5000 characters.';
  }

  return errors;
}

export function getSpeakerPasswordStrength(password: string): {
  label: string;
  level: 'weak' | 'fair' | 'good' | 'strong' | 'none';
} {
  if (!password) return { label: '', level: 'none' };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Za-z]/.test(password) && /[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { label: 'Weak', level: 'weak' };
  if (score === 2) return { label: 'Fair', level: 'fair' };
  if (score === 3) return { label: 'Good', level: 'good' };
  return { label: 'Strong', level: 'strong' };
}
