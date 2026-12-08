import type { StaffTier } from '../../types/permissions';
import { STAFF_TIER_LABELS, type StaffDirectoryItem } from '../../types/staff';

export function getStaffInitials(name?: string | null): string {
  if (!name?.trim()) return 'ST';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function formatStaffTierLabel(tier: StaffTier | string): string {
  return STAFF_TIER_LABELS[tier as StaffTier] ?? tier;
}

export function getStaffLifecycleBadge(staff: StaffDirectoryItem): {
  label: string;
  variant: 'primary' | 'success' | 'warning' | 'error' | 'neutral';
} {
  if (!staff.isActive || staff.membershipStatus === 'SUSPENDED') {
    return { label: 'Inactive', variant: 'error' };
  }
  if (staff.membershipStatus === 'PENDING') {
    return { label: 'Pending Activation', variant: 'warning' };
  }
  return { label: 'Active', variant: 'success' };
}

export function getRiskBadgeVariant(
  risk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
): 'primary' | 'success' | 'warning' | 'error' | 'neutral' {
  switch (risk) {
    case 'CRITICAL':
    case 'HIGH':
      return 'error';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
    default:
      return 'neutral';
  }
}

export function formatStaffDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

export function extractStaffApiError(
  err: unknown,
  fallbackMessage: string
): { status?: number; code?: string; message: string } {
  const apiErr = err as {
    response?: {
      status?: number;
      data?: {
        message?: string;
        error?: { code?: string; message?: string };
      };
    };
    message?: string;
  };
  const status = apiErr?.response?.status;
  const code = apiErr?.response?.data?.error?.code;
  const rawMessage =
    apiErr?.response?.data?.error?.message ||
    apiErr?.response?.data?.message ||
    apiErr?.message;

  if (status === 403 && code === 'PRIVILEGE_ESCALATION_DENIED') {
    return {
      status,
      code,
      message:
        rawMessage ||
        'Privilege escalation denied: you cannot assign permissions or roles you do not hold.',
    };
  }
  if (status === 403) {
    return {
      status,
      code,
      message: rawMessage || 'You do not have permission to perform this staff action.',
    };
  }
  if (code === 'SELF_MODIFICATION_PROHIBITED') {
    return {
      status,
      code,
      message: rawMessage || 'You cannot modify your own permissions or active status.',
    };
  }
  if (code === 'CONCURRENT_MODIFICATION') {
    return {
      status,
      code,
      message:
        rawMessage ||
        'This staff record was updated by another administrator. Please reload and retry.',
    };
  }
  if (code === 'STAFF_EMAIL_ALREADY_EXISTS' || code === 'ACCOUNT_LINK_REQUIRED') {
    return {
      status,
      code,
      message:
        rawMessage ||
        'A staff or platform account with this email already exists.',
    };
  }

  return {
    status,
    code,
    message: rawMessage || fallbackMessage,
  };
}
