# Implementation roadmap

| Step | Scope | Status |
| --- | --- | --- |
| 8.7 | Conference-scoped announcements, audience targeting, scheduled publication, recipient read tracking and Admin Web management | Implemented, pending review |
| 8.8 | Conference-scoped event and session attendance, QR token validation, scanner APIs, audit history, and Admin Web attendance views | Implemented, pending review |
| 8.9 | Conference-scoped venue, building, room, facility management, hierarchy API, RBAC, and Admin Web location directory | Implemented, pending review |
| 8.10 | Conference-scoped participant transport requests, routes/stops, fleet and driver data, trip dispatch, allocation, manifests, operations and Admin Web management | Implemented, pending review |
| 8.13 | Volunteer & Operations Management: profiles, teams/departments, duties, shifts, conflict detection, capacity enforcement, shift attendance, self-service roster and Admin Web management | Implemented, pending review |
| 8.15 | Dynamic Role & Permission Management: role assignments, individual GRANT/DENY overrides, privilege escalation guards, self-modification guards, effective permission calculation E=(R∪G)\D, audit history and Admin Web access console | Implemented, pending review |
| 8.15.1 | RBAC Schema & Model Hardening: `ConferenceRole.isActive`, composite indexing, assignment guards and authorization resolution filtering | Implemented, verified |
| 8.15.2 | Dynamic Role Management APIs: list with counts/pagination, create, update, deactivate/reactivate status, safe deletion and audit logging | Implemented, pending review |
| 8.15.3 | Dynamic Role Permission Configuration APIs: list permissions catalog, inspect role permissions, replace role permissions with system role protection and audit logging | Implemented, pending review |
| 8.15.4 | Member Role Assignment & Effective Access Management: member access directory with sorting/filters, member access detail, dynamic role assignment with replacement semantics, inactive role rejection, privilege escalation and last administrator guards, advisory transaction locking and audit logging | Implemented, pending review |
| 8.15.6 | Admin Web Member Access Management UI: member directory with search/filters, member detail view, dynamic role assignment and revocation with confirmation, effective permission preview, audit history inspection, and permission-based UI authorization | Implemented, pending review |
| 9.1 | Participant Mobile App Project Discovery & React Native Foundation: React Native CLI (TypeScript, React Navigation v7, TanStack Query v5, Axios, Keychain), dynamic multi-conference discovery, dual-mode auth (Email & Reg ID), conferences list, conference dashboard, and session management | Implemented, verified |

## Platform-wide Admin Web capabilities

| Capability | Scope | Status |
| --- | --- | --- |
| Global workspace shell | Persistent responsive sidebar, Conference Administration branding, active edition, route-aware state and navigation filtered by backend permission codes | Implemented |
| Reports landing | Permission-scoped report categories, existing authorized source APIs, date filters where those APIs support them, paginated tables and current-page CSV export | Implemented with source-contract limitations; volunteer reporting awaits a backend endpoint |
| Settings landing | Structured conference, organization, users/RBAC, module access, notifications, security, integrations and audit sections | Index implemented; management sections remain placeholders until backend contracts exist |

Role and permission administration uses the conference membership, role/permission catalog and authorization service. Dedicated administrative HTTP routes under `/api/v1/admin/conferences/:conferenceEditionId/access/...` and the Admin Web Users & Access console (`/dashboard/settings/access`) are now implemented for Step 8.15.

Steps 8.7–8.15 are not marked production-ready. Review and manual browser verification remain required.
