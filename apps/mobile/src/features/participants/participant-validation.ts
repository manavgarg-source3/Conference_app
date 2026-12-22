import type { MembershipStatus, ParticipantPassType } from '../../types/participants';

export interface ParticipantFormValues {
  name: string;
  email: string;
  phone: string;
  gender: string;
  city: string;
  country: string;
  registrationId: string;
  categoryId: string;
  participantCategory: string;
  passType: ParticipantPassType;
  registrationType: string;
  membershipStatus: MembershipStatus;
  affiliation: string;
  designation: string;
  department: string;
  password: string;
}

const PHONE_PATTERN = /^\+?[0-9][0-9\s().-]*$/;
const REG_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateParticipantForm(
  values: ParticipantFormValues,
  options: { mode: 'create' | 'edit' }
): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = values.name.trim();
  if (!name) {
    errors.name = 'Full name is required.';
  } else if (name.length > 200) {
    errors.name = 'Full name cannot exceed 200 characters.';
  }

  if (options.mode === 'create') {
    const email = values.email.trim();
    if (!email) {
      errors.email = 'Email address is required.';
    } else if (email.length > 320 || !EMAIL_PATTERN.test(email)) {
      errors.email = 'Enter a valid email address.';
    }

    const regId = values.registrationId.trim();
    if (regId) {
      if (regId.length > 80 || !REG_ID_PATTERN.test(regId)) {
        errors.registrationId =
          'Registration ID must start with a letter or number and contain only . _ - /';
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
  if (phone) {
    if (phone.length < 6 || phone.length > 32 || !PHONE_PATTERN.test(phone)) {
      errors.phone = 'Enter a valid phone number (6–32 characters).';
    }
  }

  if (!values.categoryId.trim() && !values.participantCategory.trim()) {
    errors.category = 'Please select or enter a participant category.';
  } else if (values.participantCategory.trim().length > 80) {
    errors.category = 'Category cannot exceed 80 characters.';
  }

  if (options.mode === 'edit' && !values.registrationType.trim()) {
    errors.registrationType = 'Registration type is required.';
  } else if (values.registrationType.trim().length > 32) {
    errors.registrationType = 'Registration type cannot exceed 32 characters.';
  }

  if (values.gender.trim().length > 32) {
    errors.gender = 'Gender cannot exceed 32 characters.';
  }
  if (values.city.trim().length > 120) {
    errors.city = 'City cannot exceed 120 characters.';
  }
  if (values.country.trim().length > 100) {
    errors.country = 'Country cannot exceed 100 characters.';
  }
  if (values.affiliation.trim().length > 240) {
    errors.affiliation = 'Affiliation cannot exceed 240 characters.';
  }
  if (values.designation.trim().length > 160) {
    errors.designation = 'Designation cannot exceed 160 characters.';
  }
  if (values.department.trim().length > 200) {
    errors.department = 'Department cannot exceed 200 characters.';
  }

  return errors;
}

export function getParticipantPasswordStrength(password: string): {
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
