# Speaker Management Architecture & Implementation Guide

## Status: Implemented (Pending Review)
*Note: In accordance with project governance, this module is implemented but pending review; it is not yet marked production-ready.*

---

## 1. Overview & Architecture Decision

The Speaker Management module provides dedicated administrative capabilities for discovering, managing, and onboarding speakers for a selected conference edition without duplicating user accounts or fragmenting the multi-tenant identity model.

### Key Tenets
1. **Unified Identity Model**: Speakers are not parallel User entities. A speaker's profile is associated 1-to-1 with a conference edition's `ConferenceMembership`.
2. **Dual-Role Support**: A single user may be both a participant (with a `ParticipantProfile`) and a speaker (with a `SpeakerProfile`) in the same conference edition without duplicate user records or account fragmentation.
3. **Strict Tenant & Conference Scoping**: `SpeakerProfile` references `ConferenceMembership` via a composite foreign key `(membershipId, conferenceEditionId)` referencing `ConferenceMembership(id, conferenceEditionId)`. This guarantees at the database engine level that a speaker profile cannot cross conference boundaries.
4. **No Unsafe Account Linking**: External speaker onboarding strictly honors platform security boundaries. It rejects any attempt to automatically link an existing platform account by email without verified user authentication (`ACCOUNT_LINK_REQUIRED`).

---

## 2. Database Schema & Relationships

### `SpeakerStatus` Enum
```prisma
enum SpeakerStatus {
  DRAFT
  INVITED
  CONFIRMED
  DECLINED
  WITHDRAWN
}
```

### `SpeakerProfile` Model
```prisma
model SpeakerProfile {
  id                  String        @id @default(uuid()) @db.Uuid
  membershipId        String        @unique(map: "speaker_profile_membership_key") @db.Uuid
  conferenceEditionId String        @db.Uuid
  displayName         String?       @db.VarChar(200)
  bio                 String?       @db.Text
  designation         String?       @db.VarChar(160)
  affiliation         String?       @db.VarChar(240)
  department          String?       @db.VarChar(200)
  country             String?       @db.VarChar(100)
  expertise           String[]      @default([])
  websiteUrl          String?       @db.VarChar(2048)
  photoUrl            String?       @db.VarChar(2048)
  status              SpeakerStatus @default(DRAFT)
  internalNotes       String?       @db.Text
  createdAt           DateTime      @default(now()) @db.Timestamptz(3)
  updatedAt           DateTime      @updatedAt @db.Timestamptz(3)

  membership        ConferenceMembership @relation(fields: [membershipId, conferenceEditionId], references: [id, conferenceEditionId], onDelete: Cascade, onUpdate: Cascade)
  conferenceEdition ConferenceEdition    @relation(fields: [conferenceEditionId], references: [id], onDelete: Restrict, onUpdate: Cascade)

  @@unique([membershipId, conferenceEditionId], map: "speaker_profile_membership_edition_key")
  @@index([conferenceEditionId, status], map: "speaker_profile_edition_status_idx")
  @@index([conferenceEditionId, createdAt], map: "speaker_profile_edition_created_idx")
}
```

---

## 3. Speaker Lifecycle State Machine

Speakers transition through a controlled state machine to prevent illegal status changes or accidental state regression:

```
  [ DRAFT ] ───────────┬─────────────> [ WITHDRAWN ]
      │                │                     │
      ▼                │                     │
  [ INVITED ] ───┐     │                     │
      │   │      │     │                     │
      │   ▼      │     │                     │
      │ [DECLINED]     │                     │
      ▼          │     │                     │
 [ CONFIRMED ] ──┼─────┘                     │
      │          │                           │
      ▼          ▼                           ▼
  [ WITHDRAWN ] <────────────────────────────┘
      │
      └───────> [ DRAFT ] or [ INVITED ] (Reactivation)
```

