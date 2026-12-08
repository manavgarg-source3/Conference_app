# Venue and Location Management

## Architecture extension strategy

Step 8.9 extends the existing `Venue` and `Room` models and keeps `Session.roomId` unchanged. It adds `Building` as an optional room parent and a single typed `Facility` model that can be edition-wide or point to one venue, building, or room. Floors use a nullable integer on rooms; no separate floor table or navigation engine is introduced. Existing Programme Management venue and room routes remain compatible.

`ConferenceEdition -> Venue -> Building? -> Room(floorNumber?) -> Session` is the core hierarchy. Rooms without a building stay directly under the venue. Facilities can also belong to a venue, building, or room, or be conference-wide.

## Data model and integrity

- Venue codes are unique within a conference edition; old venue rows may retain a null code for compatibility.
- Building codes are unique within a venue. Composite FKs bind each building to its venue and edition.
- Rooms retain their existing venue and edition relations. New nullable composite building references ensure an optional building belongs to the same venue and edition.
- Facilities have one optional location anchor and edition-matched composite FKs. Database checks enforce one anchor, coordinate ranges, paired coordinates, positive capacity, and matching room/building scope.
- Rooms, venues, and buildings are deactivated rather than deleted. This preserves existing session assignments and attendance history.

## Location API

All routes use `/api/v1/admin/conferences/:conferenceEditionId/locations` and the existing bearer authentication, current membership authorization context, JSON envelope, and request validation conventions.

| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/hierarchy` | `venue.read` | Venue/building/room/facility hierarchy |
| GET, POST | `/venues` | `venue.read` / `venue.manage` | Venue directory and creation |
| GET, PATCH | `/venues/:venueId` | `venue.read` / `venue.manage` | Venue details and updates |
| GET | `/buildings` | `building.read` | Searchable building directory |
| POST | `/venues/:venueId/buildings` | `building.manage` | Create scoped building |
| GET, PATCH | `/buildings/:buildingId` | `building.read` / `building.manage` | Building details, updates and activation |
| GET | `/rooms` | `room.read` | Searchable room directory |
| POST | `/venues/:venueId/rooms` | `room.manage` | Create venue/building-scoped room |
| GET, PATCH | `/rooms/:roomId` | `room.read` / `room.manage` | Room details, session visibility, updates and activation |
| GET, POST | `/facilities` | `facility.read` / `facility.manage` | Facility directory and creation |
| GET, PATCH, DELETE | `/facilities/:facilityId` | `facility.read` / `facility.manage` | Facility details, updates and soft deactivation |

Directory endpoints support `q`, `page`, `limit` (1–100), `isActive`, and relevant parent filters. `PATCH` handles activation and deactivation through `isActive`; facility `DELETE` is also a soft deactivation. Unknown IDs and cross-edition resources return not found. Duplicate codes return conflict responses.

External URLs are limited to HTTP(S) without embedded credentials. Coordinates must be paired and in range. User-provided descriptions and directions are rendered as plain text. Map links open with `noopener noreferrer`; no third-party map key or embedded HTML is used.

## RBAC and audit

| Permission | Administrator | Organizer | Participant, speaker, volunteer |
| --- | --- | --- | --- |
| `venue.read/manage` | Read and manage | Read | No default access |
| `building.read/manage` | Read and manage | Read | No default access |
| `room.read/manage` | Read and manage | Read | No default access |
| `facility.read/manage` | Read and manage | Read | No default access |

The backend checks each permission on each route using the caller's active conference membership and organization. Role names are not used as authorization. Administrators get the new catalog permissions; organizers receive read-only permissions. Participants, speakers, and volunteers do not receive them by default. The Admin Web filters navigation and management actions using backend-resolved permission codes.

Create, update, activation and deactivation events write `AuditLog` entries in the same database transaction as the change. Facility records should contain operational location information, never sensitive personal information.

## Programme and attendance compatibility

`Session.roomId` and its existing edition-scoped relation remain untouched. New session assignments require an active room, venue, and (when set) building. Existing session and attendance rows survive deactivation. Programme Management remains the only workflow for assigning sessions to rooms. Attendance storage and report contracts are unaffected.

## Migration

Migration `20261105150000_venue_location_management` is forward-only. It adds nullable/optional venue and room fields, adds new enums and the Building/Facility tables, indexes, uniqueness, composite FKs, and check constraints. Existing Venue and Room IDs and rows are retained; existing rooms default to no building. No prior migration was edited, and neither database was reset. The migration was applied to development and dedicated test databases.

## Future mobile use

The hierarchy endpoint is currently in the authenticated admin API. A member-facing mobile location API should be designed separately with publication and privacy rules. Paid mapping APIs, live GPS, indoor positioning, transport, accommodation, and catering are out of scope.


---

## Single Source of Truth Consolidation (Venues → Programme)

- **Exclusive Master-Data Owner**: The **Venues & Locations** module (`apps/backend/src/modules/locations/` and `/dashboard/venues`) is the sole owner of `Venue`, `Building`, `Floor`, `Room`, and `Facility` master data.
- **Removed Duplicate Programme CRUD**: Duplicate `POST/PATCH` venue and room endpoints under `/api/v1/admin/conferences/:editionId/programme/venues` and `/programme/rooms`, along with duplicate Admin Web create/edit modals in `VenueManagementView`, have been removed.
- **Shared Read & Assignment Flow**:
  - Programme reads active hierarchy records via `GET /programme/venues?activeOnly=true` and `/locations/hierarchy`.
  - Session creation/editing uses `SharedRoomSelector` (`Venue → Building → Floor → Room` with active-hierarchy filtering and historical inactive-room preservation).
  - Backend `createSession` / `updateSession` validates `roomId` server-side for tenant/edition ownership and active `Room → Building → Venue` hierarchy on new assignments, while preserving existing historical assignments on unrelated edits.
- **Database Integrity**: Both modules share the same Prisma `Venue`, `Building`, `Floor`, `Room`, and `Facility` tables (`Session.roomId → Room.id`). No duplicate tables existed, so zero destructive table/data migration was needed.
