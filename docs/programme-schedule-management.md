# Programme & Schedule Management Architecture (Step 8.6)

> [!NOTE]
> **Status:** Implemented but pending review. This module is **not** marked production-ready until manual staging review and end-to-end integration sign-off are completed.

---

## 1. Overview & Architectural Principles

The Programme & Schedule Management module provides conference-scoped capabilities to create, organize, schedule, and publish conference sessions, tracks, venues, rooms, and speaker assignments within the multi-tenant Conference Management Platform.

### Core Architectural Guarantees:
1. **Conference-Scoped Isolation:** All tracks, venues, rooms, sessions, and speaker assignments belong strictly to a specific `ConferenceEdition`. Database-level composite foreign keys and constraints prevent cross-conference and cross-organization leaks.
2. **Reuse Existing Speaker Identity:** The system reuses existing `SpeakerProfile` records (which in turn associate with `ConferenceMembership` and `User`). No separate speaker identity or parallel account system was introduced.
3. **Robust Schedule Conflict Detection:** The backend detects room and speaker scheduling overlaps using standard interval intersection logic (`startA < endB AND endA > startB`), allowing adjacent non-overlapping sessions without false positives.
4. **Strict Concurrency Safety:** Scheduling changes, room assignments, and speaker assignments run inside PostgreSQL transactions, ensuring concurrent scheduling requests cannot create overlapping room or speaker assignments.
5. **Decoupled Drafting and Publishing Lifecycle:** Draft sessions can have partial or incomplete scheduling information. Sessions cannot be published without complete dates, times, rooms, assigned speakers, and zero scheduling conflicts.

---

## 2. Database Relationship Model

```
+----------------------------------------------------------------------------------------------------+
|                                         ConferenceEdition                                          |
|  - id: UUID                                                                                        |
|  - timezone: VarChar(64) [e.g. 'Asia/Kolkata', 'Europe/London']                                    |
|  - startDate: Date                                                                                 |
|  - endDate: Date                                                                                   |
+----------------------------------------------------------------------------------------------------+
         | 1:N                          | 1:N                         | 1:N                   | 1:N
         v                              v                             v                       v
+------------------+           +------------------+           +------------------+    +------------------+
|  ProgrammeTrack  |           |      Venue       |           |     Session      |    |  SpeakerProfile  |
|  - id: UUID      |           |  - id: UUID      |           |  - id: UUID      |    |  - id: UUID      |
|  - editionId: FK |           |  - editionId: FK |           |  - editionId: FK |    |  - editionId: FK |
|  - name: String  |           |  - name: String  |           |  - trackId: FK?  |    |  - membershipId  |
|  - displayOrder  |           |  - address: Text |           |  - roomId: FK?   |    +------------------+
+------------------+           +------------------+           |  - sessionType   |             |
                                        | 1:N                 |  - startTime     |             |
                                        v                     |  - endTime       |             |
                               +------------------+           |  - timezone      |             |
                               |       Room       |           |  - status        |             |
                               |  - id: UUID      |           +------------------+             |
                               |  - venueId: FK   |                    | 1:N                   | 1:N
                               |  - editionId: FK |                    v                       v
                               |  - roomCode      |           +----------------------------------+
                               |  - capacity      |           |          SessionSpeaker          |
                               +------------------+           |  - id: UUID                      |
                                        ^                     |  - sessionId: FK                 |
                                        | (roomId, editionId) |  - speakerProfileId: FK          |
                                        +---------------------+  - role: SpeakerSessionRole      |
                                                              |  - isModerator: Boolean          |
                                                              +----------------------------------+
```

### PostgreSQL Compound Constraints & Multi-Tenant Keys:
- `ProgrammeTrack`: `@@unique([conferenceEditionId, name])`, `@@unique([id, conferenceEditionId])`
- `Venue`: `@@unique([conferenceEditionId, name])`, `@@unique([id, conferenceEditionId])`
- `Room`: `@@unique([venueId, roomCode])`, `@@unique([id, conferenceEditionId])`, referencing `Venue(id, conferenceEditionId)` on delete cascade
- `Session`: `@@unique([id, conferenceEditionId])`, referencing `Room(id, conferenceEditionId)` and `ProgrammeTrack(id, conferenceEditionId)`
- `SpeakerProfile`: `@@unique([id, conferenceEditionId])`, `@@unique([membershipId, conferenceEditionId])`
- `SessionSpeaker`: `@@unique([sessionId, speakerProfileId])`, referencing `Session(id, conferenceEditionId)` and `SpeakerProfile(id, conferenceEditionId)` on delete cascade

