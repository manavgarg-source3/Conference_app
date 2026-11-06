import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SettingsPage from './page';

const { session } = vi.hoisted(() => ({ session: { value: { permissions: new Set<string>(), activeConference: { editionCode: 'ED-A' } } } }));
vi.mock('@/components/providers/session-provider', () => ({ useSession: () => session.value }));

describe('SettingsPage', () => {
  it('shows explicit placeholders for settings without backend contracts', () => {
    session.value.permissions = new Set(['settings.manage', 'role.manage', 'audit.read']);
    render(<SettingsPage />);
    for (const title of ['General conference settings', 'Organization profile and branding', 'User management', 'Roles and permissions', 'Navigation and module access', 'Notification preferences', 'Security and sessions', 'Integrations', 'Audit logs']) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    }
    expect(screen.getAllByText('Not available in the current backend contract.')).toHaveLength(9);
    expect(screen.getByText(/No administrative HTTP contract is currently exposed/)).toBeInTheDocument();
  });

  it('does not expose settings to a membership without settings, role or audit permission', () => {
    session.value.permissions = new Set();
    render(<SettingsPage />);
    expect(screen.getByText('You do not have access to settings.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Roles and permissions' })).not.toBeInTheDocument();
  });
});
