# Admin Web authentication

## Existing backend contract

The Express API exposes `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, and authenticated `GET /api/v1/auth/me`. Login accepts `{ identifier, password, conferenceEditionId? }`. For a browser request whose exact `Origin` is configured in backend `CORS_ORIGINS`, the backend returns a short-lived access JWT in JSON and sets the 30-day refresh token only as a `__Host-conference-refresh` cookie with `Secure`, `HttpOnly`, `SameSite=Strict`, and `Path=/`. Browser refresh rotates that cookie; logout revokes the current session family and clears it. See `apps/backend/docs/authentication-architecture.md` and `apps/backend/docs/api.md` for the authoritative contract.

## Current implementation

The login form validates with Zod and sends credentials directly to the documented API. The API client uses `credentials: 'include'`, normalizes errors, supports `AbortSignal`, and never logs request data. Access JWT state remains in React memory and is cleared on logout or refresh failure. Refresh cookies are never read by JavaScript and tokens are never persisted in Web Storage. The failure message is generic. There is no fake successful login. `.env.example` includes only a placeholder API URL.

To run browser auth locally, configure the backend CORS origin to exactly match the Admin Web origin. Since the backend cookie is `Secure`, local browser testing requires a secure context such as localhost. Production requires the Admin Web and API to be same-site; the backend documents that cross-site deployment needs a separate reviewed CSRF and cookie policy.

## Current limitations and required hardening

1. The access token exists only in memory. A page reload tries the API-host refresh cookie; this direct browser arrangement requires deployment and CORS/cookie settings to preserve the API's same-site cookie contract.
2. A client-side route gate is for user experience only. No sensitive data is rendered by the current dashboard. Every backend endpoint must continue enforcing authentication, live session, edition scope, and permissions.
3. The current backend has no same-origin BFF or server-readable Admin Web session contract. Before adding private Server Component data or claiming server-side dashboard protection, implement a reviewed BFF/session bridge that verifies the session server-side and forwards only the necessary cookies/tokens. Include CSRF protections for state-changing requests and review same-site deployment behavior.
4. Registration-ID login requires a conference edition UUID. The backend has no public edition-discovery endpoint and the UI has no configured edition chooser, so this flow is not yet complete. Email login follows the existing contract.
5. Password reset, MFA, remember-device controls, and role/edition selection are not implemented.

Do not store refresh tokens or access tokens in `localStorage`, `sessionStorage`, URLs, analytics, or logs. Never expose secret backend configuration through a `NEXT_PUBLIC_*` variable; the configured API base URL is an origin and is not a secret.
