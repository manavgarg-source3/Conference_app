# Administrator-issued participant accounts

Participant self-registration is not supported. `POST /api/v1/admin/conferences/:conferenceEditionId/participants` creates a pending account, conference membership, profile, Participant role assignment, and audit event, then calls the internal invitation service. The participant proves access to the invited email and chooses their own password during activation.

Authorized administrators can browse and inspect participants with `GET /api/v1/admin/conferences/:conferenceEditionId/participants` and `GET /api/v1/admin/conferences/:conferenceEditionId/participants/:membershipId`. Both require `participant.read`, a live session, and an active membership in that edition. Directory search, filters, sorting, and pagination are edition-scoped; reads are audited. Registration dates refer to membership creation timestamps, and activation status reflects whether the email address has been verified.

## Participant creation boundary

The creation API derives the actor from a verified server-side principal, resolves the target edition membership from PostgreSQL, and requires both `participant.create` and `invitation.create`. Email and registration ID are normalized and checked for conflicts. User, membership, profile, Participant role, and `participant.created` audit entry are created in one transaction. The request body must never supply an administrator identity, status, role, or permission.

The invitation service accepts the verified actor user/session identity, checks that the session is active, and confirms that the actor has an active membership with `invitation.create` in the same edition. It only issues to a pending account with no password or prior email verification. An existing password-bearing or active global account is not linked or modified based on an email match; a separate verified-account linking flow is needed.

Participant creation commits before external email delivery. If invitation issuance or delivery fails, the participant remains pending, the Invitation service revokes any undelivered invitation it created, and the creation service records `participant.invitation_failed`. The API returns HTTP 201 with `invitationDeliveryStatus: "FAILED"`; this makes clear that the participant exists and must not be re-created. A future invitation-resend endpoint should be used to retry delivery. The raw activation token is never returned.

## First access and password choice

Administrators do not set, view, or distribute participant passwords. A name-derived value such as the first four letters plus digits is predictable and can be guessed from public information. Instead, the participant receives a random, single-use activation link and chooses a new password on the activation screen. The server stores only the Argon2id password hash. Activation does not create a login session; the user must use the later login flow.

## Invitation lifecycle

The `Invitation` row contains a SHA-256 hash of a 256-bit random token, the target user/membership/edition, expiry, creator membership, and accepted/revoked timestamps. The raw token is passed only to the email-delivery boundary. Resending revokes any earlier pending invitation and creates a new token. If delivery fails, the new invitation is revoked and audited; retrying creates a fresh invitation rather than attempting to recover a token from its hash.

The activation API is single-use and atomic: it locks the invitation, checks token/expiry/revocation/acceptance and the pending account/membership state, consumes the invitation, hashes the password, marks the user active and email verified, activates the membership, and appends the audit event in one transaction. Concurrent activation requests can have only one winner. Invalid, expired, revoked, consumed, or otherwise ineligible invitations return the same generic activation failure.

`GET /api/v1/auth/activation/verify` expects the one-time token in an `Authorization: Bearer` header rather than a query string. It returns validity, expiry and safe conference display fields only; invalid tokens return `valid: false` without user/account details. `POST /api/v1/auth/activate` accepts the token, password and confirmation. Both endpoints are rate-limited and use no-store response headers.

## Email delivery

The application depends on a provider-neutral `EmailDelivery` interface. In local development, messages are written to ignored `.local-mail/` JSON files for the developer to inspect. The local files contain the one-time activation link and must be treated as credentials. In test and production modes, delivery fails closed until a real provider adapter is configured. No SMTP/API credentials or provider integrations are included, and no production email delivery is claimed.

The configured activation URL must be an HTTP(S) URL without credentials, query or fragment; production requires HTTPS. The email escapes HTML values and contains text and HTML alternatives. The backend does not log raw tokens or include them in audit metadata. The email contains only the invited user's greeting, conference display name, one-time link and expiry.

## Existing account handling

An email match is not proof of account ownership. Existing active/password-bearing users are rejected by the invitation issuance path without changing their password, verification, or global status. A later linking process must require a verified login/session for that existing account before adding a conference membership.

## Sequence

```mermaid
sequenceDiagram
    participant A as Authorized conference administrator
    participant S as Participant API/service
    participant I as Internal invitation service
    participant D as PostgreSQL
    participant M as Email delivery
    participant P as Participant
    A->>S: Create participant with trusted edition scope
    S->>D: Transaction: user + membership + profile + Participant role + audit
    S->>I: Issue activation invite with verified administrator identity
    I->>D: Check active session and same-edition invitation.create
    I->>D: Store token hash and invitation audit event
    I->>M: Deliver one-time activation link
    alt Email delivered
        S-->>A: 201 participant created, invitation sent
    else Email delivery failed
        I->>D: Revoke invite and audit delivery failure
        S->>D: Audit participant invitation failure
        S-->>A: 201 participant created, invitation failed
    end
    M-->>P: Invitation email
    P->>S: Verify invitation token
    S->>D: Return expiry and safe conference display fields
    P->>S: Submit token and participant-chosen password
    S->>D: Lock and consume invitation; set password hash; activate user and membership; audit
    S-->>P: Account activated; sign-in required
```
