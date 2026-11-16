# Participant Mobile Application Architecture

## 1. Overview & Vision

The **Participant Mobile Application** (`@conference-platform/mobile`) is a dedicated React Native companion client for conference attendees. It provides a modern, responsive, and reliable participant experience for exploring conferences, viewing schedules, accessing credentials, and navigating venue logistics.

### Core Principles
- **Participant-First**: Exclusively built for participants. Administrative functions belong in Admin Web.
- **Strictly Multi-Conference**: No conference names, IDs, dates, or branding are hardcoded. Users can belong to multiple conferences across different organizations and seamlessly switch between them.
- **Production React Native CLI**: Built on React Native CLI (v0.88+) with TypeScript, React Navigation v7, TanStack Query v5, and Axios.
- **Security-First**: Hardware-backed keychain/keystore token storage (`react-native-keychain`) with automatic silent token refresh interceptors.

---

## 2. Project Directory Structure

```
conference-platform/apps/mobile/
├── __tests__/                  # Unit and integration test suites
│   ├── App.test.tsx
│   ├── components/
│   │   └── OfflineBanner.test.tsx            # Offline UI banner tests
│   ├── features/
│   │   ├── auth/
│   │   │   └── AuthOffline.test.tsx          # Cold-start profile & isolation tests
│   │   ├── revalidation/
│   │   │   └── offline-sync.test.ts          # Cache revalidation tests
│   │   └── schedule/
│   │       ├── conflict-detector.test.ts     # Interval conflict math tests
│   │       ├── timezone.test.ts              # Conference IANA timezone tests
│   │       └── useBookmarks.test.tsx         # Optimistic & offline bookmark queue tests
│   ├── screens/
│   │   ├── LoginScreen.test.tsx
│   │   ├── ConferencesScreen.test.tsx
│   │   ├── ConferenceDashboardScreen.test.tsx
│   │   ├── ScheduleScreen.test.tsx           # Multi-day schedule and filtering tests
│   │   └── SessionDetailScreen.test.tsx      # Session detail and bookmarking tests
│   └── services/
│       ├── cache-persistence.test.ts         # Query dehydration & purging tests
│       ├── network.test.ts                   # NetInfo & onlineManager tests
│       └── secure-storage.test.ts
├── android/                    # Native Android project configuration
├── ios/                        # Native iOS project configuration
├── src/
│   ├── api/                    # Typed API client endpoints
│   │   ├── auth.api.ts         # Login, refresh, me, editions endpoints
│   │   ├── schedule.api.ts     # Programme schedule, tracks, and bookmark endpoints
│   │   └── index.ts
│   ├── app/
│   │   └── App.tsx             # App provider composition (SafeArea, PersistQueryClientProvider, Auth, Navigation, OfflineBanner)
│   ├── components/             # Reusable design system primitives
│   │   ├── Badge.tsx           # Status and role pill badges
│   │   ├── Button.tsx          # Accessible buttons with variants and loading state
│   │   ├── Card.tsx            # Styled surface containers
│   │   ├── Header.tsx          # Consistent screen app bar
│   │   ├── Input.tsx           # Form text inputs with labels and validation errors
│   │   ├── LoadingScreen.tsx   # Fullscreen loader with spinner
│   │   ├── OfflineBanner.tsx   # Accessible offline connectivity status alert
│   │   └── index.ts
│   ├── features/               # Feature-specific state and logic
│   │   ├── auth/
│   │   │   └── AuthContext.tsx # Centralized authentication, conference context & offline profile recovery
│   │   ├── network/
│   │   │   ├── useNetworkStatus.ts # Reactive hook for network connection state
│   │   │   └── index.ts
│   │   └── schedule/           # Step 9.3: Personal schedule & bookmark management
│   │       ├── components/
│   │       │   ├── ConflictBanner.tsx # Advisory schedule conflict alert
│   │       │   ├── DaySelector.tsx    # Chronological day tabs
│   │       │   ├── SessionCard.tsx    # Timeline session card with star action
│   │       │   ├── TrackFilterBar.tsx # Dynamic track & session-type chips
│   │       │   └── index.ts
│   │       ├── hooks/
│   │       │   ├── useBookmarks.ts    # Optimistic updates & offline sync queue
│   │       │   └── useSchedule.ts     # TanStack Query schedule & track hooks
│   │       └── utils/
│   │           ├── conflict-detector.ts # Mathematical interval conflict detection
│   │           └── timezone.ts          # IANA conference timezone formatting
│   ├── navigation/             # Navigation stacks and container
│   │   ├── RootNavigator.tsx   # Auth stack vs Authenticated App stack
│   │   └── index.ts
│   ├── screens/                # UI Screens
│   │   ├── auth/
│   │   │   └── LoginScreen.tsx               # Dual-mode (Email/Password or Reg ID) authentication
│   │   ├── conferences/
│   │   │   └── ConferencesScreen.tsx         # My Conferences directory with pull-to-refresh
│   │   ├── dashboard/
│   │   │   └── ConferenceDashboardScreen.tsx # Dedicated conference dashboard & dynamic module hub
│   │   └── schedule/                         # Step 9.3: Schedule navigation
│   │       ├── ScheduleScreen.tsx            # Multi-day timeline, search, and filtering
│   │       ├── SessionDetailScreen.tsx       # Full abstract, speakers, and bookmarks
│   │       └── index.ts
│   ├── services/               # Foundation services
│   │   ├── api-client.service.ts             # Axios instance with platform base URL & refresh interceptors (port 4000)
│   │   ├── cache-persistence.service.ts      # AsyncStorage persister, dehydration filters & cache purgers
│   │   ├── network.service.ts                # NetInfo listener & TanStack onlineManager bridge
│   │   ├── query-client.service.ts           # Centralized QueryClient with 24h gcTime & 5m staleTime
│   │   └── secure-storage.service.ts         # Keychain wrapper with in-memory test fallback
│   ├── theme/                  # Design tokens
│   │   ├── colors.ts           # Semantic palette (primary, surfaces, text, alerts)
│   │   ├── spacing.ts          # Consistent spacing scale
│   │   ├── typography.ts       # Type scale and font weights
│   │   └── index.ts
│   └── types/                  # Shared TypeScript interfaces
│       ├── auth.ts             # User, Session, Token, Login request/response types
│       ├── conference.ts       # Membership, Conference, Edition summary types
│       ├── navigation.ts       # React Navigation param lists and navigation props
│       └── index.ts
├── App.tsx                     # Entrypoint delegate
├── index.js                    # React Native app registration
├── jest.config.js              # Jest configuration with ESM and React Native transforms
├── jest.setup.js               # Mocking setup for Keychain, NetInfo, AsyncStorage and Screens
├── package.json
└── tsconfig.json
```

