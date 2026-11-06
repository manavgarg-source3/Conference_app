'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRoundCog, Plus, Search, ShieldAlert } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useSession } from '@/components/providers/session-provider';
import { volunteerApi } from '@/features/volunteers/api/volunteer-api';
import { VolunteerOverviewCards } from '@/features/volunteers/components/volunteer-overview-cards';
import { VolunteerTable } from '@/features/volunteers/components/volunteer-table';
import { VolunteerCreateDialog } from '@/features/volunteers/components/volunteer-create-dialog';
import { VolunteerTeamManagement } from '@/features/volunteers/components/volunteer-team-management';
import { VolunteerDutyManagement } from '@/features/volunteers/components/volunteer-duty-management';
import { VolunteerShiftScheduling } from '@/features/volunteers/components/volunteer-shift-scheduling';
import { VolunteerAttendanceView } from '@/features/volunteers/components/volunteer-attendance-view';
import { VolunteerSelfServiceView } from '@/features/volunteers/components/volunteer-self-service-view';
import type { VolunteerShiftAttendanceStatus } from '@/features/volunteers/api/volunteer-types';

type Tab = 'directory' | 'teams' | 'duties' | 'shifts' | 'attendance' | 'my-schedule';

const titles: Record<Tab, string> = {
  directory: 'Volunteers Directory',
  teams: 'Teams & Departments',
  duties: 'Duties',
  shifts: 'Shifts & Roster',
  attendance: 'Shift Attendance',
  'my-schedule': 'My Volunteer Schedule',
};

