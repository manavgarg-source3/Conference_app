'use client';

import React, { use, useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ShieldAlert,
  UserCheck,
  Calendar,
  Mail,
  Hash,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { accessApi } from '@/features/access/api/access-api';
import { RoleAssignmentPanel } from '@/features/access/components/role-assignment-panel';
import { PermissionMatrix } from '@/features/access/components/permission-matrix';
import { PermissionPreviewDialog } from '@/features/access/components/permission-preview-dialog';
import { AccessAuditHistory } from '@/features/access/components/access-audit-history';
import { PermissionOverrideInput, PermissionPreviewResult } from '@/features/access/api/access-types';

interface AccessDetailPageProps {
  params: Promise<{ membershipId: string }> | { membershipId: string };
}

export default function AccessDetailPage({ params }: AccessDetailPageProps) {
  const resolvedParams = 'then' in params ? use(params) : params;
  const membershipId = resolvedParams.membershipId;

  const { activeConference, accessToken, permissions, memberships } = useSession();
  const queryClient = useQueryClient();

  const canRead = permissions.has('role.read') || permissions.has('role.manage');
  const canManage = permissions.has('role.manage');
  const editionId = activeConference?.id;

  // Active membership of current logged in user
  const currentMembership = memberships.find((m) => m.conference.id === editionId);
  const isSelf = currentMembership?.id === membershipId;

  // Active Tab state
  const [activeTab, setActiveTab] = useState<'roles' | 'permissions' | 'audit'>('roles');

  // Preview Dialog state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewResult, setPreviewResult] = useState<PermissionPreviewResult | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // 1. Fetch User Access Detail
  const {
    data: userDetail,
    isLoading: isLoadingDetail,
    isError: isDetailError,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['user-access-detail', editionId, membershipId],
    queryFn: () => accessApi.getUserDetail(accessToken!, editionId!, membershipId),
    enabled: Boolean(editionId && accessToken && membershipId && canRead),
  });

  // 2. Fetch All Roles
  const { data: allRoles = [] } = useQuery({
    queryKey: ['access-roles', editionId],
    queryFn: () => accessApi.listRoles(accessToken!, editionId!),
    enabled: Boolean(editionId && accessToken && canRead),
  });

  // 3. Fetch Permission Catalog
  const { data: catalog } = useQuery({
    queryKey: ['access-catalog', editionId],
    queryFn: () => accessApi.getPermissionCatalog(accessToken!, editionId!),
    enabled: Boolean(editionId && accessToken && canRead),
  });

  // 4. Update Roles Mutation
  const updateRolesMutation = useMutation({
    mutationFn: async ({ roleIds, reason }: { roleIds: string[]; reason?: string }) => {
      return accessApi.updateUserRoles(accessToken!, editionId!, membershipId, {
        roleIds,
        reason,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-access-detail', editionId, membershipId] });
      queryClient.invalidateQueries({ queryKey: ['access-users', editionId] });
    },
  });

  // 5. Update Permission Overrides Mutation
  const updateOverridesMutation = useMutation({
    mutationFn: async (overrides: PermissionOverrideInput[]) => {
      return accessApi.updateUserPermissionOverrides(accessToken!, editionId!, membershipId, {
        overrides,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-access-detail', editionId, membershipId] });
      queryClient.invalidateQueries({ queryKey: ['access-users', editionId] });
    },
  });

  // Handler: Preview Role Changes
  const handlePreviewRoles = async (roleCodes: string[]) => {
    if (!editionId || !accessToken) return;
    setIsPreviewLoading(true);
    setIsPreviewOpen(true);
    try {
      const roleIds = allRoles
        .filter((r) => roleCodes.includes(r.code))
        .map((r) => r.id);

      const result = await accessApi.previewUserPermissions(accessToken, editionId, membershipId, {
        roleIds,
      });
      setPreviewResult(result);
    } catch (err) {
      console.error('Preview error:', err);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  if (!canRead) {
    return (
      <div className="page-stack">
        <header className="page-heading">
          <h1>User Access Control</h1>
        </header>
        <Card className="content-card flex flex-col items-center justify-center p-8 text-center text-slate-500">
          <ShieldAlert className="w-12 h-12 text-rose-500 mb-2" />
          <h2 className="text-lg font-semibold text-slate-800">Access Denied</h2>
          <p className="text-sm text-slate-600 mt-1">
            You do not have permission to inspect or manage member permissions.
          </p>
        </Card>
      </div>
    );
  }

  if (isLoadingDetail) {
    return (
      <div className="page-stack space-y-6">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/dashboard/settings/access" className="hover:text-indigo-600 font-medium">
            &larr; Back to Users & Access
          </Link>
        </div>
        <div className="bg-white rounded-xl p-8 border border-slate-200 text-center animate-pulse">
          <div className="h-6 bg-slate-200 rounded w-1/4 mx-auto mb-4"></div>
          <div className="h-4 bg-slate-100 rounded w-1/3 mx-auto"></div>
        </div>
      </div>
    );
  }

  if (isDetailError || !userDetail) {
    return (
      <div className="page-stack space-y-6">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/dashboard/settings/access" className="hover:text-indigo-600 font-medium">
            &larr; Back to Users & Access
          </Link>
        </div>
        <Card className="p-6 border-rose-200 bg-rose-50 text-rose-800 rounded-xl">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-5 h-5 flex-shrink-0" />
            <div>
              <p className="font-semibold text-sm">Could not load member access profile</p>
              <p className="text-xs mt-0.5">
                {detailError instanceof Error ? detailError.message : 'Member not found or inaccessible.'}
              </p>
            </div>
            <button
              onClick={() => refetchDetail()}
              className="ml-auto px-3 py-1 bg-white text-rose-700 text-xs font-semibold rounded-lg border border-rose-300 hover:bg-rose-50"
            >
              Retry
            </button>
          </div>
        </Card>
      </div>
    );
  }

  const assignedRoleCodes = userDetail.roles.map((r) => r.code);

  return (
    <div className="page-stack space-y-6">
      {/* Navigation & Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard/settings/access"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-indigo-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Users & Access
        </Link>
      </div>

      {/* User Header Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 to-indigo-700 text-white flex items-center justify-center font-bold text-xl shadow-md">
              {userDetail.user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-xl font-bold text-slate-900">{userDetail.user.name}</h1>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                    userDetail.membership.status === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  {userDetail.membership.status}
                </span>
                {isSelf && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <UserCheck className="w-3 h-3" /> You
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{userDetail.user.email}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-mono">{userDetail.membership.registrationId}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Joined {new Date(userDetail.membership.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => handlePreviewRoles(assignedRoleCodes)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              Preview Access Summary
            </button>
          </div>
        </div>

        {/* Self Modification Warning Alert */}
        {isSelf && (
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-xl text-xs flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <div>
              <span className="font-semibold">Self-modification safeguard enabled: </span>
              Privilege escalation protection prevents administrators from modifying their own roles or permission overrides.
            </div>
          </div>
        )}

        {/* Access Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-center">
          <div className="p-2.5 bg-slate-50 rounded-xl">
            <span className="text-[11px] text-slate-500 uppercase font-medium">Assigned Roles</span>
            <div className="text-lg font-bold text-slate-800">{userDetail.roles.length}</div>
          </div>
          <div className="p-2.5 bg-indigo-50/60 rounded-xl">
            <span className="text-[11px] text-indigo-600 uppercase font-medium">Effective Permissions</span>
            <div className="text-lg font-bold text-indigo-700">{userDetail.effectivePermissions.length}</div>
          </div>
          <div className="p-2.5 bg-emerald-50/60 rounded-xl">
            <span className="text-[11px] text-emerald-600 uppercase font-medium">Direct Grants</span>
            <div className="text-lg font-bold text-emerald-700">{userDetail.grantedPermissions.length}</div>
          </div>
          <div className="p-2.5 bg-rose-50/60 rounded-xl">
            <span className="text-[11px] text-rose-600 uppercase font-medium">Direct Denies</span>
            <div className="text-lg font-bold text-rose-700">{userDetail.deniedPermissions.length}</div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 flex gap-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('roles')}
          className={`pb-3 border-b-2 transition-colors ${
            activeTab === 'roles'
              ? 'border-indigo-600 text-indigo-600 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Role Assignments ({userDetail.roles.length})
        </button>
        <button
          onClick={() => setActiveTab('permissions')}
          className={`pb-3 border-b-2 transition-colors ${
            activeTab === 'permissions'
              ? 'border-indigo-600 text-indigo-600 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Permission Matrix & Overrides ({userDetail.effectivePermissions.length})
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`pb-3 border-b-2 transition-colors ${
            activeTab === 'audit'
              ? 'border-indigo-600 text-indigo-600 font-semibold'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Access Audit History ({userDetail.recentAuditHistory.length})
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === 'roles' && (
        <RoleAssignmentPanel
          allRoles={allRoles}
          currentRoleCodes={assignedRoleCodes}
          isSelf={isSelf}
          isSaving={updateRolesMutation.isPending}
          canManage={canManage}
          onSaveRoles={async (roleCodes, reason) => {
            const roleIds = allRoles
              .filter((r) => roleCodes.includes(r.code))
              .map((r) => r.id);
            await updateRolesMutation.mutateAsync({ roleIds, reason });
          }}
          onPreviewRoles={handlePreviewRoles}
        />
      )}

      {activeTab === 'permissions' && catalog && (
        <PermissionMatrix
          categories={catalog.categories}
          detail={userDetail}
          canManage={canManage}
          onSaveOverrides={async (overrides) => {
            await updateOverridesMutation.mutateAsync(overrides);
          }}
          saving={updateOverridesMutation.isPending}
        />
      )}

      {activeTab === 'audit' && (
        <AccessAuditHistory logs={userDetail.recentAuditHistory} />
      )}

      {/* Permission Preview Modal Dialog */}
      <PermissionPreviewDialog
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        preview={previewResult}
        isLoading={isPreviewLoading}
        userName={userDetail.user.name}
      />
    </div>
  );
}
