# Permission catalogue and role matrix

`Permission` is the global catalogue of stable permission codes. Roles, role assignments, and role-permission mappings remain scoped to one `ConferenceEdition`. Permission records alone grant nothing; an active user must hold an active membership in that edition and receive the permission through one or more current `MembershipRole` links.

## Initial role matrix

| Permission group | Administrator | Volunteer | Participant |
| --- | --- | --- | --- |
| Conference | `conference.read`, `conference.update` | `conference.read` | `conference.read` |
| Participants | `participant.read`, `participant.create`, `participant.update`, `participant.suspend`, `membership.manage` | — | — |
| Invitations | `invitation.create`, `invitation.revoke` | — | — |
| Speakers | `speaker.read`, `speaker.manage` | — | `speaker.read` |
| Agenda | `agenda.read`, `agenda.manage` | — | `agenda.read`, `schedule.personal.manage` |
| Announcements | `announcement.read`, `announcement.manage` | `announcement.read` | `announcement.read` |
| Attendance | `attendance.event.read`, `attendance.event.checkin`, `attendance.event.checkout`, `attendance.session.read`, `attendance.session.mark`, `attendance.correct`, `attendance.report.read`, `attendance.scan` | `attendance.event.read`, `attendance.event.checkin`, `attendance.event.checkout`, `attendance.session.read`, `attendance.session.mark`, `attendance.report.read`, `attendance.scan` | — |
| Transport | `transport.read`, `transport.manage` | `transport.read` | `transport.read` |
| Volunteers | `volunteer.manage` | `volunteer.task.read` | — |
| Roles and audit | `role.read`, `role.manage`, `audit.read` | — | — |
| Reports and settings | `report.read`, `settings.manage` | — | — |
| Own profile | — | — | `profile.read`, `profile.update` |

The administrator participant directory and detail endpoints use the existing `participant.read` permission, which is granted to the Administrator role. The catalogued `participant.directory.read` and `directory.read` permissions remain ungranted and are not required by these endpoints. Volunteers and participants receive no administrative permission. The seed retains `conference.manage` and `participant.profile.read.own` as compatibility catalogue entries; they are not granted by the new role matrix.

## Full catalogue

`conference.read`, `conference.update`, `conference.manage` (compatibility), `participant.read`, `participant.create`, `participant.update`, `participant.suspend`, `profile.read`, `profile.update`, `participant.profile.read.own` (compatibility), `membership.manage`, `invitation.create`, `invitation.revoke`, `speaker.read`, `speaker.manage`, `agenda.read`, `agenda.manage`, `schedule.personal.manage`, `announcement.read`, `announcement.manage`, `attendance.read`, `attendance.manage`, `attendance.scan`, `transport.read`, `transport.manage`, `volunteer.task.read`, `volunteer.manage`, `role.read`, `role.manage`, `audit.read`, `report.read`, `settings.manage`, `participant.directory.read`, `directory.read`.

The IIIC 2027 system-role definitions and exact grants live in `prisma/seed.ts`. Re-running the seed upserts catalogue rows and reconciles each seeded system role’s permission links, removing stale grants for those system roles. It does not change custom roles or memberships.

See [RBAC architecture](./rbac-architecture.md) and [middleware guide](./authorization-middleware.md).
