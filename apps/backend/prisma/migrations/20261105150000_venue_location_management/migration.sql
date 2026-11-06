-- CreateEnum
CREATE TYPE "VenueCategory" AS ENUM ('CONFERENCE_CENTER', 'UNIVERSITY', 'HOTEL', 'AUDITORIUM', 'VIRTUAL', 'OTHER');

-- CreateEnum
CREATE TYPE "RoomType" AS ENUM ('AUDITORIUM', 'CONFERENCE_HALL', 'SEMINAR_ROOM', 'CLASSROOM', 'LABORATORY', 'EXHIBITION_SPACE', 'OTHER');

-- CreateEnum
CREATE TYPE "FacilityType" AS ENUM ('WIFI', 'PARKING', 'ACCESSIBILITY', 'RESTROOM', 'MEDICAL_ASSISTANCE', 'REGISTRATION_DESK', 'CAFETERIA', 'DRINKING_WATER', 'PRAYER_ROOM', 'QUIET_ROOM', 'EMERGENCY_EXIT', 'FIRST_AID', 'OTHER');

-- AlterTable
ALTER TABLE "Room" ADD COLUMN     "accessibilityInfo" TEXT,
ADD COLUMN     "avEquipment" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "buildingEditionId" UUID,
ADD COLUMN     "buildingId" UUID,
ADD COLUMN     "buildingVenueId" UUID,
ADD COLUMN     "directions" TEXT,
ADD COLUMN     "floorNumber" INTEGER,
ADD COLUMN     "roomType" "RoomType" NOT NULL DEFAULT 'OTHER',
ADD COLUMN     "seatingArrangement" VARCHAR(120);

-- AlterTable
ALTER TABLE "Venue" ADD COLUMN     "accessibilityInfo" TEXT,
ADD COLUMN     "category" "VenueCategory" NOT NULL DEFAULT 'OTHER',
ADD COLUMN     "city" VARCHAR(120),
ADD COLUMN     "contactName" VARCHAR(200),
ADD COLUMN     "contactPhone" VARCHAR(40),
ADD COLUMN     "country" VARCHAR(120),
ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "longitude" DECIMAL(9,6),
ADD COLUMN     "mapUrl" VARCHAR(2048),
ADD COLUMN     "parkingInfo" TEXT,
ADD COLUMN     "postalCode" VARCHAR(32),
ADD COLUMN     "state" VARCHAR(120),
ADD COLUMN     "venueCode" VARCHAR(64);

-- CreateTable
CREATE TABLE "Building" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "venueId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "buildingCode" VARCHAR(64) NOT NULL,
    "description" TEXT,
    "locationNotes" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "numberOfFloors" INTEGER,
    "accessibilityInfo" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Building_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Facility" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "facilityType" "FacilityType" NOT NULL DEFAULT 'OTHER',
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "details" TEXT,
    "directions" TEXT,
    "venueId" UUID,
    "venueEditionId" UUID,
    "buildingId" UUID,
    "buildingEditionId" UUID,
    "roomId" UUID,
    "roomEditionId" UUID,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Facility_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "building_edition_venue_active_idx" ON "Building"("conferenceEditionId", "venueId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "building_venue_code_key" ON "Building"("venueId", "buildingCode");

-- CreateIndex
CREATE UNIQUE INDEX "building_id_edition_key" ON "Building"("id", "conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "building_id_venue_edition_key" ON "Building"("id", "venueId", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "facility_edition_type_active_idx" ON "Facility"("conferenceEditionId", "facilityType", "isActive");

-- CreateIndex
CREATE INDEX "facility_venue_active_idx" ON "Facility"("venueId", "isActive");

-- CreateIndex
CREATE INDEX "facility_building_active_idx" ON "Facility"("buildingId", "isActive");

-- CreateIndex
CREATE INDEX "facility_room_active_idx" ON "Facility"("roomId", "isActive");

-- CreateIndex
CREATE INDEX "room_building_floor_idx" ON "Room"("buildingId", "floorNumber");

-- CreateIndex
CREATE UNIQUE INDEX "venue_edition_code_key" ON "Venue"("conferenceEditionId", "venueCode");

-- AddForeignKey
ALTER TABLE "Building" ADD CONSTRAINT "Building_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES "Venue"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Building" ADD CONSTRAINT "Building_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Room" ADD CONSTRAINT "Room_buildingId_buildingVenueId_buildingEditionId_fkey" FOREIGN KEY ("buildingId", "buildingVenueId", "buildingEditionId") REFERENCES "Building"("id", "venueId", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_venueId_venueEditionId_fkey" FOREIGN KEY ("venueId", "venueEditionId") REFERENCES "Venue"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_buildingId_buildingEditionId_fkey" FOREIGN KEY ("buildingId", "buildingEditionId") REFERENCES "Building"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_roomId_roomEditionId_fkey" FOREIGN KEY ("roomId", "roomEditionId") REFERENCES "Room"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Keep optional coordinate pairs valid and preserve location scope in nullable composite references.
ALTER TABLE "Venue" ADD CONSTRAINT "venue_coordinates_valid_check" CHECK (
  ("latitude" IS NULL AND "longitude" IS NULL) OR
  ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180)
);
ALTER TABLE "Building" ADD CONSTRAINT "building_coordinates_valid_check" CHECK (
  ("latitude" IS NULL AND "longitude" IS NULL) OR
  ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180)
);
ALTER TABLE "Room" ADD CONSTRAINT "room_capacity_positive_check" CHECK ("capacity" IS NULL OR "capacity" > 0);
ALTER TABLE "Room" ADD CONSTRAINT "room_building_scope_check" CHECK (
  ("buildingId" IS NULL AND "buildingVenueId" IS NULL AND "buildingEditionId" IS NULL) OR
  ("buildingId" IS NOT NULL AND "buildingVenueId" = "venueId" AND "buildingEditionId" = "conferenceEditionId")
);
ALTER TABLE "Building" ADD CONSTRAINT "building_floor_count_nonnegative_check" CHECK ("numberOfFloors" IS NULL OR "numberOfFloors" >= 1);
ALTER TABLE "Room" ADD CONSTRAINT "room_floor_number_nonnegative_check" CHECK ("floorNumber" IS NULL OR "floorNumber" >= -5);
ALTER TABLE "Facility" ADD CONSTRAINT "facility_single_location_scope_check" CHECK (
  num_nonnulls("venueId", "buildingId", "roomId") <= 1 AND
  (("venueId" IS NULL) = ("venueEditionId" IS NULL)) AND
  (("buildingId" IS NULL) = ("buildingEditionId" IS NULL)) AND
  (("roomId" IS NULL) = ("roomEditionId" IS NULL)) AND
  ("venueEditionId" IS NULL OR "venueEditionId" = "conferenceEditionId") AND
  ("buildingEditionId" IS NULL OR "buildingEditionId" = "conferenceEditionId") AND
  ("roomEditionId" IS NULL OR "roomEditionId" = "conferenceEditionId")
);