### Transition Rules
- **From `DRAFT`**: -> `INVITED`, `CONFIRMED`, `WITHDRAWN`
- **From `INVITED`**: -> `CONFIRMED`, `DECLINED`, `WITHDRAWN`
- **From `CONFIRMED`**: -> `WITHDRAWN`
- **From `DECLINED`**: -> `INVITED`, `WITHDRAWN`
- **From `WITHDRAWN`**: -> `DRAFT`, `INVITED`
- Direct transitions from `CONFIRMED` to `DRAFT` are rejected with HTTP 400 `INVALID_SPEAKER_STATUS_TRANSITION`.

---

## 4. RBAC Permissions

Permissions conform to the check constraint `^[a-z][a-z0-9]*([.][a-z][a-z0-9]*)*$`:
- `speaker.read`: Read speaker information within an authorized edition.
- `speaker.create`: Create speaker profiles within an authorized edition.
- `speaker.update`: Update speaker profiles within an authorized edition.
- `speaker.status.manage`: Manage speaker lifecycle status within an authorized edition.
- `speaker.manage`: Super-permission for all speaker management operations.

### Data Protection Rules
- **Internal Coordination Notes**: Private to administrators. If an actor lacking elevated management permissions (`speaker.update`, `speaker.status.manage`, `speaker.manage`) accesses speaker directory or detail endpoints, the `internalNotes` field is stripped (`null`).

---

## 5. API Contracts

All endpoints are scoped by conference edition: `/api/v1/admin/conferences/:conferenceEditionId/speakers`

| Endpoint | Method | Required Permission | Description |
|---|---|---|---|
| `/` | `GET` | `speaker.read` \| `speaker.manage` | Directory list with search, status/country filters, pagination, and sorting. |
| `/eligible-members` | `GET` | `speaker.create` \| `speaker.manage` | List conference members who do not yet have a speaker profile. |
| `/:speakerId` | `GET` | `speaker.read` \| `speaker.manage` | Retrieve single speaker details. |
| `/` | `POST` | `speaker.create` \| `speaker.manage` | Create speaker profile for an eligible existing conference member. |
| `/invite-external` | `POST` | (`speaker.create` OR `speaker.manage`) AND `invitation.create` | Invite external speaker, creating membership and activation invitation. `speaker.manage` is the speaker-operation umbrella; it does not implicitly grant invitation issuance. |
| `/:speakerId/resend-invitation` | `POST` | (`speaker.read` OR `speaker.manage`) AND `invitation.create` | Rotate and resend an activation link for an unactivated speaker membership. |
| `/:speakerId` | `PATCH` | `speaker.update` \| `speaker.manage` | Update speaker profile fields. |
| `/:speakerId/status` | `POST` | `speaker.status.manage` \| `speaker.manage` | Transition speaker lifecycle status according to the state machine. |

---

## 6. External Speaker Onboarding Design & Limitations

1. **New Users**: When an external speaker's email is not known to the platform, a pending User and pending ConferenceMembership (`membershipType: 'SPEAKER'`) are created, an activation invitation token is generated, and email delivery is triggered.
2. **Existing Members**: If the email already belongs to a member of the current conference edition, the endpoint returns HTTP 409 `MEMBER_ALREADY_EXISTS`, guiding the administrator to assign the speaker profile from their existing membership.
3. **Cross-Tenant / Cross-Conference Identity Conflict**: If the email belongs to an existing User elsewhere in the platform, the platform security rule disallowing automatic account linking without user authentication triggers HTTP 409 `ACCOUNT_LINK_REQUIRED`.
4. **Invitation Email Delivery Failure**: If email delivery fails, the speaker record remains created with status `INVITED`, the unusable invitation is revoked by the invitation service, an audit entry `speaker.invitation_failed` is logged, and the response indicates `invitationDeliveryStatus: 'FAILED'`. Repeating `/invite-external` is not an idempotent retry and is rejected. An authorized administrator can issue a fresh token with `POST /:speakerId/resend-invitation`; Admin Web links to that speaker profile from the failed-delivery notice and provides a confirmed resend action.
5. **Duplicate prevention**: The platform's global normalized-email key, edition-scoped membership keys, and unique speaker-profile membership key prevent duplicate identities, memberships, and profiles. Sequential and concurrent duplicate requests return a conflict; no idempotency-key replay contract is provided.

