# Step 8.15 — Dynamic Role & Permission Management

## 1. Overview & Architecture

Step 8.15 establishes a centralized, production-oriented, conference-scoped **Dynamic Role & Permission Management** system for the multi-tenant Conference Management Platform across both `apps/backend` and `apps/admin-web`.

The system extends the platform's role-based access control (RBAC) foundation by introducing fine-grained individual permission overrides (`MembershipPermissionOverride`) layered on top of role inheritance, enabling administrators to tailor access rights per member without multiplying discrete roles.

```
                      ┌────────────────────────────┐
                      │    Assigned Roles (R)      │
                      │  (e.g., ATTENDEE, SPEAKER) │
                      └─────────────┬──────────────┘
                                    │
                                    ▼
                      ┌────────────────────────────┐
                      │   Active Overrides (G, D)  │
                      │  Direct GRANT (+) / DENY (-)│
                      └─────────────┬──────────────┘
                                    │
                                    ▼
       Formula: Effective Permissions E = (R ∪ G) \ D
                                    │
           ┌────────────────────────┴────────────────────────┐
           ▼                                                 ▼
Backend Access Enforcement                       Admin Web Navigation & UI
(authorizeMiddleware, /auth/me)                  (Filtered Modules, Action Gates)
```

---

## 2. Effective Permission Formula & Override Model

### Calculation Logic
Given a user's conference membership:
- $R$: Set of permissions inherited from all active assigned roles for that edition.
- $G$: Set of active, non-expired individual overrides with effect `GRANT`.
- $D$: Set of active, non-expired individual overrides with effect `DENY`.

The set of effective permissions $E$ is strictly calculated as:
$$E = (R \cup G) \setminus D$$

- **DENY overrides take precedence** over both role inheritance and direct grants.
- Expired overrides (`expiresAt <= NOW()`) are automatically ignored during calculation.
- Setting an override to `RESET` deletes the database override record, returning the permission code to role-default evaluation.

---

## 3. Database Schema & Migration

### Schema Definition
```prisma
enum PermissionOverrideEffect {
  GRANT
  DENY
}

model MembershipPermissionOverride {
  id                  String                    @id @default(uuid()) @db.Uuid
  membershipId        String                    @map("membership_id") @db.Uuid
  conferenceEditionId String                    @map("conference_edition_id") @db.Uuid
  permissionId        String                    @map("permission_id") @db.Uuid
  effect              PermissionOverrideEffect
  reason              String?                   @db.VarChar(300)
  expiresAt           DateTime?                 @map("expires_at") @db.Timestamptz(6)
  grantedById         String?                   @map("granted_by_id") @db.Uuid
  createdAt           DateTime                  @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt           DateTime                  @updatedAt @map("updated_at") @db.Timestamptz(6)

  membership          ConferenceMembership      @relation(fields: [membershipId, conferenceEditionId], references: [id, conferenceEditionId], onDelete: Cascade)
  permission          Permission                @relation(fields: [permissionId], references: [id], onDelete: Cascade)
  grantedBy           User?                     @relation("PermissionOverrideGrantedBy", fields: [grantedById], references: [id], onDelete: SetNull)

  @@unique([membershipId, permissionId, conferenceEditionId], name: "membership_permission_override_edition_key")
  @@index([membershipId, conferenceEditionId])
  @@index([expiresAt])
  @@map("membership_permission_overrides")
}
```

### Migration
- File: `prisma/migrations/20261106140000_dynamic_role_permission_management/migration.sql`
- Constraint naming respects PostgreSQL 63-byte identifier limits.
- Fully applied to both development and dedicated integration test databases (`conference_platform_test`).

---

## 4. Security & Privilege Escalation Protections

1. **Privilege Escalation Guard**:
   - An administrator cannot assign a role or grant a permission code that they themselves do not possess (`PRIVILEGE_ESCALATION_DENIED`).
2. **Self-Modification Guard**:
   - Administrators cannot modify their own roles or individual permission overrides (`SELF_MODIFICATION_PROHIBITED`), preventing lockouts and self-promotion.
3. **Last Administrator Protection**:
   - Revoking administrative roles (`ADMINISTRATOR`) from the last active conference administrator is rejected (`LAST_ADMINISTRATOR_PROTECTION`).
