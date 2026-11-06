-- Serialize allocation writes with vehicle-capacity reductions, including direct SQL.
CREATE OR REPLACE FUNCTION enforce_transport_trip_capacity() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  trip_capacity INTEGER;
  request_passengers INTEGER;
  occupied_passengers INTEGER;
BEGIN
  IF NEW."status" NOT IN ('ALLOCATED', 'CONFIRMED', 'BOARDED') THEN
    RETURN NEW;
  END IF;

  PERFORM 1 FROM "TransportTrip" WHERE "id" = NEW."tripId" FOR UPDATE;
  PERFORM 1
  FROM "TransportTrip" t
  JOIN "TransportVehicle" v ON v."id" = t."vehicleId"
  WHERE t."id" = NEW."tripId"
  FOR UPDATE OF v;
  SELECT v."capacity" INTO trip_capacity
  FROM "TransportTrip" t
  JOIN "TransportVehicle" v ON v."id" = t."vehicleId"
  WHERE t."id" = NEW."tripId";
  SELECT "passengerCount" INTO request_passengers
  FROM "TransportRequest" WHERE "id" = NEW."requestId";
  SELECT COALESCE(SUM(r."passengerCount"), 0) INTO occupied_passengers
  FROM "TransportAllocation" a
  JOIN "TransportRequest" r ON r."id" = a."requestId"
  WHERE a."tripId" = NEW."tripId"
    AND a."status" IN ('ALLOCATED', 'CONFIRMED', 'BOARDED')
    AND a."id" <> NEW."id";

  IF occupied_passengers + request_passengers > trip_capacity THEN
    RAISE EXCEPTION 'Transport trip capacity exceeded'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'transport_trip_capacity_enforced';
  END IF;
  RETURN NEW;
END;
$$;
