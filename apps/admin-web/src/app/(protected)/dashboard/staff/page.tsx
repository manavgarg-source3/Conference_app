'use client';

import { useCallback, useEffect, useState, type DragEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  GripVertical,
  KeyRound,
  LoaderCircle,
  Plus,
  Power,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { useToast } from '@/components/providers/toast-provider';
import { staffApi } from '@/features/staff/api/staff-api';
import {
  STAFF_TIER_LABELS,
  STAFF_TIERS,
  type StaffDirectoryItem,
  type StaffListFilters,
  type StaffListResponse,
  type StaffTier,
} from '@/features/staff/api/staff-types';
import { StaffFormDialog } from '@/features/staff/components/staff-form-dialog';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
  return (name.slice(0, 2) || 'ST').toUpperCase();
}

export default function StaffManagementPage() {
  const { activeConference, accessToken, user, hasPermission } = useSession();
  const { notify } = useToast();

  const canRead = hasPermission('staff.read');
  const canCreate = hasPermission('staff.create');
  const canUpdate = hasPermission('staff.update');
  const canManageStatus = hasPermission('staff.status.manage');
  const canDelete = hasPermission('staff.delete');
  const canManagePerms = hasPermission('staff.permissions.manage') || hasPermission('role.manage');

  const [filters, setFilters] = useState<StaffListFilters>({
    page: 1,
    limit: 10,
    search: '',
    role: '',
    tier: '',
    department: '',
    status: '',
    sortBy: 'displayOrder',
    sortOrder: 'asc',
  });

  const [data, setData] = useState<StaffListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingStaff, setEditingStaff] = useState<StaffDirectoryItem | null>(null);

  const [statusTarget, setStatusTarget] = useState<StaffDirectoryItem | null>(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusPending, setStatusPending] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<StaffDirectoryItem | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [actionError, setActionError] = useState('');

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const fetchStaff = useCallback(async () => {
    if (!accessToken || !activeConference || !canRead) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await staffApi.list(accessToken, activeConference.id, filters);
      setData(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load staff directory.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, activeConference, canRead, filters]);

  useEffect(() => {
    void fetchStaff();
  }, [fetchStaff]);

  const persistReorder = async (reorderedItems: StaffDirectoryItem[]) => {
    if (!accessToken || !activeConference || !canUpdate || !data) return;
    const baseOrder = ((data.pagination.page - 1) * data.pagination.limit);
    const payload = reorderedItems.map((item, idx) => ({
      membershipId: item.membershipId,
      displayOrder: baseOrder + idx,
    }));

    const previousData = data;
    setData({ ...data, items: reorderedItems.map((item, idx) => ({ ...item, displayOrder: baseOrder + idx })) });
    setReordering(true);
    try {
      await staffApi.reorder(accessToken, activeConference.id, payload);
      notify('Staff display order updated.');
    } catch (err) {
      setData(previousData);
      notify(err instanceof Error ? err.message : 'Failed to save staff display order.');
    } finally {
      setReordering(false);
    }
  };

  const handleDragStart = (membershipId: string) => {
    if (!canUpdate) return;
    setDraggedId(membershipId);
  };

  const handleDragOver = (e: DragEvent<HTMLTableRowElement>) => {
    if (!canUpdate) return;
    e.preventDefault();
  };

  const handleDrop = (targetId: string) => {
    if (!canUpdate || !data || !draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const items = [...data.items];
    const fromIdx = items.findIndex((i) => i.membershipId === draggedId);
    const toIdx = items.findIndex((i) => i.membershipId === targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggedId(null);
      return;
    }
    const [moved] = items.splice(fromIdx, 1);
    items.splice(toIdx, 0, moved!);
    setDraggedId(null);
    void persistReorder(items);
  };

  const handleMoveRow = (index: number, delta: -1 | 1) => {
    if (!canUpdate || !data) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= data.items.length) return;
    const items = [...data.items];
    const [moved] = items.splice(index, 1);
    items.splice(targetIdx, 0, moved!);
    void persistReorder(items);
  };

  const handleConfirmStatusChange = async () => {
    if (!accessToken || !activeConference || !statusTarget || !statusReason.trim()) return;
    setStatusPending(true);
    setActionError('');
    try {
      const nextActive = !statusTarget.isActive;
      await staffApi.updateStatus(accessToken, activeConference.id, statusTarget.membershipId, {
        isActive: nextActive,
        reason: statusReason.trim(),
        expectedVersion: statusTarget.version,
      });
      notify(
        `${statusTarget.fullName} has been ${nextActive ? 'activated' : 'deactivated'}.`,
      );
      setStatusTarget(null);
      setStatusReason('');
      void fetchStaff();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to change staff status.');
    } finally {
      setStatusPending(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!accessToken || !activeConference || !deleteTarget) return;
    setDeletePending(true);
    setActionError('');
    try {
      await staffApi.remove(
        accessToken,
        activeConference.id,
        deleteTarget.membershipId,
        'Removed by administrator via Staff Management',
      );
      notify(`Deleted staff record for ${deleteTarget.fullName}.`);
      setDeleteTarget(null);
      void fetchStaff();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete staff member.');
    } finally {
      setDeletePending(false);
    }
  };

  if (!activeConference) {
    return (
      <div className="page-stack">
        <div>
          <p className="eyebrow">STAFF MANAGEMENT</p>
          <h1>Staff Directory</h1>
        </div>
        <Card className="empty-module p-8 text-center">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto mb-2" />
          <h2 className="text-base font-semibold">No Conference Edition Selected</h2>
          <p className="text-sm text-slate-600 mt-1">
            Select an active conference edition to view and manage staff members.
          </p>
        </Card>
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="page-stack">
        <div>
          <p className="eyebrow">ACCESS RESTRICTED</p>
          <h1>Staff Management</h1>
        </div>
        <Card className="empty-module p-8 text-center">
          <ShieldAlert className="w-9 h-9 text-rose-600 mx-auto mb-2" />
          <h2 className="text-base font-semibold">Permission Denied</h2>
          <p className="text-sm text-slate-600 mt-1">
            Your account does not hold <code>staff.read</code> permission for{' '}
            <strong>{activeConference.name}</strong>.
          </p>
        </Card>
      </div>
    );
  }

  const items = data?.items ?? [];
  const pagination = data?.pagination ?? { page: 1, limit: filters.limit ?? 10, total: 0, totalPages: 0 };
  const summary = data?.summary;

  return (
    <div className="page-stack space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">TEAM &amp; ACCESS &middot; {activeConference.editionCode}</p>
          <h1>Staff Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage conference organizers, tiers, roles, mobile visibility, and authoritative permissions for{' '}
            <strong>{activeConference.name}</strong>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canCreate && (
            <button
              type="button"
              className="button button--primary"
              onClick={() => {
                setFormMode('create');
                setEditingStaff(null);
                setFormOpen(true);
              }}
            >
              <Plus className="w-4 h-4 mr-1.5" /> Add Staff Member
            </button>
          )}
        </div>
      </div>

      {/* Metrics Strip (Real Backend Counts) */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500 font-semibold uppercase">Total Staff</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{summary.total}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 font-semibold uppercase">Active</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{summary.active}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 font-semibold uppercase">Pending Invite</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">{summary.pending}</p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 font-semibold uppercase">Mobile App Visible</p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">{summary.visibleOnMobileApp}</p>
          </Card>
        </div>
      )}

      {/* Search & Filters */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search staff by name, email, or staff ID"
              value={filters.search ?? ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
              placeholder="Search name, email, staff ID..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            aria-label="Filter by role"
            value={filters.role ?? ''}
            onChange={(e) => setFilters((prev) => ({ ...prev, role: e.target.value, page: 1 }))}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Roles</option>
            {(summary?.roles ?? []).map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by tier"
            value={filters.tier ?? ''}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, tier: e.target.value as StaffTier | '', page: 1 }))
            }
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Tiers</option>
            {STAFF_TIERS.map((t) => (
              <option key={t} value={t}>
                {STAFF_TIER_LABELS[t]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by department"
            value={filters.department ?? ''}
            onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value, page: 1 }))}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Departments</option>
            {(summary?.departments ?? []).map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={filters.status ?? ''}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                status: e.target.value as StaffListFilters['status'],
                page: 1,
              }))
            }
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending Activation</option>
            <option value="INACTIVE">Deactivated / Suspended</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-600" />
            <span>
              Showing <strong>{items.length}</strong> of <strong>{pagination.total}</strong> matching staff
            </span>
            {reordering && (
              <span className="inline-flex items-center gap-1 text-indigo-600 font-medium">
                <LoaderCircle className="w-3.5 h-3.5 animate-spin" /> Saving order...
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="staff-page-size">Page size:</label>
            <select
              id="staff-page-size"
              value={filters.limit ?? 10}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, limit: Number(e.target.value), page: 1 }))
              }
              className="px-2 py-1 border border-slate-300 rounded bg-white text-slate-700"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Staff Directory Table */}
      <Card className="p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-14 text-slate-500 gap-2 text-sm">
            <LoaderCircle className="w-5 h-5 animate-spin text-indigo-600" />
            Loading staff directory...
          </div>
        ) : loadError ? (
          <div className="p-8 text-center space-y-3">
            <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
            <p className="text-sm text-rose-700">{loadError}</p>
            <button type="button" className="button" onClick={() => void fetchStaff()}>
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <UserCheck className="w-8 h-8 text-slate-400 mx-auto" />
            <h2 className="text-base font-semibold text-slate-800">No Staff Members Found</h2>
            <p className="text-sm text-slate-500">
              {filters.search || filters.role || filters.tier || filters.department || filters.status
                ? 'Try clearing one or more filters to view staff members.'
                : 'Add your first conference staff member to begin delegating capabilities.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                  <th className="py-3 px-3 w-20">Order</th>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Designation &amp; Dept</th>
                  <th className="py-3 px-4">Tier &amp; Role</th>
                  <th className="py-3 px-4">Status &amp; Mobile</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {items.map((staff, idx) => {
                  const isSelf = staff.userId === user?.id;
                  return (
                    <tr
                      key={staff.membershipId}
                      draggable={canUpdate}
                      onDragStart={() => handleDragStart(staff.membershipId)}
                      onDragOver={handleDragOver}
                      onDrop={() => handleDrop(staff.membershipId)}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        draggedId === staff.membershipId ? 'opacity-50 bg-indigo-50' : ''
                      }`}
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1 text-slate-400">
                          {canUpdate && (
                            <span title="Drag row to reorder" className="cursor-grab">
                              <GripVertical className="w-4 h-4" />
                            </span>
                          )}
                          <span className="text-xs font-mono text-slate-600">{staff.displayOrder}</span>
                          {canUpdate && (
                            <div className="flex flex-col ml-0.5">
                              <button
                                type="button"
                                aria-label={`Move ${staff.fullName} up`}
                                disabled={idx === 0 || reordering}
                                onClick={() => handleMoveRow(idx, -1)}
                                className="hover:text-indigo-600 disabled:opacity-30"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${staff.fullName} down`}
                                disabled={idx === items.length - 1 || reordering}
                                onClick={() => handleMoveRow(idx, 1)}
                                className="hover:text-indigo-600 disabled:opacity-30"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-800 font-semibold text-xs flex items-center justify-center shrink-0">
                            {getInitials(staff.fullName)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                              {staff.fullName}
                              {isSelf && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-medium">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-600">{staff.email}</div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {staff.registrationId}
                              {staff.phone ? ` · ${staff.phone}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="text-slate-900 font-medium">{staff.designation || '—'}</div>
                        <div className="text-xs text-slate-500">{staff.department || 'Unassigned'}</div>
                      </td>

                      <td className="py-3 px-4 space-y-1">
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                            {STAFF_TIER_LABELS[staff.staffTier]}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {staff.roles.map((r) => (
                            <span
                              key={r.id}
                              className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-indigo-50 text-indigo-700"
                            >
                              {r.name}
                            </span>
                          ))}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {staff.effectivePermissionCount} permissions
                          {staff.overrideCount > 0 ? ` (${staff.overrideCount} overrides)` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4 space-y-1.5">
                        <div>
                          {staff.isActive ? (
                            <span className="status-badge status-active">Active</span>
                          ) : staff.membershipStatus === 'PENDING' ? (
                            <span className="status-badge status-pending">Pending Invite</span>
                          ) : (
                            <span className="status-badge status-cancelled">Deactivated</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 inline-flex items-center gap-1">
                          {staff.showOnMobileApp ? (
                            <>
                              <Eye className="w-3.5 h-3.5 text-emerald-600" /> Show on Mobile
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3.5 h-3.5 text-slate-400" /> Hidden on Mobile
                            </>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                          <Link
                            href={`/dashboard/staff/${staff.membershipId}/permissions`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            {canManagePerms && !isSelf ? 'Permissions' : 'View Access'}
                          </Link>

                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => {
                                setFormMode('edit');
                                setEditingStaff(staff);
                                setFormOpen(true);
                              }}
                              aria-label={`Edit ${staff.fullName}`}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                              title="Edit Staff Details"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canManageStatus && !isSelf && staff.membershipStatus !== 'PENDING' && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionError('');
                                setStatusReason('');
                                setStatusTarget(staff);
                              }}
                              aria-label={staff.isActive ? `Deactivate ${staff.fullName}` : `Activate ${staff.fullName}`}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700"
                              title={staff.isActive ? 'Deactivate Staff' : 'Reactivate Staff'}
                            >
                              <Power className={`w-3.5 h-3.5 ${staff.isActive ? 'text-amber-600' : 'text-emerald-600'}`} />
                            </button>
                          )}

                          {canDelete && !isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                setActionError('');
                                setDeleteTarget(staff);
                              }}
                              aria-label={`Delete ${staff.fullName}`}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600"
                              title="Delete Staff Record"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Server-Side Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50 text-xs text-slate-600">
            <span>
              Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="button"
                disabled={pagination.page <= 1}
                onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, (prev.page ?? 1) - 1) }))}
              >
                Previous
              </button>
              <button
                type="button"
                className="button"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setFilters((prev) => ({ ...prev, page: (prev.page ?? 1) + 1 }))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </Card>

      {/* Add / Edit Staff Modal */}
      {accessToken && (
        <StaffFormDialog
          open={formOpen}
          mode={formMode}
          conferenceEditionId={activeConference.id}
          accessToken={accessToken}
          initialStaff={editingStaff}
          availableRoles={summary?.roles ?? []}
          onClose={() => setFormOpen(false)}
          onSuccess={(message) => {
            notify(message);
            void fetchStaff();
          }}
        />
      )}

      {/* Activate / Deactivate Confirmation Dialog */}
      {statusTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm staff status change"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              {statusTarget.isActive ? 'Deactivate Staff Member?' : 'Reactivate Staff Member?'}
            </h3>
            <p className="text-sm text-slate-600">
              {statusTarget.isActive
                ? `Deactivating ${statusTarget.fullName} will immediately revoke active sessions while preserving all audit logs and conference history.`
                : `Reactivating ${statusTarget.fullName} restores their conference membership and assigned permissions.`}
            </p>
            {actionError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {actionError}
              </div>
            )}
            <div>
              <label htmlFor="staff-status-reason" className="block text-xs font-semibold text-slate-700 mb-1">
                Operational Reason <span className="text-rose-600">*</span>
              </label>
              <input
                id="staff-status-reason"
                type="text"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Reason for audit log..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="button"
                disabled={statusPending}
                onClick={() => setStatusTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={statusPending || statusReason.trim().length < 2}
                onClick={() => void handleConfirmStatusChange()}
              >
                {statusPending && <LoaderCircle className="w-4 h-4 animate-spin mr-1.5" />}
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Staff Confirmation Dialog */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete staff member"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Delete Staff Record?</h3>
            <p className="text-sm text-slate-600">
              Permanently remove <strong>{deleteTarget.fullName}</strong> ({deleteTarget.email})? If this account has
              audit logs or operational records, deletion will be blocked and you should deactivate instead.
            </p>
            {actionError && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {actionError}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="button"
                disabled={deletePending}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button button--primary"
                disabled={deletePending}
                onClick={() => void handleConfirmDelete()}
              >
                {deletePending && <LoaderCircle className="w-4 h-4 animate-spin mr-1.5" />}
                Delete Staff
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