4. **Conference Edition Tenant Isolation**:
   - Memberships, roles, and overrides are bound to `conferenceEditionId`. Cross-conference accesses or modifications return `MEMBERSHIP_NOT_FOUND` (404) or `FORBIDDEN` (403).

---

## 5. Backend REST API Endpoints

All endpoints are mounted under `/api/v1/admin/conferences/:conferenceEditionId/access/` and protected by `authenticate`, `authorization`, and permission guards (`role.read` or `role.manage`).

| Method | Endpoint | Required Permission | Description |
| --- | --- | --- | --- |
| `GET` | `/users` | `role.read` | List conference members with pagination, search, status, and role filters. Includes effective permission and override counts. |
| `GET` | `/users/:membershipId` | `role.read` | Retrieve full access profile: assigned roles, inherited permissions, active overrides, effective permissions, and recent audit logs. |
| `GET` | `/roles` | `role.read` | List all conference roles with permissions catalog, assigned member counts, and permission counts (supports search and pagination). |
| `GET` | `/roles/:roleId` | `role.read` | Retrieve single conference role details, counts, and assigned permissions. |
| `POST` | `/roles` | `role.manage` | Dynamically create a custom conference role (`code`, `name`, `description`). |
| `PATCH` | `/roles/:roleId` | `role.manage` | Update custom role display name and description. Protects system roles. |
| `PATCH` | `/roles/:roleId/status` | `role.manage` | Activate or deactivate custom conference role with reason and audit log. |
| `DELETE` | `/roles/:roleId` | `role.manage` | Delete unassigned custom conference role. Rejects assigned roles (`ROLE_IN_USE`) and system roles. |
| `GET` | `/permissions` | `role.read` | Permission catalog grouped by functional module (e.g., participants, speakers, programme, venues, volunteers). |
| `GET` | `/users/:membershipId/effective-permissions` | `role.read` | Recalculated effective permissions breakdown. |
| `POST` | `/users/:membershipId/permission-preview` | `role.read` | Simulates proposed role or override changes without persisting, returning diff (`newlyGranted`, `newlyDenied`). |
| `PUT` | `/users/:membershipId/roles` | `role.manage` | Update assigned roles for a member with operational reason and audit trail. |
| `PUT` | `/users/:membershipId/permission-overrides` | `role.manage` | Update individual permission overrides (`GRANT`, `DENY`, `RESET`) with audit trail. |

### Dynamic Custom Role Lifecycle (Step 8.15.2)

1. **Role Creation (`POST /roles`)**:
   - `code`: Validated against `^[A-Z][A-Z0-9_]*$` (enforces uppercase alphanumeric identifier constraint).
   - `isSystemRole`: Always forced to `false`; client attempts to pass system flags return `400 VALIDATION_ERROR`.
   - `isActive`: Defaults to `true`.
   - Uniqueness: Enforced per `conferenceEditionId`. Duplicate codes return `409 ROLE_CODE_ALREADY_EXISTS`.
   - Audit: Recorded transactionally as `role.created`.

2. **Role Updates (`PATCH /roles/:roleId`)**:
   - Updates `name` and/or `description`.
   - Protects system roles: Any update against system roles (`isSystemRole: true`) returns `400 SYSTEM_ROLE_PROTECTED`.
   - Immutability: Role code cannot be modified after creation.
   - Audit: Logs previous and updated values as `role.updated`.

3. **Role Status Management (`PATCH /roles/:roleId/status`)**:
   - Toggles `isActive: boolean` with optional `reason`.
   - System roles cannot be deactivated (`400 SYSTEM_ROLE_PROTECTED`).
   - Deactivated roles remain stored on memberships in `MembershipRole` but contribute zero permissions to authorization context.
   - Reactivation restores role permissions instantly on next authorization calculation.
   - Audit: Logs status transitions as `role.deactivated` or `role.reactivated`.

4. **Role Deletion (`DELETE /roles/:roleId`)**:
   - Deletion is prohibited if the role is currently assigned to any member (`409 ROLE_IN_USE`).
   - System roles cannot be deleted (`400 SYSTEM_ROLE_PROTECTED`).
   - Audit: Recorded transactionally as `role.deleted`.