---

## 7. Storage Reference & Upload Limitations

- No cloud object-storage provider (e.g., S3/GCS/MinIO) is currently configured in the platform.
- In accordance with architectural security principles, arbitrary local filesystem uploads and unverified remote binary uploads are **explicitly disallowed**.
- `websiteUrl` is parsed as an absolute HTTP(S) URL without embedded credentials and is rendered only as a user-clicked link with `rel="noopener noreferrer"`. `photoUrl`, when supplied through the API, must be a parsed HTTPS URL without embedded credentials but remains an untrusted external reference: the backend never fetches it and Admin Web does not render it as an image. HTTPS alone does not establish that an image source is trustworthy.
- Because no trusted media host or object-storage provider is configured, there is no supported speaker photo display or upload flow. Private-network URL restrictions would be required if any server-side fetch is introduced; no such fetch currently exists.
- Direct image file uploads will require dedicated storage integration with file-type whitelisting, file-size enforcement, presigned URL generation, and virus/malware scanning.

## 8.5.1 Security Review Notes

- External speaker user, membership, Participant role assignment, speaker profile, and creation audit are committed in one database transaction. The invitation service stores the token hash and invitation audit in its own transaction after that commit; SMTP delivery happens after invitation commit. Delivery failure revokes that token and records failure while leaving the pending membership and speaker profile intact.
- Invitation acceptance locks and validates the invitation's exact `(userId, conferenceMembershipId, conferenceEditionId)` tuple, activates that membership and user in one transaction, and leaves the 1:1 speaker profile attached to the same membership.
- External speakers receive only the edition's `PARTICIPANT` role. This role grants no speaker-directory or speaker-management, role-management, or other administrative permission. `speaker.manage` can replace granular speaker-operation permissions, but external invitation creation and resend still require `invitation.create`.
- Lifecycle changes use a status-conditional database update. A request based on a stale status cannot overwrite a concurrent transition; each committed transition writes its audit row in the same transaction. Creating a non-DRAFT profile requires lifecycle-management permission. Declined/withdrawn reactivation is therefore limited to `speaker.status.manage` or `speaker.manage` actors and follows the documented transition table.
- The SpeakerProfile relation restricts physical membership deletion so a membership cannot be hard-deleted while speaker history is attached. Normal membership revocation changes membership status and does not delete the membership or profile. There is no production hard-delete service; audit rows are retained independently. A future retention workflow must explicitly archive or purge speaker history before deleting memberships.
- Only administrators with `speaker.read` or the `speaker.manage` umbrella can access the administrative speaker directory/detail. The general Participant role does not receive `speaker.read`, preventing all attendees from reading speaker contact and registration details through the admin API.
- Failed activation deliveries can be retried from the speaker detail page by a reader who also holds `invitation.create`; retry tokens rotate and previous pending links are revoked.
- Authorization is edition-membership scoped. There are no organization-role tables or organization-wide membership grants in this schema; an organization administrator must hold an active conference membership in each edition they access.

---

## 8. Future Programme Management Integration

The Speaker Management module establishes the foundation for Programme Management without speculative table creation:
- Each speaker record is identified by a stable UUID (`id`) linked to `(membershipId, conferenceEditionId)`.
- When Programme Management is implemented, a future `SessionSpeaker` join table can link `Session` and `SpeakerProfile` to support:
  - Multi-speaker sessions (panels, workshops).
  - Multi-session speakers (keynote speaker participating in a panel later).
  - Presentation roles (Moderator, Keynote Speaker, Panelist, Discussant).
  - Speaker order and session-specific talk titles/abstracts.

