# Admin Web architecture

## Application boundary

`apps/admin-web` is an independently installable Next.js App Router app. It currently talks to the common Express API from the browser using a centralized typed fetch client. `NEXT_PUBLIC_BACKEND_API_URL` is only the API base URL; it contains no credential. Access tokens are held in React memory and never written to localStorage, sessionStorage, logs, or URLs. Browser requests include credentials so the backend can set and rotate its HttpOnly refresh cookie.

The root package remains unchanged. There is no npm workspace configuration or root lockfile, and `packages/shared-types`, `packages/validation`, and `packages/permissions` do not yet contain package manifests or code. Admin Web therefore owns its dependencies and lockfile. Workspace linking can be revisited after shared package APIs and version compatibility are defined.

## Folder layout

```text
apps/admin-web/
  src/app/                         App Router layouts and pages
    (auth)/login/                  public sign-in route
    (protected)/                   dashboard route group and client session gate
    unauthorized/                  insufficient-access state
  src/components/app-shell/        sidebar, topbar, and route navigation
  src/components/auth/             login form
  src/components/providers/        query, session, and toast providers
  src/components/ui/               small reusable UI primitives
  src/lib/api/                     typed backend client and auth calls
  src/lib/auth/                    Zod schemas
  src/lib/routing/                 route policy helpers
```

Server Components are the default. Client Components are used for stateful navigation, login, provider state and pages that call protected APIs. Backend business routes must independently authenticate the session, enforce edition membership and permission checks, and return only authorized data.

## Platform-wide workspace capabilities

The protected Admin Web shell provides a persistent, collapsible desktop sidebar and a responsive mobile drawer. It contains Conference Administration branding, workspace links, an active edition selector and route-aware active navigation. Navigation visibility is derived from the active membership's backend-provided `permissionCodes`; the web app does not infer permissions from role names. This is a usability filter only. Backend endpoint authorization remains authoritative.

Reports are a platform capability at `/dashboard/reports`. The landing page exposes categories only when the active membership has the corresponding module read permission, and data is loaded through the existing conference-scoped APIs. CSV export contains only the currently displayed page returned by those authorized endpoints. Date filtering follows each source API's contract; some categories expose only a single report date or no date filtering yet. Volunteer reporting remains unavailable until its backend contract exists. Accommodation, hospitality and feedback are explicitly future categories.

Settings at `/dashboard/settings` is a structured index of conference, organization, membership/RBAC, notification, security, integration and audit areas. The current backend has no general settings or administrative role-management HTTP routes, so those entries are explicitly presented as not connected. The existing authorization service and membership role model remain the sole RBAC foundation; exposing role administration requires scoped, permission-checked backend contracts before the UI can mutate it. The menu is visible to memberships with `settings.manage`, `role.manage` or `audit.read`.

## Routing and session verification

- `/` redirects to `/dashboard`.
- `/login` is public.
- `/dashboard` and its module routes use the protected route group and restore/require an in-memory session before rendering the shell; unauthenticated users are redirected to `/login`.
- `/unauthorized` provides an explicit access-denied destination.

This initial UI gate is client-side and is not an authorization boundary. The existing API performs server-side token/session and RBAC checks for protected data. The backend currently returns the short-lived access JWT in the login JSON and scopes its HttpOnly refresh cookie to the API host. It does not provide a same-origin Next.js BFF, a server-readable Admin Web session cookie, or a server-side route session endpoint. Before rendering private data in Server Components or treating a route as server-protected, add a reviewed same-origin BFF/session bridge that verifies the backend session on the server and preserves the cookie/CSRF contract. Do not use a client guard as a substitute for API authorization.

## API client

`src/lib/api/client.ts` centralizes the backend base URL, JSON envelope parsing, cookie credentials, abort signal support, and normalized safe errors. Auth functions in `src/lib/api/auth.ts` use the documented `/auth/login`, `/auth/refresh`, and `/auth/logout` contracts. No access token is automatically logged or persisted. Callers pass an access token only in the Authorization header when invoking a future protected API method.

Login by email can use the existing API contract. Registration-ID login requires `conferenceEditionId`; the current web foundation has no conference selector/edition discovery API, so registration-ID login is not yet fully usable from this UI. The backend still rejects invalid or ineligible requests; this app does not simulate success.

## State and providers

TanStack Query is initialized for future server-state APIs but no fake query data is registered. Session state is intentionally in memory only. The toast provider supplies accessible transient status messages. No theme switcher or additional global state is introduced.

## Users & Access Management (Step 8.15.6)

Located at `/dashboard/settings/access`:
- **Directory**: Paginated, filterable directory of conference members displaying name, email, registration ID, status, assigned roles (with inactive indicators), effective permission count, and direct link to manage access.
- **Member Detail (`/dashboard/settings/access/[membershipId]`)**:
  - Identity & Status: User profile header, conference status badge, self-modification detection.
  - Role Assignments Tab: `RoleAssignmentPanel` allowing selection/deselection of active roles, disallowing deactivated roles, providing a Change Summary with added/removed roles, explicit confirmation, reason input, and prevention of duplicate submissions.
  - Permission Matrix Tab: `PermissionMatrix` grouping permissions by functional module with direct GRANT/DENY/RESET controls, disabled for read-only administrators without `role.manage`.
  - Access Audit History Tab: `AccessAuditHistory` displaying past role assignments, revocations, and overrides with timestamp, actor attribution, and reason.
  - Permission Preview Dialog: `PermissionPreviewDialog` simulating proposed changes without persisting, showing newly granted/denied permission diffs.

## Backend contract sources

See `apps/backend/docs/api.md` and `apps/backend/docs/authentication-architecture.md`. Backend implementation and database schema are unchanged by this Admin Web step.
