# Enterprise-Grade Notification Management Center
## Production Architecture & Operational Manual

**Platform:** Conference Management Platform  
**Target Surfaces:** Admin Web (`apps/admin-web`), Backend API & Workers (`apps/backend`), Mobile App (`apps/mobile`), Firebase Cloud Messaging (FCM)  
**Database:** PostgreSQL + Prisma ORM  

---

## 1. Architectural Overview & Separation of Concerns

The Conference Management Platform distinguishes between two related but distinct communication channels:

```
┌────────────────────────────────────────────────────────────────────────┐
│                      COMMUNICATION ARCHITECTURE                        │
├───────────────────────────────────┬────────────────────────────────────┤
│           ANNOUNCEMENTS           │           NOTIFICATIONS            │
│  - Official broadcasts & decrees  │  - Instant push notifications      │
│  - Formal markdown articles       │  - Actionable mobile alerts        │
│  - Public conference feed         │  - Scheduled & recurring campaigns │
│  - Permanent archival record      │  - Targeted audience segments      │
│  - Dedicated Readership Tracking  │  - Device telemetry & delivery logs│
└───────────────────────────────────┴────────────────────────────────────┘
```

> [!IMPORTANT]
> **Announcements and Notifications are completely independent.**
> Publishing an announcement does **NOT** automatically trigger a push notification unless explicitly configured by an organizer. Readership status and message delivery states remain completely decoupled.

---

## 2. Database Schema & Architecture

The notification system uses a transactional, durable outbox model backed by PostgreSQL:

```mermaid
erDiagram
    ConferenceEdition ||--o{ NotificationCampaign : "has"
    ConferenceEdition ||--o{ NotificationTemplate : "has"
    ConferenceEdition ||--o{ Notification : "contains"
    User ||--o{ NotificationCampaign : "authored"
    User ||--o{ DeviceToken : "registers"
    User ||--o{ Notification : "receives"
    NotificationCampaign ||--o{ Notification : "generates"
    NotificationCampaign ||--o{ NotificationOutbox : "enqueues"
    NotificationTemplate ||--o{ NotificationCampaign : "templates"
    Notification ||--o{ NotificationDelivery : "attempts"
    DeviceToken ||--o{ NotificationDelivery : "targets"
```

### Key Models

1. **`NotificationCampaign`**:
   - Central administrative campaign entity storing title, body, priority, category, channels (`PUSH`, `IN_APP`, `EMAIL`, `SMS`), action button, deep link route, image URL, and JSON `targetCriteria`.
   - Tracks execution states: `DRAFT`, `SCHEDULED`, `SENDING`, `SENT`, `PARTIALLY_FAILED`, `FAILED`, `CANCELLED`.
   - Supports distributed transactional lease-locking (`lockedAt`, `lockedBy`) to avoid dual-worker collisions.
   - Stores recurring schedules in `recurringConfig` (`DAILY`, `WEEKLY`, `CUSTOM`).

2. **`NotificationTemplate`**:
   - Reusable notification blueprints with categorized message templates.
   - Supports parameter interpolation tokens: `{{participantName}}`, `{{conferenceName}}`, `{{sessionName}}`, `{{sessionTime}}`, `{{venue}}`, `{{ticketReference}}`, `{{category}}`.

3. **`NotificationOutbox`**:
   - Durable queue ensuring guaranteed delivery with transactional idempotency (`eventId`).
   - Handles progressive exponential backoff retries (up to 5 retries).
   - Enforces server-side recipient preferences and opt-out rules prior to dispatch.

4. **`Notification`**:
   - In-app notification record displayed in the Participant Mobile App Notification Center.
   - Tracks per-recipient `readAt` timestamps.

5. **`NotificationDelivery`**:
   - Individual device delivery log recording FCM provider responses, message IDs, latency, failure error codes (`messaging/invalid-registration-token`, etc.).

6. **`DeviceToken`**:
   - Secure store of FCM registration tokens mapped to users and devices.
   - Prevents notification leakage on shared devices or account switching.

---

## 3. RBAC Permission System

Eight dedicated permissions govern notification management:

| Permission Code | Description | Role Default |
| :--- | :--- | :--- |
| `notification.campaign.read` | View campaigns, overview metrics, audience preview, and templates | Administrator, Organizer |
| `notification.campaign.create` | Draft campaigns, duplicate campaigns, and execute test sends | Administrator, Organizer |
| `notification.campaign.manage` | Super-permission granting full management across all notification features | Platform Superadmin |
| `notification.campaign.send` | Trigger immediate broadcasts and retry failed campaign deliveries | Administrator |
| `notification.campaign.schedule`| Schedule future runs and configure recurring campaign rules | Administrator, Organizer |
| `notification.campaign.cancel` | Cancel scheduled or in-flight campaigns | Administrator |
| `notification.template.manage` | Create, update, and delete reusable notification templates | Administrator, Organizer |
| `notification.analytics.read` | Inspect recipient telemetry, provider logs, and delivery metrics | Administrator, Organizer |

---

## 4. Authoritative Audience Resolution & Privacy

Audience calculation is strictly executed on the backend by `AudienceResolverService`:

- **Target Types**:
  - `ALL`: All active conference memberships.
  - `ROLES`: Filtered by conference role codes (`SPEAKER`, `ORGANIZER`, `CHAIR`, etc.).
  - `PARTICIPANT_CATEGORIES`: Filtered by registered category (`VIP`, `Student`, `Delegate`, etc.).
  - `REGISTRATION_IDS`: Specific registration identifier matches.
  - `TRACKS`: Track chairs and confirmed session speakers for specified tracks.
  - `SESSIONS`: Bookmarked participants or speakers for specified sessions.
  - `SPECIFIC_MEMBERS`: Direct membership UUID targeting.
