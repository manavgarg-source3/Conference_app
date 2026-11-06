# API contract

All endpoints are versioned under `/api/v1`.

## `GET /api/v1/health`

Returns HTTP 200 when the backend process can serve requests. This is a process liveness signal only; it does not check PostgreSQL or other dependencies.

```json
{
  "success": true,
  "message": "Service healthy",
  "data": {
    "service": "backend",
    "status": "healthy",
    "timestamp": "2026-10-30T00:00:00.000Z"
  },
  "requestId": "request-correlation-id"
}
```

The timestamp is generated per response. `requestId` is also returned as the `X-Request-ID` response header.

## Error envelope

Errors use a stable top-level shape. Production responses never contain stack traces or internal exception details.

```json
{
  "success": false,
  "message": "Route not found",
  "error": { "code": "ROUTE_NOT_FOUND" },
  "requestId": "request-correlation-id"
}
```

Current error codes include `ROUTE_NOT_FOUND`, `CORS_ORIGIN_DENIED`, `VALIDATION_ERROR`, `RATE_LIMITED`, `AUTHENTICATION_FAILED`, `FORBIDDEN`, `ACCOUNT_LINK_REQUIRED`, `REGISTRATION_ID_CONFLICT`, `PARTICIPANT_CONFLICT`, `INVALID_INVITATION`, `INVITATION_UNAVAILABLE`, `INVITATION_DELIVERY_FAILED`, and `INTERNAL_SERVER_ERROR`. Clients should use the HTTP status and `error.code`; message text is intended for display and may change.

## `POST /api/v1/admin/conferences/:conferenceEditionId/participants`

Requires a valid Bearer access token, a live session, an active membership in the selected edition, and both `participant.create` and `invitation.create`. Identity, organization, and edition authorization are resolved server-side. There is no public participant-registration route.

```json
{
  "name": "Asha Sharma",
  "email": "asha@example.org",
  "phone": "+91 9876543210",
  "registrationId": "IIIC-2027-0042",
  "affiliation": "Example University",
  "designation": "Research Fellow",
  "department": "Innovation Studies",
  "country": "India",
  "participantCategory": "RESEARCHER"
}
```

All fields except `phone`, `affiliation`, `designation`, `department`, and `country` are required. Registration IDs are trimmed, uppercased, and limited to 80 characters from letters, digits, `.`, `_`, `/`, and `-`. Unknown fields such as `password`, `userId`, status, role, and permission data are rejected.

The API creates a pending global user, pending edition membership, participant profile, Participant role assignment, and audit entry in one PostgreSQL transaction. A matching global email is never linked automatically; it returns 409 `ACCOUNT_LINK_REQUIRED` with no information about the account’s conference memberships. A duplicate registration ID in the selected edition returns 409 `REGISTRATION_ID_CONFLICT`. Concurrent unique-key conflicts are mapped to safe 409 errors.

On successful invitation delivery, the API returns 201 and `data.invitationDeliveryStatus: "SENT"`. If invitation issuance or email delivery fails after the creation transaction commits, it returns 201 with `invitationDeliveryStatus: "FAILED"`; the participant remains pending, the failure is audited, and any undelivered invitation is revoked. Do not retry participant creation for that response. The raw activation token is never returned. The local development email adapter writes the message under ignored `.local-mail/`; test/production modes fail closed until a provider is configured.

The safe response contains only participant ID, membership ID, registration ID, name, email, category, membership status, and invitation delivery status. It includes no credentials, tokens, or internal permission context. The route is limited to 10 requests per IP in 15 minutes.

## `GET /api/v1/admin/conferences/:conferenceEditionId/participants`

Requires a valid Bearer access token, a live session, an active membership in the selected edition, and `participant.read`. The endpoint returns participant memberships with a participant profile in that edition; other editions and non-participant memberships are excluded. Reads are audited and responses use `Cache-Control: no-store`. It is limited to 120 requests per IP in 15 minutes.

Supported query parameters:

| Parameter | Behavior |
| --- | --- |
| `page` | 1-based page number; defaults to 1 (maximum 10,000) |
| `limit` | Results per page; defaults to 25, maximum 100 |
| `search` | Case-insensitive partial match on name, normalized email, or registration ID (1–120 characters) |
| `category` | Exact participant category |
| `membershipStatus` | `PENDING`, `ACTIVE`, `SUSPENDED`, or `CANCELLED` |
| `accountStatus` | `PENDING`, `ACTIVE`, `SUSPENDED`, or `LOCKED` |
| `activationStatus` | `ACTIVATED` when the email is verified, otherwise `PENDING` |
| `registeredFrom`, `registeredTo` | Inclusive ISO calendar dates (`YYYY-MM-DD`) filtering membership creation time; either bound may be omitted |
| `sortBy` | `createdAt` (default), `name`, or `registrationId` |
| `sortOrder` | `asc` or `desc` (default `desc`) |

Unknown query parameters and unsupported enum values are rejected. Sort fields are allowlisted and ties have a stable secondary order. Search treats `%` and `_` as literal characters. The response includes `data.participants` and `data.pagination` (`page`, `limit`, `total`, `totalPages`). The participant projection contains profile and account state fields only; it does not include credentials, tokens, role assignments, or other conference memberships.

## `GET /api/v1/admin/conferences/:conferenceEditionId/participants/:membershipId`

Uses the same live-session, edition-membership, and `participant.read` checks as the directory list. The `membershipId` must identify a participant membership with a profile in the requested edition. Missing, malformed, and out-of-edition IDs all return the same `404 PARTICIPANT_NOT_FOUND` response. Successful reads are audited and return the same safe participant projection as the list endpoint.

## `GET /api/v1/auth/activation/verify`

