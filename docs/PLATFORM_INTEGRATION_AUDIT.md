# Platform Integration Audit

**Audit date:** 2026-11-23  
**Checkout:** `C:\Users\Central library\Desktop\conferenceApp\conference-platform` (`main`)  
**Requested path:** `D:\Conference_app` was not present in this environment.  
**Scope:** Admin Web → Backend API → PostgreSQL → Participant Mobile, with emphasis on publishing programme sessions and participant visibility.

## Executive summary

The main programme flow is wired end to end: Admin Web writes programme data through the backend, the backend scopes it to the authenticated conference edition, and the mobile client fetches the participant schedule from the same backend programme service. Automated tests cover the admin publishing lifecycle and participant schedule access, though they are separate tests rather than a single browser-to-device scenario.

This audit fixed three integration defects: cancelled sessions were hidden from participants, the notification router authenticated unmatched `/api/v1` paths, and the Mobile notification client expected response envelopes/field names the backend does not return. Cancellations now appear while drafts remain hidden; the notification client now maps backend device, inbox, read-state and `updatedCount` fields to the mobile model and sends edition scope in the read-all request body.

This checkout is **not production ready**. Admin Web has no survey authoring/management screens, and live Firebase push delivery is not configured or verified even though the Android and backend FCM code is wired. Admin and Mobile lint now pass; Mobile still reports 46 warnings. The Admin build passed on retry after Next.js’s vulnerability-gate warning.

## Integration matrix

| Module | Admin Web | Backend / DB | Participant Mobile | Evidence / status |
|---|---|---|---|---|
| Authentication, sessions and edition switching | Login, protected routes, membership/edition selection | Auth, session and membership-scoped authorization | Login, conference list and switching | **PARTIAL** — existing tests cover auth/session and conference screens; no single account-switch scenario traverses every feature cache. |
| Participants, roles and access | Participant directory and access/role management | Participants, invitations, authorization/RBAC | Participant identity/profile | **PARTIAL** — modules and tests exist; broad cross-endpoint privacy and edition-isolation scenarios need fuller coverage. |
| Programme / schedule | Session create/edit, speaker assignment, lifecycle and schedule views | Edition-scoped sessions, tracks, rooms, status transitions and participant schedule endpoint | Schedule, session detail and bookmarks | **PASS with fix** — admin lifecycle and participant schedule integration tests exist. Drafts are hidden from participants; cancellation notices are now visible. No shared UI cache invalidation exists across separate apps; mobile relies on query freshness/refetch. |
| Announcements | Announcement authoring and lifecycle | Announcement APIs, recipient/read persistence and scheduling | Announcement feed and details | **PASS for core flow** — backend integration and mobile screen/API tests exist. End-to-end device push remains subject to the FCM gap below. |
| Attendance | Admin attendance operations | Attendance endpoints and persistence | Participant attendance / QR | **PARTIAL** — tests cover backend attendance; no full event check-in from an Admin-created record through device validation was run in this audit. |
| Locations / venues | Venue management | Locations, rooms and edition-scoped relations | Venue and room browsing | **PASS for core read flow** — mobile venue screen tests and backend locations integration tests exist. |
| Transport | Transport operations | Transport request, route, allocation and trip APIs | Participant transport requests/status | **PARTIAL** — backend transport integration tests and admin/mobile screens exist; device notification delivery is not end-to-end. |
| Volunteers | Volunteer and shift administration | Volunteer profiles, teams, shifts and assignments | No dedicated mobile volunteer feature found | **PARTIAL** — backend integration and Admin Web UI exist; participant mobile self-service workflow is absent. |
| Surveys | No survey authoring feature or navigation found | Survey, question, response and answer services/models | Survey list/detail and offline queue | **PARTIAL / ADMIN GAP** — participant implementation exists; administrators cannot author/manage surveys in this Admin Web app. |
| Profile and preferences | No full profile preference editor found in Admin Web | Membership-scoped profile/preferences APIs and photo handling | Profile, edit, privacy and notification preferences | **PARTIAL** — backend/mobile tests exist; admin review/edit workflow is limited. |
| Helpdesk | Ticket list/detail and reply workflows | Ticket, message, attachment and status APIs | Ticket create/list/detail | **PARTIAL** — backend/mobile/admin tests exist; no full file-upload-to-admin-review end-to-end scenario was run. |
| Push notifications (FCM) | No push campaign UI found | Firebase Admin, token APIs, notification records and outbox | Firebase Messaging SDK, Android config/plugin, runtime permissions, token registration/rotation and logout cleanup | **PARTIAL** — client/server code is wired and Firebase Android config matches `applicationId`. Announcement and support-reply triggers exist; programme-change, session-reminder and transport notification methods have no callers. Live delivery is **NOT VERIFIED** because no Firebase service-account credentials are configured here. |
| Certificates / documents | No dedicated feature found | No matching module/API located in the audited module inventory | No dedicated feature found | **NOT IMPLEMENTED / NOT TESTED**. |

## Programme integration trace

