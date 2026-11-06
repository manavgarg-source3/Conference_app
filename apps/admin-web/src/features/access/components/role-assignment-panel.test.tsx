import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RoleAssignmentPanel } from './role-assignment-panel';
import type { AccessRole } from '../api/access-types';

const mockRoles: AccessRole[] = [
  {
    id: 'r-1',
    code: 'ATTENDEE',
    name: 'Attendee',
    description: 'Basic conference attendee role',
    isSystemRole: false,
    isActive: true,
    memberCount: 15,
    permissions: [{ id: 'p-1', code: 'participant.read', description: 'Read participants' }],
  },
  {
    id: 'r-2',
    code: 'SPEAKER',
    name: 'Speaker',
    description: 'Conference speaker role',
    isSystemRole: false,
    isActive: true,
    memberCount: 5,
    permissions: [{ id: 'p-2', code: 'session.read', description: 'Read sessions' }],
  },
  {
    id: 'r-3',
    code: 'ADMIN',
    name: 'Administrator',
    description: 'Full conference administration',
    isSystemRole: true,
    isActive: true,
    memberCount: 2,
    permissions: [{ id: 'p-3', code: 'role.manage', description: 'Manage roles' }],
  },
  {
    id: 'r-4',
    code: 'INACTIVE_ROLE',
    name: 'Legacy Volunteer',
    description: 'Deactivated volunteer role',
    isSystemRole: false,
    isActive: false,
    memberCount: 0,
    permissions: [{ id: 'p-4', code: 'volunteer.read', description: 'Read volunteers' }],
  },
];

describe('RoleAssignmentPanel', () => {
  it('renders all roles with checkboxes and descriptions', () => {
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={false}
        isSaving={false}
        onSaveRoles={vi.fn()}
      />
    );

    expect(screen.getByText('Attendee')).toBeInTheDocument();
    expect(screen.getByText('Speaker')).toBeInTheDocument();
    expect(screen.getByText('Administrator')).toBeInTheDocument();
    expect(screen.getByText('System Role')).toBeInTheDocument();

    const attendeeCheckbox = screen.getByLabelText(/Attendee/i) as HTMLInputElement;
    expect(attendeeCheckbox.checked).toBe(true);

    const speakerCheckbox = screen.getByLabelText(/Speaker/i) as HTMLInputElement;
    expect(speakerCheckbox.checked).toBe(false);
  });

  it('selects new role and saves changes with reason', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={false}
        isSaving={false}
        onSaveRoles={onSave}
      />
    );

    const speakerCheckbox = screen.getByLabelText(/Speaker/i);
    fireEvent.click(speakerCheckbox);

    // Save button and reason input should now be visible
    expect(screen.getByRole('button', { name: /Save Role Changes/i })).toBeInTheDocument();
    expect(screen.getByText(/Role Change Summary/i)).toBeInTheDocument();
    expect(screen.getByText(/\+ Speaker/i)).toBeInTheDocument();

    const reasonInput = screen.getByLabelText(/Reason for Role Modification/i);
    fireEvent.change(reasonInput, { target: { value: 'Promoted to keynote speaker' } });

    fireEvent.click(screen.getByRole('button', { name: /Save Role Changes/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(['ATTENDEE', 'SPEAKER'], 'Promoted to keynote speaker');
    });
  });

  it('allows removing an assigned role and shows removal in change summary', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE', 'SPEAKER']}
        isSelf={false}
        isSaving={false}
        onSaveRoles={onSave}
      />
    );

    const speakerCheckbox = screen.getByLabelText(/Speaker/i);
    fireEvent.click(speakerCheckbox); // uncheck

    expect(screen.getByText(/- Speaker/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Save Role Changes/i }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(['ATTENDEE'], undefined);
    });
  });

  it('triggers preview callback when preview button is clicked', () => {
    const onPreview = vi.fn();
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={false}
        isSaving={false}
        onSaveRoles={vi.fn()}
        onPreviewRoles={onPreview}
      />
    );

    const speakerCheckbox = screen.getByLabelText(/Speaker/i);
    fireEvent.click(speakerCheckbox);

    const previewBtn = screen.getByRole('button', { name: /Preview Permission Impact/i });
    expect(previewBtn).toBeInTheDocument();
    fireEvent.click(previewBtn);

    expect(onPreview).toHaveBeenCalledWith(['ATTENDEE', 'SPEAKER']);
  });

  it('disables modifications and shows security notice when viewing self profile', () => {
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={true}
        isSaving={false}
        onSaveRoles={vi.fn()}
      />
    );

    expect(screen.getByText(/Self-modification of roles is disabled for security/i)).toBeInTheDocument();
    const attendeeCheckbox = screen.getByLabelText(/Attendee/i) as HTMLInputElement;
    expect(attendeeCheckbox).toBeDisabled();
  });

  it('prevents assignment of deactivated/inactive roles and marks them inactive', () => {
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={false}
        isSaving={false}
        onSaveRoles={vi.fn()}
      />
    );

    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(screen.getByText('Deactivated role cannot be assigned.')).toBeInTheDocument();

    const inactiveCheckbox = screen.getByLabelText(/Legacy Volunteer/i) as HTMLInputElement;
    expect(inactiveCheckbox).toBeDisabled();
  });

  it('disables controls and displays notice when canManage is false (read-only)', () => {
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={false}
        isSaving={false}
        canManage={false}
        onSaveRoles={vi.fn()}
      />
    );

    expect(screen.getByText(/Read-only view/i)).toBeInTheDocument();
    const attendeeCheckbox = screen.getByLabelText(/Attendee/i) as HTMLInputElement;
    expect(attendeeCheckbox).toBeDisabled();
  });

  it('handles backend error responses gracefully (privilege escalation and last administrator)', async () => {
    const onSave = vi.fn().mockRejectedValue({
      code: 'PRIVILEGE_ESCALATION_DENIED',
      message: 'Cannot assign role containing permissions you do not possess',
    });

    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={false}
        isSaving={false}
        onSaveRoles={onSave}
      />
    );

    const speakerCheckbox = screen.getByLabelText(/Speaker/i);
    fireEvent.click(speakerCheckbox);

    fireEvent.click(screen.getByRole('button', { name: /Save Role Changes/i }));

    await waitFor(() => {
      expect(screen.getByText(/Privilege Escalation Denied/i)).toBeInTheDocument();
    });
  });

  it('handles last administrator error code gracefully', async () => {
    const onSave = vi.fn().mockRejectedValue({
      code: 'LAST_ADMINISTRATOR_PROTECTION',
      message: 'Cannot remove the administrator role',
    });

    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ADMIN']}
        isSelf={false}
        isSaving={false}
        onSaveRoles={onSave}
      />
    );

    const adminCheckbox = screen.getByLabelText(/Administrator/i);
    fireEvent.click(adminCheckbox); // uncheck

    fireEvent.click(screen.getByRole('button', { name: /Save Role Changes/i }));

    await waitFor(() => {
      expect(screen.getByText(/Last Administrator Protection/i)).toBeInTheDocument();
    });
  });

  it('prevents duplicate submissions when isSaving is true', () => {
    render(
      <RoleAssignmentPanel
        allRoles={mockRoles}
        currentRoleCodes={['ATTENDEE']}
        isSelf={false}
        isSaving={true}
        onSaveRoles={vi.fn()}
      />
    );

    const attendeeCheckbox = screen.getByLabelText(/Attendee/i) as HTMLInputElement;
    expect(attendeeCheckbox).toBeDisabled();
  });
});
