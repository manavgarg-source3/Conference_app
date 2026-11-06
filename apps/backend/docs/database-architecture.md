# Database architecture

## Platform model

The database is a shared PostgreSQL database for multiple organizations, recurring conference series and individual conference editions. The active conference is seed data, not a special case in the schema. See [the entity relationship diagram](entity-relationships.md), [tenant isolation](tenant-isolation.md), [registration workflow](registration-workflow.md), and [roles and permissions](permissions-and-roles.md).

## Models

- `Organization` owns conference series and editions. It is deactivated through status rather than routine deletion.
- `ConferenceSeries` belongs to one organization; its slug is unique only within that organization.
- `ConferenceEdition` belongs to a series and organization, has its own edition code, dates, IANA timezone, status and optional JSONB configuration.
- `User` is a global identity. `normalizedEmail` is unique and constrained to equal the trimmed lowercase email. `passwordHash` is nullable for invited, pending accounts; plaintext passwords are never part of the model.
- `ConferenceMembership` connects a user to one edition. Membership type and status are independent of global user status.
- `ParticipantProfile` is optional and one-to-one with a membership; identity fields remain on `User`.
- `Invitation` stores a unique SHA-256 token hash, expiry and terminal timestamps. It is tied to a user, that user's membership and a creator membership in the same edition.
- `Permission` is the global catalogue. `ConferenceRole` and its membership assignments are edition-specific. `RolePermission` grants catalogue permissions to edition roles.
- `AuditLog` associates a user action with its organization and, when relevant, edition. It is append-oriented by policy; an API and restricted database role are still future work.
- `PlatformMetadata` and its original migration are preserved.

## Database constraints and indexes

Prisma Migrate creates UUID primary keys, foreign keys, explicit `RESTRICT`/`CASCADE`/`SET NULL` deletion rules, scoped unique constraints, and lookup/status/timestamp indexes. A reviewed SQL addition in the multi-tenant migration enforces canonical slugs, normalized email, valid date ranges, non-empty identifiers/timezones, invitation hash format/expiry/terminal state, permission and role code formats, and audit scope consistency.

Composite foreign keys enforce that an edition's organization owns its series; role assignments use the same edition as their membership and role; invitation target identity and creator membership belong to the same edition; and an audit edition matches its organization. The database does not prove that a caller is authorized. The invitation service checks its trusted active-session context and same-edition permission inside a transaction; general route authorization uses the request-scoped middleware described in [the authorization guide](./authorization-middleware.md).

## Prisma and migration workflow

Prisma ORM 7 uses `prisma7.config.ts`, the generated client and `@prisma/adapter-pg` with `pg`. The active PostgreSQL migration history lives under `prisma/migrations/`; the original `PlatformMetadata` migration remains unchanged. SQLite history, if present, stays archived and is never applied to PostgreSQL.

```powershell
npm run db:generate
npm run db:migrate:dev -- --name <migration-name>
npm run db:status
npm run db:seed
npm run db:seed # safe repeat
```

`npm run db:test:setup` creates `conference_platform_test` only if absent, stores its derived URL in the ignored `.env`, and deploys migrations to that database. `npm test` runs this setup before the suite. Integration tests are hard-coded to require that dedicated test database; they do not fall back to `conference_platform`. Cleanup deletes only fixtures created by the test suite and does not drop the test database.

Never run test cleanup against the development or production database. The test setup requires a local database account permitted to create a database. It does not reset or drop a database.

## Seed provenance

The seed is idempotent and creates the IGNOU organization, Innovation Information Conclave series, IIIC 2027 edition, global permission catalogue, and initial edition-scoped administrator, participant and volunteer roles with mappings. It creates no users, memberships, passwords or invitations.

IGNOU's formal name and website are taken from its [official website](https://www.ignou.ac.in/pages/20). The conference title, IIIC-2027 code and 12–14 January 2027 dates are from the project brief. The timezone uses `Asia/Kolkata`, consistent with the project's India locale and IGNOU's New Delhi location; venue and organizer contact values remain unset because no event-specific values were verified.

## Deliberately deferred

Steps 5.1–7.2 add session infrastructure, admin-issued invitation/account activation, login/session APIs, permission catalogues, scoped RBAC middleware, role assignment helpers, and admin participant creation, directory, and detail APIs. There is no self-registration, participant update API, role-management HTTP API, production email provider, attendee/speaker feature, or mobile/web feature. Directory queries are constrained to the active edition and participant-profile memberships. Existing edition/status and timestamp indexes support the main scope and date filters; substring search uses case-insensitive `contains` matching and may need a PostgreSQL trigram index if measured query volume or edition size makes it necessary. No schema or migration change is part of Step 7.2. Runtime must use server-validated membership and conference-scoped role checks; never trust a client-supplied organization or edition ID.
