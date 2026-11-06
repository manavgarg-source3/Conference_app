# Volunteer & Operations Management (Step 8.13)

## 1. Architecture and Scope

The Volunteer & Operations Management module manages conference volunteers, teams/departments, duties, shifts, assignments, conflict detection, shift attendance, and operational coordination across multiple conferences and organizations within the Conference Management Platform.

### Key Architectural Principles
1. **Identity & Membership Reuse**: Volunteers are not separate user accounts or distinct authentication identities. They are built upon the existing `ConferenceMembership` associated with a `User`. An active conference member can be onboarded into the volunteer operations pool via a `VolunteerProfile`.
2. **Multi-Tenant Isolation**: All volunteer entities carry `conferenceEditionId` and enforce composite foreign keys referencing `(id, conferenceEditionId)` on related entities (venues, rooms, memberships, duties, shifts). Cross-conference assignments, queries, and mutations are rejected at both database and service levels.
3. **Safe Concurrency & Consistency**: All assignment operations, capacity validations, and conflict checks execute inside atomic PostgreSQL transactions (`prisma.$transaction`).
4. **Distinction from Event Attendance**: General conference check-in and session attendance are tracked by `EventAttendance` and `SessionAttendance`. Volunteer operational duties and shift tracking are tracked separately by `VolunteerShiftAttendance`.

---

## 2. Data Models and Migrations

Migration: `20261106120000_volunteer_operations_management`

