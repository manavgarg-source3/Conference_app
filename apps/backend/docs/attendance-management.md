# Attendance management

Attendance is conference-edition scoped and uses the existing `ConferenceMembership` and `ParticipantProfile` identities. Speaker and volunteer assignment does not create attendance rows. Only active memberships with a participant profile are eligible.

## Separate lifecycles

`EventAttendance` stores venue visits. PostgreSQL's partial unique index permits at most one open visit per membership and edition while retaining any number of completed visits. Check-in can be repeated idempotently; check-out uses a conditional update so concurrent operators cannot close the same visit twice. Attendance mutations and their audit writes commit or roll back together; concurrent corrections use the record version and return a conflict if another operator saved first. An unmatched check-out returns `ATTENDANCE_CONFLICT`.

`SessionAttendance` is independent and unique by session and membership. It supports `PRESENT`, `ABSENT`, `LATE`, and `EXCUSED`. Published sessions accept marks; completed sessions are readable, cancelled/draft/scheduled sessions are not. Attendance outside the published session's time window is allowed for manual reconciliation; no automatic session attendance is inferred from venue entry or speaker assignment.

All instants are PostgreSQL `TIMESTAMPTZ` UTC. Admin Web formats event timestamps using the edition timezone. Membership suspension/revocation blocks new writes, but existing attendance and audit history remain retained and readable to authorized operators.

## Token and scanner security

`GET /api/v1/conferences/:editionId/attendance-token` issues a two-minute HS256 JWT for the caller's own active participant membership. Each token has a random `jti`, so repeated issuance cannot accidentally recreate a previously consumed token. It uses the independent `ATTENDANCE_TOKEN_SECRET` key, issuer `conference-platform-attendance`, audience `attendance-scan`, and binds the edition and membership. Login access/refresh tokens are not attendance tokens. QR claims contain opaque IDs, no personal data. The authenticated operator's conference authorization is independently resolved before `POST /api/v1/admin/conferences/:editionId/attendance/scan`; expired, wrong-audience, wrong-edition, revoked-membership, and invalid signatures are rejected. A SHA-256 token hash is uniquely recorded against the resulting visit; replay, attendance creation, and its audit record are handled transactionally. Raw tokens are never persisted or logged by application request serializers. Manual check-in accepts only the `MANUAL` method; QR submissions must use the permission-checked scan endpoint so they cannot bypass token replay tracking.

A QR can be copied or shared during its two-minute lifetime; QR scanning alone does not establish physical identity. Prefer rotating short-lived tokens and visual identity checks at the venue. Browser camera capture is not implemented; operators can paste a QR token or manually look up a registration ID.

## Authorization

| Operation | Permission |
| --- | --- |
| Event directory/history | `attendance.event.read` |
| Event check-in | `attendance.event.checkin` |
| Event check-out | `attendance.event.checkout` |
| Session directory | `attendance.session.read` |
| Session marks | `attendance.session.mark` |
| Corrections with reason | `attendance.correct` |
| Overview and aggregates | `attendance.report.read` |
| Signed QR scanning | `attendance.scan` |

The seed grants all attendance codes to administrators and check-in/out, session read/mark, event read, report read and scan to volunteers. Track Chair receives no attendance grants. Each API resolves the operator's active membership and permission codes for the path's conference edition.

## Audit, correction and retention

Attendance writes create append-oriented `AuditLog` events containing actor user, edition, operation, safe change metadata and correction reason. Correction updates preserve the prior values in the audit row; there is no hard-delete endpoint. Database access and backup retention follow the platform's organization retention policy; the platform has not configured a separate attendance expiry schedule. Keep attendance for the edition's operational and legally approved retention window, then apply the organization-approved retention process.

## API summary

- `GET /api/v1/admin/conferences/:editionId/attendance/overview`
- `GET /api/v1/admin/conferences/:editionId/attendance/reports?from=&to=&sessionId=` (date buckets in conference timezone and session/status counts)
- `GET /api/v1/admin/conferences/:editionId/attendance/events?page=&limit=&q=&status=`
- `GET .../attendance/events/:attendanceId`
- `POST .../attendance/check-in` with `{ registrationId, method: "MANUAL" }`
- `POST .../attendance/check-out` with `{ registrationId }`
- `GET .../attendance/history/:registrationId`
- `PATCH .../attendance/events/:attendanceId` with corrected timestamps and a required reason
- `GET .../attendance/sessions`
- `GET .../attendance/sessions/:sessionId?q=`
- `POST .../attendance/sessions/:sessionId/mark` with registration ID and status
- `POST .../attendance/scan` with `{ token }`

Aggregate overview exposes counts only. Directory APIs return participant name and registration ID for authorized operators. All administrative APIs are authenticated and conference-authorized.

## Mobile integration

The future mobile scanner can request a participant's short-lived token through the authenticated token endpoint and submit it to the same authenticated scan route. Keep token contents in memory, refresh frequently, avoid analytics/crash logs, and handle `duplicate`, `INVALID_ATTENDANCE_TOKEN`, and `ATTENDANCE_CONFLICT` as distinct outcomes. Camera scanning and offline queues require a separately reviewed mobile implementation.
