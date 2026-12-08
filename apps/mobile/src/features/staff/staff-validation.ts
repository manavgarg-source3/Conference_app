import type { StaffTier } from '../../types/permissions';

export interface StaffFormValues {
  firstName: string;
  lastName: string;
  email: string;
  registrationId: string;
  phone: string;
  accountSetupMode: 'INVITATION' | 'PASSWORD';
  password: string;
  designation: string;
  department: string;
  staffTier: StaffTier;
  roleCode: string;
  displayOrder: string;
  linkedinUrl: string;
  academicProfileUrl: string;
  googleScholarUrl: string;
  showOnMobileApp: boolean;
}

const REG_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidStaffHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateStaffForm(
  values: StaffFormValues,
  options: { mode: 'create' | 'edit' }
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!values.firstName.trim()) {
    errors.firstName = 'First name is required.';
  } else if (values.firstName.trim().length > 100) {
    errors.firstName = 'First name cannot exceed 100 characters.';
  }

  if (values.lastName.trim().length > 100) {
    errors.lastName = 'Last name cannot exceed 100 characters.';
  }

  if (options.mode === 'create') {
    const email = values.email.trim();
    if (!email || email.length > 320 || !EMAIL_PATTERN.test(email)) {
      errors.email = 'Valid email address is required.';
    }

    const regId = values.registrationId.trim();
    if (regId) {
      if (regId.length < 2 || regId.length > 80 || !REG_ID_PATTERN.test(regId)) {
        errors.registrationId =
          'Registration ID must be 2–80 chars and use letters, numbers, hyphens, or underscores.';
      }
    }

    if (values.accountSetupMode === 'PASSWORD') {
      if (!values.password || values.password.length < 12) {
        errors.password = 'Initial password must be at least 12 characters.';
      } else if (values.password.length > 1024) {
        errors.password = 'Password cannot exceed 1024 characters.';
      }
    }
  }

  if (values.phone.trim().length > 32) {
    errors.phone = 'Phone cannot exceed 32 characters.';
  }
  if (values.designation.trim().length > 160) {
    errors.designation = 'Designation cannot exceed 160 characters.';
  }
  if (values.department.trim().length > 160) {
    errors.department = 'Department cannot exceed 160 characters.';
  }

  const parsedOrder = Number.parseInt(values.displayOrder.trim() || '0', 10);
  if (Number.isNaN(parsedOrder) || parsedOrder < 0 || parsedOrder > 100000) {
    errors.displayOrder = 'Display order must be a non-negative integer (0–100000).';
  }

  if (!isValidStaffHttpUrl(values.linkedinUrl) || values.linkedinUrl.trim().length > 2048) {
    errors.linkedinUrl = 'LinkedIn URL must be a valid http:// or https:// URL.';
  }
  if (
    !isValidStaffHttpUrl(values.academicProfileUrl) ||
    values.academicProfileUrl.trim().length > 2048
  ) {
    errors.academicProfileUrl = 'Academic Profile URL must be a valid http:// or https:// URL.';
  }
  if (
    !isValidStaffHttpUrl(values.googleScholarUrl) ||
    values.googleScholarUrl.trim().length > 2048
  ) {
    errors.googleScholarUrl = 'Google Scholar URL must be a valid http:// or https:// URL.';
  }

  return errors;
}
