# Conference Management Platform — Project Handover & Context Recovery Document
> **Document Date**: November 10, 2026  
> **Prepared For**: Development Team & AI Pair-Programming Agents  
> **Repository**: `manavgarg-source3/Conference_app` (Branch: `main`)  
> **Current Milestone**: Completed through Step 9.3 (Personal Schedule & Session Bookmarks) | Approaching Step 9.4 (Announcements & Real-Time Alerts)

---

## 1. Project Overview & Architecture

The **Conference Management Platform** is a production-grade, multi-tenant software system designed for large-scale academic and professional conclaves (initially tailored for the **IGNOU Innovation Information Conclave 2027 — IIIC 2027**).

The architecture consists of three interconnected applications:
1. **`apps/backend`**: Authoritative REST API service. Built on **Node.js**, **Express 5**, **TypeScript**, and **Prisma ORM 7** targeting **PostgreSQL 15–18**. Handles all multi-tenant isolation, dynamic RBAC authorization, transactional concurrency locks, and identity management.
2. **`apps/admin-web`**: Responsive administration web application. Built on **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS**, and **TanStack React Query v5**. Powers administrative workflows for track chairs, volunteer leads, transport dispatchers, and organizers.
3. **`apps/mobile`**: Participant companion mobile client. Built on **React Native CLI (0.88+)** and **TypeScript**, using **React Navigation v7**, **TanStack Query v5**, **Axios**, and **react-native-keychain**. Dedicated solely to attendee and speaker experiences (*Admin Mobile is explicitly out of scope*).

---

## 2. Implementation History & Module Inventory

### Multi-Tenant Foundation (Steps 1 – 6)
- **Hierarchy**: Three-tiered structural tenancy: `Organization` -> `ConferenceSeries` -> `ConferenceEdition`.
- **User & Membership Model**: Global `User` records link to specific conferences via `ConferenceMembership`.
- **Dual-Mode Authentication**:
  - `Email + Password` using OWASP Argon2id password hashing (19 MiB memory, 2 passes, 1 parallelism).
  - `Registration ID + Access Code` for direct attendee sign-in without pre-existing credentials.
- **Session & Token Negotiation**:
  - Sliding sessions: Access token (10m TTL), Refresh token (30d TTL).
  - Session family rotation with reuse detection via `UserSession` table.
  - Native client token negotiation: native clients receive tokens directly in JSON payload; browser clients receive secure `HttpOnly` cookies.

### Participant & Speaker Lifecycle (Steps 8.1 – 8.6)
- **Participant Directory**: Comprehensive attendee profiles (`ParticipantProfile`), ticket tiers, CSV bulk import with chunked processing (`ParticipantImportBatch`, `ParticipantImportRow`), and export.
- **Invitations**: Single-use cryptographically signed tokens (`Invitation`), 72h TTL, SMTP delivery tracking with Nodemailer.
- **Speaker Management**: Speaker profiles, biography, affiliation, photo URL, session speaker mapping (`SessionSpeaker`), and speaker status workflows (`INVITED`, `CONFIRMED`, `DECLINED`, `WITHDRAWN`).

### Programme, Scheduling & Venues (Steps 8.7 – 8.9)
- **Programme Schedule**: Tracks (`ProgrammeTrack`), multi-session scheduling (`Session`), speaker assignments, track chair assignments. Enforces conflict detection and transactional locking (`pg_advisory_xact_lock`) against overlapping room bookings.
- **Announcements**: Multi-channel targeting (`ALL_MEMBERS`, `PARTICIPANTS`, `SPEAKERS`, `VOLUNTEERS`, `ORGANIZERS`, `TRACK_SPECIFIC`), priority levels (`NORMAL`, `IMPORTANT`, `URGENT`), scheduled publishing, and recipient read receipts.
- **Venues & Locations**: Hierarchical physical assets (`Venue` -> `Building` -> `Room` / `Facility`) with seating capacity and accessibility flags.

### Logistics: Transport & Volunteers (Steps 8.10 – 8.13)
- **Transport Logistics**: Flight/train arrival and departure tracking, participant transport requests (`TransportRequest`), fleet vehicles (`TransportVehicle`), licensed drivers (`TransportDriver`), routes and stops (`TransportRoute`, `TransportRouteStop`), and trip manifests (`TransportTrip`, `TransportAllocation`). Concurrency-safe vehicle seat capacity locking.
- **Volunteer & Operations**: Volunteer profiles, team departments, duty definitions, shift scheduling with capacity limits (`requiredVolunteerCount`), race-condition double-booking prevention via `pg_advisory_xact_lock`, check-in/check-out shift attendance, and self-service volunteer schedules.

