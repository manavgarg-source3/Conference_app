'use client';

import { useParams } from 'next/navigation';
import { AlertCircle, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { StaffPermissionPortal } from '@/features/staff/components/staff-permission-portal';

export default function StaffPermissionsPage() {
  const params = useParams<{ membershipId: string }>();
  const { activeConference, accessToken, user, hasPermission } = useSession();

  const canView =
    hasPermission('staff.permissions.manage') ||
    hasPermission('staff.read') ||
    hasPermission('role.read') ||
    hasPermission('role.manage');
  const canManage = hasPermission('staff.permissions.manage') || hasPermission('role.manage');

  if (!activeConference || !accessToken || !user) {
    return (
      <Card className="p-8 text-center">
        <AlertCircle className="w-8 h-8 text-amber-600 mx-auto mb-2" />
        <h2 className="text-base font-semibold">No Conference Edition Selected</h2>
        <p className="text-sm text-slate-600 mt-1">
          Please select an active conference edition to inspect staff permissions.
        </p>
      </Card>
    );
  }

  if (!canView) {
    return (
      <Card className="p-8 text-center">
        <ShieldAlert className="w-9 h-9 text-rose-600 mx-auto mb-2" />
        <h2 className="text-base font-semibold">Permission Denied</h2>
        <p className="text-sm text-slate-600 mt-1">
          You do not have permission to view or manage staff permissions.
        </p>
      </Card>
    );
  }

  return (
    <StaffPermissionPortal
      conferenceEditionId={activeConference.id}
      membershipId={params.membershipId}
      accessToken={accessToken}
      currentUserId={user.id}
      canManage={canManage}
    />
  );
}