---

## 3. Technology Stack Rationale

| Layer | Technology | Selection Rationale |
| :--- | :--- | :--- |
| **Runtime** | React Native CLI (0.88+) | Native performance, full hardware integration capabilities (NFC, QR scanners, biometric keychain), avoiding Expo managed workflow constraints. |
| **Language** | TypeScript (strict mode) | End-to-end type safety matching backend DTOs and contracts. |
| **Navigation** | `@react-navigation/native` & `@react-navigation/native-stack` v7 | Industry standard declarative routing, high-performance native transitions, type-safe screen navigation. |
| **Data Fetching & Cache** | `@tanstack/react-query` v5 | Robust async state management, automatic caching, pull-to-refresh refetching, and offline preparation. |
| **HTTP Client** | `axios` | Request/response interceptor pipeline for automatic Bearer header attachment and 401 token refresh queue. |
| **Secure Token Storage** | `react-native-keychain` | Hardware-backed Keychain (iOS) and KeyStore (Android) storage with memory fallback for unit testing. |

---

## 4. Backend Contract Integration

The mobile application connects to the backend API (`http://10.0.2.2:3000/api/v1` on Android emulator, `http://localhost:3000/api/v1` on iOS simulator / physical devices via config).

### A. Authentication Endpoints
1. **`POST /api/v1/auth/login`**:
   - The backend checks request origin headers. For native mobile requests where the origin is not a configured browser CORS domain, the backend returns the session tokens directly in the JSON response payload (`accessToken`, `refreshToken`, `tokenType`, `expiresIn`, `user`).
   - Supports both:
     - `Email/Password` mode (`email`, `password`).
     - `Registration ID` mode (`registrationId`, `conferenceEditionId`, `accessCode`).
