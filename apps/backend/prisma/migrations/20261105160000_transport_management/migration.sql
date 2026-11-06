-- CreateEnum
CREATE TYPE "TransportLocationType" AS ENUM ('AIRPORT', 'RAILWAY_STATION', 'BUS_TERMINAL', 'HOTEL', 'VENUE', 'OTHER');

-- CreateEnum
CREATE TYPE "TransportRequestStatus" AS ENUM ('REQUESTED', 'APPROVED', 'ALLOCATED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'REJECTED');

-- CreateEnum
CREATE TYPE "TransportDirection" AS ENUM ('PICKUP', 'DROP_OFF', 'ROUND_TRIP');

-- CreateEnum
CREATE TYPE "TransportVehicleType" AS ENUM ('SEDAN', 'SUV', 'VAN', 'MINIBUS', 'BUS', 'ACCESSIBLE_VEHICLE', 'OTHER');

-- CreateEnum
CREATE TYPE "TransportTripStatus" AS ENUM ('SCHEDULED', 'BOARDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'DELAYED');

-- CreateEnum
CREATE TYPE "TransportAllocationStatus" AS ENUM ('ALLOCATED', 'CONFIRMED', 'BOARDED', 'NO_SHOW', 'CANCELLED');

-- CreateTable
CREATE TABLE "TransportLocation" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "locationType" "TransportLocationType" NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "address" TEXT,
    "city" VARCHAR(120),
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "mapUrl" VARCHAR(2048),
    "pickupInstructions" TEXT,
    "contactName" VARCHAR(200),
    "contactPhone" VARCHAR(40),
    "venueId" UUID,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportRequest" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "pickupLocationId" UUID NOT NULL,
    "dropLocationId" UUID NOT NULL,
    "direction" "TransportDirection" NOT NULL,
    "requestedPickupAt" TIMESTAMPTZ(3) NOT NULL,
    "requestedDropAt" TIMESTAMPTZ(3),
    "passengerCount" INTEGER NOT NULL DEFAULT 1,
    "baggageCount" INTEGER,
    "specialRequirements" TEXT,
    "status" "TransportRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "administrativeNotes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportRoute" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "routeCode" VARCHAR(64) NOT NULL,
    "description" TEXT,
    "originLocationId" UUID NOT NULL,
    "destinationLocationId" UUID NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportRoute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportRouteStop" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "routeId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "arrivalMinuteOfDay" INTEGER,
    "departureMinuteOfDay" INTEGER,
    "allowPickup" BOOLEAN NOT NULL DEFAULT true,
    "allowDropoff" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportRouteStop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportVehicle" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "registrationNumber" VARCHAR(32) NOT NULL,
    "vehicleType" "TransportVehicleType" NOT NULL DEFAULT 'OTHER',
    "capacity" INTEGER NOT NULL,
    "operatorName" VARCHAR(200),
    "accessibilityInfo" TEXT,
    "operationalNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportVehicle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportDriver" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "phoneNumber" VARCHAR(40) NOT NULL,
    "licenseVerified" BOOLEAN NOT NULL DEFAULT false,
    "employer" VARCHAR(200),
    "administrativeNotes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportDriver_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportTrip" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "routeId" UUID,
    "originLocationId" UUID,
    "destinationLocationId" UUID,
    "vehicleId" UUID NOT NULL,
    "driverId" UUID NOT NULL,
    "scheduledDepartureAt" TIMESTAMPTZ(3) NOT NULL,
    "scheduledArrivalAt" TIMESTAMPTZ(3) NOT NULL,
    "actualDepartureAt" TIMESTAMPTZ(3),
    "actualArrivalAt" TIMESTAMPTZ(3),
    "status" "TransportTripStatus" NOT NULL DEFAULT 'SCHEDULED',
    "operationalNotes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportTrip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransportAllocation" (
    "id" UUID NOT NULL,
    "conferenceEditionId" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "tripId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "pickupStopId" UUID,
    "dropStopId" UUID,
    "status" "TransportAllocationStatus" NOT NULL DEFAULT 'ALLOCATED',
    "boardedAt" TIMESTAMPTZ(3),
    "noShowAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransportAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "transport_location_edition_type_active_idx" ON "TransportLocation"("conferenceEditionId", "locationType", "isActive");

-- CreateIndex
CREATE INDEX "transport_location_venue_idx" ON "TransportLocation"("venueId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_location_id_edition_key" ON "TransportLocation"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "transport_request_edition_status_time_idx" ON "TransportRequest"("conferenceEditionId", "status", "requestedPickupAt");

-- CreateIndex
CREATE INDEX "transport_request_member_edition_created_idx" ON "TransportRequest"("membershipId", "conferenceEditionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "transport_request_id_edition_key" ON "TransportRequest"("id", "conferenceEditionId");

-- CreateIndex
CREATE UNIQUE INDEX "transport_request_id_edition_member_key" ON "TransportRequest"("id", "conferenceEditionId", "membershipId");

-- CreateIndex
CREATE INDEX "transport_route_edition_active_name_idx" ON "TransportRoute"("conferenceEditionId", "isActive", "name");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_edition_code_key" ON "TransportRoute"("conferenceEditionId", "routeCode");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_id_edition_key" ON "TransportRoute"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "transport_route_stop_edition_route_sequence_idx" ON "TransportRouteStop"("conferenceEditionId", "routeId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_stop_sequence_key" ON "TransportRouteStop"("routeId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "transport_route_stop_id_edition_key" ON "TransportRouteStop"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "transport_vehicle_edition_active_type_idx" ON "TransportVehicle"("conferenceEditionId", "isActive", "vehicleType");

-- CreateIndex
CREATE UNIQUE INDEX "transport_vehicle_edition_registration_key" ON "TransportVehicle"("conferenceEditionId", "registrationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "transport_vehicle_id_edition_key" ON "TransportVehicle"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "transport_driver_edition_active_name_idx" ON "TransportDriver"("conferenceEditionId", "isActive", "name");

-- CreateIndex
CREATE UNIQUE INDEX "transport_driver_id_edition_key" ON "TransportDriver"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "transport_trip_edition_status_departure_idx" ON "TransportTrip"("conferenceEditionId", "status", "scheduledDepartureAt");

-- CreateIndex
CREATE INDEX "transport_trip_vehicle_time_idx" ON "TransportTrip"("vehicleId", "scheduledDepartureAt", "scheduledArrivalAt");

-- CreateIndex
CREATE INDEX "transport_trip_driver_time_idx" ON "TransportTrip"("driverId", "scheduledDepartureAt", "scheduledArrivalAt");

-- CreateIndex
CREATE UNIQUE INDEX "transport_trip_id_edition_key" ON "TransportTrip"("id", "conferenceEditionId");

-- CreateIndex
CREATE INDEX "transport_allocation_trip_status_idx" ON "TransportAllocation"("conferenceEditionId", "tripId", "status");

-- CreateIndex
CREATE INDEX "transport_allocation_member_status_idx" ON "TransportAllocation"("conferenceEditionId", "membershipId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "transport_allocation_id_edition_key" ON "TransportAllocation"("id", "conferenceEditionId");

-- AddForeignKey
ALTER TABLE "TransportLocation" ADD CONSTRAINT "TransportLocation_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportLocation" ADD CONSTRAINT "TransportLocation_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES "Venue"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_pickupLocationId_conferenceEditionId_fkey" FOREIGN KEY ("pickupLocationId", "conferenceEditionId") REFERENCES "TransportLocation"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRequest" ADD CONSTRAINT "TransportRequest_dropLocationId_conferenceEditionId_fkey" FOREIGN KEY ("dropLocationId", "conferenceEditionId") REFERENCES "TransportLocation"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRoute" ADD CONSTRAINT "TransportRoute_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRoute" ADD CONSTRAINT "TransportRoute_originLocationId_conferenceEditionId_fkey" FOREIGN KEY ("originLocationId", "conferenceEditionId") REFERENCES "TransportLocation"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRoute" ADD CONSTRAINT "TransportRoute_destinationLocationId_conferenceEditionId_fkey" FOREIGN KEY ("destinationLocationId", "conferenceEditionId") REFERENCES "TransportLocation"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRouteStop" ADD CONSTRAINT "TransportRouteStop_routeId_conferenceEditionId_fkey" FOREIGN KEY ("routeId", "conferenceEditionId") REFERENCES "TransportRoute"("id", "conferenceEditionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportRouteStop" ADD CONSTRAINT "TransportRouteStop_locationId_conferenceEditionId_fkey" FOREIGN KEY ("locationId", "conferenceEditionId") REFERENCES "TransportLocation"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportVehicle" ADD CONSTRAINT "TransportVehicle_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportDriver" ADD CONSTRAINT "TransportDriver_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportTrip" ADD CONSTRAINT "TransportTrip_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportTrip" ADD CONSTRAINT "TransportTrip_routeId_conferenceEditionId_fkey" FOREIGN KEY ("routeId", "conferenceEditionId") REFERENCES "TransportRoute"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportTrip" ADD CONSTRAINT "TransportTrip_originLocationId_conferenceEditionId_fkey" FOREIGN KEY ("originLocationId", "conferenceEditionId") REFERENCES "TransportLocation"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportTrip" ADD CONSTRAINT "TransportTrip_destinationLocationId_conferenceEditionId_fkey" FOREIGN KEY ("destinationLocationId", "conferenceEditionId") REFERENCES "TransportLocation"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportTrip" ADD CONSTRAINT "TransportTrip_vehicleId_conferenceEditionId_fkey" FOREIGN KEY ("vehicleId", "conferenceEditionId") REFERENCES "TransportVehicle"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportTrip" ADD CONSTRAINT "TransportTrip_driverId_conferenceEditionId_fkey" FOREIGN KEY ("driverId", "conferenceEditionId") REFERENCES "TransportDriver"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportAllocation" ADD CONSTRAINT "TransportAllocation_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES "ConferenceEdition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportAllocation" ADD CONSTRAINT "TransportAllocation_requestId_conferenceEditionId_membersh_fkey" FOREIGN KEY ("requestId", "conferenceEditionId", "membershipId") REFERENCES "TransportRequest"("id", "conferenceEditionId", "membershipId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportAllocation" ADD CONSTRAINT "TransportAllocation_tripId_conferenceEditionId_fkey" FOREIGN KEY ("tripId", "conferenceEditionId") REFERENCES "TransportTrip"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportAllocation" ADD CONSTRAINT "TransportAllocation_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES "ConferenceMembership"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportAllocation" ADD CONSTRAINT "TransportAllocation_pickupStopId_conferenceEditionId_fkey" FOREIGN KEY ("pickupStopId", "conferenceEditionId") REFERENCES "TransportRouteStop"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransportAllocation" ADD CONSTRAINT "TransportAllocation_dropStopId_conferenceEditionId_fkey" FOREIGN KEY ("dropStopId", "conferenceEditionId") REFERENCES "TransportRouteStop"("id", "conferenceEditionId") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Preserve scoped integrity and concurrency invariants in the database.
ALTER TABLE "TransportLocation" ADD CONSTRAINT "transport_location_coordinates_check" CHECK (("latitude" IS NULL AND "longitude" IS NULL) OR ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180));
ALTER TABLE "TransportLocation" ADD CONSTRAINT "transport_location_venue_type_check" CHECK (("locationType" = 'VENUE' AND "venueId" IS NOT NULL) OR ("locationType" <> 'VENUE' AND "venueId" IS NULL));
ALTER TABLE "TransportRequest" ADD CONSTRAINT "transport_request_passenger_count_check" CHECK ("passengerCount" BETWEEN 1 AND 50);
ALTER TABLE "TransportRequest" ADD CONSTRAINT "transport_request_baggage_count_check" CHECK ("baggageCount" IS NULL OR "baggageCount" BETWEEN 0 AND 50);
ALTER TABLE "TransportRequest" ADD CONSTRAINT "transport_request_distinct_locations_check" CHECK ("pickupLocationId" <> "dropLocationId");
ALTER TABLE "TransportRequest" ADD CONSTRAINT "transport_request_time_order_check" CHECK ("requestedDropAt" IS NULL OR "requestedDropAt" >= "requestedPickupAt");
ALTER TABLE "TransportRoute" ADD CONSTRAINT "transport_route_distinct_endpoints_check" CHECK ("originLocationId" <> "destinationLocationId");
ALTER TABLE "TransportRouteStop" ADD CONSTRAINT "transport_route_stop_schedule_check" CHECK ("sequence" BETWEEN 1 AND 100 AND ("arrivalMinuteOfDay" IS NULL OR "arrivalMinuteOfDay" BETWEEN 0 AND 1439) AND ("departureMinuteOfDay" IS NULL OR "departureMinuteOfDay" BETWEEN 0 AND 1439));
ALTER TABLE "TransportVehicle" ADD CONSTRAINT "transport_vehicle_capacity_check" CHECK ("capacity" BETWEEN 1 AND 100);
ALTER TABLE "TransportTrip" ADD CONSTRAINT "transport_trip_time_order_check" CHECK ("scheduledArrivalAt" > "scheduledDepartureAt" AND ("actualArrivalAt" IS NULL OR "actualDepartureAt" IS NULL OR "actualArrivalAt" >= "actualDepartureAt"));
ALTER TABLE "TransportTrip" ADD CONSTRAINT "transport_trip_route_or_direct_check" CHECK (("routeId" IS NOT NULL AND "originLocationId" IS NULL AND "destinationLocationId" IS NULL) OR ("routeId" IS NULL AND "originLocationId" IS NOT NULL AND "destinationLocationId" IS NOT NULL AND "originLocationId" <> "destinationLocationId"));
ALTER TABLE "TransportAllocation" ADD CONSTRAINT "transport_allocation_stops_pair_check" CHECK (("pickupStopId" IS NULL) = ("dropStopId" IS NULL));
CREATE UNIQUE INDEX "transport_allocation_request_active_key" ON "TransportAllocation"("requestId") WHERE "status" <> 'CANCELLED';
CREATE UNIQUE INDEX "transport_allocation_trip_member_active_key" ON "TransportAllocation"("tripId", "membershipId") WHERE "status" <> 'CANCELLED';