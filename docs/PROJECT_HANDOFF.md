# Conference Management Platform — Project Handover & Context Recovery Document
> **Document Date**: November 23, 2026  
> **Prepared For**: Development Team & AI Pair-Programming Agents  
> **Repository**: `manavgarg-source3/Conference_app` (Branch: `main`)  
> **Current Milestone**: Completed through Step 9.10 (Participant Helpdesk & Support Management) | Next Steps in Phase 9 Mobile Experience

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

### Participant Feedback & Surveys Management (Step 9.8)
- **Database Models & Migration**: Migration `20261123110000_feedback_surveys_management` introducing `Survey`, `SurveyQuestion`, `SurveyResponse`, and `SurveyAnswer` models. Supports multi-level targets (`CONFERENCE`, `SESSION`, `SPEAKER`), 5 question types (`RATING_5`, `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `TEXT`, `BOOLEAN`), single-submission enforcement, and optional anonymous submissions.
- **Backend Service & REST Endpoints**: Endpoints `/api/v1/conferences/:id/surveys`, `/api/v1/conferences/:id/surveys/:surveyId`, `/api/v1/conferences/:id/surveys/session/:sessionId`, and `/api/v1/conferences/:id/surveys/:surveyId/responses`. Enforces conference membership scoping, required question completeness, rating value range validation (1–5), single-submission rejection (`409 ALREADY_SUBMITTED`), and idempotency via `clientSubmissionId`.
- **Participant Mobile Feedback Centre**: `SurveysScreen` providing tabbed segmentation (`Pending`, `Completed`, `All`), duration estimates, question counts, target badges, and direct navigation into `SurveyDetailScreen`.
- **Dynamic Survey Completion UI**: `QuestionRenderer` component supporting all 5 question types with validation warnings, clear required indicators, order preservation, and read-only states for previously submitted or expired surveys.
- **Session Feedback Integration**: One-tap "Provide Session Feedback" shortcut on `SessionDetailScreen` with dynamic session survey lookup.
- **Offline Resilience**: Offline response queue via `SurveyOfflineService` using AsyncStorage (`@conference_platform_offline_surveys_${conferenceEditionId}`) with automatic replay on reconnect and visual pending sync indicator.

### Participant Profile & Preferences Management (Step 9.9)
- **Database Models & Migration**: Forward migration `20261123120000_participant_profile_preferences` adding `avatarUrl String?` and `preferences Json?` to `model User`.
- **Backend Service & REST Endpoints**: Endpoints `/api/v1/me/profile` (GET, PATCH), `/api/v1/me/photo` (PUT, DELETE), `/api/v1/me/change-password` (POST), and existing `/api/v1/auth/sessions` (GET, DELETE). Strict enforcement of data ownership boundaries (participant-editable vs registration-controlled/admin-managed fields).
- **Profile Photo Validation**: Strict MIME and magic-byte inspection for base64 uploads supporting JPEG (`0xFF 0xD8 0xFF`), PNG (`0x89 0x50 0x4E 0x47`), and WebP (`RIFF....WEBP`) with 2MB payload size limits. Preset companion avatars for instant selection without upload.
- **Participant Profile Dashboard**: `ProfileScreen` with high-contrast avatar, participant identity card, dynamic profile completion progress meter, active conference membership card, and navigation shortcuts to Edit Profile, Photo, Conferences, Preferences, and Security.
- **Separated Edit Profile**: `EditProfileScreen` allowing updates to participant-editable fields (Name, Phone, Affiliation, Designation, Department, Country, City, Bio) while clearly displaying immutable/admin-managed fields (Registration ID, Membership Type, Status, Roles, Category) with informative lock badges.
- **Conference Membership Switcher**: `MyConferencesScreen` for inspecting all enrolled conference editions and seamlessly switching active context.
- **App & Notification Preferences**: `PreferencesScreen` managing theme selection (Light, Dark, System Default) persisted in AsyncStorage and backend preferences, language selection, granular notification category switches (Announcements, Schedule updates, Session reminders, Transport alerts), privacy controls (directory visibility, contact visibility, networking), and accessibility toggles (larger text, reduce motion).
- **Account Security & Session Management**: `AccountSecurityScreen` providing Argon2id password changes with current password verification, active session device inspection (`GET /api/v1/auth/sessions`), individual session revocation (`DELETE /api/v1/auth/sessions/:sessionId`), and remote sign-out across all devices.
- **Offline Resilience & Form Protection**: `ProfileOfflineService` providing AsyncStorage draft preservation (`CONFERENCE_APP_PROFILE_DRAFT_${userId}`), offline mutation queuing with auto-sync on reconnect, and complete data purging on user sign-out.

### Participant Helpdesk & Support Management (Step 9.10)
- **Database Models & Migration**: Forward migration `20261123130000_helpdesk_support_management` introducing enums `SupportTicketStatus`, `SupportTicketPriority`, `SupportTicketCategory`, and models `SupportTicket`, `SupportMessage`, `SupportAttachment`, and `SupportTicketHistory`. Enforces conference scoping, participant membership relations, optional session link, and auto-generated ticket reference codes (`TICK-000001`).
- **Backend Service & REST Endpoints**: 
  - Participant routes under `/api/v1/conferences/:id/helpdesk`: list tickets with status filters, create ticket with `clientSubmissionId` idempotency, fetch ticket conversation detail, append reply message, close ticket, and reopen ticket.
  - Admin routes under `/api/v1/admin/conferences/:id/helpdesk`: operational metrics dashboard, paginated ticket directory with multi-field search and filters, ticket detail with complete conversation, staff assignment, status/priority mutations, public participant replies, internal staff diagnostics notes (`isInternal: true`), and staff directory listing.
  - Strict privacy enforcement: staff internal notes (`isInternal: true`) are filtered at database query level and NEVER leaked in participant APIs.
- **Participant Mobile Helpdesk Center**: 
  - `HelpdeskDashboardScreen` displaying segmented ticket cards (Open, Awaiting Response, In Progress, Resolved, Closed), search query filtering, and empty states.
  - `CreateTicketScreen` supporting 11 categorized issue types, priority selection, optional session linking, draft auto-saving to local storage, and inline validation.
  - `TicketDetailScreen` showing full public conversation thread, participant reply composer, status/priority indicators, and participant-driven resolve/close/reopen lifecycle buttons.
  - Quick access shortcut added to `ConferenceDashboardScreen`.
- **Admin Web Support Console**: 
  - Support landing page at `/dashboard/helpdesk` with live operational metrics cards, filter bar (search, status, priority, category), and ticket directory table.
  - Ticket management workspace at `/dashboard/helpdesk/[ticketId]` with participant profile sidebar, staff assignment selector, status and priority controls, public response composer, highlighted internal staff notes (`🔒 INTERNAL STAFF NOTE`), and audit history timeline.
  - Navigation entry added in global shell (`LifeBuoy` icon) protected by `helpdesk.ticket.read`, `helpdesk.ticket.manage`, or `conference.manage`.
- **Offline Resilience**:
  - `HelpdeskOfflineService` providing draft persistence (`CONFERENCE_APP_HELPDESK_TICKET_DRAFT_${userId}_${editionId}` and reply drafts), offline pending ticket queues and offline reply queues, auto-reconnect synchronization hook (`useHelpdeskOfflineSync`), and user cache purging on sign-out.

### Push Notification Infrastructure & Enterprise Notification Center (FCM + Admin Web + Scheduler)
- **Separation of Concerns**: Announcements (formal notices/articles) and Notifications (instant push, scheduled, targeted, alerts) remain completely decoupled. Publishing an announcement does not force push delivery unless explicitly requested.
- **Firebase Configuration & Android Native Setup**:
  - `google-services.json` placed at `apps/mobile/android/app/google-services.json` (Project ID: `confrence-2dc76`, package `com.conferenceplatform.participant`).
  - Google Services Gradle plugin (`com.google.gms:google-services:4.4.2`) and Firebase BoM (`com.google.firebase:firebase-bom:33.10.0`) installed in `android/build.gradle` and `android/app/build.gradle`.
  - Android permissions configured for `POST_NOTIFICATIONS` and `VIBRATE` in `AndroidManifest.xml`.
  - 6 native Android channels configured: Announcements, Schedule Updates, Session Reminders, Transport Alerts, Help & Support, General Updates.
- **Database Architecture & Migrations**:
  - `20261123140000_push_notifications_fcm`: `DevicePlatform`, `NotificationType`, `NotificationPriority`, `NotificationDeliveryStatus`, `OutboxStatus` enums and `DeviceToken`, `Notification`, `NotificationDelivery`, `NotificationOutbox` models.
  - `20261123160000_enterprise_notification_center`: `NotificationCategory`, `NotificationChannel`, `CampaignStatus` enums, `NotificationCampaign`, `NotificationTemplate` models, and relations across `ConferenceEdition`, `User`, `Notification`, and `NotificationOutbox`.
- **RBAC Notification Permissions**: 8 dedicated permissions (`notification.campaign.read`, `notification.campaign.create`, `notification.campaign.manage`, `notification.campaign.send`, `notification.campaign.schedule`, `notification.campaign.cancel`, `notification.template.manage`, `notification.analytics.read`).
- **Backend Services & Outbox Engine**:
  - Modular Firebase Admin SDK v14 integration (`firebase-admin/app`, `firebase-admin/messaging`) with safe fallback when credentials are omitted.
  - `AudienceResolverService`: Authoritative server-side audience filtering (roles, categories, registration IDs, tracks, sessions, exclusions, preference opt-outs with emergency bypass, privacy email masking).
  - `NotificationTemplateService`: CRUD for reusable blueprint templates with safe token rendering (`{{participantName}}`, `{{conferenceName}}`, `{{category}}`, etc.).
  - `NotificationCampaignService`: Full campaign lifecycle (draft, update, immediate broadcast with lease locking, schedule, cancel, duplicate, retry, overview stats, delivery telemetry).
  - `NotificationSchedulerService`: Autonomous background polling worker (15s interval) executing due scheduled campaigns, generating recurring campaign iterations (`DAILY`, `WEEKLY`, `CUSTOM`), and draining the outbox queue.
  - Device token registration (`POST /api/v1/me/devices/register`), device listing, device revocation, unregister on logout, and automatic account-switch reassignment.
- **Admin Web Notification Center (`/dashboard/notifications`)**:
  - Operational metrics overview header (Total, Draft, Scheduled, Sent, Delivery Success Rate %, Reachable Devices).
  - 5-step campaign composer wizard (Content & Basics, Channels & Blueprints, Dynamic Audience Targeting with live authoritative preview, Android & iOS device mockups + live test send to admin, Scheduling/Recurring options).
  - Reusable template blueprint management dialog with click-to-insert variable tokens.
  - Live delivery telemetry dialog with FCM message IDs and retry actions.
- **Participant Mobile Push Client**:
  - Integration with `@react-native-firebase/app` and `@react-native-firebase/messaging` (v27 modular API).
  - Background handler in `index.js`, foreground listener, killed-state opener, background notification tap listener.
  - Deep linking navigation engine (`NotificationNavigationService`) routing taps to target screens (`AnnouncementDetail`, `SessionDetail`, `TicketDetail`, `SurveyDetail`, `Venues`, `Notifications`).
  - Polished `NotificationsScreen` with All/Unread tabs, category chips (Announcements, Schedule, Transport, Support, Surveys), and detail modal.
  - Dashboard entry card and live unread notification badge on `ConferenceDashboardScreen`.

---

## 3. Current Verified Code Quality & Test Status

All three applications in the repository contain comprehensive test suites that have passed verification:

| Application | Test Framework | Test Count | Passing Verification Status |
| :--- | :--- | :--- | :--- |
| **Backend API** | Vitest + Supertest | 34 test files, 309 tests | Verified clean pass (100%) |
| **Admin Web** | Vitest + Testing Library + JSDOM | 62 test files, 251 tests | Verified clean pass (100%) |
| **Participant Mobile** | Jest + React Native | 37 test suites, 154 tests | Verified clean pass (100%) |
| **Mobile TypeScript**| `tsc --noEmit` | Clean typecheck | 0 errors |
| **Admin Web TypeScript**| `tsc --noEmit` | Clean typecheck | 0 errors |
| **Backend TypeScript**| `tsc --noEmit` | Clean typecheck | 0 errors |
| **Monorepo Total** | All suites combined | **133 suites / 714 tests** | **100% passing (714/714)** |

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