2. **`POST /api/v1/auth/refresh`**:
   - Mobile client passes `{ refreshToken: string }` in request body.
   - Server validates refresh token against `UserSession` and returns updated access and refresh tokens.
3. **`POST /api/v1/auth/logout`**:
   - Mobile sends current refresh token to invalidate active server session.
4. **`GET /api/v1/auth/me`**:
   - Returns the authenticated user's profile, active memberships across conferences, assigned roles, and resolved permissions (`permissionCodes`).
5. **`GET /api/v1/auth/conference-editions`**:
   - Public directory of active conference editions used to populate the conference selector in Registration ID login mode.

### B. Secure Token & Refresh Interceptor Pipeline
- **Request Interceptor**: Reads the active `accessToken` from `SecureStorageService` and injects `Authorization: Bearer <token>`.
- **Response Interceptor**: Intercepts `401 Unauthorized`. Queues incoming requests, requests a new token pair via `POST /auth/refresh`, updates secure storage, and retries queued requests with the refreshed token. If refresh fails, it clears tokens and triggers sign-out.

---

## 5. Multi-Conference Architecture & User Flow

```mermaid
flowchart TD
    A[Launch App] --> B{Authenticated Session in Keychain?}
    B -- No --> C[LoginScreen]
    C -->|Authenticate via Email or Reg ID| D[Store Tokens in Keychain]
    B -- Yes --> E[Validate Session via GET /auth/me]
    E -- Error / Expired --> C
    D --> F[ConferencesScreen: My Conferences]
    E -- Success --> F
    F -->|Select Conference| G[ConferenceDashboardScreen]
    G -->|Switch Conference| F
    G -->|Sign Out| H[Clear Keychain Tokens & Navigate to Login]
    F -->|Sign Out| H
```

### Conference Isolation & Context
- When a user logs in, `AuthContext` populates their active memberships from `GET /auth/me`.
- The user views all registered conferences on `ConferencesScreen` with conference names, themes, dates, timezones, and assigned roles.
- Selecting a conference sets `currentConference` in `AuthContext` and transitions to `ConferenceDashboardScreen`.
- All dashboard data (role pills, permission count, dynamic feature hub) are scoped strictly to the selected conference context.
- Back-to-conferences allows seamless switching without requiring re-authentication.

---

## 6. Offline Sync & Local Storage Architecture (Step 9.2)

To withstand spotty convention hall Wi-Fi and intermittent cell connectivity, Participant Mobile implements a comprehensive offline-first data persistence and synchronization model:

```mermaid
flowchart TD
    subgraph Online [Online State]
        API[Backend REST API] -->|Axios Fetch| QC[TanStack QueryClient]
        QC -->|Persist to Storage| AS[AsyncStorage / SQLite]
    end

    subgraph Offline [Offline State]
        AS -->|Dehydrate on Cold Start| QC
        QC -->|Cached Data| UI[Mobile Screens & Components]
        Net[NetInfo Listener] -->|isInternetReachable = false| Banner[OfflineBanner Component]
    end

    subgraph Recovery [Reconnection]
        Net -->|isInternetReachable = true| OM[TanStack onlineManager]
        OM -->|Trigger Background Refetch| QC
        QC -->|Update Fresh Data| UI
    end
```

### A. Centralized TanStack Persistence
- **Storage Adapter**: `@tanstack/query-async-storage-persister` backed by `@react-native-async-storage/async-storage`.
- **Query Retention Policy**:
  - `gcTime` (Garbage collection / retention): **24 hours** (ensures data survives multiple offline app launches across conference days).
  - `staleTime`: **5 minutes** (prevents background refetch thrashing when navigating between tabs).
  - `maxAge` on persister: **24 hours** (safely expires stale offline cache snapshots).
- **Selective Dehydration Guard (`shouldDehydrateQuery`)**:
  - Automatically filters out queries in `error` status to avoid persisting transient network failures.
  - Automatically excludes sensitive query scopes: `auth-token`, `session-credential`, and `scanner-token`.