Provide the raw one-time activation token in `Authorization: Bearer <token>`. It is accepted in a header to keep it out of API query strings and backend request logs. Responses use `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.

```json
{
  "success": true,
  "message": "Invitation status checked",
  "data": {
    "valid": true,
    "expiresAt": "2026-11-05T00:00:00.000Z",
    "conference": {
      "name": "IGNOU Innovation Information Conclave 2027",
      "startDate": "2027-01-12T00:00:00.000Z",
      "endDate": "2027-01-14T00:00:00.000Z",
      "venueName": null
    }
  },
  "requestId": "request-correlation-id"
}
```

Invalid, expired, revoked, consumed, or ineligible tokens return HTTP 200 with `data.valid: false`, `expiresAt: null`, and `conference: null`. The endpoint reveals no user or membership data. It is limited to 10 requests per IP in 15 minutes.

## `POST /api/v1/auth/activate`

```json
{
  "invitationToken": "<one-time-token-from-the-invitation>",
  "password": "a-long-user-chosen-password",
  "passwordConfirmation": "a-long-user-chosen-password"
}
```

The password must contain at least 12 characters and fit within the Argon2 input limit. A valid request atomically consumes the invitation, sets the user's password hash, verifies the invited email, activates the user and pending membership, and records an audit event. It does not issue a login session. Successful response data is `{ "activated": true }`. Invalid, expired, revoked, consumed, or ineligible invitations share a generic `INVALID_INVITATION` response. The route is limited to 6 requests per IP in 15 minutes.

There is no public participant-registration or standalone invitation-issuance endpoint. Administrator issuance/resend is currently an internal service that requires a trusted authenticated user/session principal and same-edition `invitation.create` permission. The admin participant-creation API is documented below.

## Login and token transport

### `POST /api/v1/auth/login`

```json
{
  "identifier": "participant@example.com",
  "password": "the-participant-chosen-password",
  "conferenceEditionId": "optional-edition-uuid-for-scoped-email-login"
}
```

For registration-ID login, `identifier` is the conference registration ID and `conferenceEditionId` is required. Lookup is scoped to that exact edition and active membership. Email login can optionally name an edition; when supplied, the account must have an active membership there. Without it, the account must have at least one active conference membership. Pending, suspended, locked, unverified, wrong-password, unknown-identifier and ineligible-membership failures all return HTTP 401 with `AUTHENTICATION_FAILED`.

Login is limited to 5 attempts per IP in 15 minutes. Five incorrect passwords for a known account in a 15-minute window block further login for that account for 15 minutes. Account state, identifier, password and tokens are never written to request logs.

The response includes a 10-minute access JWT. If the request has an allowed configured browser `Origin`, the 30-day absolute refresh token is set only as the `__Host-conference-refresh` cookie (`Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`, no `Domain`) and is omitted from JSON. Browser requests must use credentials mode (`credentials: 'include'`). The access token is returned in JSON and should be held in memory by the web client.

Requests without an `Origin` use the native-client transport: both access and refresh tokens are returned in JSON. Native applications must store them in OS-backed secure storage (iOS Keychain / Android Keystore-backed storage), not AsyncStorage or other unencrypted preferences. Responses use `Cache-Control: no-store`.

### `POST /api/v1/auth/refresh`

Browser clients send the refresh cookie with an allowed `Origin` and an empty JSON body. The response includes a new access token and rotates the cookie; the refresh token is not returned in JSON. Native clients send `{ "refreshToken": "<opaque-token>" }` and receive the new refresh token in the response JSON. Refresh is limited to 20 requests per IP in 15 minutes.

Every successful refresh consumes the previous token and returns a new token. Reuse of a consumed token revokes that device's whole session family. The family has an absolute expiry and rotation does not extend it. Clients must serialize refresh requests; duplicate concurrent refreshes intentionally trigger reuse detection and can revoke that device session.

## Authenticated session APIs

Send the access token as `Authorization: Bearer <access-token>`.

- `POST /api/v1/auth/logout` revokes the current device session family, clears the refresh cookie, and returns `204`. Repeating logout with the same still-valid signed access token is safe and also returns `204`.
- `POST /api/v1/auth/logout-all` revokes all of the user's active device sessions, clears the refresh cookie, and returns `204`. Existing access tokens fail session validation on their next request.
- `GET /api/v1/auth/me` returns the authenticated user's safe profile, current session metadata, and that user's active conference memberships with their own edition-scoped role names/codes.

## Attendance

Administrative attendance endpoints are conference-scoped under `/api/v1/admin/conferences/:conferenceEditionId/attendance`. They provide `GET /overview`, `GET /reports`, `GET /events`, `GET /events/:attendanceId`, `POST /check-in`, `POST /check-out`, `GET /history/:registrationId`, `PATCH /events/:attendanceId`, `GET /sessions`, `GET /sessions/:sessionId`, `POST /sessions/:sessionId/mark`, and `POST /scan`. The caller needs the operation-specific permission for the selected edition. See [Attendance management](./attendance-management.md) for request shapes, token security and lifecycle policy.

An active participant can request a short-lived token from `GET /api/v1/conferences/:conferenceEditionId/attendance-token`. The token is only accepted by an authorized attendance operator's scan endpoint.
- `GET /api/v1/auth/sessions` returns only the authenticated user's active session metadata. It never returns token hashes or refresh tokens.
- `DELETE /api/v1/auth/sessions/:sessionId` revokes that session's whole family only if it belongs to the authenticated user. It returns `204` for unknown or other-user session IDs as well, avoiding an ownership oracle.

No general admin session-management endpoint or business feature APIs are included. Conference feature routes must use the RBAC middleware described in [the authorization guide](./authorization-middleware.md).
