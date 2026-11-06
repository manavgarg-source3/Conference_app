# Announcement Management (Step 8.7)

Status: implemented, pending review. This is not a production-readiness approval.

## Architecture and data

Announcements are scoped to a `ConferenceEdition` and carry the same `organizationId` as that edition. Composite foreign keys bind the edition, author membership, target tracks and recipient memberships to the same conference. The existing `ConferenceMembership`, `MembershipRole`, participant/speaker profiles, programme tracks and audit log are reused.

`AnnouncementAudience` stores the selected audience categories; `AnnouncementTrack` stores selected programme tracks; `AnnouncementRecipient` stores one snapshot row for each membership. Its `(announcementId, membershipId)` primary key prevents duplicates even when one membership matches several selected audiences. Recipient rows contain no duplicate name, email or other personal data.

Track-specific audiences resolve to active Track Chair memberships for selected tracks and active memberships of confirmed speakers assigned to sessions in those tracks. There is no participant-to-track enrollment model, so participants are not inferred as track members. This can be expanded if the platform later introduces explicit track enrollment.

## Lifecycle and content policy

| Current status | Allowed action | Result |
| --- | --- | --- |
| DRAFT | Edit | DRAFT |
| DRAFT | Schedule | SCHEDULED |
| DRAFT | Publish now | PUBLISHED |
| SCHEDULED | Reschedule | SCHEDULED |
| SCHEDULED | Publish now / due-time publish | PUBLISHED |
| SCHEDULED | Cancel | CANCELLED |
| PUBLISHED | Archive | ARCHIVED |

Cancelled and archived announcements cannot be published again. Published content is immutable; publish a corrected announcement instead. Published records are never hard-deleted through the API. Expired and archived announcements disappear from member feeds while recipient/read history remains stored. Scheduled content whose expiry has already passed is cancelled without creating recipients.

Body content is plain text. It is rendered as React text with preserved line breaks; arbitrary HTML is not accepted or rendered. Limits: title 3–180 characters, summary 0–300 characters, body 1–20,000 characters.

## Audience and recipient snapshot

The selected audience categories form a union. A membership matching multiple categories is resolved once. Categories map to active conference memberships as follows:

| Category | Recipient rule |
| --- | --- |
| ALL_MEMBERS | Every active membership with an active user in the edition |
| PARTICIPANTS | Participant profile, participant membership type, or PARTICIPANT role |
| SPEAKERS | Speaker profile or SPEAKER role |
| VOLUNTEERS | VOLUNTEER role |
| ORGANIZERS | ADMINISTRATOR or ORGANIZER role; requires `announcement.target.admin` or full `announcement.manage` |
| TRACK_SPECIFIC | Track chairs and session speakers associated with the selected active tracks |

Immediate publication resolves and inserts recipients in the same transaction as setting `PUBLISHED`, `publishedAt`, and the audit event. Scheduled publication resolves the audience only when it becomes due, so memberships activated after initial scheduling can be recipients. Snapshot records are retained if a membership is later suspended or revoked; an inactive membership cannot authenticate to view or change its receipt.

## Scheduler and operations

There is no pre-existing queue, worker, or scheduler dependency. `AnnouncementScheduler` runs in the backend server process and polls PostgreSQL every 15 seconds, processing at most 25 due rows per poll. Each row is claimed with `SELECT … FOR UPDATE SKIP LOCKED`; publication and recipient creation are transactional. Concurrent backend instances can poll safely. A failed transaction rolls back and leaves the announcement scheduled for the next poll, which retries indefinitely and logs the failed item. No in-memory timer is the source of truth; restart recovery comes from querying persisted `SCHEDULED` rows.

Operationally, keep at least one backend server process running and connected to PostgreSQL. Delivery may be delayed by up to one poll interval plus batch processing. Monitor recurring scheduler error logs and database connectivity. The scheduler publishes announcements only; no email, SMS, or push provider is invoked. A future delivery design can consume a separate transactional outbox/event after publication, with delivery state and retries independent from `Announcement.status`; this step deliberately does not create that infrastructure.