### Dynamic Role & Permission Management (Step 8.15)
- **Dynamic Roles**: Custom conference-specific roles (`ConferenceRole`) with activation/deactivation support and system role protections.
- **Permission Matrix**: Granular catalog (`Permission`, `RolePermission`).
- **Dynamic Overrides**: Individual `ConferenceMembership` level `GRANT` and `DENY` overrides (`MembershipPermissionOverride`).
- **Authorization Resolver**: Evaluates effective access via $E = (R \cup G) \setminus D$.
- **Safeguards**: Last-administrator protection, inactive role rejection, privilege escalation prevention.
- **Admin Console**: Users & Access management view at `/dashboard/settings/access` with member search, role replacement, permission previews, and audit trail.

### Participant Mobile Foundation (Step 9.1)
- React Native CLI foundation with TypeScript, React Navigation v7, TanStack Query v5, Axios, and Keychain.
- Zero hardcoded conference metadata: dynamic discovery of editions and participant memberships.
- Dual-mode authentication screen (Email/Password or Reg ID/Access Code).
- Screen flow: `LoginScreen` -> `ConferencesScreen` -> `ConferenceDashboardScreen`.
- Hardware Keystore/Keychain token persistence and silent 401 token refresh queue.

### Participant Mobile Offline Sync & Local Storage (Step 9.2)
- **TanStack Query Persistence**: Integrated `@tanstack/react-query-persist-client` (5.105.1) and `@tanstack/query-async-storage-persister` (5.105.1) backed by `@react-native-async-storage/async-storage`. Configured with `gcTime: 24h`, `staleTime: 5m`, and `maxAge: 24h`.
- **Selective Dehydration Filtering**: Custom `shouldDehydrateQuery` guard prevents caching query errors or sensitive data scopes (`auth-token`, `session-credential`, `scanner-token`).
- **Network Connectivity Detection**: Integrated `@react-native-community/netinfo` with TanStack's `onlineManager` to automatically detect online/offline state transitions and trigger non-intrusive revalidation.
- **Offline UI Indicator**: Reusable, accessible `OfflineBanner` component with screen-reader live announcements (`role="alert"`, `accessibilityLiveRegion="polite"`).
- **Offline Session Profile Recovery**: Cold-start launch recovery in `AuthContext` via `OFFLINE_USER_PROFILE_KEY`, allowing full app usage when launched offline. Purges on 401/403 or explicit sign-out.
- **Strict Multi-Tenant Cache Isolation**: `clearAllCache` / `clearUserCache` invoked on logout or user switch, guaranteeing zero cross-account data leakage.

### Participant Personal Schedule & Session Bookmarks (Step 9.3)
- **Backend Model & REST Endpoints**: Forward-only migration `20261110180000_participant_session_bookmarks` adding `SessionBookmark` with composite unique constraint `[sessionId, membershipId]`. Provides idempotent `GET`, `POST`, and `DELETE` endpoints under `/api/v1/conferences/:editionId/programme/bookmarks`. Server derives participant `membershipId` directly from authenticated token context.
- **Multi-Day Programme Agenda**: Interactive chronological day selector (`DaySelector`), responsive timeline session cards (`SessionCard`), dynamic track chips and session-type chips (`TrackFilterBar`), search input, and bookmarked-only filtering toggle.
- **Conference IANA Timezone Support**: Start and end timestamps are formatted via `Intl.DateTimeFormat` using the conference edition's designated IANA timezone (e.g. `Asia/Kolkata`), eliminating device local timezone offsets.
- **Client-Side Conflict Detection**: Mathematical overlap evaluation ($start_A < end_B \land start_B < end_A$) across bookmarked sessions. Non-blocking advisory warning banners and badges are displayed on cards, screens, and detail views.
- **Optimistic Bookmarking & Offline Sync Queue**: Immediate UI updates and local AsyncStorage caching. Offline mutations are queued under `CONFERENCE_APP_PENDING_BOOKMARKS_${userId}_${editionId}` with automatic self-cancellation for opposing actions and idempotent replay upon network reconnection.
- **Session Details View**: Dedicated `SessionDetailScreen` with full description, timing status badges (`Upcoming`, `Happening Now`, `Completed`), room/venue metadata, speaker directory with moderator indicators, and bookmark action toggle.

---

## 3. Current Verified Code Quality & Test Status

All three applications in the repository contain comprehensive test suites that have passed verification:

