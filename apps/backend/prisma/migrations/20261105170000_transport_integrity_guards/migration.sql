-- Keep passenger capacity correct even for writes that bypass the service layer.
CREATE FUNCTION enforce_transport_trip_capacity() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  trip_capacity INTEGER;
  request_passengers INTEGER;
  occupied_passengers INTEGER;
BEGIN
  IF NEW."status" NOT IN ('ALLOCATED', 'CONFIRMED', 'BOARDED') THEN
    RETURN NEW;
  END IF;

  -- Serialize allocations to the same trip; this also coordinates direct SQL.
  PERFORM 1 FROM "TransportTrip" WHERE "id" = NEW."tripId" FOR UPDATE;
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

CREATE TRIGGER transport_allocation_capacity_guard
BEFORE INSERT OR UPDATE OF "tripId", "requestId", "status" ON "TransportAllocation"
FOR EACH ROW EXECUTE FUNCTION enforce_transport_trip_capacity();

-- The service already prohibits passenger edits after allocation. Keep that invariant
-- true for direct SQL writers as well, so a manifest cannot grow beyond capacity.
CREATE FUNCTION prevent_allocated_request_passenger_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."passengerCount" <> OLD."passengerCount" AND EXISTS (
    SELECT 1 FROM "TransportAllocation" a
    WHERE a."requestId" = OLD."id"
      AND a."status" IN ('ALLOCATED', 'CONFIRMED', 'BOARDED')
  ) THEN
    RAISE EXCEPTION 'Cannot change passenger count while request is allocated'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'transport_allocated_passenger_count_immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER transport_request_passenger_count_guard
BEFORE UPDATE OF "passengerCount" ON "TransportRequest"
FOR EACH ROW EXECUTE FUNCTION prevent_allocated_request_passenger_change();
