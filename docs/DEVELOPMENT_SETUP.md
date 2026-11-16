# Development Environment Setup Guide
## Conference Management Platform — Windows PC Setup

This document provides complete, step-by-step instructions for configuring a developer workstation, installing dependencies, restoring the database safely, and running the applications.

---

## 1. Required Software & Version Specifications

Ensure the following tools are installed and accessible in your system `PATH`:

| Tool | Recommended Version | Minimum Version | Installation / Verification Command |
| :--- | :--- | :--- | :--- |
| **Windows OS** | Windows 11 (x64) | Windows 10 (x64) | `[System.Environment]::OSVersion` |
| **Node.js** | v24.x LTS (or v20.x LTS) | v20.9.0 (Admin), v20.19.4 (Current) | `node -v` |
| **npm** | v10.x | v10.0.0 | `npm -v` |
| **Git** | v2.40+ | v2.30+ | `git --version` |
| **PostgreSQL** | v16 or v17 | v15 | `psql --version` |
| **JDK (Java)** | JDK 17 (Microsoft or Temurin) | JDK 17 | `java -version` |
| **Android Studio**| Latest (Ladybug / Iguana) | Koala | Studio UI + SDK Manager |
| **Android SDK** | Platforms 34 / 35, Build-Tools | Platform 34 | In `%LOCALAPPDATA%\Android\Sdk` |

---

## 2. Environment Configuration

### A. System Environment Variables (for Android & Mobile Development)
Ensure these environment variables are set in your Windows System Properties (`sysdm.cpl` -> Advanced -> Environment Variables):

1. **`JAVA_HOME`**: Points to JDK 17 installation.
   - Example: `C:\Program Files\Microsoft\jdk-17.0.15.6-hotspot\`
2. **`ANDROID_HOME`**: Points to Android SDK directory.
   - Example: `C:\Users\<YourUsername>\AppData\Local\Android\Sdk`
3. **`PATH` additions**:
   - `%JAVA_HOME%\bin`
   - `%ANDROID_HOME%\platform-tools`
   - `%ANDROID_HOME%\emulator`
   - `C:\Program Files\PostgreSQL\17\bin` (or appropriate PostgreSQL bin path)

### B. Application Environment Files
The repository contains templates in `.env.example`.

1. **Backend (`apps/backend/.env`)**:
   Verify the following keys are configured:
   - `PORT=4000`
   - `NODE_ENV=development`
   - `DATABASE_URL=postgresql://postgres:<password>@localhost:5432/conference_platform?schema=public`
   - `TEST_DATABASE_URL=postgresql://postgres:<password>@localhost:5432/conference_platform_test?schema=public`
   - `ACCESS_TOKEN_SECRET=<base64url-encoded-key-min-32-bytes>`
   - `ATTENDANCE_TOKEN_SECRET=<base64url-encoded-key-min-32-bytes>`
   - `ACCESS_TOKEN_TTL=10m`
   - `REFRESH_TOKEN_TTL=30d`
   - `CORS_ORIGINS=http://localhost:3000,http://localhost:8081`

2. **Admin Web (`apps/admin-web/.env.local`)**:
   - `NEXT_PUBLIC_BACKEND_API_URL=http://localhost:4000/api/v1`

> [!CAUTION]
> Never commit `.env` or `.env.local` files to version control. Keep `.gitignore` updated to ignore all `.env` files.

---

## 3. PostgreSQL Installation & Safe Database Recovery

### Status on this PC
PostgreSQL 17.2 (portable distribution) is installed at `C:\Users\Satyam Gupta\pgsql`.
- **Binaries**: `C:\Users\Satyam Gupta\pgsql\bin` (added to User `PATH`).
- **Data Cluster**: `C:\Users\Satyam Gupta\pgsql\data`.
- **Databases Restored**:
  - `conference_platform` (restored with 49 tables from `database_dump.sql`).
  - `conference_platform_test` (fully migrated with all 20 migrations for automated testing).

### How to Start and Stop PostgreSQL Server
Use `pg_ctl` to manage the database server:

```powershell
# Start PostgreSQL server:
pg_ctl -D "C:\Users\Satyam Gupta\pgsql\data" -l "C:\Users\Satyam Gupta\pgsql\server.log" start

# Check PostgreSQL server status:
pg_ctl -D "C:\Users\Satyam Gupta\pgsql\data" status

# Stop PostgreSQL server:
pg_ctl -D "C:\Users\Satyam Gupta\pgsql\data" stop
```

> [!WARNING]
> Never run `prisma migrate reset` on `conference_platform`. The seed script and database migrations are managed forward-only.

---

## 4. Application Dependency Installation

Because each application has an independent `package.json` and `package-lock.json`, install dependencies individually:

```powershell
# 1. Backend API dependencies & Prisma Client generation
cd apps/backend
npm install
npm run db:generate
cd ../..

# 2. Admin Web dependencies
cd apps/admin-web
npm install
cd ../..

# 3. Participant Mobile dependencies
cd apps/mobile
npm install
cd ../..
```

---

## 5. Running Automated Verification Suites

Verify all three applications before starting active development:

```powershell
# 1. Verify Backend (27 test files, 213 tests)
npm --prefix apps/backend test

# 2. Verify Admin Web (58 test files, 230 tests)
npm --prefix apps/admin-web test

# 3. Verify Participant Mobile TypeScript & Unit Tests (5 suites, 9 tests)
npm --prefix apps/mobile run typecheck
npm --prefix apps/mobile test
```

---

## 6. Starting Development Servers

Run each server in its own PowerShell terminal tab:

### Terminal 1: Backend REST API
```powershell
cd apps/backend
npm run dev
```
- Listens on: `http://localhost:4000`
- API Health check: `http://localhost:4000/api/v1/health`

### Terminal 2: Admin Web Dashboard
```powershell
cd apps/admin-web
npm run dev
```
- Listens on: `http://localhost:3000`
- Dashboard URL: `http://localhost:3000/login`

### Terminal 3: Participant Mobile (Metro Bundler)
```powershell
cd apps/mobile
npm start
```
- Metro Bundler runs on port 8081.

### Terminal 4: Participant Mobile (Android Runner)
Ensure an Android Emulator is running or an Android device is connected via USB (`adb devices`):
```powershell
cd apps/mobile
npm run android
```

---

## 7. Common Troubleshooting & Diagnostics

### PostgreSQL Connection Refused (`ECONNREFUSED 127.0.0.1:5432`)
- Check PostgreSQL Windows service status:
  ```powershell
  Get-Service -Name *postgres*
  ```
- If stopped, start it:
  ```powershell
  Start-Service -Name postgresql-x64-17
  ```

### Prisma Client Out of Sync (`PrismaClientKnownRequestError` or missing model types)
- Regenerate the Prisma client after schema changes:
  ```powershell
  cd apps/backend
  npm run db:generate
  ```

### Android Emulator Cannot Connect to Backend API
- Remember Android Emulator accesses host `localhost` via special IP `10.0.2.2`.
- Verify the mobile `DEFAULT_PORT` in `apps/mobile/src/services/api-client.service.ts` points to `4000` (matching the backend port).
- Alternatively, run `adb reverse tcp:4000 tcp:4000` to map the emulator port directly to localhost.

### Metro Bundler Cache Issues
- Reset Metro cache if bundle compilation throws unexpected errors:
  ```powershell
  cd apps/mobile
  npm start -- --reset-cache
  ```