1. Admin Web programme hooks call the backend programme API for session and schedule mutations and invalidate edition-keyed Admin Web query caches.
2. Backend mounts programme routes under `/api/v1/admin` and `/api/v1`; authorization context derives the conference edition from the authenticated membership and checks the requested edition.
3. Admin session lifecycle validates timing, room/speaker requirements before publish; direct creation as `PUBLISHED` is rejected in favor of the status transition workflow.
4. Participant Mobile calls `GET /api/v1/conferences/:conferenceEditionId/programme/schedule`; the service filters by the authorized edition and agenda permissions.
5. Participant schedule query keys include edition ID, but there is no cross-process invalidation from Admin Web. The mobile schedule data has a five-minute stale window; newly published changes appear after refetch, not instantly.
6. Existing `admin-programme.test.ts` exercises admin schedule/lifecycle operations. `participant-bookmarks.test.ts` exercises the participant schedule endpoint and draft exclusion. These tests validate both sides but do not execute the full Admin API create→publish then participant GET in one scenario.

### Fixed during this audit

The participant schedule query previously returned only `PUBLISHED` sessions for agenda-only users (and default schedule reads excluded `CANCELLED`). That caused cancellations to disappear without explanation. It now returns `PUBLISHED` and `CANCELLED` to agenda readers, while continuing to hide drafts. An integration assertion verifies a cancelled item is returned with `status: CANCELLED`. Mobile displays a cancellation badge and disables the bookmark control for that session.

## Database and migration status

- Prisma schema validation: **PASS** (`npx prisma validate`).
- Development database: **PASS**, `conference_platform` is up to date with all 25 repository migrations (`npm run db:status`).
- Test database: **PASS**, the test setup confirmed `conference_platform_test` exists and all 25 migrations are applied. No production database was accessed; no reset was run.
- Programme data is conference-edition scoped in Prisma and query filters. Existing uniqueness/index constraints cover edition/status/date lookups and session IDs; schedule write code also serializes schedule-affecting writes with a transaction advisory lock.
- Four newer migration directories exist for surveys, profile preferences, Helpdesk and push notifications. Their presence and the current local migration status do not prove those migrations have been applied to another developer’s or production database.

## Security and isolation observations

- Programme routes require authentication and permission middleware. The service uses the resolved authorization context’s `conferenceEditionId` in its query; client-supplied edition IDs are checked through authorization middleware.
- The participant schedule does not return `DRAFT` records. Cross-edition authorization is covered in Admin programme tests; participant bookmark tests cover rejecting cross-edition session operations. A full cross-edition matrix across all newer feature endpoints was not run here.
- Profile, survey and Helpdesk backend integration suites exist, but this review did not independently enumerate every privacy-sensitive field and alternate read route. Do not treat this matrix as a substitute for the dedicated privacy/security audits.
- FCM routes derive the user identity from authentication. Mobile requests permission, registers the token for an authenticated user, listens for token rotations and attempts cleanup on logout. Provider delivery and receipt handling were not verified because backend service-account credentials are absent here.
- Notification outbox preferences are checked by category, but event wiring is incomplete: announcement publish and Helpdesk reply trigger notifications; programme updates, scheduled session reminders and transport changes do not currently call their notification methods.
- The Android `google-services.json` is untracked. It is client configuration, not a backend service-account credential. Keep service-account credentials in deployment secrets.

## Offline and synchronization observations

- Mobile has persisted query caches and feature-specific offline queues for bookmarks, surveys, profile and Helpdesk. Tests exist for offline bookmarks, surveys, profile and Helpdesk services.
- The mobile Jest suite passed, but tests do not establish every requested real-network race: server-accepted/client-timeout replay, edition switch with pending mutation, logout with pending mutation, and question changes before survey replay should each have explicit integration coverage.
- Schedule changes are not broadcast into the mobile cache. The current five-minute stale window means an already-open schedule can remain stale until refetch; there is no push/realtime schedule invalidation.
- Preserve pending participant answers on sync failures. The offline survey queue tests cover persistence behavior, but destructive failure/recovery scenarios against a live backend remain **NOT TESTED** in this run.

## Admin milestone gaps

Survey authoring and management is not present in the Admin Web feature/navigation inventory. It needs a separate milestone covering create/edit, question authoring and ordering, required flags and answer options, conference/session/speaker targeting, publication/close/archive, anonymity and multiple submission policy, and response analytics. Backend and participant functionality alone do not make survey management operational for administrators.

FCM needs a production verification milestone: provide backend Firebase service credentials through deployment secrets, verify project alignment, and test foreground/background delivery, invalid-token cleanup, preference opt-outs and account/logout behavior on a real device. Admin Web has no push campaign/sending UI.

## Quality verification

