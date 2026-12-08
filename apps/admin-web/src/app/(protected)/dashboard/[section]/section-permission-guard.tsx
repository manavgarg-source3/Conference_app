'use client';

import type { ReactNode } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { hasRequiredPermission } from '@/components/app-shell/navigation';

export function SectionPermissionGuard({
  label,
  requiredPermission,
  children,
}: {
  label: string;
  requiredPermission?: string | string[];
  children: ReactNode;
}) {
  const { permissions } = useSession();

  if (!hasRequiredPermission(requiredPermission, permissions)) {
    return (
      <div className="page-stack">
        <div>
          <p className="eyebrow">ACCESS RESTRICTED</p>
          <h1>{label}</h1>
        </div>
        <Card className="empty-module">
          <span className="empty-icon">
            <ShieldAlert size={22} aria-hidden="true" />
          </span>
          <h2>Permission Denied</h2>
          <p className="muted">You do not have permission to access this module.</p>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
