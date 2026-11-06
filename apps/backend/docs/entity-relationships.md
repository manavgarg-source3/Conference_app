# Entity relationships

```mermaid
erDiagram
  Organization ||--o{ ConferenceSeries : owns
  Organization ||--o{ ConferenceEdition : scopes
  ConferenceSeries ||--o{ ConferenceEdition : has
  User ||--o{ ConferenceMembership : joins
  ConferenceEdition ||--o{ ConferenceMembership : includes
  ConferenceMembership ||--o| ParticipantProfile : has
  User ||--o{ Invitation : activates
  ConferenceMembership ||--o{ Invitation : receives
  ConferenceMembership ||--o{ Invitation : creates
  ConferenceMembership ||--o{ MembershipRole : assigned
  ConferenceRole ||--o{ MembershipRole : grants
  ConferenceEdition ||--o{ ConferenceRole : defines
  ConferenceRole ||--o{ RolePermission : maps
  Permission ||--o{ RolePermission : catalogues
  Organization ||--o{ AuditLog : scopes
  ConferenceEdition ||--o{ AuditLog : scopes
  User o|--o{ AuditLog : acts

  Organization {
    uuid id PK
    string name
    string slug UK
    enum status
  }
  ConferenceSeries {
    uuid id PK
    uuid organizationId FK
    string slug
    enum status
  }
  ConferenceEdition {
    uuid id PK
    uuid organizationId FK
    uuid conferenceSeriesId FK
    string editionCode
    date startDate
    date endDate
    string timezone
    enum status
  }
  User {
    uuid id PK
    string email
    string normalizedEmail UK
    string passwordHash
    enum status
  }
  ConferenceMembership {
    uuid id PK
    uuid userId FK
    uuid conferenceEditionId FK
    string registrationId
    enum status
  }
  ParticipantProfile {
    uuid id PK
    uuid membershipId FK_UK
    string participantCategory
  }
  Invitation {
    uuid id PK
    uuid userId FK
    uuid conferenceMembershipId FK
    string tokenHash UK
    datetime expiresAt
  }
  Permission {
    uuid id PK
    string code UK
  }
  ConferenceRole {
    uuid id PK
    uuid conferenceEditionId FK
    string code
  }
  MembershipRole {
    uuid membershipId PK_FK
    uuid conferenceRoleId PK_FK
    uuid conferenceEditionId FK
  }
  RolePermission {
    uuid conferenceRoleId PK_FK
    uuid permissionId PK_FK
    uuid conferenceEditionId FK
  }
  AuditLog {
    uuid id PK
    uuid organizationId FK
    uuid conferenceEditionId FK
    uuid actorUserId FK
    string action
    json metadata
  }
```

Composite keys in the migration bind editions to their owning organization and bind membership-role and invitation edges to a single conference edition. `PlatformMetadata` is a separate platform-level key/value model and is unchanged.