| Check | Result |
|---|---|
| Backend TypeScript | **PASS** (`npm run typecheck`) |
| Backend tests | **PASS** — 33 test files, 293 tests. An earlier run found the notification catch-all authentication bug and a brittle notification test fixture; both were fixed before this passing run. The command uses the dedicated `conference_platform_test` DB. |
| Admin TypeScript | **PASS** (`npm run typecheck`) |
| Admin tests | **PASS** — 61 test files, 246 tests. |
| Admin lint | **PASS** (`npm run lint`). Helpdesk callback/error/test typing issues were corrected. |
| Admin production build | **PASS with security warning** — first invocation stopped at Next.js’s vulnerability gate; retry completed successfully and displayed an upgrade recommendation. |
| Mobile TypeScript | **PASS** (`npm run typecheck`) |
| Mobile tests | **PASS** — 37 suites, 154 tests. Run with `--forceExit` because Jest reports open handles after all test suites complete. |
| Mobile lint | **PASS with warnings** — 0 errors and 46 warnings (mainly QR bitwise operations, inline styles and redundant booleans). |
| Prisma validation | **PASS** (`npx prisma validate`) |
| Android debug build | **RERUNNING** against the current Firebase-enabled Gradle configuration; prior build completed successfully in 2m 48s. Final rerun result pending. |

## Remaining production risks

1. FCM implementation is wired but live provider delivery and invalid-token cleanup are not verified; production service credentials must be configured securely.
2. Survey administration UI is missing; survey creation/configuration/results cannot be managed through Admin Web.
3. The Admin build passed after a retry but Next.js reported a security vulnerability upgrade recommendation.
4. Cross-edition isolation and offline replay tests exist for selected modules but do not yet cover every feature’s account-switch, logout and lost-response scenarios.
5. Admin→mobile schedule visibility is eventually consistent, not real time; the app uses cache staleness/refetch rather than a shared invalidation event.
6. Certificates/documents and mobile volunteer self-service are absent from the audited app inventory.

## Files modified by this audit

- `apps/backend/src/modules/programme/admin-programme.service.ts` — return cancellation notices to schedule readers while preserving draft privacy.
- `apps/backend/tests/integration/participant-bookmarks.test.ts` — verify cancelled sessions are returned and draft sessions remain hidden.
- `apps/mobile/src/features/schedule/components/SessionCard.tsx` — show the cancellation state and disable bookmarking cancelled sessions.
- `apps/backend/src/modules/notifications/notification.routes.ts` — scope authentication middleware to notification endpoints, avoiding interference with unrelated/missing API routes.
- `apps/backend/tests/integration/notifications.test.ts` — create test roles explicitly and satisfy strict TypeScript handling for a possibly empty delivery list.
- `apps/mobile/src/api/notification.api.ts` — adapt backend notification/device response shapes and correct read-all request mapping.
- `apps/mobile/src/types/notification.ts` — align mobile notification/device types with backend fields.
- `apps/mobile/__tests__/api/notification.api.test.ts` — verify read-all route/body and backend inbox response mapping.
- `apps/mobile/__tests__/features/notifications/notification.service.test.ts` — align device test data with backend response shape.
- `apps/mobile/__tests__/features/auth/AuthOffline.test.tsx` — isolate auth tests from notification network initialization.
- `apps/admin-web/src/features/helpdesk/components/TicketDetailView.tsx`, `apps/admin-web/src/features/helpdesk/hooks/use-helpdesk-admin.ts`, `apps/admin-web/src/app/(protected)/dashboard/helpdesk/[ticketId]/page.tsx`, and `apps/admin-web/src/app/(protected)/dashboard/helpdesk/[ticketId]/page.test.tsx` — tighten Helpdesk types and remove lint errors.
- Mobile lint cleanup: `apps/mobile/jest.setup.js`, `apps/mobile/__tests__/screens/TicketDetailScreen.test.tsx`, `apps/mobile/src/components/OfflineBanner.tsx`, `apps/mobile/src/features/attendance/components/DigitalBadgeCard.tsx`, `apps/mobile/src/features/notifications/notification-registration.service.ts`, `apps/mobile/src/features/notifications/notification-channels.service.ts`, `apps/mobile/src/features/profile/components/ProfileAvatar.tsx`, `apps/mobile/src/features/venue-transport/components/VenueCard.tsx`, `apps/mobile/src/screens/announcements/AnnouncementsScreen.tsx`, `apps/mobile/src/screens/auth/LoginScreen.tsx`, `apps/mobile/src/screens/conferences/ConferencesScreen.tsx`, `apps/mobile/src/screens/notifications/NotificationsScreen.tsx`, `apps/mobile/src/screens/profile/AccountSecurityScreen.tsx`, `apps/mobile/src/screens/profile/EditProfileScreen.tsx`, `apps/mobile/src/screens/profile/MyConferencesScreen.tsx`, `apps/mobile/src/screens/profile/ProfileScreen.tsx`, `apps/mobile/src/screens/schedule/ScheduleScreen.tsx`, and `apps/mobile/src/screens/schedule/SessionDetailScreen.tsx` — remove unused imports/variables and clarify test globals.
- `docs/PLATFORM_INTEGRATION_AUDIT.md` — detailed audit findings, test results and remaining milestones.

The checkout already had extensive user changes before this audit. This list identifies only changes made for this audit; it is not the full `git status` inventory.
