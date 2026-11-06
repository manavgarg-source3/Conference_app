'use client';

import React, { useState } from 'react';
import { AccessRole } from '../api/access-types';

export function formatRoleSaveError(err: unknown): string {
  if (err && typeof err === 'object') {
    const errorObj = err as { code?: string; message?: string; status?: number };
    const code = errorObj.code;
    const msg = errorObj.message;

    switch (code) {
      case 'PRIVILEGE_ESCALATION_DENIED':
        return `Privilege Escalation Denied: You cannot assign roles containing permissions that you do not hold (${code}).`;
      case 'LAST_ADMINISTRATOR_PROTECTION':
      case 'LAST_ADMINISTRATOR_PROTECTED':
        return `Last Administrator Protection: Cannot remove administrator role from the sole remaining administrator (${code}).`;
      case 'SELF_MODIFICATION_PROHIBITED':
      case 'SELF_MODIFICATION_NOT_ALLOWED':
        return `Self-Modification Prohibited: You cannot modify your own administrative roles or permissions (${code}).`;
      case 'INACTIVE_ROLE_ASSIGNMENT_PROHIBITED':
      case 'INACTIVE_ROLE':
        return `Inactive Role Assignment Prohibited: Cannot assign deactivated roles. Reactivate the role before assigning (${code}).`;
      case 'INVALID_ROLE_SELECTION':
      case 'CROSS_CONFERENCE_ACCESS_DENIED':
        return `Invalid Role Selection: One or more selected roles are invalid or belong to another conference (${code}).`;
      case 'VALIDATION_ERROR':
        return `Validation Error: Please check the submitted role selections and reason (${code}).`;
      case 'ROLE_NOT_FOUND':
        return `Role Not Found: One or more specified roles could not be found (${code}).`;
      case 'MEMBERSHIP_NOT_FOUND':
        return `Membership Not Found: Target conference member could not be found (${code}).`;
      default:
        if (msg && msg !== 'The request could not be completed.') {
          return `${msg}${code ? ` (${code})` : ''}`;
        }
        return code ? `Operation failed: ${code}` : 'Failed to update roles.';
    }
  }
  return err instanceof Error ? err.message : 'Failed to update roles.';
}

interface RoleAssignmentPanelProps {
  allRoles: AccessRole[];
  currentRoleCodes: string[];
  isSelf: boolean;
  isSaving: boolean;
  canManage?: boolean;
  onSaveRoles: (roleCodes: string[], reason?: string) => Promise<void>;
  onPreviewRoles?: (roleCodes: string[]) => void;
}

