# AI Assistant & Codex Master Instructions (`AGENTS.md`)
## Conference Management Platform

This document is the authoritative primary instruction guide for all Codex and AI agent pair-programming sessions in this repository. Every agent joining or modifying this codebase must adhere strictly to these rules.

---

## 1. Project Overview & Architecture

The **Conference Management Platform** is an enterprise-grade, multi-tenant, multi-organization, multi-conference management and companion system. It powers the end-to-end lifecycle of academic, technical, and industry conclaves (initially deployed for the IGNOU Innovation Information Conclave 2027).

### Monorepo Structure

```
conference-platform/
├── apps/
│   ├── backend/               # Authoritative REST API service (Express 5 + Prisma 7 + PostgreSQL)
│   ├── admin-web/             # Administration console (Next.js 16 App Router + React 19 + Tailwind CSS)
│   └── mobile/                # Participant companion mobile app (React Native CLI 0.88 + TypeScript)
├── docs/                      # Architectural specifications, roadmap, and module documentation
├── infrastructure/            # Environment and deployment definitions
├── database_dump.sql          # Canonical PostgreSQL schema and reference database dump
├── AGENTS.md                  # This file (Codex / Agent operational guidelines)
├── PROJECT_CONTEXT.md         # Master project context and handover guide
└── package.json               # Root monorepo identifier
```

### Technology Stack Details

| Component | Layer / Framework | Specifications & Key Libraries |
| :--- | :--- | :--- |
| **Backend API** | Node.js (v20+ or v24), Express 5, TypeScript | **Prisma ORM 7** with `@prisma/adapter-pg`, **PostgreSQL 15–18**, **Argon2** password hashing, **jose** for JWT signing/verification, **Zod** request validation, **Pino** structured logging, **Nodemailer** for email delivery, **Vitest** + **Supertest** for testing. |
| **Admin Web** | Next.js 16 (App Router), React 19, TypeScript | **Tailwind CSS**, **Lucide React**, **TanStack React Query v5**, accessible custom primitives, **Vitest** + **React Testing Library** + **JSDOM** for testing. |
| **Participant Mobile** | React Native CLI (v0.88+), TypeScript | **React Navigation v7** (Native Stack), **TanStack React Query v5**, **Axios** with silent 401 refresh queue, **react-native-keychain** for hardware Keystore/Keychain, **Jest** for testing. |
| **Database** | PostgreSQL 15–18 | Multi-tenant schema with conference-scoped row isolation, PostgreSQL advisory transaction locks (`pg_advisory_xact_lock`), row-level role/permission resolution. |

---

## 2. Core Development Rules for All Agents

1. **Inspect Before Modifying**: Always read existing implementations, contracts, and test files before generating code. Never assume an API shape or database column name.
2. **Reuse Existing Architecture**: Extend established patterns in `apps/backend/src/modules/`, `apps/admin-web/src/features/`, and `apps/mobile/src/`. Do not invent new architectural layers or duplicate services.
3. **Backend Authorization is Authoritative**: Admin Web and Mobile UI guards are conveniences. The backend MUST independently authenticate and authorize every request using conference-scoped RBAC and permission checks.
4. **Strict Multi-Tenant Isolation**: Every database query touching conference-specific domain entities must include `conferenceEditionId` (and where applicable, `organizationId`). Cross-tenant data leakage is a critical defect.
5. **Sensitive Administrative Mutations Must Be Audited**: Every state-changing administrative action (role changes, participant imports, transport dispatch, schedule modifications, announcements) must write to `AuditLog`.
6. **Database Migration Safety**:
   - **NEVER** edit an existing migration in `apps/backend/prisma/migrations/`.
   - All schema changes must be forward-only migrations created via `prisma migrate dev --name <migration_name>`.
   - **NEVER** run `prisma migrate reset` or `DROP DATABASE` on any persistent or production database.
   - Test databases (`conference_platform_test`) may be re-initialized only via `npm run db:test:setup`.
7. **Concurrency & Race Conditions**: For operations involving capacity limits, schedule overlapping, or exclusive assignment (e.g. session rooms, transport vehicles, volunteer shifts), use PostgreSQL transaction-level advisory locks (`pg_advisory_xact_lock`).
8. **No Secret Exposure**: Never log, echo, print, or commit `.env` secrets, database connection passwords, JWT secrets, or cryptographic tokens.
9. **Git Safety**:
   - Never reset git branches, wipe untracked files with `git clean`, checkout branches, or force push without explicit instructions.
   - Verify `.env` and sensitive artifacts remain strictly ignored by `.gitignore`.
10. **Test-Driven Rigor**: Every bug fix, new endpoint, or component addition must include automated tests. Run verification commands before considering any task complete.

---

## 3. Security & Authentication Architecture

### Dual-Mode Authentication
1. **Email + Password**: Standard credential authentication for organizers, admins, and pre-registered participants.
2. **Registration ID + Access Code**: Direct attendee entry using their unique registration ID and conference access code, requiring no prior account creation.

### Token Negotiation
- **Browser Clients (Admin Web)**: Receive tokens via secure `HttpOnly`, `SameSite=Lax` cookies.
- **Native Clients (Participant Mobile)**: Identified by native headers/non-browser origins; receive tokens directly in the JSON response payload (`accessToken`, `refreshToken`, `tokenType`, `expiresIn`).

