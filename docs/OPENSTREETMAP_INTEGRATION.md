# OpenStreetMap (OSM) Integration Architecture & Guide

## Conference Management Platform
**Multi-Tenant Venue Mapping, Indoor Floor Plans, OSRM Routing & Geofence Attendance**

---

## 1. Overview & Architecture

The Conference Management Platform integrates OpenStreetMap (OSM) across the full stack (Admin Web, Backend, Participant Mobile App) to provide open, production-conscious location services without vendor lock-in or proprietary map API keys.

```mermaid
flowchart TD
    subgraph Admin Web [Admin Web (Next.js 16 + Leaflet)]
        A1[AdminMapPicker] -->|Nominatim Geocode| EXT_NOM[Nominatim OSM API]
        A1 -->|Leaflet Canvas| OSM_TILES[OSM Standard Tiles]
        A2[FloorPlanPicker] -->|Percentage Coords| DB[(PostgreSQL)]
        A1 -->|Lat/Lng/Bounds| DB
    end

    subgraph Backend [Backend (Express + TypeScript + Prisma)]
        B1[Location Module] -->|Floors & Rooms CRUD| DB
        B2[Transport Module] -->|Route Polyline & Stops| DB
        B3[Attendance Module] -->|Haversine Formula| GEOFENCE[Geofence Verification]
    end

    subgraph Mobile [Participant Mobile (React Native + WebView)]
        M1[LeafletMapView] -->|OSM Tiles| OSM_TILES
        M2[routingService] -->|Walking / Driving Profile| EXT_OSRM[Project OSRM]
        M3[amenitiesService] -->|Nearby POIs| EXT_OVERPASS[Overpass API / Cache]
        M4[AttendanceScreen] -->|Location Check-in| B3
        M5[Floor Plan Modal] -->|Indoor Pin Overlay| M5
    end
```

---

## 2. Core Modules & Capabilities

### 2.1 Venue & Building Geospatial Data
- **Venues**: Retain standard latitude, longitude, and optional boundary polygon (`boundaryGeoJson`) and entrance coordinates (`entranceLatitude`, `entranceLongitude`).
- **Buildings**: Retain campus coordinates and reference architectural floor plans.
- **Floors (`Floor` model)**: Multi-floor support (`floorNumber`, `name`, `floorPlanUrl`, `floorPlanWidth`, `floorPlanHeight`).
- **Rooms & Halls (`Room` model)**: Eagerly mapped to specific floors and feature normalized percentage indoor coordinates (`indoorX%`, `indoorY%` from `0.00` to `100.00`).

### 2.2 Interactive Map Picker in Admin Web
- Implemented in `apps/admin-web/src/features/locations/components/admin-map-picker.tsx`.
- Powered by pure Leaflet 1.9.4.
- Includes **Nominatim Address Search** (with rate-limited calls and `User-Agent: ConferencePlatformAdmin/1.0`), draggable pin placement, manual coordinate synchronization, and reverse geocoding on drag end.
- Includes **Floor Plan Marker Placement** (`apps/admin-web/src/features/locations/components/floor-plan-picker.tsx`) allowing conference organizers to place pins on uploaded blueprint / floor plan images.

### 2.3 Participant Mobile Wayfinding
- Implemented in `apps/mobile/src/screens/venues/ConferenceMapScreen.tsx` with `LeafletMapView.tsx`.
- **Category Filter Chips**:
  - `🌐 All`: Displays all campus assets.
  - `🏛️ Venues`: Primary campus and conference complexes.
  - `🏢 Buildings`: Individual academic, exhibition, and hall buildings.
  - `🚪 Halls & Rooms`: Meeting halls and breakout rooms.
  - `🚌 Shuttle Stops`: Bus and transfer pick-up / drop-off points.
  - `☕ Amenities`: Nearby food, cafes, hotels, hospitals, and transit stations.
- **Marker Color Coding**:
  - Venue: `#2563eb` (Blue)
  - Building: `#7c3aed` (Purple)
  - Room / Hall: `#ea580c` (Orange)
  - Shuttle Stop: `#059669` (Emerald)
  - Amenity: `#d97706` (Amber)
  - Check-in Geofence: `#dc2626` (Red)
- **Deep-linking & Navigation Focus**:
  - Tapping "View on Map" in `SessionDetailScreen` opens `ConferenceMap` centered on that session room.
  - Tapping "📍 Map" or "🗺️ Plan" in `VenueCard` focuses the venue, building, or launches the indoor floor plan modal.
  - Tapping "📍 View Map" in `ShuttleRouteCard` focuses the route's stops.

### 2.4 Real-time OSRM Routing & Navigation Fallback
- Implemented in `apps/mobile/src/features/map/services/routing.service.ts`.
- Computes genuine walking or driving routes using Project OSRM (`https://router.project-osrm.org/route/v1/walking/...`).
- Displays distance in meters/kilometers, estimated transit time, and draws an interactive polyline on the Leaflet canvas.
- Fallback button **"Maps App"** invokes native platform navigation:
  - iOS: `maps:0,0?q=Destination@lat,lng`
  - Android: `geo:0,0?q=lat,lng(Destination)`
  - Web fallback: `https://www.google.com/maps/dir/?api=1&destination=lat,lng`

