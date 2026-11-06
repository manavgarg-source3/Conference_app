# Conference-scoped RBAC architecture

## Trusted authorization context

Authentication middleware verifies a signed access token and confirms its session and user are still active. `createAuthorizationContextMiddleware` then resolves the conference edition from a server-controlled route resolver and loads the current active membership and its role permissions from PostgreSQL. It constructs a request-scoped context containing user ID, session ID, organization ID, edition ID, membership ID, and the deduplicated permission codes.

Client-supplied user IDs, organization IDs, membership IDs, role names, and permissions are never used to establish authority. A globally authenticated user without an active membership in the requested edition receives 403. A revoked/expired session or invalid access token receives 401. There is no global administrator bypass.

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Authentication middleware
    participant Z as Authorization context middleware
    participant D as PostgreSQL
    participant P as Permission guard
    C->>A: Bearer access token
    A->>D: Verify active user session
    D-->>A: Active session and user
    A->>Z: Verified principal
    Z->>D: Resolve active membership for server-resolved edition
    D-->>Z: Organization, membership, roles and permissions
    Z->>P: Request-scoped authorization context
    P->>P: Check required permission codes (ALL or ANY)
    alt Permission granted
        P-->>C: Continue to route
    else Missing membership or permission
        P-->>D: Write scoped denial audit when membership context exists
        P-->>C: 403 generic forbidden response
    end
```

## Tenant isolation

- Organization scope is derived through `ConferenceEdition.organizationId`, not supplied by the client.
- Membership, role, and role-permission joins are constrained to the resolved edition.
- Existing compound foreign keys prevent cross-edition membership-role and role-permission links.
- Cross-organization conference access requires its own active membership and permission in that conference edition.
- Membership suspension, user suspension, role revocation, and permission revocation take effect on the next request because authorization is resolved from the database per request.

## Safe role assignment

The authorization service exposes transaction-backed role assignment, revocation, and custom-role permission change helpers. Each operation reloads the actor’s active session, membership, and permissions; requires `role.manage`; checks the target membership and role belong to the same edition; and records an audit event. A role can be granted only if every permission on it is already held by the actor, and a permission can be granted to a custom role only if the actor already holds it. Seeded system roles cannot be modified through the permission-change helper. This denies participant self-elevation, volunteer role assignment, cross-edition assignment, and privilege escalation. No role-management HTTP API is included in this step.

The initial data seed defines roles and grants; it does not assign new user memberships to roles. Application code that changes permission links must add an equally scoped transactional service and audit event before exposing an API.

## Audit events

- Permission denials with a resolved membership are persisted as `auth.permission_denied`; failed writes are logged with request ID only.
- Role grants/revocations are persisted as `role.assigned` and `role.revoked`.
- Sensitive administrative reads can call `recordSensitiveAdministrativeAccess` after a successful permission check. Routine reads should not be logged.
- Membership suspension/reactivation and permission changes currently have no mutation APIs; those future services must write tenant-scoped audit records in the same transaction as the change.
- No credential, JWT, refresh token, or request body is included in these events.

## Threat model and current limits

The middleware protects against forged request identity fields, missing or inactive memberships, stale session tokens, cross-conference role links, and privilege escalation through role grants. Authorization decisions are not cached across requests. This costs a database read per request but ensures changes take effect promptly.

RBAC is not a complete production security review. Row-level security is not enabled; safety depends on using the scoped service/middleware for every conference route. There is no break-glass administrator, fine-grained record ownership policy beyond the listed permissions, role-management API, or centralized policy test for every future endpoint. The in-memory rate limiter and deployment controls remain separate concerns. Review and test each new route before release.