### Token Lifecycle & Storage
- **Access Token**: Short-lived (10m TTL), signed via `jose` with `ACCESS_TOKEN_SECRET` (minimum 256 bits).
- **Refresh Token**: Long-lived (30d TTL), stored in `UserSession` table with automatic token rotation and session-family reuse detection (immediate invalidation upon reuse).
- **Hardware Storage on Mobile**: Stored using `react-native-keychain` (iOS Keychain / Android Keystore). Silent 401 interceptor automatically refreshes expired access tokens.

### Dynamic RBAC & Permission Resolver
- Permissions catalog (`Permission`) defines fine-grained capabilities (e.g., `participants:read`, `announcements:create`, `programme:manage`).
- Roles (`ConferenceRole`) map to sets of permissions (`RolePermission`).
- Memberships (`ConferenceMembership`) link users to roles within a specific `ConferenceEdition`.
- Individual overrides (`MembershipPermissionOverride`) allow explicit `GRANT` or `DENY` overrides.
- Effective Permissions Formula:
  $$\text{Effective} = (\text{Roles} \cup \text{Grants}) \setminus \text{Denies}$$
- Protection guards: System roles cannot be deleted; last conference administrator cannot be removed or demoted; non-super-admins cannot escalate privileges beyond their own assigned permissions.

---

## 4. Subsystem Guidelines & Conventions

### A. Backend (`apps/backend`)
- Follow modular architecture: `src/modules/<module-name>/` containing:
  - `<module>.routes.ts` — Express router with validation middleware and permission guards.
  - `<module>.service.ts` — Business logic, database queries, transactions, and audit logging.
  - `<module>-validation.ts` — Zod schemas for query, param, and body validation.
- All errors must use custom application errors (`AppError`) with appropriate HTTP status codes.
- Structured logging via Pino (`logger.info`, `logger.warn`, `logger.error`) with contextual metadata.

### B. Admin Web (`apps/admin-web`)
- Next.js 16 App Router with React 19.
- Note on Next.js agent rules: APIs and directory conventions follow Next.js 16 App Router patterns.
- Group protected routes under `(protected)/dashboard/...` with `protected-layout.tsx` enforcing authenticated sessions.
- Dynamic permission filtering: hide navigation items and disable action buttons based on user permissions resolved from `/auth/me`.
- Data fetching via TanStack React Query hooks with optimistic updates and query invalidation.

### C. Participant Mobile (`apps/mobile`)
- **Strictly Participant-Centric**: Admin features are NOT implemented in mobile.
- **Zero Hardcoded Conference Data**: All conference IDs, names, schedules, and locations are discovered dynamically via API.
- **Navigation**: React Navigation v7 with Native Stack (`RootNavigator.tsx` splitting unauthenticated Auth stack from authenticated App stack).
- **Offline-First Rationale**: Mobile must be resilient to spotty convention Wi-Fi (Phase 9 focus).

---

## 5. Implementation Roadmap Status

| Phase / Step | Scope | Verified Status |
| :--- | :--- | :--- |
| **Steps 1–6** | Multi-tenant foundations, Auth, Dual-mode login, Token rotation, RBAC schema | **Complete & Verified** |
| **Step 8.1–8.6** | Participant lifecycle, CSV bulk import/export, invitation tokens & delivery | **Complete & Verified** |
| **Step 8.7** | Announcements management, audience targeting, read receipts, admin console | **Complete & Verified** |
| **Step 8.8** | Attendance tracking, QR token generation/validation, duplicate guard, scanner API | **Complete & Verified** |
| **Step 8.9** | Venue, building, room, facility hierarchy, capacity tracking, admin directory | **Complete & Verified** |
| **Step 8.10** | Transport requests, routes, fleet/driver registry, dispatching, manifests | **Complete & Verified** |
| **Step 8.13** | Volunteer profiles, teams, duty definitions, shift scheduling, concurrency locks | **Complete & Verified** |
| **Step 8.15** | Dynamic Role & Permission Management (APIs, UI, overrides, escalation guards) | **Complete & Verified** |
| **Step 9.1** | Participant Mobile Foundation (RN CLI, Dynamic discovery, Dual auth, Dashboard) | **Complete & Verified** |
| **Step 9.2** | Participant Mobile Offline Sync & Local Storage (Persistence, NetInfo, Revalidation) | **Complete & Verified** |
| **Step 9.3** | Participant Personal Schedule & Session Bookmarks (Multi-day, Timezones, Conflicts) | **Complete & Verified** |
| **Step 9.4** | Announcements & In-App Alerts (Priority badges, Unread tracking, Polling) | **Complete & Verified** |
| **Step 9.5** | Digital Credential, High-contrast QR Badge & Offline Attendance Verification | **Complete & Verified** |
| **Step 9.6** | Venue Navigation & Transport Logistics (Floorplans, Shuttles, Transfers) | **Complete & Verified** |

### Features Intentionally Postponed / Out of Scope
- **Admin Mobile App**: Organizers and staff must use Admin Web.
- **Public Open Self-Registration**: Accounts are provisioned via invitations or conference access codes.
- **Payment Processing Gateways**: Ticket fee collection is managed through external institutional billing.
- **Third-Party Calendar Two-Way Sync**: iCal exports are supported; live two-way sync is deferred.

---

## 6. Verification Suites

Before concluding any work, run the corresponding verification suites:

```powershell
# 1. Backend API (28 test files, 226 tests)
npm --prefix apps/backend test

# 2. Admin Web (58 test files, 230 tests)
npm --prefix apps/admin-web test

# 3. Mobile App (15 test suites, 63 tests + TypeScript typecheck)
npm --prefix apps/mobile run typecheck
npm --prefix apps/mobile test
```