### Role Permission Configuration (Step 8.15.3)

1. **Permission Catalog (`GET /permissions`)**:
   - Returns platform permissions categorized by module (`participants`, `speakers`, `programme`, `announcements`, `attendance`, `venues`, `transport`, `volunteers`, `roles`, `reports`, `settings`).
   - Each item includes `id`, `code`, `name`, `description`, `module`.

2. **Inspect Role Permissions (`GET /roles/:roleId/permissions`)**:
   - Returns role metadata along with assigned permissions (`id`, `code`, `name`, `description`, `module`).
   - Rejects non-existent or foreign-conference roles with `404 ROLE_NOT_FOUND`.

3. **Replace Role Permissions (`PUT /roles/:roleId/permissions`)**:
   - Full replacement semantics: updates the complete set of permissions assigned to the custom role.
   - Enforces system role protection: modifying permissions of built-in system roles returns `400 SYSTEM_ROLE_PROTECTED`.
   - Concurrency-safe: transactional update replacing existing `RolePermission` records.
   - Audit: Recorded transactionally as `role.permissions_updated` with `addedPermissions`, `removedPermissions`, `previousPermissionIds`, and `newPermissionIds`.

### Member Role Assignment & Effective Access Management (Step 8.15.4)

1. **Conference Member Directory (`GET /users`)**:
   - Lists conference members with user identity (first name, last name, email), membership status, joined date, assigned roles (with `id`, `code`, `name`, `isSystemRole`, `isActive`), and effective permission counts.
   - Filtering & Search: Supports search (`q` on name and email), role code filter (`role`), and membership status filter (`status`).
   - Sorting & Pagination: Supports `sortBy` (`name`, `email`, `joinedAt`, `createdAt`) and `sortOrder` (`asc`, `desc`), with standard limit/offset pagination.

2. **Member Access Detail (`GET /users/:membershipId`)**:
   - Full breakdown for the specified member: user profile, membership status, assigned conference roles, inherited permissions (deduplicated across active roles), direct permission overrides (`MembershipPermissionOverride`), effective permissions ($E = (R \cup G) \setminus D$), and recent audit entries.
   - Tenant isolation: Non-existent or cross-conference memberships return `404 MEMBERSHIP_NOT_FOUND`.

3. **Assign & Revoke Member Roles (`PUT /users/:membershipId/roles`)**:
   - Replacement semantics: Accepts an array of role identifiers (`roleIds` and/or `roleCodes`). De-duplicates inputs and replaces existing `MembershipRole` records atomically.
   - Deactivated role protection: Rejects assignment of inactive roles with `400 INACTIVE_ROLE_ASSIGNMENT_PROHIBITED`.
   - Foreign role protection: Rejects roles outside the current conference edition with `400 INVALID_ROLE_SELECTION`.
   - Self-modification protection: Administrators cannot modify their own roles (`400 SELF_MODIFICATION_PROHIBITED`).
   - Privilege escalation guard: An administrator cannot grant a role that possesses permissions not granted to the acting administrator (`403 PRIVILEGE_ESCALATION_DENIED`).
   - Last administrator protection: Revoking the `ADMINISTRATOR` role from the sole remaining active administrator in the conference edition returns `409 LAST_ADMINISTRATOR_PROTECTION`.
   - Concurrency serialization: Uses a PostgreSQL advisory transaction lock keyed on `hashtext('role_assignment:' || conferenceEditionId)` to serialize concurrent assignments and prevent race conditions without table-level locking.
   - Immediate authorization enforcement: Changes take effect on the very next authorized HTTP request; no session destruction or token re-minting required.
   - Audit trail: Transactionally logs `membership.roles_updated` with `addedRoles`, `removedRoles`, `previousRoleIds`, `newRoleIds`, operational `reason`, and actor metadata.

---

## 6. Admin Web UI & Components (Step 8.15.6)

Located under **Settings → Users & Access** (`/dashboard/settings/access`):