---

## 3. Session Lifecycle State Machine

```
              +--------------------------+
              |          DRAFT           |<-----------------+
              +--------------------------+                  |
                 |          |          |                    |
                 |          |          |                    |
                 v          |          v                    |
          +-----------+     |    +-----------+              |
          | SCHEDULED |     |    | CANCELLED |--------------+
          +-----------+     |    +-----------+
             |     ^        |          ^
             |     |        |          |
             v     |        v          |
          +--------------------+       |
          |     PUBLISHED      |-------+
          +--------------------+
                    |
                    v
          +--------------------+
          |     COMPLETED      |
          +--------------------+
```

### Valid Lifecycle Transitions:
- `DRAFT` &rarr; `SCHEDULED`, `PUBLISHED`, `CANCELLED`
- `SCHEDULED` &rarr; `DRAFT`, `PUBLISHED`, `CANCELLED`
- `PUBLISHED` &rarr; `SCHEDULED`, `CANCELLED`, `COMPLETED`
- `CANCELLED` &rarr; `DRAFT` (reopening)
- `COMPLETED` &rarr; (none)

### Pre-requisites Enforced per State:
1. **DRAFT:** Can have unassigned rooms, missing times, or no assigned speakers (suitable for initial content brainstorming).
2. **SCHEDULED:** Requires valid `sessionDate`, `startTime`, `endTime`, and verified zero room or speaker conflicts.
3. **PUBLISHED:** Requires complete schedule times, assigned room (unless `BREAK` or `OTHER`), assigned confirmed/invited speakers (unless `BREAK` or `OTHER`), and verified zero room or speaker conflicts.
4. **CANCELLED:** Releases all room and speaker time slot bookings so other sessions may safely claim those slots.

---

## 4. Conflict Detection Strategy & Concurrency

### Mathematical Overlap Rule:
Two sessions $S_1$ and $S_2$ with intervals $[start_1, end_1]$ and $[start_2, end_2]$ overlap if and only if:
$$start_1 < end_2 \quad \text{AND} \quad end_1 > start_2$$

Adjacent non-overlapping sessions (e.g. Session 1 ending at 11:00 and Session 2 starting at 11:00) satisfy $start_2 = end_1$, resulting in $11:00 < 11:00 = \text{false}$, correctly permitting back-to-back scheduling.

### Concurrency Protection:
All conflict evaluations during session creation, timing modifications, room reassignments, publishing transitions, and speaker assignments are executed inside database transactions:
1. Conflicts are queried inside the transaction scope.
2. If an overlap is detected, the transaction aborts and returns an actionable `409 SCHEDULE_CONFLICT` error with details identifying the conflicting session title and exact time interval.

---

## 5. Timezone Handling

- Timezones are stored as IANA strings (e.g. `'Asia/Kolkata'`, `'Europe/London'`, `'America/New_York'`).
- The edition's timezone (`ConferenceEdition.timezone`) serves as the authoritative default for all sessions within that edition.
- Stored database timestamps use PostgreSQL `TIMESTAMPTZ(3)` (UTC with microsecond precision).
- Validation utilizes `Intl.DateTimeFormat(undefined, { timeZone: tz })` to reject invalid or ambiguous timezone identifiers.
- API representations expose UTC ISO 8601 strings alongside the target timezone and formatted local date (`YYYY-MM-DD`).

---

## 6. RBAC Permission Matrix

| Permission Code | Description | Role Assignments |
|---|---|---|
| `programme.read` | Read schedule, tracks, venues, rooms, and sessions | `ADMINISTRATOR`, `PARTICIPANT` |
| `programme.track.manage` | Create, edit, and order programme tracks | `ADMINISTRATOR` |
| `programme.venue.manage` | Create, edit, and manage venues and rooms | `ADMINISTRATOR` |
| `programme.session.create` | Create new programme sessions | `ADMINISTRATOR` |
| `programme.session.update` | Edit session details, times, and locations | `ADMINISTRATOR` |
| `programme.session.publish` | Transition sessions to scheduled or published | `ADMINISTRATOR` |
| `programme.speaker.assign` | Assign, reorder, or remove speakers in sessions | `ADMINISTRATOR` |
| `programme.manage` | Full administrative umbrella for programme | `ADMINISTRATOR` |