| Application | Test Framework | Test Count | Passing Verification Status |
| :--- | :--- | :--- | :--- |
| **Backend API** | Vitest + Supertest | 28 test files, 226 tests | Verified clean pass |
| **Admin Web** | Vitest + Testing Library + JSDOM | 58 test files, 230 tests | Verified clean pass |
| **Participant Mobile** | Jest + React Native | 15 test suites, 63 tests | Verified clean pass |
| **Android Debug APK** | Gradle 9.4.1 + NDK 27 | 158 MB APK | Build successful (21s) |
| **Mobile TypeScript**| `tsc --noEmit` | Clean typecheck | 0 errors |
| **Monorepo Total** | All suites combined | **101 suites / 519 tests** | **100% passing (519/519)** |

---

## 4. Pending Review Items & Known Technical Debt

1. **Pending Manual Review**: Steps 8.7 through 8.15.6 have passing automated test suites, but require manual browser/device validation in production-like environments before being declared production-ready.
2. **Volunteer Reporting Endpoint**: `/dashboard/reports` in Admin Web is implemented with source-contract limitations; volunteer shift and operational reporting currently awaits a dedicated backend summary endpoint.
3. **Admin Web Settings Sub-Sections**: In `/dashboard/settings`, the Access management console (`/dashboard/settings/access`) is fully operational. Other sub-sections (Organization, Notifications, Security, Integrations) are currently placeholder shells awaiting backend endpoints.
4. **Mobile API Default Port Discrepancy**: Resolved in Step 9.2 (`DEFAULT_PORT = 4000` in `apps/mobile/src/services/api-client.service.ts`).
5. **Git Tracking of Sensitive Files**: `apps/backend/.env` and `apps/admin-web/.env.local` were tracked and committed in commit `5fe6d97`. While `.gitignore` includes `.env`, these files remain in Git history. They must be handled with extreme care and not committed or pushed to public remotes.
6. **Node.js Engine Version Specification**: Upgraded local PC runtime to Node.js **v24.22.2 LTS** via NVM, resolving previous Vitest/undici engine compatibility warnings across all projects.

---

## 5. Database Dump & Recovery Status

### Database Dump Artifact
- **File**: `database_dump.sql` (located in repository root).
- **Size**: 301,110 bytes (~294 KB).
- **Format**: Plain-text PostgreSQL SQL script (`.sql`).
- **Compatibility**: Dumped from PostgreSQL 18.1 with `pg_dump 18.1`. Owner: `postgres`.
- **Contents**:
  - Full schema for 49 tables (48 domain tables + `_prisma_migrations`).
  - Table data via `COPY` statements for all tables.
  - Complete migration history: 20 migrations from `20261102110449_init` to `20261106161500_rbac_role_activation_support`.
  - Reference conference edition: `IGNOU Innovation Information Conclave 2027`.

### Local Database Status
- **PostgreSQL Installation**: Installed at `C:\Users\Satyam Gupta\pgsql` (PostgreSQL 17.2 portable distribution, added to User `PATH`).
- **Running Server**: Active on `127.0.0.1:5432`.
- **Databases Created**:
  - `conference_platform`: Primary development database, fully restored with 49 tables from `database_dump.sql`.
  - `conference_platform_test`: Automated testing database, synchronized with all 20 Prisma migrations.
- **Verification Status**: All 27 backend test files (213 tests) pass with zero errors. All 58 Admin Web test files (230 tests) pass with zero errors. All 10 Mobile test suites (34 tests) pass with clean TypeScript typecheck. Total: **477/477 tests passed (100%)**.

---

## 6. Immediate Next Tasks (Step 9.4: Announcements & Real-Time Alerts)

The immediate next active implementation step is **Step 9.4: Announcements & Real-Time Alerts** for the Participant Mobile app.

### Scope of Step 9.4:
1. **Conference Broadcast Feed**:
   - Filterable announcement stream showing urgent, high-priority, and regular notices.
   - Read receipt tracking and unread indicator badge.
2. **Push Notification Listener**:
   - Device token registration API client and handler.
   - Foreground and background push handling with urgent alert modal banners.
   - Local bookmark toggle with optimistic UI updates.
   - Offline bookmark persistence scoped to participant and conference.
   - "My Bookmarked Sessions" filter tab.
3. **Schedule Conflict Detection**:
   - Client-side overlap detection for concurrent bookmarked sessions with conflict warning badges.
4. **Track & Topic Filters**:
   - Dynamic track chips populated from conference tracks API.
5. **Backend Alignment**:
   - Connect with `GET /api/v1/conferences/:conferenceId/programme/sessions` and evaluate bookmark sync endpoint or local-first storage.
