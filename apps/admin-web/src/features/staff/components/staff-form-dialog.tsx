'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { LoaderCircle, Shield, X } from 'lucide-react';
import { staffApi } from '../api/staff-api';
import {
  STAFF_TIER_LABELS,
  STAFF_TIERS,
  type CreateStaffPayload,
  type StaffDirectoryItem,
  type StaffTier,
  type UpdateStaffPayload,
} from '../api/staff-types';

interface StaffFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  conferenceEditionId: string;
  accessToken: string;
  initialStaff?: StaffDirectoryItem | null;
  availableRoles: Array<{ code: string; name: string }>;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

function isValidHttpUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function StaffFormDialog({
  open,
  mode,
  conferenceEditionId,
  accessToken,
  initialStaff,
  availableRoles,
  onClose,
  onSuccess,
}: StaffFormDialogProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [registrationId, setRegistrationId] = useState('');
  const [previewRegId, setPreviewRegId] = useState('');
  const [phone, setPhone] = useState('');
  const [accountSetupMode, setAccountSetupMode] = useState<'INVITATION' | 'PASSWORD'>('INVITATION');
  const [password, setPassword] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [staffTier, setStaffTier] = useState<StaffTier>('COORDINATOR');
  const [roleCode, setRoleCode] = useState('STAFF');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [academicProfileUrl, setAcademicProfileUrl] = useState('');
  const [googleScholarUrl, setGoogleScholarUrl] = useState('');
  const [showOnMobileApp, setShowOnMobileApp] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (mode === 'edit' && initialStaff) {
      setFirstName(initialStaff.firstName);
      setLastName(initialStaff.lastName ?? '');
      setEmail(initialStaff.email);
      setRegistrationId(initialStaff.registrationId);
      setPreviewRegId('');
      setPhone(initialStaff.phone ?? '');
      setAccountSetupMode('INVITATION');
      setPassword('');
      setDesignation(initialStaff.designation ?? '');
      setDepartment(initialStaff.department ?? '');
      setDisplayOrder(String(initialStaff.displayOrder));
      setStaffTier(initialStaff.staffTier);
      setRoleCode(initialStaff.roles[0]?.code ?? 'STAFF');
      setLinkedinUrl(initialStaff.linkedinUrl ?? '');
      setAcademicProfileUrl(initialStaff.academicProfileUrl ?? '');
      setGoogleScholarUrl(initialStaff.googleScholarUrl ?? '');
      setShowOnMobileApp(initialStaff.showOnMobileApp);
    } else {
      setFirstName('');
      setLastName('');
      setEmail('');
      setRegistrationId('');
      setPhone('');
      setAccountSetupMode('INVITATION');
      setPassword('');
      setDesignation('');
      setDepartment('');
      setDisplayOrder('0');
      setStaffTier('COORDINATOR');
      setRoleCode('STAFF');
      setLinkedinUrl('');
      setAcademicProfileUrl('');
      setGoogleScholarUrl('');
      setShowOnMobileApp(false);

      staffApi
        .previewNextRegistrationId(accessToken, conferenceEditionId)
        .then((res) => setPreviewRegId(res.previewRegistrationId))
        .catch(() => setPreviewRegId(''));
    }
  }, [open, mode, initialStaff, accessToken, conferenceEditionId]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!firstName.trim()) {
      setError('First name is required.');
      return;
    }
    if (mode === 'create' && (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) {
      setError('A valid email address is required.');
      return;
    }
    if (mode === 'create' && accountSetupMode === 'PASSWORD' && password.length < 12) {
      setError('Initial password must be at least 12 characters long.');
      return;
    }
    if (!isValidHttpUrl(linkedinUrl) || !isValidHttpUrl(academicProfileUrl) || !isValidHttpUrl(googleScholarUrl)) {
      setError('All profile URLs must start with http:// or https://.');
      return;
    }

    const parsedOrder = Number.parseInt(displayOrder, 10);
    if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
      setError('Display order must be a non-negative integer.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'create') {
        const payload: CreateStaffPayload = {
          firstName: firstName.trim(),
          lastName: lastName.trim() || null,
          email: email.trim(),
          ...(registrationId.trim() ? { registrationId: registrationId.trim() } : {}),
          phone: phone.trim() || null,
          accountSetupMode,
          ...(accountSetupMode === 'PASSWORD' ? { password } : {}),
          designation: designation.trim() || null,
          department: department.trim() || null,
          staffTier,
          roleCode,
          displayOrder: parsedOrder,
          linkedinUrl: linkedinUrl.trim() || null,
          academicProfileUrl: academicProfileUrl.trim() || null,
          googleScholarUrl: googleScholarUrl.trim() || null,
          showOnMobileApp,
        };
        const res = await staffApi.create(accessToken, conferenceEditionId, payload);
        const inviteNote =
          accountSetupMode === 'INVITATION'
            ? res.invitationDeliveryStatus === 'SENT'
              ? ' Activation invitation sent.'
              : ' Invitation email delivery failed; you can resend later.'
            : '';
        onSuccess(`Staff member "${res.staff.fullName}" created.${inviteNote}`);
      } else if (initialStaff) {
        const payload: UpdateStaffPayload = {
          firstName: firstName.trim(),
          lastName: lastName.trim() || null,
          phone: phone.trim() || null,
          designation: designation.trim() || null,
          department: department.trim() || null,
          staffTier,
          roleCode,
          displayOrder: parsedOrder,
          linkedinUrl: linkedinUrl.trim() || null,
          academicProfileUrl: academicProfileUrl.trim() || null,
          googleScholarUrl: googleScholarUrl.trim() || null,
          showOnMobileApp,
          expectedVersion: initialStaff.version,
        };
        const res = await staffApi.update(
          accessToken,
          conferenceEditionId,
          initialStaff.membershipId,
          payload,
        );
        onSuccess(`Updated staff profile for "${res.staff.fullName}".`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save staff member.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'create' ? 'Add Staff Member' : 'Edit Staff Member'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
    >
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {mode === 'create' ? 'Add Staff Member' : `Edit Staff: ${initialStaff?.fullName ?? ''}`}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {mode === 'create'
                ? 'New staff receive only minimal default access. Assign fine-grained permissions in the Permission Portal.'
                : 'Editing staff details preserves their existing password and custom permissions.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Identity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="staff-first-name" className="block text-xs font-semibold text-slate-700 mb-1">
                First Name <span className="text-rose-600">*</span>
              </label>
              <input
                id="staff-first-name"
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="staff-last-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Last Name
              </label>
              <input
                id="staff-last-name"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="staff-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email <span className="text-rose-600">*</span>
              </label>
              <input
                id="staff-email"
                type="email"
                required
                disabled={mode === 'edit'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="staff-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Phone
              </label>
              <input
                id="staff-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91-9876543210"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="staff-reg-id" className="block text-xs font-semibold text-slate-700 mb-1">
                Staff / Registration ID
              </label>
              <input
                id="staff-reg-id"
                type="text"
                disabled={mode === 'edit'}
                value={registrationId}
                onChange={(e) => setRegistrationId(e.target.value)}
                placeholder={previewRegId ? `Auto: ${previewRegId}` : 'Auto-generated if blank'}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="staff-display-order" className="block text-xs font-semibold text-slate-700 mb-1">
                Display Order
              </label>
              <input
                id="staff-display-order"
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Account Onboarding on Create */}
          {mode === 'create' && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Account Setup & Security
              </p>
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="accountSetupMode"
                    checked={accountSetupMode === 'INVITATION'}
                    onChange={() => {
                      setAccountSetupMode('INVITATION');
                      setPassword('');
                    }}
                  />
                  <span>Send time-limited activation invite (Recommended)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="accountSetupMode"
                    checked={accountSetupMode === 'PASSWORD'}
                    onChange={() => setAccountSetupMode('PASSWORD')}
                  />
                  <span>Set initial strong password</span>
                </label>
              </div>
              {accountSetupMode === 'PASSWORD' && (
                <div>
                  <label htmlFor="staff-password" className="block text-xs font-semibold text-slate-700 mb-1">
                    Initial Password (min 12 characters) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="staff-password"
                    type="password"
                    required
                    minLength={12}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter at least 12 characters"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}
            </div>
          )}

          {/* Organizational Position: Tier vs Role vs Designation/Department */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="staff-designation" className="block text-xs font-semibold text-slate-700 mb-1">
                Designation
              </label>
              <input
                id="staff-designation"
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g., Organizing Secretary"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="staff-department" className="block text-xs font-semibold text-slate-700 mb-1">
                Department
              </label>
              <input
                id="staff-department"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., Logistics & Hospitality"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label htmlFor="staff-tier" className="block text-xs font-semibold text-slate-700 mb-1">
                Staff Tier (Hierarchy Classification)
              </label>
              <select
                id="staff-tier"
                value={staffTier}
                onChange={(e) => setStaffTier(e.target.value as StaffTier)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {STAFF_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {STAFF_TIER_LABELS[tier]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="staff-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Assigned Role (Capability Grouping)
              </label>
              <select
                id="staff-role"
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {availableRoles.some((r) => r.code === 'STAFF') ? null : (
                  <option value="STAFF">Conference Staff (Minimal Default)</option>
                )}
                {availableRoles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Academic & Social Links */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label htmlFor="staff-linkedin" className="block text-xs font-semibold text-slate-700 mb-1">
                LinkedIn URL
              </label>
              <input
                id="staff-linkedin"
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://www.linkedin.com/in/..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="staff-academic-url" className="block text-xs font-semibold text-slate-700 mb-1">
                  Academic / Profile URL
                </label>
                <input
                  id="staff-academic-url"
                  type="url"
                  value={academicProfileUrl}
                  onChange={(e) => setAcademicProfileUrl(e.target.value)}
                  placeholder="https://university.edu/profile"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label htmlFor="staff-scholar-url" className="block text-xs font-semibold text-slate-700 mb-1">
                  Google Scholar URL
                </label>
                <input
                  id="staff-scholar-url"
                  type="url"
                  value={googleScholarUrl}
                  onChange={(e) => setGoogleScholarUrl(e.target.value)}
                  placeholder="https://scholar.google.com/citations?..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Visibility Checkbox (explicitly separate from Permissions) */}
          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-3">
            <input
              id="staff-show-mobile"
              type="checkbox"
              checked={showOnMobileApp}
              onChange={(e) => setShowOnMobileApp(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label htmlFor="staff-show-mobile" className="text-sm text-slate-800 cursor-pointer">
              <span className="font-semibold block">Show on Mobile App Directory</span>
              <span className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                <Shield className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                Controls public/directory profile visibility only. Does not grant any administrative or operational permissions.
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              className="button"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button button--primary"
              disabled={submitting}
            >
              {submitting && <LoaderCircle className="w-4 h-4 animate-spin mr-1.5" />}
              {mode === 'create' ? 'Create Staff Member' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