### Models Added
- **`VolunteerProfile`**: Links to `ConferenceMembership`. Stores `status` (`INVITED`, `ACTIVE`, `INACTIVE`, `SUSPENDED`), skills array, spoken languages array, preferred duty areas, availability notes, emergency contact (operational restriction), and admin notes.
- **`VolunteerTeam`**: Conference-scoped department/team (e.g., Registration, Venue & Hospitality, Technical Support, Help Desk). Includes optional `coordinatorId` referencing a `ConferenceMembership`.
- **`VolunteerTeamMember`**: Many-to-many relationship between `VolunteerProfile` and `VolunteerTeam` with role (`LEAD`, `COORDINATOR`, `MEMBER`, `SUPPORT`) and `isActive` flag.
- **`VolunteerDuty`**: Operational duty definitions with `priority` (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`), required skills array, required volunteer count, and optional links to `VolunteerTeam`, `Venue`, and `Room`.
- **`VolunteerShift`**: Scheduled time slot for a duty with `startTime`, `endTime`, `timezone`, `requiredVolunteerCount`, `locationDetails`, and `status` (`DRAFT`, `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`).
- **`VolunteerShiftAssignment`**: Assignment of a `VolunteerProfile` to a `VolunteerShift`. Carries `status` (`ASSIGNED`, `CONFIRMED`, `DECLINED`, `COMPLETED`, `CANCELLED`), `isCapacityOverride` boolean, decline reason, and timestamps. Enforces unique constraint per volunteer per shift.
- **`VolunteerShiftAttendance`**: Operational shift attendance record linked 1-to-1 with a shift assignment. Carries `status` (`PRESENT`, `LATE`, `ABSENT`, `EXCUSED`), `checkInTime`, `checkOutTime`, `isManualCorrection` flag, `correctionReason`, and `verifiedById`.

---

## 3. Conflict Detection & Capacity Enforcement

The assignment engine guarantees operational integrity through automated validation:

### Overlap Detection Formula
Two shifts overlap if and only if:
$$\text{start}_1 < \text{end}_2 \land \text{end}_1 > \text{start}_2$$

- **Active Overlap Rejection**: If a volunteer is assigned to an existing active assignment (`ASSIGNED` or `CONFIRMED`) on a shift whose time range overlaps with the new shift, the system rejects the assignment with `409 SHIFT_CONFLICT_OVERLAP`.
- **Adjacent Shifts Permitted**: If Shift A ends at 13:00 and Shift B begins at 13:00 ($\text{start}_B = \text{end}_A$), they do not overlap ($13:00 < 13:00$ is false). Adjacent shifts are allowed without false positives.
- **Cancelled/Declined Exemption**: Cancelled or declined assignments do not trigger conflict blocks.

### Capacity Enforcement & Override
- Each `VolunteerShift` defines a `requiredVolunteerCount`.
- When active assignments reach or exceed capacity, further assignments are blocked with `409 SHIFT_CAPACITY_EXCEEDED`.
- Authorized administrators with `volunteer.assignment.manage` may supply `overrideCapacity: true`, allowing planned overstaffing while logging `isCapacityOverride = true` for operational auditability.

---

## 4. Volunteer Shift Attendance vs Event Attendance

| Characteristic | Event Attendance (`EventAttendance`) | Volunteer Shift Attendance (`VolunteerShiftAttendance`) |
| --- | --- | --- |
| **Purpose** | Participant entrance & credential verification | Operational shift verification & duty fulfillment |
| **Scope** | Conference day or plenary badge scan | Specific duty shift time window |
| **Check-In** | Entrance scanner / participant QR code | Operational supervisor manual check-in or volunteer self-confirmation |
| **Check-Out** | Optional badge scan at exit gates | Operational supervisor shift check-out |
| **Correction** | Day-level attendance status override | Supervisor audit correction with mandatory reason string |

---

## 5. Self-Service Portal

Volunteers can access their operational responsibilities without requiring administrator dashboard privileges:
- View assigned teams and leadership roles.
- View upcoming and historical shift roster with duty requirements, start/end times in conference timezone, and specific location instructions.
- Confirm (`CONFIRMED`) or Decline (`DECLINED`) assignments. Declining requires an operational reason.
- View live attendance check-in status.

---

## 6. RBAC Permissions Matrix

| Permission | Description | Assigned Default Roles |
| --- | --- | --- |
| `volunteer.read` | View volunteer profiles, directory, teams, and duties | OWNER, ADMIN, VOLUNTEER_COORDINATOR |
| `volunteer.manage` | Onboard and manage volunteer profiles and status | OWNER, ADMIN, VOLUNTEER_COORDINATOR |
| `volunteer.team.manage` | Create teams and manage department rosters | OWNER, ADMIN, VOLUNTEER_COORDINATOR |
| `volunteer.duty.manage` | Define duties and staffing requirements | OWNER, ADMIN, VOLUNTEER_COORDINATOR |
| `volunteer.shift.manage` | Schedule and update operational shifts | OWNER, ADMIN, VOLUNTEER_COORDINATOR |
| `volunteer.assignment.manage` | Assign/cancel volunteers and override capacity | OWNER, ADMIN, VOLUNTEER_COORDINATOR |
| `volunteer.schedule.read` | View personal volunteer schedule & team assignments | VOLUNTEER, VOLUNTEER_COORDINATOR |
| `volunteer.assignment.respond` | Confirm or decline assigned shifts | VOLUNTEER, VOLUNTEER_COORDINATOR |
| `volunteer.attendance.manage` | Check in/out volunteers and correct attendance records | OWNER, ADMIN, VOLUNTEER_COORDINATOR |
| `volunteer.report.read` | View volunteer operational analytics and export rosters | OWNER, ADMIN, VOLUNTEER_COORDINATOR |

---

## 7. HTTP REST API Contracts

All endpoints follow the `/api/v1` contract, return structured responses `{ success: true, data: ... }` or `{ success: false, error: ... }`, and require Bearer access tokens.

### Self-Service Endpoints
- `GET /api/v1/conferences/:editionId/me/volunteer` — Get authenticated user's volunteer profile, teams, and shift roster.
- `POST /api/v1/conferences/:editionId/me/volunteer/assignments/:assignmentId/respond` — Accept (`CONFIRMED`) or decline (`DECLINED`) an assignment with reason.

### Admin & Operations Endpoints
- `GET /api/v1/admin/conferences/:editionId/volunteers/dashboard` — Operational metrics (total, active, unfilled, attendance stats).
- `GET /api/v1/admin/conferences/:editionId/volunteers/directory` — Paginated directory with search (`q`), status filters, and active shift counts.
- `GET /api/v1/admin/conferences/:editionId/volunteers/eligible-members` — List conference members eligible for volunteer onboarding.
- `POST /api/v1/admin/conferences/:editionId/volunteers/profiles` — Onboard a member as a volunteer with skills, languages, emergency contact.
- `GET /api/v1/admin/conferences/:editionId/volunteers/profiles/:volunteerId` — Detailed volunteer profile with audit info.
- `PATCH /api/v1/admin/conferences/:editionId/volunteers/profiles/:volunteerId` — Update volunteer status or details.
- `GET /api/v1/admin/conferences/:editionId/volunteers/teams` — List teams and department rosters.
- `POST /api/v1/admin/conferences/:editionId/volunteers/teams` — Create an operational team.
- `PATCH /api/v1/admin/conferences/:editionId/volunteers/teams/:teamId` — Update team details or active state.
- `POST /api/v1/admin/conferences/:editionId/volunteers/teams/:teamId/members` — Add volunteer to team.
- `DELETE /api/v1/admin/conferences/:editionId/volunteers/teams/:teamId/members/:volunteerProfileId` — Remove volunteer from team.
- `GET /api/v1/admin/conferences/:editionId/volunteers/duties` — List duty templates.
- `POST /api/v1/admin/conferences/:editionId/volunteers/duties` — Create a duty template.
- `PATCH /api/v1/admin/conferences/:editionId/volunteers/duties/:dutyId` — Update duty requirements.
- `GET /api/v1/admin/conferences/:editionId/volunteers/shifts` — List scheduled shifts with assignments and attendance.
- `POST /api/v1/admin/conferences/:editionId/volunteers/shifts` — Schedule a new shift.
- `PATCH /api/v1/admin/conferences/:editionId/volunteers/shifts/:shiftId` — Update shift time, location, or status.
- `POST /api/v1/admin/conferences/:editionId/volunteers/shifts/:shiftId/assignments` — Assign volunteer to shift (with optional `overrideCapacity`).
- `DELETE /api/v1/admin/conferences/:editionId/volunteers/shifts/:shiftId/assignments/:assignmentId` — Cancel shift assignment.
- `GET /api/v1/admin/conferences/:editionId/volunteers/attendance` — Shift attendance audit records.
- `POST /api/v1/admin/conferences/:editionId/volunteers/attendance/check-in` — Check in volunteer to assigned shift.
- `POST /api/v1/admin/conferences/:editionId/volunteers/attendance/check-out` — Check out volunteer from shift.
- `PATCH /api/v1/admin/conferences/:editionId/volunteers/attendance/:attendanceId/correct` — Audited manual correction of attendance with reason.
- `GET /api/v1/admin/conferences/:editionId/volunteers/reports` — Operational report and CSV export stream.

---

## 8. Admin Web UI Integration

The Admin Web provides a dedicated Operations & Volunteers Hub (`/dashboard/volunteers`):
- **Overview Metrics**: Total volunteers, active count, unfilled shifts, confirmed assignments, and shift attendance totals.
- **Tabs**:
  1. **Volunteers Directory**: Searchable, filterable list with skills tags, team chips, and profile navigation.
  2. **Teams & Departments**: Department cards, coordinator info, and member assignment modals.
  3. **Duties**: Duty template definitions, priority indicators, and staffing targets.
  4. **Shifts & Roster**: Shift cards with time, venue/room, allocated volunteers, assign modal with conflict/capacity indicators.
  5. **Shift Attendance**: Live shift check-in/out console and audited attendance correction dialogs.
  6. **My Volunteer Schedule**: Self-service roster view for volunteers with direct Confirm/Decline actions.
- **Volunteer Detail View (`/dashboard/volunteers/[volunteerId]`)**: Complete volunteer operational profile, emergency contact protection, team history, and status management.

---

## 9. Verification & Test Suite

### Backend Integration Tests (`volunteers.test.ts`)
- Profile lifecycle (`INVITED` -> `ACTIVE` -> `SUSPENDED`).
- Team creation and member assignment.
- Duty templates and shift scheduling.
- **Overlap conflict detection**: Blocks overlapping shift assignment with `409 SHIFT_CONFLICT_OVERLAP`.
- **Adjacent shifts**: Allows contiguous shifts ($10:00-12:00$ and $12:00-14:00$) without false positives.
- **Capacity enforcement & override**: Blocks assignment exceeding staffing limit unless `overrideCapacity: true` is passed.
- **Self-service**: Allows volunteers to fetch own schedule and confirm/decline with reason.
- **Shift attendance**: Check-in, check-out, and audited manual correction with reason.
- **Tenant isolation**: Cross-conference queries and mutations rejected with `403 FORBIDDEN` or `404 NOT_FOUND`.

### Admin Web Vitest Suite
- `volunteer-api.test.ts`: Typed client unit tests for all REST calls.
- `volunteer-table.test.tsx`: Directory table rendering, badges, and empty/loading states.
- `volunteer-self-service-view.test.tsx`: Schedule rendering, decline dialog, and submission.
- `volunteer-shift-scheduling.test.tsx`: Shift roster rendering, scheduling form submission, and assignment capacity override.
- `page.test.tsx`: Volunteers hub page tabs, metrics, role-based visibility, and self-service exclusivity.
- `[volunteerId]/page.test.tsx`: Dynamic volunteer detail view, permission guards, and status toggle.

### Full Verification Results
- Backend tests: 26 test files passed, 174 tests passed.
- Admin Web tests: 52 test files passed, 194 tests passed.
- Typecheck: 0 errors across backend and admin-web.
- Lint: 0 errors, 0 warnings.
- Build: Next.js App Router static optimization completed successfully.
- Security audit: 0 vulnerabilities found.

