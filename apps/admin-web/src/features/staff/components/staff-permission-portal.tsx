'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckSquare,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { staffApi } from '../api/staff-api';
import {
  STAFF_TIER_LABELS,
  type PermissionRegistryEntryDto,
  type StaffPermissionsResponse,
} from '../api/staff-types';

interface StaffPermissionPortalProps {
  conferenceEditionId: string;
  membershipId: string;
  accessToken: string;
  currentUserId: string;
  canManage: boolean;
  onSaved?: () => void;
}

export function StaffPermissionPortal({
  conferenceEditionId,
  membershipId,
  accessToken,
  currentUserId,
  canManage,
  onSaved,
}: StaffPermissionPortalProps) {
  const [data, setData] = useState<StaffPermissionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedRoleCode, setSelectedRoleCode] = useState<string>('STAFF');
  const [desiredEffective, setDesiredEffective] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [reason, setReason] = useState('');

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const loadPermissions = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await staffApi.getStaffPermissions(accessToken, conferenceEditionId, membershipId);
      setData(res);
      setSelectedRoleCode(res.assignedRoleCodes[0] ?? 'STAFF');
      setDesiredEffective(new Set(res.effectivePermissions));
      setSaveError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load staff permissions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conferenceEditionId, membershipId, accessToken]);

  const initialEffectiveSet = useMemo(
    () => new Set(data?.effectivePermissions ?? []),
    [data?.effectivePermissions],
  );
  const initialRoleCode = data?.assignedRoleCodes[0] ?? 'STAFF';

  const selectedRoleInheritedSet = useMemo(() => {
    const role = data?.availableRoles.find((r) => r.code === selectedRoleCode);
    return new Set(role?.permissionCodes ?? []);
  }, [data?.availableRoles, selectedRoleCode]);

  const actorPermSet = useMemo(
    () => new Set(data?.actorPermissionCodes ?? []),
    [data?.actorPermissionCodes],
  );

  const isSelf = data?.staff.userId === currentUserId;
  const isEditable = canManage && !isSelf;

  const isDirty = useMemo(() => {
    if (!data) return false;
    if (selectedRoleCode !== initialRoleCode) return true;
    if (desiredEffective.size !== initialEffectiveSet.size) return true;
    for (const key of desiredEffective) {
      if (!initialEffectiveSet.has(key)) return true;
    }
    return false;
  }, [data, selectedRoleCode, initialRoleCode, desiredEffective, initialEffectiveSet]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  const isHiddenLegacyPermission = (key: string) =>
    key.startsWith('volunteer.') || key.startsWith('transport.');

  const filteredCategories = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.categories
      .map((cat) => ({
        ...cat,
        permissions: cat.permissions.filter((p) => {
          if (isHiddenLegacyPermission(p.key)) return false;
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.key.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            cat.label.toLowerCase().includes(q)
          );
        }),
      }))
      .filter((cat) => cat.permissions.length > 0);
  }, [data, searchQuery]);

  const totalAssignableCount = useMemo(
    () =>
      data?.categories.reduce(
        (acc, cat) =>
          acc + cat.permissions.filter((p) => !isHiddenLegacyPermission(p.key)).length,
        0,
      ) ?? 0,
    [data?.categories],
  );

  const selectedAssignableCount = useMemo(() => {
    if (!data) return 0;
    let count = 0;
    for (const cat of data.categories) {
      for (const p of cat.permissions) {
        if (desiredEffective.has(p.key)) count += 1;
      }
    }
    return count;
  }, [data, desiredEffective]);

  const handleRoleChange = (nextCode: string) => {
    if (!isEditable || !data) return;
    const nextRole = data.availableRoles.find((r) => r.code === nextCode);
    const prevRole = data.availableRoles.find((r) => r.code === selectedRoleCode);
    const nextInherited = new Set(nextRole?.permissionCodes ?? []);
    const prevInherited = new Set(prevRole?.permissionCodes ?? []);

    // Preserve explicit custom overrides while swapping inherited role defaults
    const nextDesired = new Set(desiredEffective);
    for (const code of prevInherited) {
      if (!data.grantedPermissions.includes(code)) {
        nextDesired.delete(code);
      }
    }
    for (const code of nextInherited) {
      if (!data.deniedPermissions.includes(code)) {
        nextDesired.add(code);
      }
    }
    setSelectedRoleCode(nextCode);
    setDesiredEffective(nextDesired);
    setSaveSuccess('');
  };

  const togglePermission = (key: string) => {
    if (!isEditable) return;
    if (!actorPermSet.has(key) && !desiredEffective.has(key)) return;
    setDesiredEffective((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setSaveSuccess('');
  };

  const handleSelectAllInCategory = (perms: PermissionRegistryEntryDto[]) => {
    if (!isEditable) return;
    setDesiredEffective((prev) => {
      const next = new Set(prev);
      for (const p of perms) {
        if (actorPermSet.has(p.key)) next.add(p.key);
      }
      return next;
    });
    setSaveSuccess('');
  };

  const handleClearAllInCategory = (perms: PermissionRegistryEntryDto[]) => {
    if (!isEditable) return;
    setDesiredEffective((prev) => {
      const next = new Set(prev);
      for (const p of perms) {
        next.delete(p.key);
      }
      return next;
    });
    setSaveSuccess('');
  };

  const handleSave = async () => {
    if (!data || !isEditable || saving) return;
    setSaving(true);
    setSaveError('');
    setSaveSuccess('');

    try {
      const overrides: Array<{ permissionCode: string; effect: 'GRANT' | 'DENY' | 'RESET'; reason?: string }> = [];
      const allKeys = new Set<string>([
        ...data.categories.flatMap((c) => c.permissions.map((p) => p.key)),
        ...data.grantedPermissions,
        ...data.deniedPermissions,
      ]);

      for (const key of allKeys) {
        const want = desiredEffective.has(key);
        const inherited = selectedRoleInheritedSet.has(key);
        const wasGranted = data.grantedPermissions.includes(key);
        const wasDenied = data.deniedPermissions.includes(key);

        if (want && !inherited) {
          if (!wasGranted) overrides.push({ permissionCode: key, effect: 'GRANT' });
        } else if (!want && inherited) {
          if (!wasDenied) overrides.push({ permissionCode: key, effect: 'DENY' });
        } else {
          if (wasGranted || wasDenied) overrides.push({ permissionCode: key, effect: 'RESET' });
        }
      }

      const updated = await staffApi.updateStaffPermissions(
        accessToken,
        conferenceEditionId,
        membershipId,
        {
          ...(selectedRoleCode !== initialRoleCode ? { roleCodes: [selectedRoleCode] } : {}),
          overrides,
          ...(reason.trim() ? { reason: reason.trim() } : {}),
          expectedPermissionsVersion: data.permissionsVersion,
        },
      );

      setData(updated);
      setSelectedRoleCode(updated.assignedRoleCodes[0] ?? 'STAFF');
      setDesiredEffective(new Set(updated.effectivePermissions));
      setReason('');
      setSaveSuccess('Permissions saved and enforced immediately.');
      onSaved?.();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save staff permissions.');
    } finally {
      setSaving(false);
    }
  };

  const resetUnsavedChanges = () => {
    if (!data) return;
    setSelectedRoleCode(initialRoleCode);
    setDesiredEffective(new Set(data.effectivePermissions));
    setReason('');
    setSaveError('');
    setConfirmCancelOpen(false);
  };

  if (loading) {
    return (
      <div className="page-stack flex items-center justify-center py-16">
        <LoaderCircle className="w-7 h-7 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (loadError || !data) {
    return (
      <Card className="p-6 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-base font-semibold text-slate-900">Unable to load Staff Permissions</h2>
        <p className="text-sm text-slate-600">{loadError || 'Staff record not found.'}</p>
        <div className="flex justify-center gap-2">
          <Link href="/dashboard/staff" className="button">
            Back to Staff Directory
          </Link>
          <button type="button" className="button button--primary" onClick={() => void loadPermissions()}>
            Retry
          </button>
        </div>
      </Card>
    );
  }

  return (
    <div className="page-stack space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/dashboard/staff"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Staff Management
          </Link>
          <p className="eyebrow">
            PERMISSION PORTAL &middot; {data.conferenceEdition?.editionCode ?? 'EDITION'}
          </p>
          <h1>{data.staff.fullName} — Individual Permissions</h1>
          <p className="text-sm text-slate-600">
            Configure backend-authoritative capabilities for <strong>{data.staff.email}</strong> ({data.staff.registrationId}).
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            className="button"
            disabled={!isDirty || saving}
            onClick={() => setConfirmCancelOpen(true)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="button button--primary"
            disabled={!isEditable || !isDirty || saving}
            onClick={() => void handleSave()}
          >
            {saving ? <LoaderCircle className="w-4 h-4 animate-spin mr-1.5" /> : <Save className="w-4 h-4 mr-1.5" />}
            {saving ? 'Saving...' : 'Save Permissions'}
          </button>
        </div>
      </div>

      {/* Staff Summary Card */}
      <Card className="p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
        <div>
          <p className="text-xs text-slate-500 uppercase font-semibold">Staff Tier (Hierarchy)</p>
          <p className="text-sm font-semibold text-slate-900 mt-1">
            {STAFF_TIER_LABELS[data.staff.staffTier]}
          </p>
          <p className="text-xs text-slate-500">{data.staff.designation || data.staff.department || 'Staff Member'}</p>
        </div>

        <div>
          <label htmlFor="portal-role-select" className="block text-xs text-slate-500 uppercase font-semibold mb-1">
            Base Role
          </label>
          <select
            id="portal-role-select"
            disabled={!isEditable || saving}
            value={selectedRoleCode}
            onChange={(e) => handleRoleChange(e.target.value)}
            className="w-full px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
          >
            {data.availableRoles.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name} ({r.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <p className="text-xs text-slate-500 uppercase font-semibold">Selected Permissions</p>
          <p className="text-lg font-bold text-indigo-700 mt-0.5">
            {selectedAssignableCount}{' '}
            <span className="text-xs font-normal text-slate-500">/ {totalAssignableCount} assignable</span>
          </p>
        </div>

        <div>
          <p className="text-xs text-slate-500 uppercase font-semibold">Mobile Directory Visibility</p>
          <p className="text-xs font-medium text-slate-700 mt-1 inline-flex items-center gap-1.5">
            {data.staff.showOnMobileApp ? (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-600" /> Visible (Profile Only)
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5 text-slate-400" /> Hidden (Profile Only)
              </>
            )}
          </p>
        </div>
      </Card>

      {/* Security / Self / Unsaved / Error Alerts */}
      {isSelf && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            You are viewing your own access profile. Self-modification is prohibited to prevent privilege escalation or lockout.
          </span>
        </div>
      )}

      {!canManage && !isSelf && (
        <div className="p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-sm text-slate-700 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          <span>Read-only view: you lack permission (`staff.permissions.manage`) to modify staff permissions.</span>
        </div>
      )}

      {isDirty && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-sm text-indigo-900 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>You have unsaved permission changes. Permissions take effect only after you save.</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional audit reason..."
              aria-label="Audit reason for permission change"
              className="px-2.5 py-1 text-xs border border-indigo-300 rounded-md bg-white"
            />
          </div>
        </div>
      )}

      {saveError && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}

      {saveSuccess && (
        <div role="status" className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Search bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search permissions by name, key, or capability..."
          aria-label="Search permissions"
          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Category Grid */}
      {filteredCategories.length === 0 ? (
        <Card className="p-8 text-center text-sm text-slate-500">
          No permissions matched &ldquo;{searchQuery}&rdquo;.
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredCategories.map((cat) => {
            const selectedInCategory = cat.permissions.filter((p) => desiredEffective.has(p.key)).length;
            return (
              <Card key={cat.category} className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">{cat.label}</h2>
                    <p className="text-xs text-slate-500">
                      {selectedInCategory} of {cat.permissions.length} selected
                    </p>
                  </div>
                  {isEditable && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelectAllInCategory(cat.permissions)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700"
                      >
                        <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClearAllInCategory(cat.permissions)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700"
                      >
                        <Square className="w-3.5 h-3.5 text-slate-400" />
                        Clear all
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {cat.permissions.map((perm) => {
                    const checked = desiredEffective.has(perm.key);
                    const inherited = selectedRoleInheritedSet.has(perm.key);
                    const actorAllowed = actorPermSet.has(perm.key);
                    const disabled = !isEditable || saving || (!actorAllowed && !checked);

                    let badgeText = 'Default Off';
                    let badgeClass = 'bg-slate-100 text-slate-600';
                    if (checked && inherited) {
                      badgeText = 'Inherited';
                      badgeClass = 'bg-sky-50 text-sky-700';
                    } else if (checked && !inherited) {
                      badgeText = 'Direct Grant';
                      badgeClass = 'bg-emerald-50 text-emerald-700';
                    } else if (!checked && inherited) {
                      badgeText = 'Denied';
                      badgeClass = 'bg-rose-50 text-rose-700';
                    }

                    return (
                      <label
                        key={perm.key}
                        title={perm.description}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border transition-colors ${
                          checked ? 'border-indigo-300 bg-indigo-50/40' : 'border-slate-200 bg-white'
                        } ${disabled ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer hover:border-indigo-300'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => togglePermission(perm.key)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1.5 flex-wrap">
                            <span className="text-sm font-medium text-slate-900">{perm.name}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${badgeClass}`}>
                              {badgeText}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 line-clamp-2">{perm.description}</p>
                          <div className="flex items-center gap-2 pt-0.5">
                            <code className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                              {perm.key}
                            </code>
                            {(perm.riskLevel === 'HIGH' || perm.riskLevel === 'CRITICAL') && (
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                  perm.riskLevel === 'CRITICAL'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {perm.riskLevel}
                              </span>
                            )}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Cancel confirmation modal when dirty */}
      {confirmCancelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Discard unsaved permission changes"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Discard unsaved changes?</h3>
            <p className="text-sm text-slate-600">
              You have modified permissions for <strong>{data.staff.fullName}</strong> without saving.
              Discarding will revert all selections to the last saved backend state.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className="button" onClick={() => setConfirmCancelOpen(false)}>
                Keep Editing
              </button>
              <button
                type="button"
                className="button button--primary"
                onClick={resetUnsavedChanges}
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
