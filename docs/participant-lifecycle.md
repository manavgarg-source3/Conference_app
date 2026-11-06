# Participant lifecycle and import

## Existing capabilities

- `GET /api/v1/admin/conferences/:editionId/participants` already supports search, category, account, activation and membership filters, registered date bounds, pagination and three supported sorts.
- `GET /api/v1/admin/conferences/:editionId/participants/:membershipId` returns conference-scoped participant details.
- `POST /api/v1/admin/conferences/:editionId/participants` creates a pending account, membership, profile, participant role and audit event in one transaction, then sends an activation invitation synchronously.
- `InvitationService.issueOrResend` already validates target eligibility, rotates invitation tokens, persists token hashes, audits superseded invitations and revokes a new invitation after delivery failure.

## Added contracts and permissions

- `PATCH /api/v1/admin/conferences/:editionId/participants/:membershipId` requires `participant.update`. It edits only `ParticipantProfile` fields (`affiliation`, `designation`, `department`, `country`, `participantCategory`) in one transaction. Global user identity, membership status, registration ID and role assignments are excluded.
- `POST /api/v1/admin/conferences/:editionId/participants/:membershipId/resend-invitation` requires `invitation.create`, validates the pending target and is rate limited. Delivery is synchronous. The invitation row is committed before the email call; a failed delivery revokes that token and is audited. A membership row lock serializes attempts and protects against concurrent issuance.
- `POST /api/v1/admin/conferences/:editionId/participants/:membershipId/revoke` requires the new `participant.revoke` permission and a reason. Only the seeded `ADMINISTRATOR` role receives this permission. PENDING, ACTIVE and SUSPENDED memberships can transition to terminal CANCELLED; CANCELLED is terminal. Accounts with an ADMINISTRATOR role cannot be revoked through this endpoint. It retains the user, membership, profile and audit history, and revokes outstanding invitations atomically.
- `POST /api/v1/admin/conferences/:editionId/participants/import` accepts a strict JSON batch parsed from a CSV in the web client. It requires both `participant.create` and `invitation.create`, accepts at most 100 rows and uses a UUID idempotency key. Import is partial success: validation/duplicate failures are reported per row while each created participant and its row result commit atomically. A persisted batch and row ledger make retries resumable without creating duplicate memberships. Invitations are delivered synchronously after each row commits; failed deliveries leave the participant created and are included in the report.

## Import format and safety

CSV columns are `name,email,registrationId,participantCategory,phone,affiliation,designation,department,country`. The browser enforces `.csv`, a 1 MiB file limit and at most 100 data rows, then previews rows and submits normalized JSON. The server independently applies strict per-row validation, duplicate detection within the file, target-edition conflict checks and global account-link conflict checks. Matching emails never link to existing accounts. Import results contain row numbers, registration IDs and safe error codes only; raw rows, passwords and invitation tokens are not persisted or logged.

The batch key is unique within the conference edition and stores a digest of normalized input. Reusing a key with the same payload returns/resumes the prior batch; reusing it with different input returns a conflict. Completed row results are immutable, and the import ledger and participant creation share a transaction. Incomplete invitation delivery can be resumed by rotating the outstanding token and sending a new email; no raw token is recoverable from storage.

## Audit and isolation

Every service resolves authorization from the verified actor and target edition inside the transaction. Participant reads, edits, imports, invitation changes and revocation remain edition-scoped. Audits record actor, organization, edition, target and safe action metadata; revocation records its reason. Participant and invitation histories are retained.
