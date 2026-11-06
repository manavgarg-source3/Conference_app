# Backend

Node.js and Express 5 API for the IIIC 2027 Conference Management Platform. This is a modular monolith foundation; conference-specific modules can be added behind the versioned API as the product grows. PostgreSQL is the development and deployment database, accessed through Prisma ORM 7 and its `pg` driver adapter.

## Architecture

`src/app.ts` composes HTTP middleware and routes. `src/server.ts` owns the network listener and graceful shutdown. Each feature belongs in `src/modules/<feature>` with routes, controllers and services kept separate. Cross-cutting concerns live in `middleware`, `common`, and `config`; external integrations belong in `infrastructure`. The PostgreSQL schema is multi-tenant; tenant authorization is documented but API enforcement is deferred.

## Folder structure

```text
src/
  common/                 Shared errors, logger, request validation and types
  config/                 Validated runtime configuration
  infrastructure/         Future external service adapters
    database/              Prisma client singleton and database lifecycle
  middleware/             HTTP cross-cutting behavior
  modules/health/          Health route, controller and process-health service
  app.ts                  Express application composition
  server.ts               HTTP startup and shutdown lifecycle
tests/
  integration/            HTTP-level API tests
  unit/                   Configuration and middleware tests
docs/                     API contract and architecture notes
```

## Installation

From this directory:

```sh
npm install
Copy-Item .env.example .env # PowerShell; use cp on macOS/Linux
```

Edit `.env` for local settings. The checked-in `.env.example` contains placeholders only. Do not put credentials or secrets in source control.

## Environment configuration

| Variable | Purpose | Default |
| --- | --- | --- |
| `NODE_ENV` | `development`, `test` or `production` | `development` |
| `PORT` | HTTP listening port | `4000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:<password>@localhost:5432/conference_platform?schema=public` |
| `TEST_DATABASE_URL` | Dedicated PostgreSQL integration test database; maintained by test setup | `conference_platform_test` on the same local server |
| `ACCESS_TOKEN_SECRET` | Dedicated base64url HMAC signing key (at least 256 bits) | Required; no fallback |
| `ACCESS_TOKEN_TTL` | Access JWT lifetime, bounded to 5–15 minutes | `10m` |
| `REFRESH_TOKEN_TTL` | Absolute session-family lifetime, bounded to 1–90 days | `30d` |
| `INVITATION_TTL` | One-time participant invitation lifetime, bounded to 1 hour–7 days | `72h` |
| `ACTIVATION_BASE_URL` | Frontend activation page base URL; production must use HTTPS | `http://localhost:3000/activate` |
| `JWT_ISSUER` / `JWT_AUDIENCE` | Required JWT validation context | `conference-platform` / `conference-platform-api` |
| `JWT_CLOCK_TOLERANCE_SECONDS` | Allowed clock skew for JWT validation | `5` |
| `ARGON2_MEMORY_KIB` / `ARGON2_TIME_COST` / `ARGON2_PARALLELISM` | Bounded Argon2id work factors | `19456` / `2` / `1` |
| `CORS_ORIGINS` | Comma-separated HTTP(S) origins, without paths | Local web and Metro origins |
| `LOG_LEVEL` | Pino log level | `info` |
| `SHUTDOWN_TIMEOUT_MS` | Graceful shutdown deadline | `10000` |

Production startup requires explicit `CORS_ORIGINS`. Configuration is parsed at startup and invalid values stop startup with a safe message.

Keep the real database password only in your ignored `.env` file. Do not commit it or paste it into chat. URL-encode reserved characters in the password when placing it in `DATABASE_URL`.

## Development and production commands

```sh
npm run dev
npm run db:generate
npm run db:migrate:dev -- --name init
npm run db:status
npm run db:seed
npm run db:test:setup
npm run typecheck
npm test
npm run test:watch
npm run build
npm start
```

`npm start` runs compiled JavaScript from `dist/`; build before starting in production. `db:seed` is explicit and idempotent. `npm test` prepares and migrates the separate `conference_platform_test` database before running real PostgreSQL integration tests; it never uses the development database for fixture cleanup.

`db:migrate:dev` creates PostgreSQL migrations for local development. `db:migrate:deploy` is intended for non-interactive deployment workflows.

When `NODE_ENV=development`, `npm run db:seed` also creates or resets a local-only administrator for the seeded IIIC 2027 edition. Sign in at the admin web app with `admin@conference.local` / `ConferenceAdmin2026!`. This fixture is only created against a loopback PostgreSQL host and is not created in test or production environments.

## Logging

Pino emits structured JSON outside development. Development uses `pino-pretty`. HTTP logs omit request headers, URLs and query strings; configured redaction covers common credential field names. Request IDs are generated or accepted only when they match a UUID format, then returned in `X-Request-ID` and included in logs and API envelopes. Do not log request bodies or sensitive personal data.

## Security decisions

- Helmet uses its secure defaults; HSTS is enabled only in production where TLS is expected at the edge.
- CORS allows only configured origins, accepts native requests without an `Origin`, rejects unknown browser origins, and permits credentialed requests only for the explicit allow-list. The web refresh cookie is Secure, HttpOnly, SameSite=Strict and host-only.
- Express does not trust forwarded headers by default. Configure proxy trust only after deployment topology is defined.
- JSON and URL-encoded bodies are limited to 1 MB. Auth endpoints have per-IP rate limits; the current limiter store is in-memory per process, so horizontally scaled deployments need a shared store. Login also applies a PostgreSQL account lock after five failed passwords in 15 minutes for 15 minutes.
- Errors use stable codes and safe client messages. Internal errors are logged without returning stack traces or implementation details.

## Health endpoint

`GET /api/v1/health` reports only that the backend process is responding. It does not claim PostgreSQL, Redis or other dependency health. See [docs/api.md](docs/api.md) for the response contract.

## Limitations

Steps 4–7.1 add foundational tenant, identity, invitation, permission, role, assignment and audit persistence; password/token/session services; login/session APIs; conference-scoped RBAC; and admin-only participant creation with activation invitations. There is no public participant registration, participant listing/update API, role-management HTTP API, password reset, Socket.IO, Redis, deployment proxy configuration, or production email provider. Development invitation email is written to ignored `.local-mail/`; production delivery fails closed until a real provider is configured. Per-IP rate limits are process-local. Apply authentication, authorization-context, and permission middleware to every future conference route. The API is not production-ready.

See [database architecture](docs/database-architecture.md), [entity relationships](docs/entity-relationships.md), [tenant isolation](docs/tenant-isolation.md), [administrator-only registration](docs/registration-workflow.md) and [roles and permissions](docs/permissions-and-roles.md).
See [authentication architecture](docs/authentication-architecture.md) for token, password, session, key-management, transport, and threat-model decisions.
See [administrator-issued participant accounts](docs/registration-workflow.md) for Step 5.2 activation and invitation behavior.
