# Tenant isolation model

## Tenant hierarchy

`Organization → ConferenceSeries → ConferenceEdition` is the tenant hierarchy. A conference edition carries its organization ID as a deliberate scope key. Composite foreign keys ensure the selected series belongs to that organization. Memberships, roles, role assignments, invitations and audit records retain a path to the edition and organization.

## Database-enforced boundaries

- A series slug is unique within its organization; an organization slug is globally unique.
- An edition references a series and organization pair that must exist together.
- Membership-role rows reference both membership and role with the same edition ID.
- An invitation references the target membership, user and edition as one matching key; its creator membership must share that edition.
- An edition-scoped audit row must reference the same organization as its edition.
- Deletion is restricted for organizations, series, editions, memberships, users and permissions where deletion would remove or orphan important conference records. Status changes are the normal deactivation path.

## Required application authorization

Database relationships alone do not authorize a caller. Conference routes must derive the actor from a verified active session, resolve an active membership and roles for the requested edition, then check permissions from those edition roles. A route-selected edition ID is an untrusted selector and must be verified against that membership. Organization-level filters must be derived through the stored edition/series relationship, not accepted as authorization input. The reusable middleware flow is documented in [the authorization guide](./authorization-middleware.md); row-level security is not enabled.

There is no global conference-admin bypass. A platform operator role, if later required, must be an explicit audited capability with a separately reviewed policy.

## Deferred transactional invariants

The schema cannot prove that an invitation creator has an active administrator role, that an invited account is activated by the verified owner of the email address, or that a request is authorized. The internal invitation service checks a trusted live session and the `invitation.create` grant in the target edition, then writes issue/revoke audit events transactionally. The future participant-creation service must authorize `participant.create`, create a new pending identity only when no global account exists, create the membership and participant role, and call invitation issuance. Existing verified/password-bearing accounts must never be linked based only on an administrator-entered email.

Audit retention and immutability also require restricted runtime privileges or a database policy/trigger in a later security step. Do not store passwords, raw invitation tokens, access tokens or other secrets in audit metadata.
