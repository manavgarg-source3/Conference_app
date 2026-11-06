'use client';

import Link from 'next/link';
import { useSession } from '@/components/providers/session-provider';
import { Card } from '@/components/ui/card';
import { ShieldCheck, ArrowRight } from 'lucide-react';

const sections = [
  { title: 'General conference settings', description: 'Conference profile, local timezone, dates and edition details.', permission: 'settings.manage' },
  { title: 'Organization profile and branding', description: 'Organization identity, logo and brand assets.', permission: 'settings.manage' },
  { title: 'User management', description: 'Review users and conference memberships.', permission: 'role.manage' },
  { title: 'Roles and permissions', description: 'The backend has authorization services for role assignment and permission changes. No administrative HTTP contract is currently exposed for this workspace.', permission: 'role.manage' },
  { title: 'Navigation and module access', description: 'Navigation is derived from the active membership permission codes. Module actions remain enforced by backend endpoints.', permission: 'role.manage' },
  { title: 'Notification preferences', description: 'Conference notification delivery preferences.', permission: 'settings.manage' },
  { title: 'Security and sessions', description: 'Active session and security policy controls.', permission: 'settings.manage' },
  { title: 'Integrations', description: 'External service connections and credentials.', permission: 'settings.manage' },
  { title: 'Audit logs', description: 'Scoped administrative activity history.', permission: 'audit.read' },
];

export default function SettingsPage() {
  const { permissions, activeConference } = useSession();
  const allowed = sections.filter((section) => permissions.has(section.permission));
  const canAccessRbac = permissions.has('role.manage') || permissions.has('role.read');

  if (!permissions.has('settings.manage') && !permissions.has('role.manage') && !permissions.has('audit.read')) {
    return (
      <div className="page-stack">
        <h1>Settings</h1>
        <Card className="content-card">You do not have access to settings.</Card>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <header className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE · {activeConference?.editionCode ?? 'NO EDITION'}</p>
          <h1>Settings</h1>
          <p className="muted">Conference and organization administration.</p>
        </div>
      </header>

      {canAccessRbac && (
        <div className="mb-6 p-5 bg-gradient-to-r from-indigo-900 to-indigo-800 text-white rounded-2xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white/10 rounded-xl">
              <ShieldCheck className="w-6 h-6 text-indigo-200" />
            </div>
            <div>
              <div className="text-base font-bold text-white">Dynamic Role & Permission Management</div>
              <p className="text-xs text-indigo-200 mt-0.5">
                Manage user role assignments, effective permission matrix, and individual GRANT/DENY overrides.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard/settings/access"
            className="inline-flex items-center gap-2 px-4 py-2 bg-white text-indigo-950 font-semibold text-xs rounded-xl hover:bg-indigo-50 transition-colors shadow-sm self-start sm:self-auto"
          >
            <span>Manage Access & Overrides</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <div className="settings-grid">
        {allowed.map((section) => (
          <Card className="settings-card" key={section.title}>
            <div className="settings-card__heading">
              <h2>{section.title}</h2>
              <span className="settings-status">Not connected</span>
            </div>
            <p className="muted">{section.description}</p>
            <p className="settings-placeholder">Not available in the current backend contract.</p>
          </Card>
        ))}
      </div>
      {!allowed.length && <Card className="content-card">No settings areas are assigned to this membership.</Card>}
    </div>
  );
}
