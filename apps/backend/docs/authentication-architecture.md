# Authentication Architecture (Steps 5.1–5.3)

This backend now has password/token/session primitives, invited-account activation, login, refresh, logout, session-management APIs, and conference-scoped RBAC infrastructure. Public participant registration, password reset, and mobile/web UI remain out of scope. The admin participant creation endpoint is described in [the API contract](./api.md). RBAC helpers are not yet mounted across all future business feature routes; review and protect each route before release.

## Credentials and token lifetimes

- Passwords use Argon2id (19,456 KiB, two passes, parallelism one by default) and are never logged or stored in plaintext. Unknown users receive a dummy Argon2id verification to reduce timing differences.
- Access tokens are HS256 JWTs with `sub` user UUID, `sid` session-row UUID, `iss`, `aud`, `iat`, `exp`, and `jti`. They contain no email, name, roles, or conference data. Verification checks the algorithm allow-list, issuer, audience, required claims, expiry, maximum age, and configured clock skew. Default lifetime: 10 minutes.
- Refresh tokens contain 32 random bytes encoded as base64url. PostgreSQL stores only a SHA-256 hash. Rotation consumes the old row and inserts the next generation in a transaction while preserving the family's absolute expiry (default 30 days).
- Each device gets an independent token family. PostgreSQL locks the user and refresh-token rows during rotation/logout to serialize state transitions. Reuse of a revoked token revokes active generations in that family. Clients should serialize refresh calls; concurrent use of one old token is treated as replay and signs out that device.

## Login and brute-force controls

`POST /api/v1/auth/login` accepts an email or a conference registration ID. A registration ID is looked up only with its required conference edition and an active membership; it is not used as a global identity key. Email login can optionally be scoped to an edition. If omitted, the user must still have at least one active conference membership. Only active, email-verified accounts with a correct Argon2id password can receive a session.

Unknown identifiers, wrong passwords, pending/unverified/suspended/locked accounts, and inactive or mismatched memberships receive the same `AUTHENTICATION_FAILED` response. Login is limited to five requests per IP per 15 minutes. Five incorrect passwords for a known account within 15 minutes block login for that account for 15 minutes. The account counter and block timestamps are stored on `User`, updated under a PostgreSQL row lock, and reset after successful login.

Known-account login failures and successes are written to `AuditLog`; unknown identifiers generate a generic security log event. Neither path records raw identifiers, passwords, access tokens, or refresh tokens. Audit data includes only safe reason/method codes and, when available, IP and user-agent metadata.

## Browser and native token transport

An exact configured browser `Origin` selects browser transport. The refresh token is set only as a host-only `__Host-conference-refresh` cookie with `Secure`, `HttpOnly`, `SameSite=Strict`, and `Path=/`; it is omitted from JSON. The access token is returned in the response body and should be held in web-client memory, not local storage. Browser requests must use `credentials: 'include'`. CORS allows credentials only for explicitly configured origins.

Requests without an `Origin` use the native transport: access and refresh tokens are returned in JSON. Mobile apps must store them in OS-backed secure storage (iOS Keychain and Android Keystore-backed storage), never unencrypted preferences or AsyncStorage. No mobile client code is included.

The cookie strategy expects the web app and API to be same-site. `SameSite=Strict` will not work for a cross-site deployment; such a deployment needs a reviewed CSRF design and cookie policy before launch. Cookies are always `Secure`, including local browser development; use a browser that treats localhost as a secure context or exercise native JSON transport locally.

## Authentication and membership middleware

`createAuthenticationMiddleware` validates the bearer JWT, looks up the exact `sid` row, verifies it belongs to `sub`, checks that it is unrevoked/unexpired, and checks that the user is active. It attaches a trusted principal (`userId`, `sessionId`, token ID and timestamps) to the Express request. `requireActiveConferenceMembership` checks the principal against an active membership for the edition resolved by the route; request-body `userId` or role values are never trusted.

Protected authentication/session endpoints use the middleware. Future conference routes must compose authentication, the database-backed authorization context, and a permission guard. See [the authorization middleware guide](./authorization-middleware.md).

