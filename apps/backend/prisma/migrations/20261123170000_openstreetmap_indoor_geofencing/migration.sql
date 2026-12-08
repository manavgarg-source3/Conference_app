-- AlterTable Venue
ALTER TABLE "Venue" ADD COLUMN "mapZoom" INTEGER DEFAULT 16,
ADD COLUMN "boundaryGeoJson" JSONB,
ADD COLUMN "entranceLatitude" DECIMAL(9,6),
ADD COLUMN "entranceLongitude" DECIMAL(9,6);

-- AlterTable Building
ALTER TABLE "Building" ADD COLUMN "mapZoom" INTEGER DEFAULT 17,
ADD COLUMN "floorPlanUrl" TEXT;

-- CreateTable Floor
CREATE TABLE "Floor" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "buildingId" UUID NOT NULL,
    "floorNumber" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "floorPlanUrl" TEXT,
    "floorPlanWidth" INTEGER,
    "floorPlanHeight" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Floor_pkey" PRIMARY KEY ("id")
);

-- Unique constraint and indexes for Floor
CREATE UNIQUE INDEX "floor_building_number_key" ON "Floor"("buildingId", "floorNumber");
CREATE INDEX "Floor_conferenceEditionId_buildingId_idx" ON "Floor"("conferenceEditionId", "buildingId");

-- Foreign keys for Floor
ALTER TABLE "Floor" ADD CONSTRAINT "Floor_buildingId_fkey" FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Floor" ADD CONSTRAINT "Floor_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable Room
ALTER TABLE "Room" ADD COLUMN "floorId" UUID,
ADD COLUMN "indoorX" DECIMAL(6,2),
ADD COLUMN "indoorY" DECIMAL(6,2),
ADD COLUMN "latitude" DECIMAL(9,6),
ADD COLUMN "longitude" DECIMAL(9,6);

CREATE INDEX "room_floor_idx" ON "Room"("floorId");
ALTER TABLE "Room" ADD CONSTRAINT "Room_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "Floor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable TransportRoute
ALTER TABLE "TransportRoute" ADD COLUMN "routePolyline" TEXT,
ADD COLUMN "routeGeoJson" JSONB;

-- AlterTable TransportRouteStop
ALTER TABLE "TransportRouteStop" ADD COLUMN "latitude" DECIMAL(9,6),
ADD COLUMN "longitude" DECIMAL(9,6);

-- CreateTable AttendanceGeofence
CREATE TABLE "AttendanceGeofence" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "sessionId" UUID,
    "name" VARCHAR(200) NOT NULL,
    "latitude" DECIMAL(9,6) NOT NULL,
    "longitude" DECIMAL(9,6) NOT NULL,
    "radiusMeters" INTEGER NOT NULL DEFAULT 100,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttendanceGeofence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AttendanceGeofence_conferenceEditionId_isActive_idx" ON "AttendanceGeofence"("conferenceEditionId", "isActive");
CREATE INDEX "AttendanceGeofence_sessionId_idx" ON "AttendanceGeofence"("sessionId");

ALTER TABLE "AttendanceGeofence" ADD CONSTRAINT "AttendanceGeofence_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AttendanceGeofence" ADD CONSTRAINT "AttendanceGeofence_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterEnum
ALTER TYPE "AttendanceMethod" ADD VALUE IF NOT EXISTS 'GEOFENCE';
