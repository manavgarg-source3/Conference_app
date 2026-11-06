'use client';

import Link from 'next/link';
import { Search, KeyRound, ChevronLeft, ChevronRight } from 'lucide-react';
import type { AccessUserListItem } from '../api/access-types';

export interface AccessUserTableProps {
  users: AccessUserListItem[];
  loading?: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  roleFilter: string;
  onRoleFilterChange: (value: string) => void;
  availableRoles: Array<{ code: string; name: string }>;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  onPageChange?: (page: number) => void;
}

export function AccessUserTable({
  users,
  loading,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  roleFilter,
  onRoleFilterChange,
  availableRoles,
  pagination,
  onPageChange,
}: AccessUserTableProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Search and Filters */}
      <section className="surface-card transport-filter">
        <Search size={16} />
        <label htmlFor="user-search" className="sr-only">Search users</label>
        <input
          id="user-search"
          placeholder="Search by name, email, or registration ID..."
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => onRoleFilterChange(e.target.value)}
        >
          <option value="">All roles</option>
          {availableRoles.map((r) => (
            <option key={r.code} value={r.code}>{r.name}</option>
          ))}
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </section>

      {/* Directory Table */}
      <section className="surface-card transport-table-card">
        {loading ? (
          <div className="transport-state">Loading users and access directory...</div>
        ) : users.length === 0 ? (
          <div className="transport-state">No users match the search criteria.</div>
        ) : (
          <div className="transport-table-wrap">
            <table className="transport-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Registration</th>
                  <th>Status</th>
                  <th>Assigned Roles</th>
                  <th>Effective Permissions</th>
                  <th>Overrides</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name}</strong>
                      <small className="muted" style={{ display: 'block' }}>{user.email}</small>
                    </td>
                    <td>{user.registrationId || '—'}</td>
                    <td>
                      <span className={`status-badge status-${user.status.toLowerCase()}`}>
                        {user.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {user.roles.length > 0 ? (
                          user.roles.map((r) => (
                            <span
                              key={r.code}
                              className={`filter-badge ${r.isActive === false ? 'opacity-60' : ''}`}
                              style={{ fontSize: '11px' }}
                              title={r.isActive === false ? 'Deactivated role' : undefined}
                            >
                              {r.name}
                              {r.isActive === false && ' (Inactive)'}
                            </span>
                          ))
                        ) : (
                          <span className="muted" style={{ fontSize: '12px' }}>No roles</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span
                        className="badge badge--secondary"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}
                      >
                        <KeyRound size={12} /> {user.effectivePermissionCount} perms
                      </span>
                    </td>
                    <td>
                      {user.overrideCount > 0 ? (
                        <span className="status-badge status-scheduled" style={{ fontSize: '11px' }}>
                          {user.overrideCount} override{user.overrideCount > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="muted" style={{ fontSize: '12px' }}>0</span>
                      )}
                    </td>
                    <td className="transport-actions">
                      <Link
                        href={`/dashboard/settings/access/${user.id}`}
                        className="button button--secondary button--sm"
                      >
                        Manage Access
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && onPageChange && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              borderTop: '1px solid var(--border)',
              fontSize: '13px',
            }}
          >
            <span className="muted">
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total members)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="button button--secondary button--sm"
                disabled={pagination.page <= 1}
                onClick={() => onPageChange(pagination.page - 1)}
              >
                <ChevronLeft size={14} /> Previous
              </button>
              <button
                type="button"
                className="button button--secondary button--sm"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => onPageChange(pagination.page + 1)}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