### 2.5 Nearby Amenities Discovery
- Implemented in `apps/mobile/src/features/map/services/amenities.service.ts`.
- Queries OpenStreetMap Overpass API around the venue's coordinates (within a 2 km radius).
- Features in-memory caching (30-minute TTL) and automatic graceful fallback to curated amenities if network timeout occurs.

### 2.6 Server-Side Geofence Attendance Verification
- Implemented in `apps/backend/src/modules/attendance/attendance.service.ts`.
- Uses the high-precision **Haversine Formula**:
  $$\text{distance} = 2 R \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\text{lat}}{2}\right) + \cos(\text{lat}_1)\cos(\text{lat}_2)\sin^2\left(\frac{\Delta\text{lon}}{2}\right)}\right)$$
- Rejects spoofed or inaccurate GPS signals (`accuracyMeters > 150m`).
- Prevents duplicate check-ins (`ALREADY_CHECKED_IN`).
- Mobile app provides a 1-tap "Check In via GPS Location" in `AttendanceScreen.tsx`.

---

## 3. Database Schema Reference

```prisma
model Venue {
  id                String       @id @default(uuid()) @db.Uuid
  conferenceEditionId String     @db.Uuid
  name              String       @db.VarChar(160)
  venueCode         String       @db.VarChar(32)
  address           String?      @db.Text
  city              String?      @db.VarChar(80)
  latitude          Decimal?     @db.Decimal(9,6)
  longitude         Decimal?     @db.Decimal(9,6)
  mapZoom           Int?         @default(16)
  boundaryGeoJson   Json?        @db.JsonB
  entranceLatitude  Decimal?     @db.Decimal(9,6)
  entranceLongitude Decimal?     @db.Decimal(9,6)
  buildings         Building[]
  // ...
}

model Building {
  id                String       @id @default(uuid()) @db.Uuid
  conferenceEditionId String     @db.Uuid
  venueId           String       @db.Uuid
  name              String       @db.VarChar(160)
  buildingCode      String       @db.VarChar(32)
  floorsCount       Int          @default(1)
  latitude          Decimal?     @db.Decimal(9,6)
  longitude         Decimal?     @db.Decimal(9,6)
  floorPlanUrl      String?      @db.Text
  floors            Floor[]
  rooms             Room[]
  // ...
}

model Floor {
  id                  String            @id @default(uuid()) @db.Uuid
  conferenceEditionId String            @db.Uuid
  buildingId          String            @db.Uuid
  floorNumber         Int
  name                String            @db.VarChar(80)
  floorPlanUrl        String?           @db.Text
  floorPlanWidth      Int?
  floorPlanHeight     Int?
  isActive            Boolean           @default(true)
  rooms               Room[]
  // ...
}

model Room {
  id                  String            @id @default(uuid()) @db.Uuid
  conferenceEditionId String            @db.Uuid
  venueId             String            @db.Uuid
  buildingId          String?           @db.Uuid
  floorId             String?           @db.Uuid
  name                String            @db.VarChar(120)
  roomCode            String            @db.VarChar(32)
  floorNumber         Int               @default(1)
  capacity            Int               @default(0)
  isAccessible        Boolean           @default(false)
  indoorX             Decimal?          @db.Decimal(6,2)
  indoorY             Decimal?          @db.Decimal(6,2)
  latitude            Decimal?          @db.Decimal(9,6)
  longitude           Decimal?          @db.Decimal(9,6)
  // ...
}

model AttendanceGeofence {
  id                  String            @id @default(uuid()) @db.Uuid
  conferenceEditionId String            @db.Uuid
  sessionId           String?           @db.Uuid
  name                String            @db.VarChar(120)
  latitude            Decimal           @db.Decimal(9,6)
  longitude           Decimal           @db.Decimal(9,6)
  radiusMeters        Int               @default(100)
  isActive            Boolean           @default(true)
  // ...
}
```

---

## 4. Tile Usage Policy & Attribution

### Attribution Requirement
All views rendering OpenStreetMap tiles prominently state:
> `© OpenStreetMap contributors`

Linked to `https://www.openstreetmap.org/copyright`.

### Tile Servers & Rate Limiting
- **Tiles**: Standard OpenStreetMap HTTPS tile server (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`).
- **User-Agent Compliance**: All external API calls (Nominatim, Overpass, OSRM) pass a valid descriptive `User-Agent` string (`ConferencePlatformAdmin/1.0`, `ConferenceParticipantApp/1.0`).
- **Bulk Downloading Prohibition**: No bulk pre-downloading or scraping of OSM tiles is permitted under OpenStreetMap Foundation Tile Usage Policy. Client-side caching respects standard HTTP `Cache-Control` headers.

---

## 5. Frequently Asked Questions (FAQ)

### Q: Why didn't newly created sessions in Admin Web appear in Participant Mobile?
**Answer**: Newly created sessions start in `DRAFT` status by default. The mobile app schedule query (`getParticipantSchedule`) strictly filters for `PUBLISHED` or `CANCELLED` sessions to prevent participants from seeing preliminary drafts. In Admin Web:
1. Navigate to **Sessions**.
2. Assign room, date, start time, end time, and speaker.
3. Transition status from **Draft** to **Published**.
4. The session immediately appears in the participant schedule with the "View on Map" navigation action enabled.