## APIs

All responses use `{ success, data, requestId }` envelopes. All request bodies, query strings and IDs are validated with strict Zod schemas.

Administration (requires conference-scoped announcement permissions):

- `GET /api/v1/admin/conferences/:conferenceEditionId/announcements` — paginated directory, search, status/priority and publication date filters, dashboard metrics.
- `GET /api/v1/admin/conferences/:conferenceEditionId/announcements/audiences` — available targets, active tracks and edition timezone.
- `POST /api/v1/admin/conferences/:conferenceEditionId/announcements` — create a draft.
- `POST /api/v1/admin/conferences/:conferenceEditionId/announcements/publish` — atomically create and immediately publish, including recipient snapshot and audit events.
- `GET /api/v1/admin/conferences/:conferenceEditionId/announcements/:announcementId` — details without recipient identities.
- `PATCH /api/v1/admin/conferences/:conferenceEditionId/announcements/:announcementId` — edit drafts only.
- `POST .../:announcementId/schedule` — schedule or reschedule.
- `POST .../:announcementId/publish` — publish immediately.
- `POST .../:announcementId/cancel` — cancel a scheduled announcement.
- `POST .../:announcementId/archive` — archive a published announcement.
- `GET .../:announcementId/analytics` — aggregate recipients, read/unread counts and read percentage.

Member APIs (require an active membership with `announcement.read`):

- `GET /api/v1/conferences/:conferenceEditionId/announcements` — visible published items, optional `read=read|unread`, pagination.
- `GET /api/v1/conferences/:conferenceEditionId/announcements/unread-count` — current membership's unread count.
- `GET /api/v1/conferences/:conferenceEditionId/announcements/:announcementId` — only if the current membership has a recipient row.
- `POST /api/v1/conferences/:conferenceEditionId/announcements/:announcementId/read` — idempotently mark the current recipient row read.

Drafts, scheduled items, archived items and expired items are never returned from member feeds. Read receipts are scoped to the authenticated membership; no endpoint returns another recipient's identity or receipt.

## RBAC matrix

All permissions are resolved by the existing conference-edition RBAC middleware. `announcement.admin.read` separates the administrator directory from member feed access (`announcement.read`).

| Role | Announcement grants |
| --- | --- |
| ADMINISTRATOR | All announcement permissions, including administrative targeting |
| ORGANIZER | Admin read, create, update, publish, schedule, archive and aggregate analytics; no administrative audience targeting |
| PARTICIPANT | Member read only |
| SPEAKER | Member read only |
| VOLUNTEER | Member read only |
| Other custom roles | No implicit announcement grants; permissions must be explicitly assigned |

The management UI navigation requires `announcement.admin.read` or `announcement.manage`. The backend independently checks every operation, audience capability and edition membership; hiding a link is not an authorization control.

## Privacy and audit

Edition and organization composite foreign keys prevent cross-conference recipient and track references. Active membership and active user status are rechecked at snapshot time. Organizer targeting is separately permission-gated. Admin directory and analytics expose author names and aggregate recipient counts only; recipient names, emails and per-recipient read status are not returned. Member endpoints require the caller's own recipient row. Every create, edit, schedule, reschedule, publish, cancellation, expiry-before-publish, and archive transition is audited.

## Future notification delivery

Publication is committed even if no delivery integration exists. A future delivery worker should consume a publication event/outbox in a separate transaction boundary, track per-channel delivery state and retry independently. Notification-provider failure must not revert or block the published announcement.

## Review and manual verification

Automated integration tests exercise lifecycle transitions, permission checks, conference isolation, audience deduplication, track targeting, late membership snapshot resolution, concurrent scheduler polling, expiry, read idempotency and aggregate analytics. Admin Web tests cover metrics, list filters, preview, permission-aware controls and loading/empty/error states. Manual browser verification remains required before approval.