export function RoleAssignmentPanel({
  allRoles,
  currentRoleCodes,
  isSelf,
  isSaving,
  canManage = true,
  onSaveRoles,
  onPreviewRoles,
}: RoleAssignmentPanelProps) {
  const [prevCurrentRoleCodes, setPrevCurrentRoleCodes] = useState<string[]>(currentRoleCodes);
  const [selectedRoleCodes, setSelectedRoleCodes] = useState<string[]>(currentRoleCodes);
  const [reason, setReason] = useState<string>('');
  const [isConfirmed, setIsConfirmed] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (prevCurrentRoleCodes !== currentRoleCodes) {
    setPrevCurrentRoleCodes(currentRoleCodes);
    setSelectedRoleCodes(currentRoleCodes);
  }

  const hasChanges =
    selectedRoleCodes.length !== currentRoleCodes.length ||
    selectedRoleCodes.some((code) => !currentRoleCodes.includes(code));

  const addedRoles = allRoles.filter(
    (r) => selectedRoleCodes.includes(r.code) && !currentRoleCodes.includes(r.code)
  );
  const removedRoles = allRoles.filter(
    (r) => !selectedRoleCodes.includes(r.code) && currentRoleCodes.includes(r.code)
  );

  const toggleRole = (code: string) => {
    if (isSelf || !canManage) return;
    const role = allRoles.find((r) => r.code === code);
    const isCurrentlyAssigned = selectedRoleCodes.includes(code);

    // Prevent selecting deactivated roles that are not already assigned
    if (role && role.isActive === false && !isCurrentlyAssigned) {
      setErrorMessage(`Cannot assign deactivated role '${role.name}'. Reactivate the role before assigning.`);
      return;
    }

    setSelectedRoleCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSelf) {
      setErrorMessage('Self-modification of roles is strictly prohibited.');
      return;
    }
    if (!canManage) {
      setErrorMessage('You do not have permission to modify roles.');
      return;
    }

    // Safety check: verify no inactive roles were added
    const inactiveAdded = addedRoles.find((r) => r.isActive === false);
    if (inactiveAdded) {
      setErrorMessage(`Cannot assign deactivated role '${inactiveAdded.name}'. Reactivate the role before assigning.`);
      return;
    }

    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      await onSaveRoles(selectedRoleCodes, reason.trim() || undefined);
      setSuccessMessage('Roles updated successfully.');
      setReason('');
    } catch (err: unknown) {
      setErrorMessage(formatRoleSaveError(err));
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">Role Assignments</h3>
          <p className="text-sm text-slate-500">
            Assign or revoke conference roles to manage base permissions for this member.
          </p>
        </div>
        {hasChanges && onPreviewRoles && (
          <button
            type="button"
            onClick={() => onPreviewRoles(selectedRoleCodes)}
            className="inline-flex items-center px-3 py-1.5 text-xs font-medium rounded-lg text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
          >
            Preview Permission Impact
          </button>
        )}
      </div>

      {isSelf && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-sm flex items-center gap-2">
          <svg className="w-5 h-5 text-amber-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <span>You are viewing your own access profile. Self-modification of roles is disabled for security.</span>
        </div>
      )}

      {!canManage && (
        <div className="p-3 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-sm flex items-center gap-2">
          <span>Read-only view: You have &apos;role.read&apos; permission. You need &apos;role.manage&apos; permission to assign or revoke conference roles.</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-sm">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm">
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {allRoles.map((role) => {
            const isAssigned = selectedRoleCodes.includes(role.code);
            const isInactive = role.isActive === false;
            const isDisabled = isSelf || isSaving || !canManage || (isInactive && !isAssigned);

            return (
              <label
                key={role.id}
                className={`relative flex items-start p-4 rounded-xl border transition-all ${
                  isDisabled
                    ? 'opacity-70 cursor-not-allowed bg-slate-50 border-slate-200'
                    : isAssigned
                      ? 'border-indigo-500 bg-indigo-50/30 cursor-pointer'
                      : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
                }`}
              >
                <div className="flex items-center h-5">
                  <input
                    type="checkbox"
                    checked={isAssigned}
                    disabled={isDisabled}
                    onChange={() => toggleRole(role.code)}
                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-slate-300 rounded cursor-pointer disabled:cursor-not-allowed"
                  />
                </div>
                <div className="ml-3 text-sm flex-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">{role.name}</span>
                    <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {role.code}
                    </span>
                  </div>
                  {role.description && (
                    <p className="text-xs text-slate-500 mt-1">{role.description}</p>
                  )}
                  {isInactive && !isAssigned && (
                    <p className="text-[11px] text-amber-600 mt-1">Deactivated role cannot be assigned.</p>
                  )}
                  <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
                    <span>{role.permissions?.length ?? 0} permissions</span>
                    {role.isSystemRole && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                        System Role
                      </span>
                    )}
                    {isInactive && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-100 text-amber-800">
                        Inactive
                      </span>
                    )}
                  </div>
                </div>
              </label>
            );
          })}
        </div>

        {hasChanges && (
          <div className="pt-4 border-t border-slate-200 space-y-4">
            {/* Change Summary Card */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Role Change Summary
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block font-medium">Current Roles:</span>
                  <span className="font-semibold text-slate-800">
                    {currentRoleCodes.join(', ') || 'None'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block font-medium">Proposed Roles:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedRoleCodes.join(', ') || 'None'}
                  </span>
                </div>
              </div>
              {(addedRoles.length > 0 || removedRoles.length > 0) && (
                <div className="flex flex-wrap gap-2 pt-1 text-xs">
                  {addedRoles.map((r) => (
                    <span
                      key={r.code}
                      className="inline-flex items-center px-2 py-0.5 rounded font-medium bg-emerald-100 text-emerald-800"
                    >
                      + {r.name}
                    </span>
                  ))}
                  {removedRoles.map((r) => (
                    <span
                      key={r.code}
                      className="inline-flex items-center px-2 py-0.5 rounded font-medium bg-rose-100 text-rose-800"
                    >
                      - {r.name}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-xs text-amber-700 font-medium">
                Notice: Effective permissions may change immediately after saving.
              </p>
              <label className="flex items-center gap-2 pt-1 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isConfirmed}
                  onChange={(e) => setIsConfirmed(e.target.checked)}
                  className="h-4 w-4 text-indigo-600 rounded border-slate-300"
                />
                <span>I confirm applying these role changes immediately.</span>
              </label>
            </div>

            <div>
              <label htmlFor="roleReason" className="block text-xs font-medium text-slate-700 mb-1">
                Reason for Role Modification (Optional, logged for audit compliance)
              </label>
              <input
                id="roleReason"
                type="text"
                placeholder="e.g., Assigned to Lead Track Chair role for 2026 edition"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                disabled={isSelf || isSaving}
                className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-50"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedRoleCodes(currentRoleCodes);
                  setReason('');
                  setIsConfirmed(true);
                  setErrorMessage(null);
                }}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={isSelf || isSaving || !canManage || !isConfirmed}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {isSaving ? 'Saving Changes...' : 'Save Role Changes'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
