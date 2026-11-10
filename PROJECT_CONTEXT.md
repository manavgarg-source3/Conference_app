# Conference Management Platform — Master Project Context & Handover Guide

> **Date**: November 10, 2026  
> **Repository**: [GitHub — manavgarg-source3/Conference_app](https://github.com/manavgarg-source3/Conference_app.git)  
> **Branch**: `main`  
> **Status**: Completed through **Step 9.1** (Participant Mobile Foundation). Ready for **Step 9.2** (Offline Sync & Local Storage).

---

## 1. Project Overview & Vision

The **Conference Management Platform** is an enterprise-grade, multi-tenant, multi-organization, multi-conference management and companion system. 

It powers the entire lifecycle of professional academic and industry conclaves (such as multi-track conferences, summits, and symposiums), with three integrated applications:

1. **`apps/backend`**: Authoritative REST API service handling multi-tenant domain logic, identity, RBAC authorization, transactional concurrency, and data persistence.
2. **`apps/admin-web`**: Next.js 15 administration console used by event organizers, track chairs, transport coordinators, volunteer leads, and platform administrators.
3. **`apps/mobile`**: React Native CLI companion application built exclusively for conference attendees and participants (Admin Mobile is explicitly out of scope).

---

## 2. Monorepo Architecture & Tech Stack

```
conference-platform/
├── apps/
│   ├── backend/               # Node.js + Express + Prisma + PostgreSQL
│   ├── admin-web/             # Next.js 15 (App Router) + React 19 + Tailwind CSS
│   └── mobile/                # React Native CLI (v0.88+) + TypeScript + TanStack Query
├── docs/                      # Architectural specs & technical deep-dives for each module
├── database_dump.sql          # PostgreSQL complete database export (~296 KB)
├── PROJECT_CONTEXT.md         # This master context and handover guide
└── package.json
```

### Application Stack Details

| Component | Layer / Framework | Key Libraries & Specifications |
| :--- | :--- | :--- |
| **Backend** | Node.js (v20+ or v24), Express 5, TypeScript | **Prisma ORM 7** with PostgreSQL adapter, **Argon2** password hashing, **jose** for JWTs, **Zod** for schema validation, **Pino** structured logging, **Nodemailer** for email delivery, **Vitest** + **Supertest** for tests. |
| **Admin Web** | Next.js 15.3 (App Router), React 19, TypeScript | **Tailwind CSS**, **Lucide React**, **TanStack React Query**, custom accessible design system primitives, **Vitest** + **Testing Library** + **JSDOM** for tests. |
| **Participant Mobile** | React Native CLI (v0.88+), TypeScript | **React Navigation v7** (Native Stack), **TanStack React Query v5**, **Axios** with silent 401 refresh interceptors, **react-native-keychain** for hardware Keystore/Keychain, **Jest** for tests. |
| **Database** | PostgreSQL 15–18 | Multi-tenant schema, transaction-safe concurrency locks (`pg_advisory_xact_lock`), row-level role/permission resolution. |

---

## 3. What Has Been Completed So Far

### Core Domain Modules (Steps 1 through 8.15.6)

1. **Multi-Tenant Foundation & Security (Steps 1 – 6)**:
   - Organization, Conference Series, and Conference Edition hierarchy.
   - Dual-mode authentication:
     - `Email + Password` for standard accounts.
     - `Registration ID + Conference Edition + Access Code` for direct attendee access without prior account registration.
   - Sliding-session JWT authentication (`accessToken` 10m TTL, `refreshToken` 30d TTL stored in database session family with automatic reuse detection and revocation).
   - Native client token negotiation (native clients receive tokens directly in JSON body; browser web clients use HttpOnly cookies).

2. **Participant Lifecycle & Invitations (Step 8.1 – 8.6)**:
   - Participant profiles, ticket categories, account linking, CSV bulk export, secure invitation emails with delivery tracking.

3. **Announcements Management (Step 8.7)**:
   - Conference-scoped announcements, audience targeting (all, speakers, volunteers, attendees), scheduled publication, recipient read receipts, and Admin Web console.

4. **Attendance Tracking & QR Validation (Step 8.8)**:
   - Event and session attendance, time-windowed cryptographically signed QR tokens (`ATTENDANCE_TOKEN_SECRET`), scanner API endpoints, duplicate check-in guards, and live attendance audit views.

5. **Venue & Location Hierarchy (Step 8.9)**:
   - Physical venue hierarchies: Venues -> Buildings -> Rooms/Zones -> Facilities with capacity tracking, accessibility flags, and Admin Web location directory.

6. **Transport & Fleet Management (Step 8.10)**:
   - Participant transport requests (arrival/departure flights, train stations), vehicle fleet and driver registries, route stops, trip dispatching, passenger manifests, and real-time operations console.

7. **Volunteer & Operations Management (Step 8.13 & Step 8.13.1)**:
   - Volunteer profiles, skills, operational teams/departments, duty definitions.
   - Shift scheduling with strict database-enforced conflict detection and capacity limits (`requiredVolunteerCount`).
   - Concurrency locking with volunteer-level and shift-level locks (`pg_advisory_xact_lock`) preventing race-condition double-booking.
   - Shift attendance check-in, check-out, supervisor corrections, and self-service volunteer dashboard.

8. **Dynamic Role & Permission Management (Steps 8.15.1 – 8.15.6)**:
   - Dynamic custom conference roles (`ConferenceRole`), role deactivation/reactivation, system role protections.
   - Dynamic permissions catalog and assignment matrix (`RolePermission`).
   - Dynamic member role assignment with replacement semantics, last-administrator protection, and privilege escalation guards.
   - Effective permission resolver $E = (R \cup G) \setminus D$ supporting individual GRANT and DENY overrides.
   - Admin Web Users & Access console (`/dashboard/settings/access`) with member search, role assignment modals, permission previews, and audit logs.

9. **Participant Mobile App Project Discovery & Foundation (Step 9.1)**:
   - Scaffolded React Native CLI (TypeScript, React Navigation v7, TanStack Query v5, Axios, Keychain) in `apps/mobile`.
   - Dynamic multi-conference discovery: strictly zero hardcoded conference IDs, names, or dates.
   - Seamless authentication flow: Login (Email & Reg ID modes) -> My Conferences Directory -> Dedicated Conference Dashboard with participant identity badge, roles, and module hub.
   - Hardware-backed token storage via `react-native-keychain` and silent 401 refresh interceptor.

---

## 4. Current Quality & Verification Status

All three applications pass their full verification suites with **zero regressions**:

| Application | Test Suite | Command | Current Passing Count |
| :--- | :--- | :--- | :--- |
| **Backend** | Vitest + Integration | `npm --prefix apps/backend test` | **27 test files, 213 tests passed** |
| **Admin Web** | Vitest + React Testing Library | `npm --prefix apps/admin-web test` | **58 test files, 230 tests passed** |
| **Mobile** | Jest + React Native | `npm --prefix apps/mobile test` | **5 test suites, 9 tests passed** |
| **Mobile Types**| TypeScript Compiler | `npm --prefix apps/mobile run typecheck` | **0 errors (clean)** |

---

## 5. Course of Action: What We Are Doing Next

The immediate roadmap centers on **Phase 9: Participant Mobile Experience**.

```mermaid
flowchart LR
    Step9_1["Step 9.1: Mobile Foundation (COMPLETED)"] --> Step9_2["Step 9.2: Offline Sync & Local Storage (NEXT)"]
    Step9_2 --> Step9_3["Step 9.3: Personal Schedule & Bookmarks"]
    Step9_3 --> Step9_4["Step 9.4: Announcements & Real-Time Alerts"]
    Step9_4 --> Step9_5["Step 9.5: Participant QR Attendance & Check-in"]
    Step9_5 --> Step9_6["Step 9.6: Transport & Venue Navigation"]
```

### Immediate Next Task: **Step 9.2 — Offline Sync & Local Storage**

Conference venues notoriously suffer from weak or congested Wi-Fi / cellular connectivity. Participants **must** be able to view their conference schedule, ticket/badge, and venue maps offline.

**Step 9.2 Scope & Requirements**:
1. **Local Persistent Cache Engine**:
   - Integrate an ultra-fast, rock-solid persistent storage layer (e.g., MMKV or SQLite adapter) wired to TanStack Query (`persistQueryClient` / `createSyncStoragePersister`).
2. **Offline Data Caching**:
   - Cache conference metadata, editions, published programme sessions, speaker profiles, and venue directories.
   - Persist participant session and credentials across application cold starts without requiring an internet connection.
3. **Offline-First Participant Ticket / Badge**:
   - Render the participant identity badge and offline attendance QR token even when completely disconnected from the network.
4. **Network Detection & Automatic Synchronization**:
   - Implement `NetInfo` listener for online/offline transitions.
   - Automatically revalidate cached queries in the background upon network reconnection with graceful stale-while-revalidate UX.
5. **Conflict-Free Read Strategy**:
   - Ensure cached data displays timestamp indicators (e.g., "Updated 10m ago" or "Offline Mode") to maintain participant trust during intermittent connectivity.

### Subsequent Mobile Roadmap (Steps 9.3 – 9.6):
* **Step 9.3 — Personal Schedule & My Bookmarks**: Personalized attendee schedule, session bookmarking, conflict warnings between bookmarked sessions, track/tag filtering.
* **Step 9.4 — Announcements & Push Notifications**: Real-time push notifications, conference broadcast feed, read tracking, urgent alert banners.
* **Step 9.5 — Attendance & Digital Credential**: High-contrast QR badge for scanner check-ins, attendance history, certificate eligibility preview.
* **Step 9.6 — Venue Navigation & Transport Logistics**: Interactive venue floorplans, room directions, shuttle schedules, personal pickup status.

---

## 6. How to Set Up and Run on the New PC (Step-by-Step)

Follow these exact steps when switching to the new computer:

### Step 1: Install System Prerequisites
* **Git**: [git-scm.com](https://git-scm.com/)
* **Node.js**: v20.x or v24.x LTS ([nodejs.org](https://nodejs.org/))
* **PostgreSQL**: v15, 16, 17, or 18 ([postgresql.org](https://www.postgresql.org/download/))
* **Android Studio** (for mobile development): Android SDK, Android Emulator, and JDK 17.

---

### Step 2: Clone the Repository
Open PowerShell or your terminal on the new PC:
```powershell
git clone https://github.com/manavgarg-source3/Conference_app.git
cd Conference_app
```

---

### Step 3: Restore the PostgreSQL Database
1. Open PostgreSQL command line (`psql`) or pgAdmin.
2. Create the two required databases:
   ```sql
   CREATE DATABASE conference_platform;
   CREATE DATABASE conference_platform_test;
   ```
3. Restore the schema and data from the included `database_dump.sql`:
   ```powershell
   psql -U postgres -d conference_platform -f database_dump.sql
   ```
   *(Enter your PostgreSQL password when prompted).*

---

### Step 4: Verify Environment Configuration
Both `.env` files are already included in the cloned repository:
1. **`apps/backend/.env`**:
   - Check line 13: `DATABASE_URL="postgresql://postgres:<password>@localhost:5432/conference_platform?schema=public"`
   - If your postgres password on the new PC is different from `manav@123`, update line 13 and line 31 (`TEST_DATABASE_URL`).
2. **`apps/admin-web/.env.local`**:
   - Confirms `NEXT_PUBLIC_BACKEND_API_URL=http://localhost:4000/api/v1`.

---

### Step 5: Install Dependencies & Run Verification
Run the following commands to install packages and verify the codebase:

```powershell
# 1. Backend
cd apps/backend
npm install
npm run db:generate
npm test                 # Verify 213 tests pass
cd ../..

# 2. Admin Web
cd apps/admin-web
npm install
npm test                 # Verify 230 tests pass
cd ../..

# 3. Mobile
cd apps/mobile
npm install
npm run typecheck        # Verify 0 TypeScript errors
npm test                 # Verify 9 tests pass
cd ../..
```

---

### Step 6: Start Development Servers

| Application | Command | URL / Access |
| :--- | :--- | :--- |
| **Backend API** | `cd apps/backend && npm run dev` | `http://localhost:4000` (API docs & endpoints) |
| **Admin Web** | `cd apps/admin-web && npm run dev` | `http://localhost:3000` (Sign-in & Dashboard) |
| **Mobile App (Metro)** | `cd apps/mobile && npm start` | Metro Bundler on port 8081 |
| **Mobile App (Android)**| `cd apps/mobile && npm run android` | Runs on connected device or Android Emulator |

---

## 7. Default Credentials for Testing

* **Platform Super Admin / Organizer**:
  - Email: `admin@ignou.ac.in` (or configured admin from seed)
  - Password: `Password@123`
* **Conference Editions Active**:
  - `IGNOU Innovation Information Conclave 2027`
* **Test Runner Credentials**: Automatically seeded into `conference_platform_test` during `npm test`.

---

*This document serves as the authoritative single source of truth for the platform. When starting work on the new PC, resume directly with **Step 9.2**.*

