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
│   ├── screens/
│   │   ├── LoginScreen.test.tsx
│   │   ├── ConferencesScreen.test.tsx
│   │   └── ConferenceDashboardScreen.test.tsx
│   └── services/
│       └── secure-storage.test.ts
├── android/                    # Native Android project configuration
├── ios/                        # Native iOS project configuration
├── src/
│   ├── api/                    # Typed API client endpoints
│   │   ├── auth.api.ts         # Login, refresh, me, editions endpoints
│   │   └── index.ts
│   ├── app/
│   │   └── App.tsx             # App provider composition (SafeArea, TanStack Query, Auth, Navigation)
│   ├── components/             # Reusable design system primitives
│   │   ├── Badge.tsx           # Status and role pill badges
│   │   ├── Button.tsx          # Accessible buttons with variants and loading state
│   │   ├── Card.tsx            # Styled surface containers
│   │   ├── Header.tsx          # Consistent screen app bar
│   │   ├── Input.tsx           # Form text inputs with labels and validation errors
│   │   ├── LoadingScreen.tsx   # Fullscreen loader with spinner
│   │   └── index.ts
│   ├── features/               # Feature-specific state and logic
│   │   └── auth/
│   │       └── AuthContext.tsx # Centralized authentication and conference selection state
│   ├── navigation/             # Navigation stacks and container
│   │   ├── RootNavigator.tsx   # Auth stack vs Authenticated App stack
│   │   └── index.ts
│   ├── screens/                # UI Screens
│   │   ├── auth/
│   │   │   └── LoginScreen.tsx               # Dual-mode (Email/Password or Reg ID) authentication
│   │   ├── conferences/
│   │   │   └── ConferencesScreen.tsx         # My Conferences directory with pull-to-refresh
│   │   └── dashboard/
│   │       └── ConferenceDashboardScreen.tsx # Dedicated conference dashboard & dynamic module hub
│   ├── services/               # Foundation services
│   │   ├── api-client.service.ts             # Axios instance with platform base URL & refresh interceptors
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
├── jest.setup.js               # Mocking setup for Keychain and Screens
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

## 6. Identified Backend API Gaps

During Step 9.1 discovery, the following gaps in backend contracts were identified for future participant mobile phases:

1. **Self-Service Participant Profile**:
   - `GET /api/v1/auth/me` provides general `user` details and `memberships` with conference details, but does not embed the participant's specific `ParticipantProfile` records (e.g., ticket type, dietary preferences, t-shirt size, emergency contact, or QR check-in token).
   - *Recommendation for upcoming phase*: Add a participant self-service endpoint `GET /api/v1/conferences/:conferenceId/my-profile` or include profile metadata in `memberships`.
2. **Participant Schedule Bookmarking**:
   - Schedule APIs exist for public viewing, but endpoints for personal schedule bookmarks/favoriting are needed for the companion experience.
3. **Push Notification Token Registration**:
   - Participant device token registration endpoint (`POST /api/v1/me/push-tokens`) will be needed when announcements and real-time alerts are introduced.

---

## 7. Verification & Quality Gates

The foundation has been verified across:
- **TypeScript**: `npm --prefix apps/mobile run typecheck` (0 errors)
- **Unit & Screen Tests**: `npm --prefix apps/mobile test` (5 test suites, 9 tests passing)
- **Backend & Admin Web Tests**: Verified no regressions across existing test suites.

