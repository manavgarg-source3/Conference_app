'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, ShieldAlert, Users, Key, ArrowLeft } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { accessApi } from '@/features/access/api/access-api';
import { AccessUserTable } from '@/features/access/components/access-user-table';

export default function AccessManagementPage() {
  const { activeConference, accessToken, permissions } = useSession();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const canRead = permissions.has('role.read') || permissions.has('role.manage');

  const editionId = activeConference?.id;

  // 1. Fetch Users
  const {
    data: usersData,
    isLoading: isLoadingUsers,
    isError: isUsersError,
    error: usersError,
    refetch: refetchUsers,
  } = useQuery({
    queryKey: ['access-users', editionId, { search, role: roleFilter, status: statusFilter, page, limit }],
    queryFn: () =>
      accessApi.listUsers(accessToken!, editionId!, {
        q: search || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit,
      }),
    enabled: Boolean(editionId && accessToken && canRead),
  });

  // 2. Fetch Roles (for filter dropdown and metric)
  const { data: roles = [] } = useQuery({
    queryKey: ['access-roles', editionId],
    queryFn: () => accessApi.listRoles(accessToken!, editionId!),
    enabled: Boolean(editionId && accessToken && canRead),
  });

  if (!canRead) {
    return (
      <div className="page-stack">
        <header className="page-heading">
          <div>
            <p className="eyebrow">WORKSPACE · {activeConference?.editionCode ?? 'NO EDITION'}</p>
            <h1>Users & Access</h1>
          </div>
        </header>
        <Card className="content-card flex flex-col items-center justify-center p-8 text-center text-slate-500">
          <ShieldAlert className="w-12 h-12 text-rose-500 mb-2" />
          <h2 className="text-lg font-semibold text-slate-800">Access Denied</h2>
          <p className="text-sm text-slate-600 mt-1">
            You do not have permission to view or manage conference roles and permissions.
          </p>
        </Card>
      </div>
    );
  }

  const users = usersData?.items ?? [];
  const pagination = usersData?.pagination ?? { page: 1, limit: 10, total: 0, totalPages: 1 };
  const membersWithOverrides = users.filter((u) => u.overrideCount > 0).length;

  return (
    <div className="page-stack space-y-6">
      {/* Header & Breadcrumb */}
      <header className="page-heading">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Link
              href="/dashboard/settings"
              className="inline-flex items-center gap-1 hover:text-indigo-600 font-medium transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Settings
            </Link>
            <span>/</span>
            <span className="text-slate-700 font-medium">Users & Access</span>
          </div>
          <p className="eyebrow uppercase tracking-wider font-bold text-xs text-indigo-600 mt-2">
            WORKSPACE · {activeConference?.editionCode ?? 'NO EDITION'}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dynamic Role & Permission Management</h1>
          <p className="text-sm text-slate-500">
            Assign conference roles, inspect effective permissions, and configure granular direct overrides with full audit compliance.
          </p>
        </div>
      </header>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Conference Members</div>
            <div className="text-2xl font-bold text-slate-900">{pagination.total}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
            <Key className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Configured Roles</div>
            <div className="text-2xl font-bold text-slate-900">{roles.length}</div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Members with Overrides (Page)</div>
            <div className="text-2xl font-bold text-slate-900">{membersWithOverrides}</div>
          </div>
        </div>
      </div>

      {/* Main Table / State */}
      {isUsersError ? (
        <Card className="p-6 border-rose-200 bg-rose-50 text-rose-800 rounded-xl">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 flex-shrink-0" />
            <div>
              <p className="font-semibold text-sm">Failed to load conference members</p>
              <p className="text-xs mt-0.5">
                {usersError instanceof Error ? usersError.message : 'Unknown error'}
              </p>
            </div>
            <button
              onClick={() => refetchUsers()}
              className="ml-auto px-3 py-1 bg-white text-rose-700 text-xs font-semibold rounded-lg border border-rose-300 hover:bg-rose-50"
            >
              Retry
            </button>
          </div>
        </Card>
      ) : (
        <AccessUserTable
          users={users}
          loading={isLoadingUsers}
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          roleFilter={roleFilter}
          onRoleFilterChange={(val) => {
            setRoleFilter(val);
            setPage(1);
          }}
          statusFilter={statusFilter}
          onStatusFilterChange={(val) => {
            setStatusFilter(val);
            setPage(1);
          }}
          availableRoles={roles.map((r) => ({ code: r.code, name: r.name }))}
          pagination={pagination}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