Each protected request performs a PostgreSQL session/user lookup. This gives prompt revocation visibility and avoids cache staleness, at the cost of an extra database round trip and making authenticated requests depend on PostgreSQL availability. A short-lived cache could reduce load later but would create a documented revocation delay. Do not add one without an explicit consistency decision.

## Logout and session listing

Logout revokes the current session's family. Logout-all revokes every active family for the user. `GET /auth/sessions` lists only active sessions for the authenticated user, omitting all credential hashes. Deleting a session checks ownership in the database and revokes the entire family; unknown and cross-user IDs have the same empty `204` response. Successful revocations are audited. The logout handlers permit a still-valid signed JWT whose session row is already revoked so repeat logout remains idempotent; all other authenticated routes require a live row.

## Sequence diagrams

### Login

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth API
    participant D as PostgreSQL
    participant H as Argon2id and JWT services
    C->>A: Email or registration ID, password, optional edition
    A->>D: Resolve email or exact edition membership
    A->>H: Verify password (dummy hash for unknown user)
    A->>D: Check active account/membership; create session
    A->>D: Update last login and write success audit event
    A->>H: Sign short-lived access JWT with session ID
    alt Configured browser Origin
        A-->>C: Access JWT JSON + Secure HttpOnly refresh cookie
    else Native request without Origin
        A-->>C: Access JWT + opaque refresh token JSON
    end
```

### Refresh

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth API
    participant D as PostgreSQL
    C->>A: Refresh cookie (web) or refresh token (native)
    A->>D: Hash token; lock user and token rows
    alt Current token is live and account active
        A->>D: Revoke old generation; insert next generation; commit
        A->>A: Sign access JWT for new session row
        A-->>C: Access JWT + rotated cookie or JSON refresh token
    else Revoked token is replayed
        A->>D: Revoke active family rows
        A-->>C: Generic authentication failure
    else Missing, expired or inactive
        A-->>C: Generic authentication failure
    end
```

### Logout

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth API
    participant D as PostgreSQL
    C->>A: Signed access JWT
    A->>D: Validate live session (or signed prior session for idempotent logout)
    A->>D: Lock user/session; revoke current family or all families; audit
    A-->>C: 204; clear browser refresh cookie
    C->>A: Later protected request with revoked access JWT
    A->>D: Session row is revoked
    A-->>C: 401 Authentication required
```

## Configuration and operations

`ACCESS_TOKEN_SECRET` must be a unique base64url key with at least 256 bits; there is no fallback. Use a secret manager in deployment. Rotating the current HMAC key invalidates existing access JWTs; a future `kid` key set can support overlap. Refresh tokens remain independent and should be revoked through sessions when responding to compromise.

The per-IP `express-rate-limit` store is in-memory and per process. Use a shared store before horizontal scaling. Account login lockout is database-backed. Express does not trust forwarded headers by default; configure proxy trust only for the known production topology or IP-based limits/log metadata will reflect the proxy address.

## Threats and known limits

| Threat | Current mitigation | Remaining work |
| --- | --- | --- |
| Offline password cracking | Argon2id; no plaintext password storage | Benchmark production work factors; password reset/recovery |
| Credential stuffing | Generic failures, per-IP limit, database account lockout | Shared distributed IP limiter, monitoring/alerting |
| Stolen access token | 10-minute lifetime; signature and claim validation; DB session check | Client XSS controls and platform secure-storage implementation |
| Stolen/replayed refresh token | Hash at rest, rotation, row locks and family revocation | Client refresh serialization; operational cleanup/alerts |
| CSRF against web refresh cookie | Host-only Secure HttpOnly SameSite=Strict cookie; exact CORS origin list | Same-site deployment required; separate CSRF design if cross-site |
| Cross-user session revocation | Every session operation is constrained by authenticated user ID | Review when adding admin session tools |
| Account enumeration | Same public login failures and dummy password verification | Review timing and abuse telemetry under real production load |
| Key compromise | Dedicated secret and short JWT expiry | Secret-manager rotation drills and overlapping key support |

No production email provider is configured, and the earlier activation flow fails closed outside development. There is no password reset, MFA, distributed rate-limit store, key-overlap rotation, or deployment proxy configuration. RBAC infrastructure is not a complete production security review; see [RBAC architecture](./rbac-architecture.md). Passing tests do not make this production-ready.