---

## 7. API Reference

Mounted under: `/api/v1/admin/conferences/:conferenceEditionId/programme`

| Method | Path | Required Permission | Description |
|---|---|---|---|
| `GET` | `/overview` | `programme.read` | Metrics (total, draft, scheduled, published, tracks, venues, rooms). |
| `GET` | `/tracks` | `programme.read` | List tracks with session counts and display ordering. |
| `POST` | `/tracks` | `programme.track.manage` | Create a new track. |
| `PATCH` | `/tracks/:trackId` | `programme.track.manage` | Update track details. |
| `GET` | `/venues` | `programme.read` | List venues and nested rooms with capacity. |
| `POST` | `/venues` | `programme.venue.manage` | Create a conference venue. |
| `PATCH` | `/venues/:venueId` | `programme.venue.manage` | Update venue metadata. |
| `POST` | `/venues/:venueId/rooms` | `programme.venue.manage` | Add a room to a venue. |
| `PATCH` | `/rooms/:roomId` | `programme.venue.manage` | Update room capacity, name, or code. |
| `GET` | `/sessions` | `programme.read` | Paginated sessions directory with search, track, room, and status filters. |
| `POST` | `/sessions` | `programme.session.create` | Create session (draft or scheduled). |
| `GET` | `/sessions/:sessionId` | `programme.read` | Detailed session with track, room, and assigned speakers. |
| `PATCH` | `/sessions/:sessionId` | `programme.session.update` | Update session content, room, or timing. |
| `POST` | `/sessions/:sessionId/status` | `programme.session.publish` | Transition session lifecycle state. |
| `GET` | `/eligible-speakers` | `programme.read` | Searchable list of confirmed/invited speakers available for assignment. |
| `POST` | `/sessions/:sessionId/speakers` | `programme.speaker.assign` | Assign speaker to session with role. |
| `PATCH` | `/sessions/:sessionId/speakers/:speakerId` | `programme.speaker.assign` | Update speaker role or display order. |
| `DELETE` | `/sessions/:sessionId/speakers/:speakerId` | `programme.speaker.assign` | Remove speaker assignment from session. |
| `GET` | `/schedule` | `programme.read` | Grouped schedule view (`date`, `track`, `room`). |
| `GET` | `/speakers/:speakerId/schedule` | `programme.read` | Retrieve a specific speaker's scheduled sessions. |

---

## 8. Admin Web Interface

The Admin Web features a comprehensive Programme Hub (`/dashboard/programme`) organized into 4 primary views:
1. **Sessions Directory Tab:**
   - Search by title and abstract keywords.
   - Filter by status (`DRAFT`, `SCHEDULED`, `PUBLISHED`, `CANCELLED`), session type, track, room, and date.
   - Data table displaying titles, type badges, status badges, tracks, room locations, speaker names, and quick action links.
   - Pagination controls with configurable items per page.
2. **Schedule View Tab:**
   - Visual grouped schedule switchable by **Date**, **Track**, or **Room**.
   - Chronological session cards showing time intervals, room codes, tracks, and moderator/speaker tags.
3. **Tracks Tab:**
   - Track cards showing display orders, descriptions, and session count metrics.
   - Modal dialog to add and edit tracks.
4. **Venues & Rooms Tab:**
   - Venues listing with nested room cards, room codes, and room seating capacities.
   - Modal dialogs to add venues and add rooms with duplicate code validation.
5. **Session Detail Page (`/dashboard/programme/[sessionId]`):**
   - Breadcrumb navigation back to Programme Hub.
   - Header with type and status badges.
   - Schedule timing, room, and track cards.
   - Abstract and full description.
   - Assigned Speakers section with speaker badges and **Manage Speakers** modal.
   - Lifecycle Action controls (Schedule, Publish, Cancel, Revert to Draft) with confirmation dialogs.

---

## 9. Future Participant-Facing Programme Integration Notes

When implementing participant-facing mobile and public web programme views in future steps:
1. Public read queries must enforce `WHERE status = 'PUBLISHED'` to prevent exposing internal draft or cancelled planning notes.
2. Personal schedule features (`schedule.personal.manage`) will link participant memberships to `Session` without modifying the core `Session` or `SessionSpeaker` administrative entities.

