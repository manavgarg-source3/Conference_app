# Transport Management (Step 8.10)

## Architecture and scope

Transport records are scoped to `ConferenceEdition`; existing `Organization` ownership flows through the edition. Requests reference the participant's existing `ConferenceMembership`, and venue stops point to the existing edition-scoped `Venue`. Airport, station, hotel, and other pickup points use `TransportLocation`. No participant, venue, or driver identity document is duplicated. Existing `Venue` and `TransportLocation` both provide source data for stops; venue pointers keep transport-specific pickup instructions separate.

Models added: `TransportLocation`, `TransportRequest`, `TransportRoute`, `TransportRouteStop`, `TransportVehicle`, `TransportDriver`, `TransportTrip`, and `TransportAllocation`. Composite foreign keys carry `conferenceEditionId` across memberships, locations, routes, trips, and allocations. The new forward migration is `20261105160000_transport_management`; it adds the tables, indexes, composite foreign keys, validation checks, and partial unique indexes. No earlier migration was changed.

Requests and allocations are historical records. Cancelling an allocation preserves it and allows reallocation; cancelling a trip cancels its active allocations and returns allocated requests to `APPROVED`. Route identity and stop ordering cannot be changed after a trip has referenced a route; operators can deactivate it. Direct trips store their own endpoints.

## Lifecycle and allocation rules

Request transitions: `REQUESTED → APPROVED | REJECTED | CANCELLED`; `APPROVED → ALLOCATED | CANCELLED`; `ALLOCATED → APPROVED` on allocation cancellation or trip cancellation; `ALLOCATED → COMPLETED` when its boarded/no-show trip completes. Only the owning active participant membership can create, read, update, and cancel its own request. Participants may update only `REQUESTED` requests and cancel `REQUESTED` or `APPROVED` requests. Administrators can update `REQUESTED` and `APPROVED` requests. Administrative status and data changes are audited.

Trip transitions: `SCHEDULED → BOARDING | DELAYED | CANCELLED`; `BOARDING → IN_PROGRESS | DELAYED | CANCELLED`; `DELAYED → BOARDING | IN_PROGRESS | CANCELLED`; `IN_PROGRESS → COMPLETED | DELAYED`. Departure/arrival times are recorded in UTC. Admin Web formatting uses the edition timezone; the trip list includes that timezone. Day filtering is currently UTC-based.

Allocations only accept approved requests, active memberships, active vehicles, and active scheduled/operating trips. The direct trip endpoints must match the request, or route pickup/drop stops must match in ascending sequence and allow the relevant action. Departure must be within two hours of requested pickup. Passenger counts are summed against vehicle capacity. A participant cannot have another active overlapping allocation. Cancellation, `BOARDED`, and `NO_SHOW` are retained in allocation history; reallocation creates a new row.

Vehicle and driver overlap is checked in a transaction after locking the selected resource rows. Allocation locks the trip and participant membership before capacity and overlap checks. Partial unique indexes enforce one live allocation per request and one live allocation for a participant on a trip. A vehicle capacity update is checked against active allocations; lowering below current assigned passengers is rejected.

## HTTP API

All routes use the existing `/api/v1` envelope, bearer authentication, edition-scoped authorization context, Zod validation, and standard API errors. Directories accept `q`, `page`, `limit`, `status`, `date`, and/or `isActive` where relevant.

| Method | Path | Permission |
| --- | --- | --- |
| GET, POST | `/conferences/:editionId/me/transport-requests` | `transport.request.create` |
| PATCH | `/conferences/:editionId/me/transport-requests/:requestId` | `transport.request.create` |
| POST | `/conferences/:editionId/me/transport-requests/:requestId/cancel` | `transport.request.create` |
| GET | `/admin/conferences/:editionId/transport/dashboard` | `transport.read` |
| GET, POST, PATCH | `/admin/conferences/:editionId/transport/locations[/:locationId]` | `transport.read` / `transport.route.manage` |
| GET, POST, PATCH | `/admin/conferences/:editionId/transport/requests[/:requestId/status]` | `transport.request.manage` |
| PATCH | `/admin/conferences/:editionId/transport/requests/:requestId` | `transport.request.manage` |
| GET | `/admin/conferences/:editionId/transport/requests/:requestId/history` | `transport.request.manage` |
| GET, POST, PATCH | `/admin/conferences/:editionId/transport/routes[/:routeId]` | `transport.read` / `transport.route.manage` |
| GET, POST, PATCH | `/admin/conferences/:editionId/transport/vehicles[/:vehicleId]` | `transport.vehicle.read` / `transport.vehicle.manage` |
| GET, POST, PATCH | `/admin/conferences/:editionId/transport/drivers[/:driverId]` | `transport.driver.read` / `transport.driver.manage` |
| GET, POST | `/admin/conferences/:editionId/transport/trips` | `transport.read` / `transport.trip.manage` |
| PATCH | `/admin/conferences/:editionId/transport/trips/:tripId/status` | `transport.operations.manage` |
| GET | `/admin/conferences/:editionId/transport/trips/:tripId/manifest` | `transport.allocation.manage` or `transport.operations.manage` |
| POST | `/admin/conferences/:editionId/transport/allocations` | `transport.allocation.manage` |
| PATCH | `/admin/conferences/:editionId/transport/allocations/:allocationId/status` | `transport.operations.manage` |
| GET | `/admin/conferences/:editionId/transport/reports` | `transport.report.read` |

## RBAC, audit and privacy

| Role | Transport access |
| --- | --- |
| Participant | Create, list, cancel own requests only |
| Transport operator | Dispatch request, route, trip, allocation and operations permissions; read drivers and vehicles for dispatch |
| Volunteer | Existing `transport.read` dashboard and route read access only; no request, fleet, driver, trip, or allocation management permissions |
| Administrator | Granular transport permissions through the existing administrator grant strategy |

Driver phone and administrative details are only returned by the driver directory to `transport.driver.read` and by dispatch/manifests to authorized operator roles; participant request responses do not include them. No license number or identity document is stored. Administrative writes and state transitions are written to `AuditLog`; history is scoped to the edition and request. Special requirements and notes are restricted to transport operations APIs and manifests.

## Admin Web

`/dashboard/transport` provides permission-filtered Requests, Routes, Vehicles, Drivers, Trips, and Operations sections; dashboard totals; loading, error and empty states; request details/history and decisions; route/location, vehicle, driver and trip creation; allocation; trip status controls; and passenger manifests with boarding/no-show actions. It follows the existing light workspace design system and shows scheduled timestamps in the conference timezone. Editing exists in the API but does not yet have Admin Web forms; route stops are currently created as route endpoints.

## Notifications and future integration

Inspection found no usable transactional notification outbox/queue for this domain. Status changes are audited and request/trip records are queryable as event sources. Email, push, and SMS should be emitted from a future durable outbox for approval, allocation, delay, cancellation, and trip changes; no inline mail is sent here. Future mobile integration should use the participant-owned request API and authorized operation APIs; no mobile code or GPS tracking was added.

## Verification boundaries

Automated unit/integration and Admin Web tests are run by the implementation workflow. No interactive browser session or visual browser test is claimed. Route stop editing UI, Admin Web request editing forms, detailed pickup/drop reports, and local-calendar date filters remain follow-up limitations; stop mutation after a trip exists is deliberately rejected to preserve trip history.