### B. Network Connectivity Detection & Automatic Revalidation
- **NetInfo Bridge**: Listens for cellular, Wi-Fi, and connectivity transitions using `@react-native-community/netinfo`.
- **TanStack `onlineManager` Synchronization**: Directly updates `onlineManager.setOnline(isOnline)` when reachability changes.
- **Controlled Revalidation**: TanStack Query automatically refetches stale active queries when network connection returns, without duplicate calls during rapid connectivity flaps.

### C. Offline Session Profile Recovery & Tenant Isolation
- **Cold-Start Recovery**: When the app opens without network access, `AuthContext` restores the participant profile and active memberships from an encrypted offline mirror key (`OFFLINE_USER_PROFILE_KEY`).
- **Strict Multi-Tenant Cache Purging**:
  - When the user signs out or switches accounts, `clearAllCache()` and `clearUserCache(userId)` purge both in-memory queries and disk-persisted AsyncStorage keys.
  - Guarantees zero cross-account data leakage.

### D. Offline UI Indicator
- **`OfflineBanner` Component**: Positioned prominently below the device status bar.
- **Accessibility**: Includes `role="alert"` and `accessibilityLiveRegion="polite"` so screen-reader users are immediately notified when the device drops offline or reconnects.

### E. Step 9.3: Personal Schedule & Bookmarks Architecture
- **Chronological Day Grouping**: Automatically generates day tab selectors based on distinct session dates (`YYYY-MM-DD`).
- **Conference IANA Timezone Display**: All session start and end times are formatted using `Intl.DateTimeFormat` against the conference edition's designated IANA timezone (e.g. `'Asia/Kolkata'`), eliminating device local timezone discrepancies.
- **Client-Side Mathematical Conflict Detection**:
  - Detects overlapping intervals between bookmarked sessions using strict interval overlap:
    $$start_A < end_B \land start_B < end_A$$
  - Contiguous back-to-back sessions ($end_A = start_B$) are non-conflicting.
  - Conflict warnings are strictly **advisory** and displayed prominently in session cards, session details, and the top conflict banner without blocking bookmarks.
- **Offline Mutation Queue & Reconciliation**:
  - Bookmarks are persisted to AsyncStorage with scoped storage keys:
    - Cached bookmarks: `CONFERENCE_APP_BOOKMARKS_${userId}_${conferenceEditionId}`
    - Pending mutation queue: `CONFERENCE_APP_PENDING_BOOKMARKS_${userId}_${conferenceEditionId}`
  - Toggling bookmarks performs an immediate optimistic query update and writes to the pending queue.
  - Opposing offline mutations (e.g., ADD followed by REMOVE for the same session) automatically cancel out in the queue.
  - When network returns, `useBookmarks` automatically replays remaining operations against backend idempotent endpoints and invalidates the query cache to synchronize with server truth.

---

## 7. Identified Backend API Gaps

During Step 9.1–9.3 discovery, the following gaps in backend contracts were identified for future participant mobile phases:

1. **Self-Service Participant Profile**:
   - `GET /api/v1/auth/me` provides general `user` details and `memberships` with conference details, but does not embed the participant's specific `ParticipantProfile` records (e.g., ticket type, dietary preferences, t-shirt size, emergency contact, or QR check-in token).
   - *Recommendation for upcoming phase*: Add a participant self-service endpoint `GET /api/v1/conferences/:conferenceId/my-profile` or include profile metadata in `memberships`.
2. **Push Notification Token Registration**:
   - Participant device token registration endpoint (`POST /api/v1/me/push-tokens`) will be needed when announcements and real-time alerts are introduced (Step 9.4).

---

## 8. Verification & Quality Gates

The mobile application is fully covered by automated unit and integration tests:
- **TypeScript**: `npm --prefix apps/mobile run typecheck` (0 errors)
- **Mobile Test Suites**: `npm --prefix apps/mobile test` (15 test suites, 63 tests passing)
- **Android APK Build**: `./gradlew.bat assembleDebug` in `apps/mobile/android` (**BUILD SUCCESSFUL in 21s**, produces 158 MB `app-debug.apk`)
- **Monorepo Verification**:
  - `apps/backend`: 28 test files, 226 tests passing
  - `apps/admin-web`: 58 test files, 230 tests passing
  - `apps/mobile`: 15 test suites, 63 tests passing
  - Total: **101 suites / 519 tests passing (100% clean)**