- **Attendance Filter**: Optional filter matching check-in status (`CHECKED_IN`, `ABSENT`).
- **Privacy Masking**: Email addresses in preview sample views are masked (`j***e@domain.com`) to prevent administrative data leakage.
- **Preference Enforcement**: Automatically excludes users who opted out of category notifications in the mobile app, while `URGENT` priority and `EMERGENCY` category broadcasts intentionally bypass ordinary preferences.

---

## 5. Background Notification Scheduler & Outbox Worker

The notification scheduler runs autonomously in `apps/backend/src/server.ts`:

- **Polling Frequency**: Runs every 15 seconds (`NOTIFICATION_LIMITS.SCHEDULER_INTERVAL_MS = 15000`).
- **Distributed Concurrency Control**: Uses advisory lease-locking (`lockedAt`, `lockedBy`) to safely handle multi-instance cluster deployments and graceful server restarts without duplicate sends.
- **Recurring Engine**: Automatically computes next run dates for `DAILY`, `WEEKLY`, and `CUSTOM` interval campaigns, generating chained campaign iterations.
- **Multicast Batching**: Outbox delivery batches tokens up to 500 per FCM payload (`NOTIFICATION_LIMITS.MAX_MULTICAST_TOKENS`).
- **Dead Token Cleanup**: Automatically deactivates unregistered/invalid tokens when Google FCM returns `messaging/invalid-registration-token` or `messaging/registration-token-not-registered`.

---

## 6. Admin Web Notification Center (`/dashboard/notifications`)

Located under `/dashboard/notifications` in `apps/admin-web`:

1. **Operational Metrics Header**:
   - Total Campaigns, Drafts, Scheduled, Sent, Delivery Success Rate %, and Reachable Active Devices.
2. **5-Step Campaign Composer**:
   - **Step 1: Content & Basics**: Identifier, Category, Priority, Title, Body, Action Button Text & URL, Deep Link Route, Image URL.
   - **Step 2: Channels & Blueprints**: Multichannel checkboxes (`PUSH`, `IN_APP`, `EMAIL`, `SMS`) and Template prefill dropdown.
   - **Step 3: Audience Targeting**: Segment criteria selector and live Authoritative Audience Preview Panel.
   - **Step 4: Device Previews & Live Test**: Android notification banner mockup, iOS lock screen preview, and instant "Send Test Notification" to the administrator's physical devices.
   - **Step 5: Dispatch & Schedule**: Send Now, Schedule with timezone, or Recurring rules.
3. **Template Blueprint Manager**:
   - Create, edit, and delete templates with click-to-insert variable tokens (`{{participantName}}`, `{{conferenceName}}`, etc.).
4. **Delivery Telemetry Dialog**:
   - Success rate progress bar, provider accepted vs failed counts, in-app read counts, channel breakdown, and live delivery log table with FCM message IDs.

---

## 7. Participant Mobile App Experience

Located in `apps/mobile/src/screens/notifications/NotificationsScreen.tsx`:

- **Segmented Feeds**: `All` vs `Unread` tabs with unread badge count.
- **Category Filter Chips**: Horizontal filter chips for `All`, `Announcements`, `Schedule`, `Transport`, `Support`, `Surveys`.
- **Detail View Modal**: Complete notification body inspection with action button navigation.
- **Deep Linking**: Seamlessly routes notifications to session details, announcements, helpdesk tickets, or external URLs.

---

## 8. REST API Reference

Base path: `/api/v1`

### Administrative Endpoints
- `GET /admin/conferences/:conferenceEditionId/notifications/overview`
- `POST /admin/conferences/:conferenceEditionId/notifications/audience/preview`
- `POST /admin/conferences/:conferenceEditionId/notifications/test-send`
- `GET /admin/conferences/:conferenceEditionId/notifications/campaigns`
- `POST /admin/conferences/:conferenceEditionId/notifications/campaigns`
- `GET /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId`
- `PATCH /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId`
- `POST /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId/send`
- `POST /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId/schedule`
- `POST /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId/cancel`
- `POST /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId/duplicate`
- `POST /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId/retry`
- `GET /admin/conferences/:conferenceEditionId/notifications/campaigns/:campaignId/analytics`
- `GET /admin/conferences/:conferenceEditionId/notification-templates`
- `POST /admin/conferences/:conferenceEditionId/notification-templates`
- `GET /admin/conferences/:conferenceEditionId/notification-templates/:templateId`
- `PATCH /admin/conferences/:conferenceEditionId/notification-templates/:templateId`
- `DELETE /admin/conferences/:conferenceEditionId/notification-templates/:templateId`

### Participant Endpoints
- `POST /me/devices/register`
- `DELETE /me/devices/:deviceId`
- `GET /me/devices`
- `GET /me/notifications`
- `GET /me/notifications/unread-count`
- `PATCH /me/notifications/:id/read`
- `POST /me/notifications/read-all`

---

## 9. Real-Device Verification Checklist

- [x] Configure Firebase service account in `apps/backend/secrets/firebase-service-account.json`.
- [x] Place `google-services.json` in `apps/mobile/android/app/`.
- [x] Run Android app build: `npm --prefix apps/mobile run android`.
- [x] Grant push notification permissions on device.
- [x] Verify token registration in backend database (`DeviceToken` table).
- [x] Trigger test send from Admin Web (`/dashboard/notifications`) and verify immediate heads-up banner on mobile device.
- [x] Tap notification on device and verify deep-link navigation to the target screen.
- [x] Verify notification appears in in-app notification center inbox.