1. **Users & Access Directory** (`/dashboard/settings/access/page.tsx`):
   - Executive metrics: Conference Members, Configured Roles, Members with Overrides (current page).
   - Live search (name, email, registration ID), role filter, status filter, and limit/offset pagination.
   - `AccessUserTable`: Displays member identity (name, email), registration ID, membership status badge, assigned role chips (with clear `(Inactive)` badges for deactivated roles), effective permission count with icon, override indicators, and direct "Manage Access" action links.
   - Empty, loading, and error states with a retry button.

2. **User Access Detail** (`/dashboard/settings/access/[membershipId]/page.tsx`):
   - Member identity overview (avatar initial, full name, email, registration ID, status badge, joined date).
   - Self-modification security alert if the logged-in administrator is viewing their own profile, with write actions disabled.
   - Access metrics bar: Assigned Roles count, Effective Permissions count, Direct Grants count, Direct Denies count.
   - **Role Assignments Tab** (`RoleAssignmentPanel`):
     - Interactive role selection with system role indicators and deactivated role safeguards.
     - Disallows selecting or adding deactivated roles.
     - Dynamic **Change Summary** card showing current roles, proposed roles, added roles (`+ RoleName`), removed roles (`- RoleName`), and an immediate-effect notice.
     - Explicit confirmation checkbox ("I confirm applying these role changes immediately").
     - Optional audit reason input.
     - Graceful error mapping for `PRIVILEGE_ESCALATION_DENIED`, `LAST_ADMINISTRATOR_PROTECTION`, `INACTIVE_ROLE_ASSIGNMENT_PROHIBITED`, `SELF_MODIFICATION_PROHIBITED`, `INVALID_ROLE_SELECTION`, and `VALIDATION_ERROR`.
     - Preserves user selections on failure.
     - Duplicate submission prevention (`isSaving` disables all buttons and inputs).
     - Read-only mode for administrators with `role.read` only (without `role.manage`).
   - **Permission Matrix Tab** (`PermissionMatrix`):
     - Permissions grouped by functional module with 3-state control (`Default`, `Grant`, `Deny`).
     - Status badges: `Inherited (Role)`, `Direct Grant`, `Direct Deny`, `Role Default (Unassigned)`.
     - Read-only protection when `canManage` is false.
   - **Permission Preview Modal** (`PermissionPreviewDialog`):
     - Simulated permission diff showing current vs proposed count, newly granted, and newly denied permissions.
   - **Access Audit History Tab** (`AccessAuditHistory`):
     - Immutable audit log table with timestamps, actions (e.g. `membership.roles_updated`, `PERMISSION_OVERRIDES_UPDATED`), performed by actor, reason, added roles, removed roles, and metadata diffs.

3. **Settings Hub Integration** (`/dashboard/settings/page.tsx`):
   - Preserves all 9 baseline setting placeholders required by existing tests.
   - Displays a dynamic shortcut banner linking authorized admins directly to `/dashboard/settings/access`.

---

## 7. Verification Results

- **Backend Integration Tests**: 27 test files passed (213 tests), including 31 comprehensive tests in `access-management.test.ts`.
- **Admin Web Tests**: 58 test files passed (230 tests), including:
  - `role-assignment-panel.test.tsx` (10 tests)
  - `access-user-table.test.tsx` (5 tests)
  - `permission-matrix.test.tsx` (4 tests)
  - `access-api.test.ts` (8 tests)
  - `page.test.tsx` (3 tests)
  - `[membershipId]/page.test.tsx` (6 tests)
- **Typecheck & Build**:
  - `apps/backend`: 0 TypeScript errors, build passes.
  - `apps/admin-web`: 0 TypeScript errors, ESLint clean, Turbopack production build passes (17 static and dynamic routes compiled).
- **Security Audit**: 0 vulnerabilities found across all workspaces.

- **Backend Integration Tests**: 27 test files passed (185 tests), including 11 comprehensive tests in `access-management.test.ts`.
- **Admin Web Tests**: 58 test files passed (221 tests), including API client tests, component tests, and page tests for access management.
- **Typecheck & Build**:
  - `apps/backend`: 0 TypeScript errors, build passes.
  - `apps/admin-web`: 0 TypeScript errors, Turbopack production build passes.
- **Security Audit**: 0 vulnerabilities across all workspaces.