export default function VolunteersPage() {
  const { activeConference, accessToken, hasPermission } = useSession();
  const qc = useQueryClient();
  const edition = activeConference?.id;
  const token = accessToken;
  const enabled = Boolean(edition && token);

  const p = {
    read: hasPermission('volunteer.read'),
    manage: hasPermission('volunteer.manage'),
    teamManage: hasPermission('volunteer.team.manage'),
    dutyManage: hasPermission('volunteer.duty.manage'),
    shiftManage: hasPermission('volunteer.shift.manage'),
    assignmentManage: hasPermission('volunteer.assignment.manage'),
    attendanceManage: hasPermission('volunteer.attendance.manage'),
    scheduleRead: hasPermission('volunteer.schedule.read'),
    taskRead: hasPermission('volunteer.task.read'),
    assignmentRespond: hasPermission('volunteer.assignment.respond'),
  };

  const isSelfServiceEligible = p.scheduleRead || p.taskRead || p.assignmentRespond || p.manage || p.read;

  const tabs = useMemo(() => {
    const list: Tab[] = [];
    if (p.read || p.manage) list.push('directory');
    if (p.read || p.teamManage || p.manage) list.push('teams');
    if (p.read || p.dutyManage || p.manage) list.push('duties');
    if (p.read || p.shiftManage || p.assignmentManage || p.manage) list.push('shifts');
    if (p.attendanceManage || p.manage) list.push('attendance');
    if (isSelfServiceEligible) list.push('my-schedule');
    return list.length ? list : (['my-schedule'] as Tab[]);
  }, [p.read, p.manage, p.teamManage, p.dutyManage, p.shiftManage, p.assignmentManage, p.attendanceManage, isSelfServiceEligible]);

  const [tab, setTab] = useState<Tab>(tabs[0] ?? 'directory');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [error, setError] = useState('');

  const current = tabs.includes(tab) ? tab : tabs[0] ?? 'directory';
  const qkey = ['volunteers', edition];

  // Queries
  const dashboard = useQuery({
    queryKey: [...qkey, 'dashboard'],
    queryFn: () => volunteerApi.dashboard(token!, edition!),
    enabled: enabled && (p.read || p.manage),
  });

  const volunteersQuery = useQuery({
    queryKey: [...qkey, 'directory', { search, status }],
    queryFn: () => volunteerApi.listVolunteers(token!, edition!, { q: search || undefined, status: status || undefined, limit: 50 }),
    enabled: enabled && (p.read || p.manage) && (current === 'directory' || current === 'teams' || current === 'shifts'),
  });

  const eligibleMembers = useQuery({
    queryKey: [...qkey, 'eligible-members'],
    queryFn: () => volunteerApi.listEligibleMembers(token!, edition!, { limit: 100 }),
    enabled: enabled && p.manage && showAssignModal,
  });

  const teamsQuery = useQuery({
    queryKey: [...qkey, 'teams'],
    queryFn: () => volunteerApi.listTeams(token!, edition!),
    enabled: enabled && (p.read || p.teamManage || p.manage),
  });

  const dutiesQuery = useQuery({
    queryKey: [...qkey, 'duties'],
    queryFn: () => volunteerApi.listDuties(token!, edition!),
    enabled: enabled && (p.read || p.dutyManage || p.manage),
  });

  const shiftsQuery = useQuery({
    queryKey: [...qkey, 'shifts'],
    queryFn: () => volunteerApi.listShifts(token!, edition!, { limit: 100 }),
    enabled: enabled && (p.read || p.shiftManage || p.assignmentManage || p.attendanceManage || p.manage),
  });

  const selfServiceQuery = useQuery({
    queryKey: [...qkey, 'self-service'],
    queryFn: () => volunteerApi.getSelfVolunteerData(token!, edition!),
    enabled: enabled && isSelfServiceEligible && current === 'my-schedule',
  });

  // Mutations
  const invalidateAll = async () => {
    setError('');
    await qc.invalidateQueries({ queryKey: qkey });
  };

  const createVolunteerMutation = useMutation({
    mutationFn: (input: Parameters<typeof volunteerApi.createVolunteerProfile>[2]) =>
      volunteerApi.createVolunteerProfile(token!, edition!, input),
    onSuccess: invalidateAll,
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to assign volunteer'),
  });

  const createTeamMutation = useMutation({
    mutationFn: (input: Parameters<typeof volunteerApi.createTeam>[2]) =>
      volunteerApi.createTeam(token!, edition!, input),
    onSuccess: invalidateAll,
  });

  const addTeamMemberMutation = useMutation({
    mutationFn: ({ teamId, volunteerProfileId, role }: { teamId: string; volunteerProfileId: string; role: 'MEMBER' | 'COORDINATOR' | 'LEAD' }) =>
      volunteerApi.addTeamMember(token!, edition!, teamId, { volunteerProfileId, role }),
    onSuccess: invalidateAll,
  });

  const createDutyMutation = useMutation({
    mutationFn: (input: Parameters<typeof volunteerApi.createDuty>[2]) =>
      volunteerApi.createDuty(token!, edition!, input),
    onSuccess: invalidateAll,
  });

  const createShiftMutation = useMutation({
    mutationFn: (input: Parameters<typeof volunteerApi.createShift>[2]) =>
      volunteerApi.createShift(token!, edition!, input),
    onSuccess: invalidateAll,
  });

  const assignVolunteerMutation = useMutation({
    mutationFn: ({ shiftId, volunteerProfileId, overrideCapacity, overrideReason }: { shiftId: string; volunteerProfileId: string; overrideCapacity: boolean; overrideReason?: string }) =>
      volunteerApi.assignVolunteer(token!, edition!, shiftId, {
        volunteerProfileId,
        overrideCapacity,
        ...(overrideCapacity ? { overrideReason: overrideReason || 'Administrative capacity override' } : {}),
      }),
    onSuccess: invalidateAll,
  });

  const cancelAssignmentMutation = useMutation({
    mutationFn: ({ shiftId, assignmentId }: { shiftId: string; assignmentId: string }) =>
      volunteerApi.cancelAssignment(token!, edition!, shiftId, assignmentId),
    onSuccess: invalidateAll,
  });

  const checkInMutation = useMutation({
    mutationFn: ({ shiftId, assignmentId }: { shiftId: string; assignmentId: string }) =>
      volunteerApi.checkInVolunteer(token!, edition!, shiftId, assignmentId),
    onSuccess: invalidateAll,
  });

  const checkOutMutation = useMutation({
    mutationFn: ({ shiftId, assignmentId }: { shiftId: string; assignmentId: string }) =>
      volunteerApi.checkOutVolunteer(token!, edition!, shiftId, assignmentId),
    onSuccess: invalidateAll,
  });

  const correctAttendanceMutation = useMutation({
    mutationFn: ({ attendanceId, status, reason }: { attendanceId: string; status: VolunteerShiftAttendanceStatus; reason: string }) =>
      volunteerApi.correctAttendance(token!, edition!, attendanceId, { status, correctionReason: reason }),
    onSuccess: invalidateAll,
  });

  const respondMutation = useMutation({
    mutationFn: ({ assignmentId, status, reason }: { assignmentId: string; status: 'CONFIRMED' | 'DECLINED'; reason?: string }) =>
      volunteerApi.respondToAssignment(token!, edition!, assignmentId, { status, reason }),
    onSuccess: invalidateAll,
  });

  if (!activeConference) {
    return (
      <div className="page-stack">
        <header><h1>Volunteer & Operations Management</h1></header>
        <Card className="empty-module">
          <UserRoundCog size={32} />
          <h2>Select a conference edition</h2>
          <p>Choose an active edition to manage volunteers and operations.</p>
        </Card>
      </div>
    );
  }

  const hasAnyAccess = Object.values(p).some(Boolean);
  if (!hasAnyAccess) {
    return (
      <div className="page-stack">
        <header><h1>Volunteer & Operations Management</h1></header>
        <Card className="empty-module">
          <ShieldAlert size={32} />
          <h2>Permission denied</h2>
          <p>You do not have permission to view or manage conference volunteers.</p>
        </Card>
      </div>
    );
  }

  const tz = activeConference.timezone || 'UTC';
  const volunteersList = volunteersQuery.data?.items ?? [];
  const teamsList = teamsQuery.data?.items ?? [];
  const dutiesList = dutiesQuery.data?.items ?? [];
  const shiftsList = shiftsQuery.data?.items ?? [];

  return (
    <div className="page-stack" data-testid="volunteers-page">
      <header className="transport-header">
        <div>
          <p className="eyebrow">WORKSPACE | {activeConference.editionCode}</p>
          <h1>Volunteer & Operations Management</h1>
          <p className="muted">
            Coordinate volunteers, duties, shifts, team allocations, and attendance for <strong>{activeConference.name}</strong>.
          </p>
        </div>
        {p.manage && current === 'directory' && (
          <button className="button button--primary" onClick={() => setShowAssignModal(true)}>
            <Plus size={16} /> Assign Volunteer
          </button>
        )}
      </header>

      {/* Metrics Cards */}
      {(p.read || p.manage) && (
        <VolunteerOverviewCards metrics={dashboard.data} loading={dashboard.isLoading} />
      )}

      {/* Section Tabs */}
      <Card className="transport-tabs-card">
        <nav className="transport-tabs" aria-label="Volunteer sections">
          {tabs.map((t) => (
            <button
              key={t}
              className={`transport-tab${t === current ? ' transport-tab--active' : ''}`}
              aria-current={t === current ? 'page' : undefined}
              onClick={() => {
                setTab(t);
                setError('');
              }}
            >
              {titles[t]}
            </button>
          ))}
        </nav>
      </Card>

      {error && <Card role="alert" className="transport-alert">{error}</Card>}

      {/* TAB CONTENT */}

      {current === 'directory' && (
        <>
          <Card className="transport-filter">
            <Search size={16} />
            <label className="sr-only" htmlFor="volunteer-search">Search volunteers</label>
            <input
              id="volunteer-search"
              placeholder="Search by name, email, or skill..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INVITED">Invited</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </Card>

          <Card className="transport-table-card">
            <VolunteerTable volunteers={volunteersList} loading={volunteersQuery.isLoading} />
          </Card>
        </>
      )}

      {current === 'teams' && (
        <VolunteerTeamManagement
          teams={teamsList}
          volunteers={volunteersList}
          loading={teamsQuery.isLoading}
          canManage={p.teamManage || p.manage}
          onCreateTeam={async (d) => { await createTeamMutation.mutateAsync(d); }}
          onAddMember={async (tId, vId, role) => { await addTeamMemberMutation.mutateAsync({ teamId: tId, volunteerProfileId: vId, role }); }}
        />
      )}

      {current === 'duties' && (
        <VolunteerDutyManagement
          duties={dutiesList}
          teams={teamsList}
          loading={dutiesQuery.isLoading}
          canManage={p.dutyManage || p.manage}
          onCreateDuty={async (d) => { await createDutyMutation.mutateAsync(d); }}
        />
      )}

      {current === 'shifts' && (
        <VolunteerShiftScheduling
          shifts={shiftsList}
          duties={dutiesList}
          volunteers={volunteersList}
          timezone={tz}
          loading={shiftsQuery.isLoading}
          canManage={p.shiftManage || p.assignmentManage || p.manage}
          onCreateShift={async (d) => { await createShiftMutation.mutateAsync(d); }}
          onAssignVolunteer={async (sId, vId, override) => { await assignVolunteerMutation.mutateAsync({ shiftId: sId, volunteerProfileId: vId, overrideCapacity: override }); }}
          onCancelAssignment={async (sId, aId) => { await cancelAssignmentMutation.mutateAsync({ shiftId: sId, assignmentId: aId }); }}
        />
      )}

      {current === 'attendance' && (
        <VolunteerAttendanceView
          shifts={shiftsList}
          timezone={tz}
          loading={shiftsQuery.isLoading}
          canManage={p.attendanceManage || p.manage}
          onCheckIn={async (sId, aId) => { await checkInMutation.mutateAsync({ shiftId: sId, assignmentId: aId }); }}
          onCheckOut={async (sId, aId) => { await checkOutMutation.mutateAsync({ shiftId: sId, assignmentId: aId }); }}
          onCorrectAttendance={async (attId, st, reason) => { await correctAttendanceMutation.mutateAsync({ attendanceId: attId, status: st, reason }); }}
        />
      )}

      {current === 'my-schedule' && (
        <VolunteerSelfServiceView
          data={selfServiceQuery.data ?? { isVolunteer: false, profile: null, teams: [], assignments: [] }}
          timezone={tz}
          loading={selfServiceQuery.isLoading}
          onRespond={async (aId, st, reason) => { await respondMutation.mutateAsync({ assignmentId: aId, status: st, reason }); }}
        />
      )}

      {/* Assign Volunteer Modal */}
      {showAssignModal && (
        <VolunteerCreateDialog
          eligibleMembers={eligibleMembers.data?.items ?? []}
          isOpen={showAssignModal}
          onClose={() => setShowAssignModal(false)}
          onSubmit={async (d) => { await createVolunteerMutation.mutateAsync(d); }}
        />
      )}
    </div>
  );
}

