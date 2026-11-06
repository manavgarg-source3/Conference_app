# Admin Web

The Admin Web is an independently installable Next.js App Router application. It provides the initial responsive dashboard shell, design tokens, login form, and typed integration with the existing Express authentication API. Business modules and conference data are not implemented here.

## Requirements and setup

- Node.js 20.9 or later (the project environment currently uses Node 24).
- npm.
- The Express backend running separately for login and session refresh.

```powershell
cd apps/admin-web
npm ci
Copy-Item .env.example .env.local
# Set NEXT_PUBLIC_BACKEND_API_URL to the backend API origin/base URL.
npm run dev
```

Open `http://localhost:3000`. The backend CORS allowlist must include the exact Admin Web origin. Browser refresh-cookie authentication requires a same-site deployment; see [authentication](../../docs/admin-web-authentication.md).

## Commands

Run from `apps/admin-web`:

```powershell
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm start
```

From the repository root, use `npm --prefix apps/admin-web run <script>`. This app has its own `package-lock.json`; the root package has no npm workspaces and is intentionally unchanged. Shared package directories are currently empty, so no workspace links are configured yet.

## Structure

- `src/app`: App Router pages and route-group layouts.
- `src/components/app-shell`: responsive sidebar and top navigation.
- `src/components/auth`: login form and client-side validation.
- `src/components/providers`: query, session, and toast providers.
- `src/components/ui`: small shadcn-compatible component primitives.
- `src/lib/api`: typed API requests and authentication methods.
- `src/lib/auth`: login validation.
- `src/test`: shared test setup.

See [architecture](../../docs/admin-web-architecture.md), [design system](../../docs/admin-web-design-system.md), and [authentication](../../docs/admin-web-authentication.md).
