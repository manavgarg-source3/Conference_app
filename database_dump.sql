--
-- PostgreSQL database dump
--

\restrict LmZSrFn5sZisWEm6EFVX5YvubRlUij3jixClrtoOp53QzZKEzWhrcLiVEjdnpaI

-- Dumped from database version 18.1
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: AnnouncementAudienceType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."AnnouncementAudienceType" AS ENUM (
    'ALL_MEMBERS',
    'PARTICIPANTS',
    'SPEAKERS',
    'VOLUNTEERS',
    'ORGANIZERS',
    'TRACK_SPECIFIC'
);


ALTER TYPE public."AnnouncementAudienceType" OWNER TO postgres;

--
-- Name: AnnouncementPriority; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."AnnouncementPriority" AS ENUM (
    'NORMAL',
    'IMPORTANT',
    'URGENT'
);


ALTER TYPE public."AnnouncementPriority" OWNER TO postgres;

--
-- Name: AnnouncementStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."AnnouncementStatus" AS ENUM (
    'DRAFT',
    'SCHEDULED',
    'PUBLISHED',
    'ARCHIVED',
    'CANCELLED'
);


ALTER TYPE public."AnnouncementStatus" OWNER TO postgres;

--
-- Name: AttendanceMethod; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."AttendanceMethod" AS ENUM (
    'QR_SCAN',
    'MANUAL'
);


ALTER TYPE public."AttendanceMethod" OWNER TO postgres;

--
-- Name: ConferenceEditionStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ConferenceEditionStatus" AS ENUM (
    'DRAFT',
    'SCHEDULED',
    'ACTIVE',
    'COMPLETED',
    'CANCELLED'
);


ALTER TYPE public."ConferenceEditionStatus" OWNER TO postgres;

--
-- Name: ConferenceSeriesStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ConferenceSeriesStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE'
);


ALTER TYPE public."ConferenceSeriesStatus" OWNER TO postgres;

--
-- Name: FacilityType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."FacilityType" AS ENUM (
    'WIFI',
    'PARKING',
    'ACCESSIBILITY',
    'RESTROOM',
    'MEDICAL_ASSISTANCE',
    'REGISTRATION_DESK',
    'CAFETERIA',
    'DRINKING_WATER',
    'PRAYER_ROOM',
    'QUIET_ROOM',
    'EMERGENCY_EXIT',
    'FIRST_AID',
    'OTHER'
);


ALTER TYPE public."FacilityType" OWNER TO postgres;

--
-- Name: MembershipStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."MembershipStatus" AS ENUM (
    'PENDING',
    'ACTIVE',
    'SUSPENDED',
    'CANCELLED'
);


ALTER TYPE public."MembershipStatus" OWNER TO postgres;

--
-- Name: OrganizationStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."OrganizationStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE'
);


ALTER TYPE public."OrganizationStatus" OWNER TO postgres;

--
-- Name: ParticipantImportBatchStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ParticipantImportBatchStatus" AS ENUM (
    'PROCESSING',
    'COMPLETE'
);


ALTER TYPE public."ParticipantImportBatchStatus" OWNER TO postgres;

--
-- Name: ParticipantImportRowStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."ParticipantImportRowStatus" AS ENUM (
    'PROCESSING',
    'COMPLETE'
);


ALTER TYPE public."ParticipantImportRowStatus" OWNER TO postgres;

--
-- Name: PermissionOverrideEffect; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."PermissionOverrideEffect" AS ENUM (
    'GRANT',
    'DENY'
);


ALTER TYPE public."PermissionOverrideEffect" OWNER TO postgres;

--
-- Name: RoomType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."RoomType" AS ENUM (
    'AUDITORIUM',
    'CONFERENCE_HALL',
    'SEMINAR_ROOM',
    'CLASSROOM',
    'LABORATORY',
    'EXHIBITION_SPACE',
    'OTHER'
);


ALTER TYPE public."RoomType" OWNER TO postgres;

--
-- Name: SessionAttendanceStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SessionAttendanceStatus" AS ENUM (
    'PRESENT',
    'ABSENT',
    'LATE',
    'EXCUSED'
);


ALTER TYPE public."SessionAttendanceStatus" OWNER TO postgres;

--
-- Name: SessionStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SessionStatus" AS ENUM (
    'DRAFT',
    'SCHEDULED',
    'PUBLISHED',
    'CANCELLED',
    'COMPLETED'
);


ALTER TYPE public."SessionStatus" OWNER TO postgres;

--
-- Name: SessionType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SessionType" AS ENUM (
    'KEYNOTE',
    'WORKSHOP',
    'PANEL',
    'PRESENTATION',
    'DISCUSSION',
    'BREAK',
    'OTHER'
);


ALTER TYPE public."SessionType" OWNER TO postgres;

--
-- Name: SpeakerSessionRole; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SpeakerSessionRole" AS ENUM (
    'KEYNOTE_SPEAKER',
    'PRESENTER',
    'PANELIST',
    'MODERATOR',
    'CO_SPEAKER',
    'OTHER'
);


ALTER TYPE public."SpeakerSessionRole" OWNER TO postgres;

--
-- Name: SpeakerStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."SpeakerStatus" AS ENUM (
    'DRAFT',
    'INVITED',
    'CONFIRMED',
    'DECLINED',
    'WITHDRAWN'
);


ALTER TYPE public."SpeakerStatus" OWNER TO postgres;

--
-- Name: TransportAllocationStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."TransportAllocationStatus" AS ENUM (
    'ALLOCATED',
    'CONFIRMED',
    'BOARDED',
    'NO_SHOW',
    'CANCELLED'
);


ALTER TYPE public."TransportAllocationStatus" OWNER TO postgres;

--
-- Name: TransportDirection; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."TransportDirection" AS ENUM (
    'PICKUP',
    'DROP_OFF',
    'ROUND_TRIP'
);


ALTER TYPE public."TransportDirection" OWNER TO postgres;

--
-- Name: TransportLocationType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."TransportLocationType" AS ENUM (
    'AIRPORT',
    'RAILWAY_STATION',
    'BUS_TERMINAL',
    'HOTEL',
    'VENUE',
    'OTHER'
);


ALTER TYPE public."TransportLocationType" OWNER TO postgres;

--
-- Name: TransportRequestStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."TransportRequestStatus" AS ENUM (
    'REQUESTED',
    'APPROVED',
    'ALLOCATED',
    'CONFIRMED',
    'COMPLETED',
    'CANCELLED',
    'REJECTED'
);


ALTER TYPE public."TransportRequestStatus" OWNER TO postgres;

--
-- Name: TransportTripStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."TransportTripStatus" AS ENUM (
    'SCHEDULED',
    'BOARDING',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
    'DELAYED'
);


ALTER TYPE public."TransportTripStatus" OWNER TO postgres;

--
-- Name: TransportVehicleType; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."TransportVehicleType" AS ENUM (
    'SEDAN',
    'SUV',
    'VAN',
    'MINIBUS',
    'BUS',
    'ACCESSIBLE_VEHICLE',
    'OTHER'
);


ALTER TYPE public."TransportVehicleType" OWNER TO postgres;

--
-- Name: UserStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."UserStatus" AS ENUM (
    'PENDING',
    'ACTIVE',
    'SUSPENDED',
    'LOCKED'
);


ALTER TYPE public."UserStatus" OWNER TO postgres;

--
-- Name: VenueCategory; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."VenueCategory" AS ENUM (
    'CONFERENCE_CENTER',
    'UNIVERSITY',
    'HOTEL',
    'AUDITORIUM',
    'VIRTUAL',
    'OTHER'
);


ALTER TYPE public."VenueCategory" OWNER TO postgres;

--
-- Name: VolunteerAssignmentStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."VolunteerAssignmentStatus" AS ENUM (
    'ASSIGNED',
    'CONFIRMED',
    'DECLINED',
    'CANCELLED',
    'COMPLETED',
    'NO_SHOW'
);


ALTER TYPE public."VolunteerAssignmentStatus" OWNER TO postgres;

--
-- Name: VolunteerDutyPriority; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."VolunteerDutyPriority" AS ENUM (
    'LOW',
    'NORMAL',
    'HIGH',
    'URGENT'
);


ALTER TYPE public."VolunteerDutyPriority" OWNER TO postgres;

--
-- Name: VolunteerShiftAttendanceStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."VolunteerShiftAttendanceStatus" AS ENUM (
    'PRESENT',
    'LATE',
    'ABSENT',
    'EXCUSED'
);


ALTER TYPE public."VolunteerShiftAttendanceStatus" OWNER TO postgres;

--
-- Name: VolunteerShiftStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."VolunteerShiftStatus" AS ENUM (
    'DRAFT',
    'OPEN',
    'SCHEDULED',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED'
);


ALTER TYPE public."VolunteerShiftStatus" OWNER TO postgres;

--
-- Name: VolunteerStatus; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."VolunteerStatus" AS ENUM (
    'INVITED',
    'ACTIVE',
    'INACTIVE',
    'SUSPENDED'
);


ALTER TYPE public."VolunteerStatus" OWNER TO postgres;

--
-- Name: VolunteerTeamRole; Type: TYPE; Schema: public; Owner: postgres
--

CREATE TYPE public."VolunteerTeamRole" AS ENUM (
    'MEMBER',
    'COORDINATOR',
    'LEAD'
);


ALTER TYPE public."VolunteerTeamRole" OWNER TO postgres;

--
-- Name: enforce_transport_trip_capacity(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.enforce_transport_trip_capacity() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.enforce_transport_trip_capacity() OWNER TO postgres;

--
-- Name: prevent_allocated_request_passenger_change(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.prevent_allocated_request_passenger_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


ALTER FUNCTION public.prevent_allocated_request_passenger_change() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: Announcement; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Announcement" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "organizationId" uuid NOT NULL,
    "authorMembershipId" uuid NOT NULL,
    title character varying(180) NOT NULL,
    summary character varying(300),
    body text NOT NULL,
    priority public."AnnouncementPriority" DEFAULT 'NORMAL'::public."AnnouncementPriority" NOT NULL,
    status public."AnnouncementStatus" DEFAULT 'DRAFT'::public."AnnouncementStatus" NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    "scheduledAt" timestamp(3) with time zone,
    "publishedAt" timestamp(3) with time zone,
    "expiresAt" timestamp(3) with time zone,
    "archivedAt" timestamp(3) with time zone
);


ALTER TABLE public."Announcement" OWNER TO postgres;

--
-- Name: AnnouncementAudience; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."AnnouncementAudience" (
    "announcementId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    audience public."AnnouncementAudienceType" NOT NULL
);


ALTER TABLE public."AnnouncementAudience" OWNER TO postgres;

--
-- Name: AnnouncementRecipient; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."AnnouncementRecipient" (
    "announcementId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "readAt" timestamp(3) with time zone
);


ALTER TABLE public."AnnouncementRecipient" OWNER TO postgres;

--
-- Name: AnnouncementTrack; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."AnnouncementTrack" (
    "announcementId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "trackId" uuid NOT NULL
);


ALTER TABLE public."AnnouncementTrack" OWNER TO postgres;

--
-- Name: AttendanceTokenUse; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."AttendanceTokenUse" (
    id uuid NOT NULL,
    "tokenHash" character(64) NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "attendanceId" uuid NOT NULL,
    "expiresAt" timestamp(3) with time zone NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."AttendanceTokenUse" OWNER TO postgres;

--
-- Name: AuditLog; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."AuditLog" (
    id uuid NOT NULL,
    "organizationId" uuid,
    "conferenceEditionId" uuid,
    "actorUserId" uuid,
    action character varying(120) NOT NULL,
    "entityType" character varying(120) NOT NULL,
    "entityId" character varying(128),
    metadata jsonb,
    "ipAddress" inet,
    "userAgent" character varying(1024),
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT audit_log_action_nonempty_check CHECK (((length(btrim((action)::text)) > 0) AND (length(btrim(("entityType")::text)) > 0))),
    CONSTRAINT audit_log_scope_check CHECK ((("conferenceEditionId" IS NULL) OR ("organizationId" IS NOT NULL)))
);


ALTER TABLE public."AuditLog" OWNER TO postgres;

--
-- Name: Building; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Building" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "venueId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    "buildingCode" character varying(64) NOT NULL,
    description text,
    "locationNotes" text,
    latitude numeric(9,6),
    longitude numeric(9,6),
    "numberOfFloors" integer,
    "accessibilityInfo" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT building_coordinates_valid_check CHECK ((((latitude IS NULL) AND (longitude IS NULL)) OR (((latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric)) AND ((longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric))))),
    CONSTRAINT building_floor_count_nonnegative_check CHECK ((("numberOfFloors" IS NULL) OR ("numberOfFloors" >= 1)))
);


ALTER TABLE public."Building" OWNER TO postgres;

--
-- Name: ConferenceEdition; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ConferenceEdition" (
    id uuid NOT NULL,
    "organizationId" uuid NOT NULL,
    "conferenceSeriesId" uuid NOT NULL,
    name character varying(240) NOT NULL,
    "editionCode" character varying(64) NOT NULL,
    year smallint NOT NULL,
    "startDate" date NOT NULL,
    "endDate" date NOT NULL,
    timezone character varying(64) NOT NULL,
    "venueName" character varying(240),
    "venueAddress" text,
    status public."ConferenceEditionStatus" DEFAULT 'DRAFT'::public."ConferenceEditionStatus" NOT NULL,
    configuration jsonb,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT conference_edition_date_range_check CHECK (("startDate" <= "endDate")),
    CONSTRAINT conference_edition_timezone_nonempty_check CHECK ((length(btrim((timezone)::text)) > 0))
);


ALTER TABLE public."ConferenceEdition" OWNER TO postgres;

--
-- Name: ConferenceMembership; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ConferenceMembership" (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "registrationId" character varying(80) NOT NULL,
    "membershipType" character varying(32) DEFAULT 'PARTICIPANT'::character varying NOT NULL,
    status public."MembershipStatus" DEFAULT 'PENDING'::public."MembershipStatus" NOT NULL,
    "joinedAt" timestamp(3) with time zone,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT conference_membership_registration_nonempty_check CHECK ((length(btrim(("registrationId")::text)) > 0)),
    CONSTRAINT conference_membership_type_canonical_check CHECK (((("membershipType")::text = upper(btrim(("membershipType")::text))) AND (length(("membershipType")::text) > 0)))
);


ALTER TABLE public."ConferenceMembership" OWNER TO postgres;

--
-- Name: ConferenceRole; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ConferenceRole" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    name character varying(120) NOT NULL,
    code character varying(64) NOT NULL,
    description character varying(300),
    "isSystemRole" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    CONSTRAINT conference_role_code_format_check CHECK (((code)::text ~ '^[A-Z][A-Z0-9_]*$'::text))
);


ALTER TABLE public."ConferenceRole" OWNER TO postgres;

--
-- Name: ConferenceSeries; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ConferenceSeries" (
    id uuid NOT NULL,
    "organizationId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    slug character varying(100) NOT NULL,
    description text,
    website character varying(2048),
    status public."ConferenceSeriesStatus" DEFAULT 'ACTIVE'::public."ConferenceSeriesStatus" NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT conference_series_slug_canonical_check CHECK ((((slug)::text = lower(btrim((slug)::text))) AND ((slug)::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text)))
);


ALTER TABLE public."ConferenceSeries" OWNER TO postgres;

--
-- Name: EventAttendance; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."EventAttendance" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "checkInAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "checkOutAt" timestamp(3) with time zone,
    "checkInMethod" public."AttendanceMethod" NOT NULL,
    "checkOutMethod" public."AttendanceMethod",
    "checkInOperatorMembershipId" uuid,
    "checkOutOperatorMembershipId" uuid,
    status character varying(24) DEFAULT 'CHECKED_IN'::character varying NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."EventAttendance" OWNER TO postgres;

--
-- Name: Facility; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Facility" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "facilityType" public."FacilityType" DEFAULT 'OTHER'::public."FacilityType" NOT NULL,
    name character varying(160) NOT NULL,
    description text,
    details text,
    directions text,
    "venueId" uuid,
    "venueEditionId" uuid,
    "buildingId" uuid,
    "buildingEditionId" uuid,
    "roomId" uuid,
    "roomEditionId" uuid,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT facility_single_location_scope_check CHECK (((num_nonnulls("venueId", "buildingId", "roomId") <= 1) AND (("venueId" IS NULL) = ("venueEditionId" IS NULL)) AND (("buildingId" IS NULL) = ("buildingEditionId" IS NULL)) AND (("roomId" IS NULL) = ("roomEditionId" IS NULL)) AND (("venueEditionId" IS NULL) OR ("venueEditionId" = "conferenceEditionId")) AND (("buildingEditionId" IS NULL) OR ("buildingEditionId" = "conferenceEditionId")) AND (("roomEditionId" IS NULL) OR ("roomEditionId" = "conferenceEditionId"))))
);


ALTER TABLE public."Facility" OWNER TO postgres;

--
-- Name: Invitation; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Invitation" (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "conferenceMembershipId" uuid NOT NULL,
    "tokenHash" character(64) NOT NULL,
    "expiresAt" timestamp(3) with time zone NOT NULL,
    "acceptedAt" timestamp(3) with time zone,
    "revokedAt" timestamp(3) with time zone,
    "createdByMembershipId" uuid NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT invitation_expiration_check CHECK (("expiresAt" > "createdAt")),
    CONSTRAINT invitation_single_terminal_state_check CHECK ((NOT (("acceptedAt" IS NOT NULL) AND ("revokedAt" IS NOT NULL)))),
    CONSTRAINT invitation_token_hash_format_check CHECK (("tokenHash" ~ '^[a-f0-9]{64}$'::text))
);


ALTER TABLE public."Invitation" OWNER TO postgres;

--
-- Name: MembershipPermissionOverride; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."MembershipPermissionOverride" (
    id uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "permissionId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    effect public."PermissionOverrideEffect" NOT NULL,
    "grantedByMembershipId" uuid,
    reason character varying(300),
    "expiresAt" timestamp(3) with time zone,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."MembershipPermissionOverride" OWNER TO postgres;

--
-- Name: MembershipRole; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."MembershipRole" (
    "membershipId" uuid NOT NULL,
    "conferenceRoleId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL
);


ALTER TABLE public."MembershipRole" OWNER TO postgres;

--
-- Name: Organization; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Organization" (
    id uuid NOT NULL,
    name character varying(200) NOT NULL,
    slug character varying(100) NOT NULL,
    description text,
    "logoUrl" character varying(2048),
    website character varying(2048),
    "contactEmail" character varying(320),
    status public."OrganizationStatus" DEFAULT 'ACTIVE'::public."OrganizationStatus" NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT organization_slug_canonical_check CHECK ((((slug)::text = lower(btrim((slug)::text))) AND ((slug)::text ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text)))
);


ALTER TABLE public."Organization" OWNER TO postgres;

--
-- Name: ParticipantImportBatch; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ParticipantImportBatch" (
    id uuid NOT NULL,
    "organizationId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "requestedByUserId" uuid NOT NULL,
    "idempotencyKey" uuid NOT NULL,
    "payloadHash" character(64) NOT NULL,
    "totalRows" integer NOT NULL,
    status public."ParticipantImportBatchStatus" DEFAULT 'PROCESSING'::public."ParticipantImportBatchStatus" NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    "completedAt" timestamp(3) with time zone
);


ALTER TABLE public."ParticipantImportBatch" OWNER TO postgres;

--
-- Name: ParticipantImportRow; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ParticipantImportRow" (
    id uuid NOT NULL,
    "batchId" uuid NOT NULL,
    "rowNumber" integer NOT NULL,
    status public."ParticipantImportRowStatus" DEFAULT 'PROCESSING'::public."ParticipantImportRowStatus" NOT NULL,
    result jsonb NOT NULL,
    "membershipId" uuid,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."ParticipantImportRow" OWNER TO postgres;

--
-- Name: ParticipantProfile; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ParticipantProfile" (
    id uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    affiliation character varying(240),
    designation character varying(160),
    department character varying(200),
    country character varying(100),
    "participantCategory" character varying(80),
    "additionalProfileData" jsonb,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."ParticipantProfile" OWNER TO postgres;

--
-- Name: Permission; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Permission" (
    id uuid NOT NULL,
    code character varying(120) NOT NULL,
    description character varying(300) NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT permission_code_format_check CHECK (((code)::text ~ '^[a-z][a-z0-9]*([.][a-z][a-z0-9]*)*$'::text))
);


ALTER TABLE public."Permission" OWNER TO postgres;

--
-- Name: PlatformMetadata; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."PlatformMetadata" (
    key text NOT NULL,
    value text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public."PlatformMetadata" OWNER TO postgres;

--
-- Name: ProgrammeTrack; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ProgrammeTrack" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    description text,
    "displayOrder" integer DEFAULT 0 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."ProgrammeTrack" OWNER TO postgres;

--
-- Name: ProgrammeTrackChair; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."ProgrammeTrackChair" (
    "membershipId" uuid NOT NULL,
    "trackId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public."ProgrammeTrackChair" OWNER TO postgres;

--
-- Name: RolePermission; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."RolePermission" (
    "conferenceRoleId" uuid NOT NULL,
    "permissionId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL
);


ALTER TABLE public."RolePermission" OWNER TO postgres;

--
-- Name: Room; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Room" (
    id uuid NOT NULL,
    "venueId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    "roomCode" character varying(64) NOT NULL,
    capacity integer,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    "accessibilityInfo" text,
    "avEquipment" text[] DEFAULT ARRAY[]::text[],
    "buildingEditionId" uuid,
    "buildingId" uuid,
    "buildingVenueId" uuid,
    directions text,
    "floorNumber" integer,
    "roomType" public."RoomType" DEFAULT 'OTHER'::public."RoomType" NOT NULL,
    "seatingArrangement" character varying(120),
    CONSTRAINT room_building_scope_check CHECK (((("buildingId" IS NULL) AND ("buildingVenueId" IS NULL) AND ("buildingEditionId" IS NULL)) OR (("buildingId" IS NOT NULL) AND ("buildingVenueId" = "venueId") AND ("buildingEditionId" = "conferenceEditionId")))),
    CONSTRAINT room_capacity_positive_check CHECK (((capacity IS NULL) OR (capacity > 0))),
    CONSTRAINT room_floor_number_nonnegative_check CHECK ((("floorNumber" IS NULL) OR ("floorNumber" >= '-5'::integer)))
);


ALTER TABLE public."Room" OWNER TO postgres;

--
-- Name: Session; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Session" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "trackId" uuid,
    "roomId" uuid,
    title character varying(255) NOT NULL,
    "shortDescription" character varying(500),
    description text,
    "sessionType" public."SessionType" DEFAULT 'PRESENTATION'::public."SessionType" NOT NULL,
    "sessionDate" date,
    "startTime" timestamp(3) with time zone,
    "endTime" timestamp(3) with time zone,
    timezone character varying(64) NOT NULL,
    status public."SessionStatus" DEFAULT 'DRAFT'::public."SessionStatus" NOT NULL,
    "displayOrder" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."Session" OWNER TO postgres;

--
-- Name: SessionAttendance; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."SessionAttendance" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "sessionId" uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    status public."SessionAttendanceStatus" DEFAULT 'PRESENT'::public."SessionAttendanceStatus" NOT NULL,
    "checkInAt" timestamp(3) with time zone,
    "checkOutAt" timestamp(3) with time zone,
    "checkInMethod" public."AttendanceMethod",
    "operatorMembershipId" uuid,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."SessionAttendance" OWNER TO postgres;

--
-- Name: SessionSpeaker; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."SessionSpeaker" (
    id uuid NOT NULL,
    "sessionId" uuid NOT NULL,
    "speakerProfileId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    role public."SpeakerSessionRole" DEFAULT 'PRESENTER'::public."SpeakerSessionRole" NOT NULL,
    "displayOrder" integer DEFAULT 0 NOT NULL,
    "isModerator" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."SessionSpeaker" OWNER TO postgres;

--
-- Name: SpeakerProfile; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."SpeakerProfile" (
    id uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "displayName" character varying(200),
    bio text,
    designation character varying(160),
    affiliation character varying(240),
    department character varying(200),
    country character varying(100),
    expertise text[] DEFAULT ARRAY[]::text[],
    "websiteUrl" character varying(2048),
    "photoUrl" character varying(2048),
    status public."SpeakerStatus" DEFAULT 'DRAFT'::public."SpeakerStatus" NOT NULL,
    "internalNotes" text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."SpeakerProfile" OWNER TO postgres;

--
-- Name: TransportAllocation; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportAllocation" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "requestId" uuid NOT NULL,
    "tripId" uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "pickupStopId" uuid,
    "dropStopId" uuid,
    status public."TransportAllocationStatus" DEFAULT 'ALLOCATED'::public."TransportAllocationStatus" NOT NULL,
    "boardedAt" timestamp(3) with time zone,
    "noShowAt" timestamp(3) with time zone,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT transport_allocation_stops_pair_check CHECK ((("pickupStopId" IS NULL) = ("dropStopId" IS NULL)))
);


ALTER TABLE public."TransportAllocation" OWNER TO postgres;

--
-- Name: TransportDriver; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportDriver" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    "phoneNumber" character varying(40) NOT NULL,
    "licenseVerified" boolean DEFAULT false NOT NULL,
    employer character varying(200),
    "administrativeNotes" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."TransportDriver" OWNER TO postgres;

--
-- Name: TransportLocation; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportLocation" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "locationType" public."TransportLocationType" NOT NULL,
    name character varying(200) NOT NULL,
    address text,
    city character varying(120),
    latitude numeric(9,6),
    longitude numeric(9,6),
    "mapUrl" character varying(2048),
    "pickupInstructions" text,
    "contactName" character varying(200),
    "contactPhone" character varying(40),
    "venueId" uuid,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT transport_location_coordinates_check CHECK ((((latitude IS NULL) AND (longitude IS NULL)) OR (((latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric)) AND ((longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric))))),
    CONSTRAINT transport_location_venue_type_check CHECK (((("locationType" = 'VENUE'::public."TransportLocationType") AND ("venueId" IS NOT NULL)) OR (("locationType" <> 'VENUE'::public."TransportLocationType") AND ("venueId" IS NULL))))
);


ALTER TABLE public."TransportLocation" OWNER TO postgres;

--
-- Name: TransportRequest; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportRequest" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "pickupLocationId" uuid NOT NULL,
    "dropLocationId" uuid NOT NULL,
    direction public."TransportDirection" NOT NULL,
    "requestedPickupAt" timestamp(3) with time zone NOT NULL,
    "requestedDropAt" timestamp(3) with time zone,
    "passengerCount" integer DEFAULT 1 NOT NULL,
    "baggageCount" integer,
    "specialRequirements" text,
    status public."TransportRequestStatus" DEFAULT 'REQUESTED'::public."TransportRequestStatus" NOT NULL,
    "administrativeNotes" text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT transport_request_baggage_count_check CHECK ((("baggageCount" IS NULL) OR (("baggageCount" >= 0) AND ("baggageCount" <= 50)))),
    CONSTRAINT transport_request_distinct_locations_check CHECK (("pickupLocationId" <> "dropLocationId")),
    CONSTRAINT transport_request_passenger_count_check CHECK ((("passengerCount" >= 1) AND ("passengerCount" <= 50))),
    CONSTRAINT transport_request_time_order_check CHECK ((("requestedDropAt" IS NULL) OR ("requestedDropAt" >= "requestedPickupAt")))
);


ALTER TABLE public."TransportRequest" OWNER TO postgres;

--
-- Name: TransportRoute; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportRoute" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    "routeCode" character varying(64) NOT NULL,
    description text,
    "originLocationId" uuid NOT NULL,
    "destinationLocationId" uuid NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT transport_route_distinct_endpoints_check CHECK (("originLocationId" <> "destinationLocationId"))
);


ALTER TABLE public."TransportRoute" OWNER TO postgres;

--
-- Name: TransportRouteStop; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportRouteStop" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "routeId" uuid NOT NULL,
    "locationId" uuid NOT NULL,
    sequence integer NOT NULL,
    "arrivalMinuteOfDay" integer,
    "departureMinuteOfDay" integer,
    "allowPickup" boolean DEFAULT true NOT NULL,
    "allowDropoff" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT transport_route_stop_schedule_check CHECK ((((sequence >= 1) AND (sequence <= 100)) AND (("arrivalMinuteOfDay" IS NULL) OR (("arrivalMinuteOfDay" >= 0) AND ("arrivalMinuteOfDay" <= 1439))) AND (("departureMinuteOfDay" IS NULL) OR (("departureMinuteOfDay" >= 0) AND ("departureMinuteOfDay" <= 1439)))))
);


ALTER TABLE public."TransportRouteStop" OWNER TO postgres;

--
-- Name: TransportTrip; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportTrip" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "routeId" uuid,
    "originLocationId" uuid,
    "destinationLocationId" uuid,
    "vehicleId" uuid NOT NULL,
    "driverId" uuid NOT NULL,
    "scheduledDepartureAt" timestamp(3) with time zone NOT NULL,
    "scheduledArrivalAt" timestamp(3) with time zone NOT NULL,
    "actualDepartureAt" timestamp(3) with time zone,
    "actualArrivalAt" timestamp(3) with time zone,
    status public."TransportTripStatus" DEFAULT 'SCHEDULED'::public."TransportTripStatus" NOT NULL,
    "operationalNotes" text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT transport_trip_route_or_direct_check CHECK (((("routeId" IS NOT NULL) AND ("originLocationId" IS NULL) AND ("destinationLocationId" IS NULL)) OR (("routeId" IS NULL) AND ("originLocationId" IS NOT NULL) AND ("destinationLocationId" IS NOT NULL) AND ("originLocationId" <> "destinationLocationId")))),
    CONSTRAINT transport_trip_time_order_check CHECK ((("scheduledArrivalAt" > "scheduledDepartureAt") AND (("actualArrivalAt" IS NULL) OR ("actualDepartureAt" IS NULL) OR ("actualArrivalAt" >= "actualDepartureAt"))))
);


ALTER TABLE public."TransportTrip" OWNER TO postgres;

--
-- Name: TransportVehicle; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."TransportVehicle" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "registrationNumber" character varying(32) NOT NULL,
    "vehicleType" public."TransportVehicleType" DEFAULT 'OTHER'::public."TransportVehicleType" NOT NULL,
    capacity integer NOT NULL,
    "operatorName" character varying(200),
    "accessibilityInfo" text,
    "operationalNotes" text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT transport_vehicle_capacity_check CHECK (((capacity >= 1) AND (capacity <= 100)))
);


ALTER TABLE public."TransportVehicle" OWNER TO postgres;

--
-- Name: User; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."User" (
    id uuid NOT NULL,
    email character varying(320) NOT NULL,
    "normalizedEmail" character varying(320) NOT NULL,
    "emailVerifiedAt" timestamp(3) with time zone,
    "passwordHash" character varying(255),
    name character varying(200) NOT NULL,
    phone character varying(32),
    status public."UserStatus" DEFAULT 'PENDING'::public."UserStatus" NOT NULL,
    "lastLoginAt" timestamp(3) with time zone,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    "failedLoginAttempts" integer DEFAULT 0 NOT NULL,
    "loginBlockedUntil" timestamp(3) with time zone,
    "loginFailureWindowStartedAt" timestamp(3) with time zone,
    CONSTRAINT user_failed_login_attempts_nonnegative_check CHECK (("failedLoginAttempts" >= 0)),
    CONSTRAINT user_normalized_email_check CHECK (((("normalizedEmail")::text = lower(btrim((email)::text))) AND (("normalizedEmail")::text = btrim(("normalizedEmail")::text))))
);


ALTER TABLE public."User" OWNER TO postgres;

--
-- Name: UserSession; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."UserSession" (
    id uuid NOT NULL,
    "userId" uuid NOT NULL,
    "tokenHash" character(64) NOT NULL,
    "tokenFamilyId" uuid NOT NULL,
    generation integer DEFAULT 0 NOT NULL,
    "deviceId" character varying(160),
    "deviceName" character varying(160),
    platform character varying(32),
    "ipAddress" inet,
    "userAgent" character varying(1024),
    "expiresAt" timestamp(3) with time zone NOT NULL,
    "lastUsedAt" timestamp(3) with time zone NOT NULL,
    "revokedAt" timestamp(3) with time zone,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    CONSTRAINT user_session_expiry_after_creation_check CHECK (("expiresAt" > "createdAt")),
    CONSTRAINT user_session_generation_nonnegative_check CHECK ((generation >= 0)),
    CONSTRAINT user_session_token_hash_format_check CHECK (("tokenHash" ~ '^[0-9a-f]{64}$'::text))
);


ALTER TABLE public."UserSession" OWNER TO postgres;

--
-- Name: Venue; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."Venue" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    address text,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL,
    "accessibilityInfo" text,
    category public."VenueCategory" DEFAULT 'OTHER'::public."VenueCategory" NOT NULL,
    city character varying(120),
    "contactName" character varying(200),
    "contactPhone" character varying(40),
    country character varying(120),
    latitude numeric(9,6),
    longitude numeric(9,6),
    "mapUrl" character varying(2048),
    "parkingInfo" text,
    "postalCode" character varying(32),
    state character varying(120),
    "venueCode" character varying(64),
    CONSTRAINT venue_coordinates_valid_check CHECK ((((latitude IS NULL) AND (longitude IS NULL)) OR (((latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric)) AND ((longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric)))))
);


ALTER TABLE public."Venue" OWNER TO postgres;

--
-- Name: VolunteerDuty; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."VolunteerDuty" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "teamId" uuid,
    name character varying(200) NOT NULL,
    code character varying(64) NOT NULL,
    description text,
    "venueId" uuid,
    "roomId" uuid,
    "requiredSkills" text[] DEFAULT ARRAY[]::text[],
    "requiredVolunteerCount" integer DEFAULT 1 NOT NULL,
    priority public."VolunteerDutyPriority" DEFAULT 'NORMAL'::public."VolunteerDutyPriority" NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."VolunteerDuty" OWNER TO postgres;

--
-- Name: VolunteerProfile; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."VolunteerProfile" (
    id uuid NOT NULL,
    "membershipId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    status public."VolunteerStatus" DEFAULT 'ACTIVE'::public."VolunteerStatus" NOT NULL,
    skills text[] DEFAULT ARRAY[]::text[],
    languages text[] DEFAULT ARRAY[]::text[],
    "preferredDutyAreas" text[] DEFAULT ARRAY[]::text[],
    "availabilityNotes" text,
    "emergencyContactName" character varying(200),
    "emergencyContactPhone" character varying(40),
    "adminNotes" text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."VolunteerProfile" OWNER TO postgres;

--
-- Name: VolunteerShift; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."VolunteerShift" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "dutyId" uuid NOT NULL,
    "venueId" uuid,
    "roomId" uuid,
    "locationDetails" text,
    "startTime" timestamp(3) with time zone NOT NULL,
    "endTime" timestamp(3) with time zone NOT NULL,
    timezone character varying(64) NOT NULL,
    "requiredVolunteerCount" integer DEFAULT 1 NOT NULL,
    status public."VolunteerShiftStatus" DEFAULT 'SCHEDULED'::public."VolunteerShiftStatus" NOT NULL,
    notes text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."VolunteerShift" OWNER TO postgres;

--
-- Name: VolunteerShiftAssignment; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."VolunteerShiftAssignment" (
    id uuid NOT NULL,
    "shiftId" uuid NOT NULL,
    "volunteerProfileId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    status public."VolunteerAssignmentStatus" DEFAULT 'ASSIGNED'::public."VolunteerAssignmentStatus" NOT NULL,
    "assignedById" uuid,
    "assignedAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "confirmedAt" timestamp(3) with time zone,
    "declinedAt" timestamp(3) with time zone,
    "declineReason" text,
    "isCapacityOverride" boolean DEFAULT false NOT NULL,
    notes text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."VolunteerShiftAssignment" OWNER TO postgres;

--
-- Name: VolunteerShiftAttendance; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."VolunteerShiftAttendance" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    "shiftAssignmentId" uuid NOT NULL,
    "volunteerProfileId" uuid NOT NULL,
    "shiftId" uuid NOT NULL,
    status public."VolunteerShiftAttendanceStatus" DEFAULT 'PRESENT'::public."VolunteerShiftAttendanceStatus" NOT NULL,
    "checkInTime" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "checkOutTime" timestamp(3) with time zone,
    "checkInMethod" public."AttendanceMethod" DEFAULT 'MANUAL'::public."AttendanceMethod" NOT NULL,
    "checkOutMethod" public."AttendanceMethod",
    "verifiedById" uuid,
    "correctionReason" text,
    notes text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."VolunteerShiftAttendance" OWNER TO postgres;

--
-- Name: VolunteerTeam; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."VolunteerTeam" (
    id uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    name character varying(200) NOT NULL,
    code character varying(64) NOT NULL,
    description text,
    "coordinatorMembershipId" uuid,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."VolunteerTeam" OWNER TO postgres;

--
-- Name: VolunteerTeamMember; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public."VolunteerTeamMember" (
    id uuid NOT NULL,
    "teamId" uuid NOT NULL,
    "volunteerProfileId" uuid NOT NULL,
    "conferenceEditionId" uuid NOT NULL,
    role public."VolunteerTeamRole" DEFAULT 'MEMBER'::public."VolunteerTeamRole" NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "joinedAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "leftAt" timestamp(3) with time zone,
    notes text,
    "createdAt" timestamp(3) with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) with time zone NOT NULL
);


ALTER TABLE public."VolunteerTeamMember" OWNER TO postgres;

--
-- Name: _prisma_migrations; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public._prisma_migrations (
    id character varying(36) NOT NULL,
    checksum character varying(64) NOT NULL,
    finished_at timestamp with time zone,
    migration_name character varying(255) NOT NULL,
    logs text,
    rolled_back_at timestamp with time zone,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_steps_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public._prisma_migrations OWNER TO postgres;

--
-- Data for Name: Announcement; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Announcement" (id, "conferenceEditionId", "organizationId", "authorMembershipId", title, summary, body, priority, status, "createdAt", "updatedAt", "scheduledAt", "publishedAt", "expiresAt", "archivedAt") FROM stdin;
\.


--
-- Data for Name: AnnouncementAudience; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."AnnouncementAudience" ("announcementId", "conferenceEditionId", audience) FROM stdin;
\.


--
-- Data for Name: AnnouncementRecipient; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."AnnouncementRecipient" ("announcementId", "conferenceEditionId", "membershipId", "createdAt", "readAt") FROM stdin;
\.


--
-- Data for Name: AnnouncementTrack; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."AnnouncementTrack" ("announcementId", "conferenceEditionId", "trackId") FROM stdin;
\.


--
-- Data for Name: AttendanceTokenUse; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."AttendanceTokenUse" (id, "tokenHash", "conferenceEditionId", "membershipId", "attendanceId", "expiresAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: AuditLog; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."AuditLog" (id, "organizationId", "conferenceEditionId", "actorUserId", action, "entityType", "entityId", metadata, "ipAddress", "userAgent", "createdAt") FROM stdin;
63db3b02-bd8e-410d-b344-362ab4d4a4ba	\N	\N	432cfb72-8a85-4588-a1d6-c188e87646c5	auth.login	UserSession	171db8de-20ba-43a7-af1b-9142cae245c3	{"method": "email"}	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-11-04 07:22:57.424+05:30
79179559-640b-4322-88a9-099563361d08	\N	\N	432cfb72-8a85-4588-a1d6-c188e87646c5	auth.login	UserSession	2d6d38c1-cb6f-469f-b714-2cf391fcfacc	{"method": "email"}	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-11-04 07:25:35.758+05:30
cbdc4ec3-834b-432a-8428-afa08186a252	\N	\N	432cfb72-8a85-4588-a1d6-c188e87646c5	auth.login	UserSession	cc278828-68dc-4a59-b2ac-fb99e70a90b1	{"method": "email"}	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-11-04 07:25:45.463+05:30
bfbe62b3-7631-42de-9b99-90e87197be86	\N	\N	432cfb72-8a85-4588-a1d6-c188e87646c5	auth.login	UserSession	04e78360-0807-4e38-ab48-6026177e9894	{"method": "email"}	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-11-04 07:27:05.572+05:30
46a5ee32-da5a-4c17-b173-4f2753e9367a	\N	\N	432cfb72-8a85-4588-a1d6-c188e87646c5	auth.login	UserSession	ed3fbfc5-6c4e-481d-a30f-ec67c21c1f80	{"method": "email"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-11-04 07:28:42.179+05:30
dcff49ad-6edc-4eac-8ccc-ac33bc350d37	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 07:28:47.333+05:30
b92412ef-d28f-4e88-89b8-a33d54742e47	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 07:30:08.766+05:30
af2d99b9-bea9-4eed-abb1-feaef0cb0820	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 07:45:20.393+05:30
9a5355d6-bc35-4289-8daf-8369c9d5cdce	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 07:50:08.151+05:30
13a823b3-db1c-4c22-85b5-66d4a6799b81	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 07:50:08.169+05:30
1e625328-0f95-4ecb-ab1c-cfb5e99949cb	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 09:28:33.611+05:30
fd740d44-29d2-441c-b2cd-4c48f31e5d2d	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 09:39:22.578+05:30
49a0e496-6ce9-4f90-bd7a-c70ab1d82ad3	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-04 09:55:17.602+05:30
a63f1eaa-0547-40ea-bb95-36d293afb352	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-04 09:55:17.619+05:30
94f03f40-16a3-4c9f-837f-15ec8d2b7dbd	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 10:11:50.784+05:30
66bf78a2-cb46-4524-9713-a6b33ae84f5b	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-04 10:11:52.751+05:30
672ffcc8-5813-49fb-998f-0386cd4c30ae	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 10:17:46.694+05:30
3d57ee8f-3d6d-4812-b9bf-78ed400e8b29	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-04 10:17:56.347+05:30
d6c26bb9-3f20-4559-be50-fa6b4022ea13	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-04 10:24:52.14+05:30
c9e2e854-e1fe-422e-a1dd-2f6c5815c2a8	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-04 10:31:40.006+05:30
56fe4203-b433-44a2-a4a9-229d4784c42b	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-05 04:57:14.653+05:30
a91c9fce-b81a-44b8-ae21-88b13387cc1f	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-05 04:57:15.935+05:30
32b43ed3-ad56-4f3b-9d05-36ee64cb15d8	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-05 05:04:09.405+05:30
45b1f0ff-a0f7-4b17-86c2-6675a9903ad7	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-05 05:04:10.193+05:30
cc3b34fd-3e05-407f-8132-5e3992cb3b51	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	programme.session.create	Session	597c43c7-9475-4b11-a32a-a6e27220ca48	{"title": "sdfdsfdsfsdf", "status": "SCHEDULED"}	\N	\N	2026-11-05 05:08:01.257+05:30
702daf03-d0a1-4ecc-9c43-0a9dcd58e6c4	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	programme.venue.create	Venue	d788d9b3-afd3-46ef-9cd6-bb879a6480e5	{"name": "fsdfsfsdf"}	\N	\N	2026-11-05 05:08:14.088+05:30
afd3ec1d-aeb4-4ca1-b001-ec299b9b3442	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	programme.track.create	ProgrammeTrack	e32d3cee-e346-413a-b356-e819317254c2	{"name": "fsdfsdff"}	\N	\N	2026-11-05 05:08:19.951+05:30
968a408f-433e-422e-a3d2-4ad74bc4587f	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	programme.session.update	Session	597c43c7-9475-4b11-a32a-a6e27220ca48	{"changes": {"title": "sdfdsfdsfsdf", "roomId": null, "endTime": "2026-11-21T05:07:00.000Z", "trackId": "e32d3cee-e346-413a-b356-e819317254c2", "startTime": "2026-11-03T05:07:00.000Z", "description": "fdsfdsfsd", "sessionDate": "2026-11-14", "sessionType": "KEYNOTE", "displayOrder": 1, "shortDescription": "dfdsf"}}	\N	\N	2026-11-05 05:08:31.89+05:30
88da0530-dcb2-4255-9c7e-2f8dddba7c5e	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	programme.session.update	Session	597c43c7-9475-4b11-a32a-a6e27220ca48	{"changes": {"title": "sdfdsfdsfsdf", "roomId": null, "endTime": "2026-11-21T05:07:00.000Z", "trackId": "e32d3cee-e346-413a-b356-e819317254c2", "startTime": "2026-11-03T05:07:00.000Z", "description": "fdsfdsfsd", "sessionDate": "2026-11-14", "sessionType": "KEYNOTE", "displayOrder": 1, "shortDescription": "dfdsf"}}	\N	\N	2026-11-05 05:08:45.018+05:30
ee9e2eab-0663-4d77-a932-3cffb574ed48	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-05 05:08:50.994+05:30
616e54ea-fcba-4264-a3fb-5d1d5542e4e8	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-05 05:08:53.155+05:30
cc1a92ff-7a23-45fc-88f2-9f88dcad2321	\N	\N	432cfb72-8a85-4588-a1d6-c188e87646c5	auth.login	UserSession	5b12a61f-3a91-4604-896d-e6c6f6dd5308	{"method": "email"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-11-05 10:55:53.478+05:30
f58a8de7-a864-4469-81de-4a5d1d6aad3d	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-05 10:56:02.218+05:30
da4a9dbf-fe72-48a4-8a72-c950cc15850f	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "speaker_directory"}	\N	\N	2026-11-05 10:56:02.922+05:30
94c3f638-65cc-4d30-9638-1ea66924474b	\N	\N	432cfb72-8a85-4588-a1d6-c188e87646c5	auth.login	UserSession	90f8a605-ab46-4020-923c-02c6ae53a3f7	{"method": "email"}	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-11-05 12:03:00.216+05:30
7456e649-998d-4e2e-a2e1-294fb72b1c82	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 05:56:53.824+05:30
bc412387-76f3-4715-bad9-d5f1e8ebb6bc	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 05:56:53.854+05:30
b40bd7af-bb16-4e8c-b759-c91d1573f447	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:05:48.071+05:30
be158a76-087a-45a8-b757-464835e2c125	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:05:48.102+05:30
62cdcb25-f797-4a7b-9e7b-3dd0b3ecb4ff	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:06:05.477+05:30
83305e54-abc1-4916-902c-a0024f70b2dc	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:06:05.513+05:30
f67452d0-9092-44f1-93ec-7c85345a066d	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:15:35.437+05:30
a2f7f2f8-0cfe-4ef8-a237-23b65a565e31	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:15:35.462+05:30
45c0922a-788a-4cdf-86b1-004c7fd43edf	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:25:06.575+05:30
82b22dfb-b35d-453c-9a6b-f9ce362dadaf	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:25:06.603+05:30
3e3cb1da-b416-40be-a2c3-0db0a2d52e69	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:34:37.46+05:30
d0056a41-56b1-490d-955f-65aacf85d747	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:34:37.486+05:30
06e3c2f5-f8af-4ad5-96ba-6f9eba555896	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:44:08.569+05:30
4812d95f-8fbb-4db0-a46d-bf3d23766164	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 06:44:08.601+05:30
8175978a-e6e4-4f65-a97a-c1709d15c4fc	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 10:16:38.5+05:30
43759ee6-bd5d-4d6b-8b09-61941e16569a	d5e82e1d-6f5e-4595-81ae-34840ef86c47	8bd43ec1-7048-4a63-80aa-e28b5a80763a	432cfb72-8a85-4588-a1d6-c188e87646c5	admin.sensitive_access	ConferenceEdition	8bd43ec1-7048-4a63-80aa-e28b5a80763a	{"module": "participant_directory"}	\N	\N	2026-11-06 10:16:38.528+05:30
\.


--
-- Data for Name: Building; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Building" (id, "conferenceEditionId", "venueId", name, "buildingCode", description, "locationNotes", latitude, longitude, "numberOfFloors", "accessibilityInfo", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: ConferenceEdition; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ConferenceEdition" (id, "organizationId", "conferenceSeriesId", name, "editionCode", year, "startDate", "endDate", timezone, "venueName", "venueAddress", status, configuration, "createdAt", "updatedAt") FROM stdin;
8bd43ec1-7048-4a63-80aa-e28b5a80763a	d5e82e1d-6f5e-4595-81ae-34840ef86c47	69118981-3829-472f-84fc-fba1653e2963	IGNOU Innovation Information Conclave 2027	IIIC-2027	2027	2027-01-12	2027-01-14	Asia/Kolkata	\N	\N	SCHEDULED	\N	2026-11-02 11:19:17.228+05:30	2026-11-06 10:24:07.303+05:30
\.


--
-- Data for Name: ConferenceMembership; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ConferenceMembership" (id, "userId", "conferenceEditionId", "registrationId", "membershipType", status, "joinedAt", "createdAt", "updatedAt") FROM stdin;
92e4d833-ae6d-4eaf-a679-81730bd32b03	432cfb72-8a85-4588-a1d6-c188e87646c5	8bd43ec1-7048-4a63-80aa-e28b5a80763a	DEV-ADMIN-2027	ADMINISTRATOR	ACTIVE	2026-11-06 10:24:07.436+05:30	2026-11-04 07:22:29.705+05:30	2026-11-06 10:24:07.437+05:30
\.


--
-- Data for Name: ConferenceRole; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ConferenceRole" (id, "conferenceEditionId", name, code, description, "isSystemRole", "createdAt", "updatedAt", "isActive") FROM stdin;
5f6fc58d-a262-48e1-8a17-f31ca900651c	8bd43ec1-7048-4a63-80aa-e28b5a80763a	Programme Organizer	ORGANIZER	Full programme management within this conference edition.	t	2026-11-05 06:04:09.859+05:30	2026-11-06 10:24:07.397+05:30	t
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	8bd43ec1-7048-4a63-80aa-e28b5a80763a	Transport Operator	TRANSPORT_OPERATOR	Dispatch transport trips and manage passenger operations in this edition.	t	2026-11-05 11:46:37.463+05:30	2026-11-06 10:24:07.401+05:30	t
9ade9817-a799-4de6-91b4-337842d9309c	8bd43ec1-7048-4a63-80aa-e28b5a80763a	Track Chair	TRACK_CHAIR	Manage only programme tracks assigned to this membership.	t	2026-11-05 06:04:09.865+05:30	2026-11-06 10:24:07.404+05:30	t
52b927b5-84d8-45e3-9f5d-59a8d5ccf804	8bd43ec1-7048-4a63-80aa-e28b5a80763a	Speaker	SPEAKER	Read the speaker’s own assigned programme schedule.	t	2026-11-05 06:04:09.868+05:30	2026-11-06 10:24:07.405+05:30	t
c0ff3455-713b-4147-8ae1-ad772e25372c	8bd43ec1-7048-4a63-80aa-e28b5a80763a	Conference Administrator	ADMINISTRATOR	Administrative permissions scoped to this conference edition.	t	2026-11-02 11:19:17.243+05:30	2026-11-06 10:24:07.349+05:30	t
4432c691-a573-4dcf-8037-4a4ee8e5959f	8bd43ec1-7048-4a63-80aa-e28b5a80763a	Participant	PARTICIPANT	Participant access scoped to an active membership in this edition.	t	2026-11-02 11:19:17.256+05:30	2026-11-06 10:24:07.389+05:30	t
31b059bb-7422-42a6-b09b-8ad4b9c35770	8bd43ec1-7048-4a63-80aa-e28b5a80763a	Volunteer	VOLUNTEER	Volunteer access scoped to this conference edition.	t	2026-11-02 11:19:17.257+05:30	2026-11-06 10:24:07.392+05:30	t
\.


--
-- Data for Name: ConferenceSeries; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ConferenceSeries" (id, "organizationId", name, slug, description, website, status, "createdAt", "updatedAt") FROM stdin;
69118981-3829-472f-84fc-fba1653e2963	d5e82e1d-6f5e-4595-81ae-34840ef86c47	Innovation Information Conclave	innovation-information-conclave	\N	\N	ACTIVE	2026-11-02 11:19:17.223+05:30	2026-11-06 10:24:07.301+05:30
\.


--
-- Data for Name: EventAttendance; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."EventAttendance" (id, "conferenceEditionId", "membershipId", "checkInAt", "checkOutAt", "checkInMethod", "checkOutMethod", "checkInOperatorMembershipId", "checkOutOperatorMembershipId", status, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Facility; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Facility" (id, "conferenceEditionId", "facilityType", name, description, details, directions, "venueId", "venueEditionId", "buildingId", "buildingEditionId", "roomId", "roomEditionId", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Invitation; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Invitation" (id, "userId", "conferenceEditionId", "conferenceMembershipId", "tokenHash", "expiresAt", "acceptedAt", "revokedAt", "createdByMembershipId", "createdAt") FROM stdin;
\.


--
-- Data for Name: MembershipPermissionOverride; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."MembershipPermissionOverride" (id, "membershipId", "permissionId", "conferenceEditionId", effect, "grantedByMembershipId", reason, "expiresAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: MembershipRole; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."MembershipRole" ("membershipId", "conferenceRoleId", "conferenceEditionId") FROM stdin;
92e4d833-ae6d-4eaf-a679-81730bd32b03	c0ff3455-713b-4147-8ae1-ad772e25372c	8bd43ec1-7048-4a63-80aa-e28b5a80763a
\.


--
-- Data for Name: Organization; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Organization" (id, name, slug, description, "logoUrl", website, "contactEmail", status, "createdAt", "updatedAt") FROM stdin;
d5e82e1d-6f5e-4595-81ae-34840ef86c47	Indira Gandhi National Open University	ignou	\N	\N	https://www.ignou.ac.in	\N	ACTIVE	2026-11-02 11:19:17.212+05:30	2026-11-06 10:24:07.294+05:30
\.


--
-- Data for Name: ParticipantImportBatch; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ParticipantImportBatch" (id, "organizationId", "conferenceEditionId", "requestedByUserId", "idempotencyKey", "payloadHash", "totalRows", status, "createdAt", "updatedAt", "completedAt") FROM stdin;
\.


--
-- Data for Name: ParticipantImportRow; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ParticipantImportRow" (id, "batchId", "rowNumber", status, result, "membershipId", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: ParticipantProfile; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ParticipantProfile" (id, "membershipId", affiliation, designation, department, country, "participantCategory", "additionalProfileData", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: Permission; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Permission" (id, code, description, "createdAt") FROM stdin;
b322871c-ab57-4aec-bf84-98c9919f30a9	conference.read	Read conference information within an authorized edition.	2026-11-02 11:19:17.233+05:30
11d61532-17e9-42a2-a689-c858cfb4a79a	conference.update	Update conference information within an authorized edition.	2026-11-04 07:22:29.62+05:30
f0d00372-6f97-41dc-9aaf-4108f732bfac	conference.manage	Legacy alias for conference.update.	2026-11-02 11:19:17.235+05:30
33fb6f64-75e9-4d59-ac14-c275286d91b8	participant.read	Read participant records within an authorized edition.	2026-11-02 11:19:17.237+05:30
d68ec9cb-c86b-4d63-a758-35fece6ad1e3	participant.create	Create administrator-invited participant identities and memberships.	2026-11-02 11:19:17.236+05:30
cde8afe9-2aeb-4930-b2fa-c452c206f054	participant.update	Update participant records within an authorized edition.	2026-11-02 11:19:17.237+05:30
db07e9d4-fd66-4b96-8711-6a6beb7107e7	participant.suspend	Suspend participant memberships within an authorized edition.	2026-11-04 07:22:29.624+05:30
2b9d4626-5910-4457-829b-78efc512a5c6	participant.revoke	Revoke a participant membership within an authorized edition.	2026-11-04 09:43:03.93+05:30
645d3155-06ed-4171-aa86-c652e75fd776	profile.read	Read the current membership profile.	2026-11-04 07:22:29.625+05:30
a259c698-86b2-4bb6-a6af-a0b2bf1bcd5a	profile.update	Update the current membership profile.	2026-11-04 07:22:29.625+05:30
33ab0fb2-4dd5-4ccb-bb86-f73e89246083	participant.profile.read.own	Legacy alias for profile.read.	2026-11-02 11:19:17.238+05:30
4f91c371-9380-4e04-91bc-bb43a3a379af	membership.manage	Manage memberships within an authorized edition.	2026-11-02 11:19:17.239+05:30
0d4bf7da-3ada-4296-9246-6ef048e3de57	invitation.create	Issue activation invitations for memberships in an authorized edition.	2026-11-02 11:19:17.24+05:30
68729d14-8ac7-40c2-a860-23b6dbc25b68	invitation.revoke	Revoke activation invitations in an authorized edition.	2026-11-02 11:19:17.24+05:30
697e2f30-d3b2-4db1-8388-32b412bb95f9	speaker.read	Read speaker information within an authorized edition.	2026-11-04 07:22:29.627+05:30
b04dbbb5-7d2d-43ff-903a-fed3086b6bf7	speaker.create	Create speaker profiles within an authorized edition.	2026-11-04 09:43:03.938+05:30
e6b5c782-ce8e-4e4e-abd9-92855f753e70	speaker.update	Update speaker profiles within an authorized edition.	2026-11-04 09:43:03.938+05:30
91c8781a-27b5-4850-9d0a-f27cb1096b9a	speaker.status.manage	Manage speaker lifecycle status within an authorized edition.	2026-11-04 09:43:03.939+05:30
3c0048b3-ee5a-41fc-be5c-b92f8f0d4beb	speaker.manage	Manage speakers within an authorized edition.	2026-11-04 07:22:29.628+05:30
2422582d-c201-4a50-ae07-3775a866cc58	programme.schedule.read.own	Read the current speaker membership’s own programme schedule.	2026-11-05 06:04:09.782+05:30
f91e6825-aae3-442e-8347-58d6161168b0	agenda.read	Read the conference agenda.	2026-11-04 07:22:29.628+05:30
2f56e0bc-b399-48da-9dcd-daaffb6c9c51	agenda.manage	Manage agenda items within an authorized edition.	2026-11-04 07:22:29.629+05:30
9ed14e12-3ea6-46c1-bb7c-c0d2fc5928ea	schedule.personal.manage	Manage the current participant personal schedule.	2026-11-04 07:22:29.629+05:30
1d767785-6cdd-4a5c-96f3-a24d12ba2d8b	announcement.read	Read conference announcements.	2026-11-04 07:22:29.63+05:30
46902c25-52ca-4fe5-a899-0b0bcf1657c2	announcement.manage	Manage conference announcements.	2026-11-04 07:22:29.63+05:30
9ef32194-b88e-498e-9339-d0363b701c3b	announcement.create	Create conference announcements.	2026-11-05 06:04:09.793+05:30
507812ec-1efa-4e8a-a4dc-805828fd5055	announcement.update	Edit draft conference announcements.	2026-11-05 06:04:09.794+05:30
d22e3cff-215e-493e-bd04-08170f533508	announcement.publish	Publish conference announcements immediately.	2026-11-05 06:04:09.794+05:30
892454b8-faaf-46e0-ad9d-e60bfc4801bb	announcement.schedule	Schedule or reschedule conference announcements.	2026-11-05 06:04:09.795+05:30
3df0c40a-4092-4f21-948d-5953325c8cbb	announcement.archive	Archive published conference announcements.	2026-11-05 06:04:09.795+05:30
9145ea65-8f19-412b-a952-64f07b4f6791	announcement.analytics.read	Read aggregate announcement readership analytics.	2026-11-05 06:04:09.795+05:30
4d189ca7-d942-4e85-b9ab-6a9b0ca46c87	programme.read	Read programme schedule, tracks, venues, and sessions within an authorized edition.	2026-11-04 12:10:56.452+05:30
26959b59-972a-4eb7-8d7b-d9c133df8a2b	programme.track.manage	Manage programme tracks within an authorized edition.	2026-11-04 12:10:56.454+05:30
7cf3666e-3fb1-45ba-9405-4a4a96accb0f	programme.venue.manage	Manage programme venues and rooms within an authorized edition.	2026-11-04 12:10:56.454+05:30
30cc50ee-c2cd-4b9e-aa98-303e287852c3	programme.session.create	Create programme sessions within an authorized edition.	2026-11-04 12:10:56.455+05:30
b17095d7-fd32-4849-bf3c-63ab6baa9b11	programme.session.update	Update programme sessions within an authorized edition.	2026-11-04 12:10:56.455+05:30
9048be50-ae1e-425f-b802-30ce6ecff4f8	programme.session.publish	Publish or schedule programme sessions within an authorized edition.	2026-11-04 12:10:56.455+05:30
595d257a-45cc-47b9-9f47-b9e1a6fa1019	programme.speaker.assign	Assign speakers to programme sessions within an authorized edition.	2026-11-04 12:10:56.456+05:30
5e973294-30fd-4c33-8330-0635462bbbdc	programme.manage	Full administrative management of the conference programme.	2026-11-04 12:10:56.456+05:30
c7bc3615-f6fe-460a-ad07-fa8bd3736846	venue.read	Read venue directory and location hierarchy within an authorized edition.	2026-11-05 11:46:37.351+05:30
14191ac5-57b0-45f8-942e-ce9c56d20fe1	venue.manage	Create and manage venues within an authorized edition.	2026-11-05 11:46:37.36+05:30
df28d324-26d7-41da-8db4-e2d783735bfb	building.read	Read building directory within an authorized edition.	2026-11-05 11:46:37.361+05:30
e676b097-737d-46c0-b527-faaa2a8ad1c3	building.manage	Create and manage venue buildings within an authorized edition.	2026-11-05 11:46:37.362+05:30
3f0bffad-1cf9-4b08-971c-6d25996b6470	room.read	Read room directory within an authorized edition.	2026-11-05 11:46:37.362+05:30
aa59aa97-41c7-4623-a099-8ddcce91c3da	room.manage	Create and manage rooms within an authorized edition.	2026-11-05 11:46:37.363+05:30
ed203631-4001-4dca-ad8d-d44cfe729abe	facility.read	Read venue facilities within an authorized edition.	2026-11-05 11:46:37.363+05:30
f7016a84-e115-4191-b6d0-81568b7df2e8	facility.manage	Create and manage venue facilities within an authorized edition.	2026-11-05 11:46:37.364+05:30
db992720-02ba-42f0-ad74-d7bb8eca4910	announcement.admin.read	Read announcement management records within an authorized edition.	2026-11-05 06:16:11.694+05:30
115b4c7a-ab57-4610-ae11-125276b788af	announcement.target.admin	Target conference administrative audiences with announcements.	2026-11-05 06:04:09.796+05:30
8f7dd797-c812-485a-bc6d-a0fa56fd0293	attendance.read	Read attendance records within an authorized edition.	2026-11-04 07:22:29.631+05:30
a7221356-016f-4e93-b0b1-dd9b43f52cfa	attendance.manage	Manage attendance records within an authorized edition.	2026-11-04 07:22:29.631+05:30
063dadca-86db-43c0-b66c-f32896e8dd92	attendance.scan	Record attendance scans within an authorized edition.	2026-11-04 07:22:29.632+05:30
9440a7e8-17bf-42bf-8a2c-6f04b4313177	attendance.event.read	Read event check-in records within an authorized edition.	2026-11-05 08:21:23.302+05:30
5efe4da3-dca6-4d1d-8170-49e7b69cdb10	attendance.event.checkin	Check participants in at the conference venue.	2026-11-05 08:21:23.309+05:30
bfed0f63-52a3-4668-9568-a07cc1a3ad8d	attendance.event.checkout	Check participants out of the conference venue.	2026-11-05 08:21:23.31+05:30
21bf6bd9-3917-4ad8-9b19-8e91209deeeb	attendance.session.read	Read session attendance within an authorized edition.	2026-11-05 08:21:23.31+05:30
a5299b6d-e414-4c51-9ff0-4e2c5a41eb09	attendance.session.mark	Mark attendance for eligible published sessions.	2026-11-05 08:21:23.311+05:30
31a0f8ba-9da9-43b1-944d-679c4f01fecc	attendance.correct	Correct attendance records with a reason and audit history.	2026-11-05 08:21:23.311+05:30
5d16dc20-1f59-4473-bf4f-cc510422c43f	attendance.report.read	Read aggregate attendance reports.	2026-11-05 08:21:23.311+05:30
f611b35a-128c-45ad-a262-fd904da28010	transport.read	Read conference transport information.	2026-11-04 07:22:29.632+05:30
83115e65-a1ad-414b-be1f-e6c9de862dcc	transport.manage	Manage conference transport information.	2026-11-04 07:22:29.633+05:30
5d28e9e9-eabb-4ea7-aca0-2b91d4dd2923	transport.request.create	Create and cancel transport requests for the current active membership.	2026-11-05 11:46:37.375+05:30
b16d661b-c345-42a0-9a2f-e61d05f0f8ff	transport.request.manage	Review and manage conference transport requests.	2026-11-05 11:46:37.375+05:30
f93cabfb-a01a-4765-a973-df00e64173f5	transport.route.manage	Manage transport locations, routes, and route stops.	2026-11-05 11:46:37.376+05:30
b7f43dc9-d2ee-48ce-b8cd-0b9c605adfa4	transport.vehicle.manage	Manage conference transport vehicles.	2026-11-05 11:46:37.376+05:30
8de9f6fe-5be5-4d66-92c1-f0f29430fc25	transport.vehicle.read	Read vehicle details required for transport operations.	2026-11-05 11:46:37.377+05:30
9043c3ba-c9d6-4993-8fbf-25bf9aa121ec	transport.driver.manage	Manage restricted transport driver information.	2026-11-05 11:46:37.377+05:30
184bb72c-6a13-49be-b4ec-e9730fca8fd3	transport.driver.read	Read driver contact details for authorized dispatch operations.	2026-11-05 11:46:37.378+05:30
13cb4831-022c-4e9e-b884-d1af65be2863	transport.trip.manage	Schedule trips and assign vehicles and drivers.	2026-11-05 11:46:37.378+05:30
2aced233-e0e8-42f3-8f61-783b57501a5f	transport.allocation.manage	Allocate requests and read passenger manifests.	2026-11-05 11:46:37.379+05:30
777fdad1-7fde-42d6-afb6-0c2aca942591	transport.operations.manage	Record transport operations, boarding, no-shows, and trip status.	2026-11-05 11:46:37.379+05:30
7f0aa1bd-5e25-4144-9bff-828c52992685	transport.report.read	Read conference transport operational reports.	2026-11-05 11:46:37.379+05:30
cb42d8d5-a3c4-4784-bcfc-bb0df0a1f9b2	volunteer.read	Read volunteer records, teams, duties, shifts, and schedules within an authorized edition.	2026-11-06 06:16:56.818+05:30
f5f24452-5e94-4fca-84e5-1116ef66c8da	volunteer.manage	Full administrative management of conference volunteers and operations.	2026-11-04 07:22:29.634+05:30
cc6b3495-48aa-47e5-9006-71ec092ccdfd	volunteer.team.manage	Create and manage volunteer teams and team memberships.	2026-11-06 06:16:56.819+05:30
8c4bb035-4495-4a16-b7ec-212be9a3149b	volunteer.duty.manage	Create and manage volunteer duty definitions.	2026-11-06 06:16:56.819+05:30
ceb6ebd4-c096-445b-b1c2-40e0f4534615	volunteer.shift.manage	Schedule and manage volunteer shifts.	2026-11-06 06:16:56.82+05:30
980e30dc-fbee-43c9-9c6a-86c64be352f5	volunteer.assignment.manage	Assign, reassign, and cancel volunteer shift allocations.	2026-11-06 06:16:56.82+05:30
56e290bf-86f6-4c8a-aad1-e5b94626c05b	volunteer.schedule.read	Read volunteer schedules and operational shifts.	2026-11-06 06:16:56.821+05:30
5c4d1b17-1ac0-4a67-8ca7-f871765e22a6	volunteer.assignment.respond	Confirm or decline volunteer shift assignments.	2026-11-06 06:16:56.821+05:30
70cc628d-99d0-4295-b0de-85ff620ff2af	volunteer.attendance.manage	Record and correct volunteer shift attendance.	2026-11-06 06:16:56.821+05:30
ddd49ad8-779d-470f-8a87-ffb3079b31fb	volunteer.report.read	Read volunteer operational and coverage reports.	2026-11-06 06:16:56.822+05:30
83709fbf-fb71-453e-8b34-5bcf64e918fb	volunteer.task.read	Read assigned volunteer tasks.	2026-11-04 07:22:29.633+05:30
6908577a-9d10-49e0-817d-41f21fdc7ce4	role.read	Read roles and role assignments within an authorized edition.	2026-11-04 07:22:29.634+05:30
600bd642-b254-4940-af00-c61974c8fe37	role.manage	Manage roles and role assignments within an authorized edition.	2026-11-02 11:19:17.241+05:30
644a3a26-b1fa-4cdb-99ed-da0115ea3bc9	audit.read	Read audit records within an authorized tenant scope.	2026-11-02 11:19:17.241+05:30
4f77b2e0-7fcc-4a14-852c-e24b6ccae3b7	report.read	Read conference reports within an authorized edition.	2026-11-04 07:22:29.635+05:30
f8666ae7-bb73-43a5-a6da-a84d6cd34dd6	settings.manage	Manage conference settings within an authorized edition.	2026-11-04 07:22:29.636+05:30
3b657631-587e-4f03-8418-87ef351a9e47	participant.directory.read	Read an explicitly enabled participant directory.	2026-11-04 07:22:29.636+05:30
fabf83d9-50cf-4c60-9635-0341417782c7	directory.read	Read an explicitly enabled public directory.	2026-11-04 07:22:29.637+05:30
\.


--
-- Data for Name: PlatformMetadata; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."PlatformMetadata" (key, value, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: ProgrammeTrack; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ProgrammeTrack" (id, "conferenceEditionId", name, description, "displayOrder", "isActive", "createdAt", "updatedAt") FROM stdin;
e32d3cee-e346-413a-b356-e819317254c2	8bd43ec1-7048-4a63-80aa-e28b5a80763a	fsdfsdff	fsdfsdff	1	t	2026-11-05 05:08:19.945+05:30	2026-11-05 05:08:19.945+05:30
\.


--
-- Data for Name: ProgrammeTrackChair; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."ProgrammeTrackChair" ("membershipId", "trackId", "conferenceEditionId", "createdAt") FROM stdin;
\.


--
-- Data for Name: RolePermission; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."RolePermission" ("conferenceRoleId", "permissionId", "conferenceEditionId") FROM stdin;
c0ff3455-713b-4147-8ae1-ad772e25372c	b322871c-ab57-4aec-bf84-98c9919f30a9	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	11d61532-17e9-42a2-a689-c858cfb4a79a	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	33fb6f64-75e9-4d59-ac14-c275286d91b8	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	d68ec9cb-c86b-4d63-a758-35fece6ad1e3	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	cde8afe9-2aeb-4930-b2fa-c452c206f054	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	db07e9d4-fd66-4b96-8711-6a6beb7107e7	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	2b9d4626-5910-4457-829b-78efc512a5c6	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	645d3155-06ed-4171-aa86-c652e75fd776	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	a259c698-86b2-4bb6-a6af-a0b2bf1bcd5a	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	4f91c371-9380-4e04-91bc-bb43a3a379af	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	0d4bf7da-3ada-4296-9246-6ef048e3de57	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	68729d14-8ac7-40c2-a860-23b6dbc25b68	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	697e2f30-d3b2-4db1-8388-32b412bb95f9	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	b04dbbb5-7d2d-43ff-903a-fed3086b6bf7	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	e6b5c782-ce8e-4e4e-abd9-92855f753e70	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	91c8781a-27b5-4850-9d0a-f27cb1096b9a	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	3c0048b3-ee5a-41fc-be5c-b92f8f0d4beb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	4d189ca7-d942-4e85-b9ab-6a9b0ca46c87	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	26959b59-972a-4eb7-8d7b-d9c133df8a2b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	7cf3666e-3fb1-45ba-9405-4a4a96accb0f	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	30cc50ee-c2cd-4b9e-aa98-303e287852c3	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	b17095d7-fd32-4849-bf3c-63ab6baa9b11	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	9048be50-ae1e-425f-b802-30ce6ecff4f8	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	595d257a-45cc-47b9-9f47-b9e1a6fa1019	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	2422582d-c201-4a50-ae07-3775a866cc58	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	5e973294-30fd-4c33-8330-0635462bbbdc	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	c7bc3615-f6fe-460a-ad07-fa8bd3736846	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	14191ac5-57b0-45f8-942e-ce9c56d20fe1	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	df28d324-26d7-41da-8db4-e2d783735bfb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	e676b097-737d-46c0-b527-faaa2a8ad1c3	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	3f0bffad-1cf9-4b08-971c-6d25996b6470	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	aa59aa97-41c7-4623-a099-8ddcce91c3da	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	ed203631-4001-4dca-ad8d-d44cfe729abe	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	f7016a84-e115-4191-b6d0-81568b7df2e8	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	f91e6825-aae3-442e-8347-58d6161168b0	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	2f56e0bc-b399-48da-9dcd-daaffb6c9c51	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	9ed14e12-3ea6-46c1-bb7c-c0d2fc5928ea	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	1d767785-6cdd-4a5c-96f3-a24d12ba2d8b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	46902c25-52ca-4fe5-a899-0b0bcf1657c2	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	9ef32194-b88e-498e-9339-d0363b701c3b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	507812ec-1efa-4e8a-a4dc-805828fd5055	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	d22e3cff-215e-493e-bd04-08170f533508	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	892454b8-faaf-46e0-ad9d-e60bfc4801bb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	3df0c40a-4092-4f21-948d-5953325c8cbb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	9145ea65-8f19-412b-a952-64f07b4f6791	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	115b4c7a-ab57-4610-ae11-125276b788af	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	8f7dd797-c812-485a-bc6d-a0fa56fd0293	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	a7221356-016f-4e93-b0b1-dd9b43f52cfa	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	21bf6bd9-3917-4ad8-9b19-8e91209deeeb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	a5299b6d-e414-4c51-9ff0-4e2c5a41eb09	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	31a0f8ba-9da9-43b1-944d-679c4f01fecc	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	5d16dc20-1f59-4473-bf4f-cc510422c43f	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	f611b35a-128c-45ad-a262-fd904da28010	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	83115e65-a1ad-414b-be1f-e6c9de862dcc	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	5d28e9e9-eabb-4ea7-aca0-2b91d4dd2923	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	b16d661b-c345-42a0-9a2f-e61d05f0f8ff	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	f93cabfb-a01a-4765-a973-df00e64173f5	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	b7f43dc9-d2ee-48ce-b8cd-0b9c605adfa4	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	8de9f6fe-5be5-4d66-92c1-f0f29430fc25	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	9043c3ba-c9d6-4993-8fbf-25bf9aa121ec	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	184bb72c-6a13-49be-b4ec-e9730fca8fd3	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	13cb4831-022c-4e9e-b884-d1af65be2863	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	2aced233-e0e8-42f3-8f61-783b57501a5f	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	777fdad1-7fde-42d6-afb6-0c2aca942591	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	7f0aa1bd-5e25-4144-9bff-828c52992685	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	cb42d8d5-a3c4-4784-bcfc-bb0df0a1f9b2	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	f5f24452-5e94-4fca-84e5-1116ef66c8da	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	cc6b3495-48aa-47e5-9006-71ec092ccdfd	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	8c4bb035-4495-4a16-b7ec-212be9a3149b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	ceb6ebd4-c096-445b-b1c2-40e0f4534615	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	980e30dc-fbee-43c9-9c6a-86c64be352f5	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	56e290bf-86f6-4c8a-aad1-e5b94626c05b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	5c4d1b17-1ac0-4a67-8ca7-f871765e22a6	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	70cc628d-99d0-4295-b0de-85ff620ff2af	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	ddd49ad8-779d-470f-8a87-ffb3079b31fb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	83709fbf-fb71-453e-8b34-5bcf64e918fb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	6908577a-9d10-49e0-817d-41f21fdc7ce4	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	600bd642-b254-4940-af00-c61974c8fe37	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	644a3a26-b1fa-4cdb-99ed-da0115ea3bc9	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	4f77b2e0-7fcc-4a14-852c-e24b6ccae3b7	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	f8666ae7-bb73-43a5-a6da-a84d6cd34dd6	8bd43ec1-7048-4a63-80aa-e28b5a80763a
4432c691-a573-4dcf-8037-4a4ee8e5959f	b322871c-ab57-4aec-bf84-98c9919f30a9	8bd43ec1-7048-4a63-80aa-e28b5a80763a
4432c691-a573-4dcf-8037-4a4ee8e5959f	645d3155-06ed-4171-aa86-c652e75fd776	8bd43ec1-7048-4a63-80aa-e28b5a80763a
4432c691-a573-4dcf-8037-4a4ee8e5959f	a259c698-86b2-4bb6-a6af-a0b2bf1bcd5a	8bd43ec1-7048-4a63-80aa-e28b5a80763a
4432c691-a573-4dcf-8037-4a4ee8e5959f	f91e6825-aae3-442e-8347-58d6161168b0	8bd43ec1-7048-4a63-80aa-e28b5a80763a
4432c691-a573-4dcf-8037-4a4ee8e5959f	9ed14e12-3ea6-46c1-bb7c-c0d2fc5928ea	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	56e290bf-86f6-4c8a-aad1-e5b94626c05b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	5c4d1b17-1ac0-4a67-8ca7-f871765e22a6	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	db992720-02ba-42f0-ad74-d7bb8eca4910	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	063dadca-86db-43c0-b66c-f32896e8dd92	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	9440a7e8-17bf-42bf-8a2c-6f04b4313177	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	5efe4da3-dca6-4d1d-8170-49e7b69cdb10	8bd43ec1-7048-4a63-80aa-e28b5a80763a
c0ff3455-713b-4147-8ae1-ad772e25372c	bfed0f63-52a3-4668-9568-a07cc1a3ad8d	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	83709fbf-fb71-453e-8b34-5bcf64e918fb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	5e973294-30fd-4c33-8330-0635462bbbdc	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	c7bc3615-f6fe-460a-ad07-fa8bd3736846	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	df28d324-26d7-41da-8db4-e2d783735bfb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	3f0bffad-1cf9-4b08-971c-6d25996b6470	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	ed203631-4001-4dca-ad8d-d44cfe729abe	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	1d767785-6cdd-4a5c-96f3-a24d12ba2d8b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	db992720-02ba-42f0-ad74-d7bb8eca4910	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	9ef32194-b88e-498e-9339-d0363b701c3b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	507812ec-1efa-4e8a-a4dc-805828fd5055	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	d22e3cff-215e-493e-bd04-08170f533508	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	892454b8-faaf-46e0-ad9d-e60bfc4801bb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	3df0c40a-4092-4f21-948d-5953325c8cbb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
5f6fc58d-a262-48e1-8a17-f31ca900651c	9145ea65-8f19-412b-a952-64f07b4f6791	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	f611b35a-128c-45ad-a262-fd904da28010	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	b16d661b-c345-42a0-9a2f-e61d05f0f8ff	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	f93cabfb-a01a-4765-a973-df00e64173f5	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	8de9f6fe-5be5-4d66-92c1-f0f29430fc25	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	184bb72c-6a13-49be-b4ec-e9730fca8fd3	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	13cb4831-022c-4e9e-b884-d1af65be2863	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	2aced233-e0e8-42f3-8f61-783b57501a5f	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	777fdad1-7fde-42d6-afb6-0c2aca942591	8bd43ec1-7048-4a63-80aa-e28b5a80763a
e30ccf4a-8302-4f1c-9ac6-a2d6a77ffff2	7f0aa1bd-5e25-4144-9bff-828c52992685	8bd43ec1-7048-4a63-80aa-e28b5a80763a
9ade9817-a799-4de6-91b4-337842d9309c	4d189ca7-d942-4e85-b9ab-6a9b0ca46c87	8bd43ec1-7048-4a63-80aa-e28b5a80763a
9ade9817-a799-4de6-91b4-337842d9309c	b17095d7-fd32-4849-bf3c-63ab6baa9b11	8bd43ec1-7048-4a63-80aa-e28b5a80763a
9ade9817-a799-4de6-91b4-337842d9309c	595d257a-45cc-47b9-9f47-b9e1a6fa1019	8bd43ec1-7048-4a63-80aa-e28b5a80763a
52b927b5-84d8-45e3-9f5d-59a8d5ccf804	2422582d-c201-4a50-ae07-3775a866cc58	8bd43ec1-7048-4a63-80aa-e28b5a80763a
52b927b5-84d8-45e3-9f5d-59a8d5ccf804	1d767785-6cdd-4a5c-96f3-a24d12ba2d8b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
4432c691-a573-4dcf-8037-4a4ee8e5959f	1d767785-6cdd-4a5c-96f3-a24d12ba2d8b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
4432c691-a573-4dcf-8037-4a4ee8e5959f	5d28e9e9-eabb-4ea7-aca0-2b91d4dd2923	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	b322871c-ab57-4aec-bf84-98c9919f30a9	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	8f7dd797-c812-485a-bc6d-a0fa56fd0293	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	063dadca-86db-43c0-b66c-f32896e8dd92	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	9440a7e8-17bf-42bf-8a2c-6f04b4313177	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	5efe4da3-dca6-4d1d-8170-49e7b69cdb10	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	bfed0f63-52a3-4668-9568-a07cc1a3ad8d	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	21bf6bd9-3917-4ad8-9b19-8e91209deeeb	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	a5299b6d-e414-4c51-9ff0-4e2c5a41eb09	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	5d16dc20-1f59-4473-bf4f-cc510422c43f	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	1d767785-6cdd-4a5c-96f3-a24d12ba2d8b	8bd43ec1-7048-4a63-80aa-e28b5a80763a
31b059bb-7422-42a6-b09b-8ad4b9c35770	f611b35a-128c-45ad-a262-fd904da28010	8bd43ec1-7048-4a63-80aa-e28b5a80763a
\.


--
-- Data for Name: Room; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Room" (id, "venueId", "conferenceEditionId", name, "roomCode", capacity, description, "isActive", "createdAt", "updatedAt", "accessibilityInfo", "avEquipment", "buildingEditionId", "buildingId", "buildingVenueId", directions, "floorNumber", "roomType", "seatingArrangement") FROM stdin;
\.


--
-- Data for Name: Session; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Session" (id, "conferenceEditionId", "trackId", "roomId", title, "shortDescription", description, "sessionType", "sessionDate", "startTime", "endTime", timezone, status, "displayOrder", "createdAt", "updatedAt") FROM stdin;
597c43c7-9475-4b11-a32a-a6e27220ca48	8bd43ec1-7048-4a63-80aa-e28b5a80763a	e32d3cee-e346-413a-b356-e819317254c2	\N	sdfdsfdsfsdf	dfdsf	fdsfdsfsd	KEYNOTE	2026-11-14	2026-11-03 05:07:00+05:30	2026-11-21 05:07:00+05:30	Asia/Kolkata	SCHEDULED	1	2026-11-05 05:08:01.25+05:30	2026-11-05 05:08:45.015+05:30
\.


--
-- Data for Name: SessionAttendance; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."SessionAttendance" (id, "conferenceEditionId", "sessionId", "membershipId", status, "checkInAt", "checkOutAt", "checkInMethod", "operatorMembershipId", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: SessionSpeaker; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."SessionSpeaker" (id, "sessionId", "speakerProfileId", "conferenceEditionId", role, "displayOrder", "isModerator", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: SpeakerProfile; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."SpeakerProfile" (id, "membershipId", "conferenceEditionId", "displayName", bio, designation, affiliation, department, country, expertise, "websiteUrl", "photoUrl", status, "internalNotes", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportAllocation; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportAllocation" (id, "conferenceEditionId", "requestId", "tripId", "membershipId", "pickupStopId", "dropStopId", status, "boardedAt", "noShowAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportDriver; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportDriver" (id, "conferenceEditionId", name, "phoneNumber", "licenseVerified", employer, "administrativeNotes", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportLocation; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportLocation" (id, "conferenceEditionId", "locationType", name, address, city, latitude, longitude, "mapUrl", "pickupInstructions", "contactName", "contactPhone", "venueId", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportRequest; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportRequest" (id, "conferenceEditionId", "membershipId", "pickupLocationId", "dropLocationId", direction, "requestedPickupAt", "requestedDropAt", "passengerCount", "baggageCount", "specialRequirements", status, "administrativeNotes", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportRoute; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportRoute" (id, "conferenceEditionId", name, "routeCode", description, "originLocationId", "destinationLocationId", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportRouteStop; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportRouteStop" (id, "conferenceEditionId", "routeId", "locationId", sequence, "arrivalMinuteOfDay", "departureMinuteOfDay", "allowPickup", "allowDropoff", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportTrip; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportTrip" (id, "conferenceEditionId", "routeId", "originLocationId", "destinationLocationId", "vehicleId", "driverId", "scheduledDepartureAt", "scheduledArrivalAt", "actualDepartureAt", "actualArrivalAt", status, "operationalNotes", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: TransportVehicle; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."TransportVehicle" (id, "conferenceEditionId", "registrationNumber", "vehicleType", capacity, "operatorName", "accessibilityInfo", "operationalNotes", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."User" (id, email, "normalizedEmail", "emailVerifiedAt", "passwordHash", name, phone, status, "lastLoginAt", "createdAt", "updatedAt", "failedLoginAttempts", "loginBlockedUntil", "loginFailureWindowStartedAt") FROM stdin;
432cfb72-8a85-4588-a1d6-c188e87646c5	admin@conference.local	admin@conference.local	2026-11-05 08:21:23.405+05:30	$argon2id$v=19$m=19456,p=1,t=2$aViOzU686sCp9zAEFZEbSw$tPWX6/9B1KW61kN3i6krDaLQRU3fC2IxCcITO2lCFOo	Local Development Administrator	\N	ACTIVE	2026-11-05 12:03:00.18+05:30	2026-11-04 07:22:29.698+05:30	2026-11-05 12:03:00.213+05:30	0	\N	\N
\.


--
-- Data for Name: UserSession; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."UserSession" (id, "userId", "tokenHash", "tokenFamilyId", generation, "deviceId", "deviceName", platform, "ipAddress", "userAgent", "expiresAt", "lastUsedAt", "revokedAt", "createdAt", "updatedAt") FROM stdin;
171db8de-20ba-43a7-af1b-9142cae245c3	432cfb72-8a85-4588-a1d6-c188e87646c5	3106cc4378879db70e0a94abb662e427f7ca735ae557b1b6a81e14c7e5739464	36c72c8d-58a8-4128-8335-836d23cfc264	0	\N	\N	\N	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-12-04 07:22:57.399+05:30	2026-11-04 07:22:57.399+05:30	\N	2026-11-04 07:22:57.409+05:30	2026-11-04 07:22:57.409+05:30
2d6d38c1-cb6f-469f-b714-2cf391fcfacc	432cfb72-8a85-4588-a1d6-c188e87646c5	719e3e261a411118cf9224427e0fc86bcd1d2caa32d32d699c252034ad1ad56f	47cf341f-b485-4c24-98ac-afad58115b20	0	\N	\N	\N	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-12-04 07:25:35.74+05:30	2026-11-04 07:25:35.74+05:30	\N	2026-11-04 07:25:35.749+05:30	2026-11-04 07:25:35.749+05:30
cc278828-68dc-4a59-b2ac-fb99e70a90b1	432cfb72-8a85-4588-a1d6-c188e87646c5	cec1731cdc37dceb990dc09e8f0159b696520820d2983b48bd0347ed86bdcd3d	59384a44-8806-48f0-8993-1f4c585704db	0	\N	\N	\N	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-12-04 07:25:45.458+05:30	2026-11-04 07:25:45.458+05:30	\N	2026-11-04 07:25:45.46+05:30	2026-11-04 07:25:45.46+05:30
04e78360-0807-4e38-ab48-6026177e9894	432cfb72-8a85-4588-a1d6-c188e87646c5	fe42146c6626eb21249c7199a9552682319e65138212ecd1198fca38f50723bd	daf27e2f-c594-4dab-bc54-bf9e43f1cfca	0	\N	\N	\N	::1	Mozilla/5.0 (Windows NT; Windows NT 10.0; en-IN) WindowsPowerShell/5.1.26100.9711	2026-12-04 07:27:05.566+05:30	2026-11-04 07:27:05.566+05:30	\N	2026-11-04 07:27:05.568+05:30	2026-11-04 07:27:05.568+05:30
ed3fbfc5-6c4e-481d-a30f-ec67c21c1f80	432cfb72-8a85-4588-a1d6-c188e87646c5	c7b6e2d76eac040d2c898155470754bacbd11436223f66da98303cf30f028f27	8c77e8fc-2308-49fd-8542-237de8053c0b	0	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 07:38:12.711+05:30	2026-11-04 07:38:12.711+05:30	2026-11-04 07:28:42.173+05:30	2026-11-04 07:38:12.779+05:30
88f31f18-3d3e-4937-891e-856ea1ea5155	432cfb72-8a85-4588-a1d6-c188e87646c5	9224371d32f513ab2d61a21abac63d671d533baf9e3ed280ce3a27cc7deefdb1	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	4	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 12:50:47.065+05:30	2026-11-05 12:50:47.065+05:30	2026-11-05 12:41:16.123+05:30	2026-11-05 12:50:47.103+05:30
c89d4be1-491e-4ad1-b195-8d0875dd082f	432cfb72-8a85-4588-a1d6-c188e87646c5	f959a8e56b66d563a23b0e37efb35f71baeb3fd3879ee41ad52c9a7f0b68d970	8c77e8fc-2308-49fd-8542-237de8053c0b	1	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 07:45:20.094+05:30	2026-11-04 07:45:20.094+05:30	2026-11-04 07:38:12.784+05:30	2026-11-04 07:45:20.191+05:30
77025777-f889-4d86-9f68-f4712cfdf584	432cfb72-8a85-4588-a1d6-c188e87646c5	16fbd175c79e801790142e62d7c66e9b9b186b8f5364bdb689d9c4aff314918c	8c77e8fc-2308-49fd-8542-237de8053c0b	2	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 07:54:50.76+05:30	2026-11-04 07:54:50.76+05:30	2026-11-04 07:45:20.198+05:30	2026-11-04 07:54:50.973+05:30
cd4a5ce7-a5f2-4b62-bf33-e2c9e2d88652	432cfb72-8a85-4588-a1d6-c188e87646c5	f22c7c1a086c48019774027d75aae1de91c326878817c0862cf7b616386b66cd	8c77e8fc-2308-49fd-8542-237de8053c0b	3	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 08:04:21.701+05:30	2026-11-04 08:04:21.701+05:30	2026-11-04 07:54:50.984+05:30	2026-11-04 08:04:21.764+05:30
df09ac2f-7393-4901-9ca2-bb3c94639a23	432cfb72-8a85-4588-a1d6-c188e87646c5	6f900d5c22c03aec3ca8d650ae193404195594a7509f907cfab97e9678dfe778	8c77e8fc-2308-49fd-8542-237de8053c0b	4	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 08:13:52.715+05:30	2026-11-04 08:13:52.715+05:30	2026-11-04 08:04:21.769+05:30	2026-11-04 08:13:52.875+05:30
d89d8e2d-8583-45a2-aa5e-a3ee35e0ae66	432cfb72-8a85-4588-a1d6-c188e87646c5	3f4247f5a3c364c804b0484009d53f3355bded5a4d8eea87483c69049e4087ac	8c77e8fc-2308-49fd-8542-237de8053c0b	5	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 08:23:23.727+05:30	2026-11-04 08:23:23.727+05:30	2026-11-04 08:13:52.876+05:30	2026-11-04 08:23:23.779+05:30
15f96458-4c81-4188-922f-6986f7dd71fa	432cfb72-8a85-4588-a1d6-c188e87646c5	c87a5e129de4bc2ec505180310b49bae6a8f5555a2a24dd5738749659f32a22f	8c77e8fc-2308-49fd-8542-237de8053c0b	6	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 08:32:54.731+05:30	2026-11-04 08:32:54.731+05:30	2026-11-04 08:23:23.781+05:30	2026-11-04 08:32:54.826+05:30
553fa95b-2735-4d99-b9c8-eb609fcc628b	432cfb72-8a85-4588-a1d6-c188e87646c5	10e89df5957ec48c5f2b5137c2df012673c412db347d3a0e6ac2dfddc04f04ae	8c77e8fc-2308-49fd-8542-237de8053c0b	7	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 08:42:25.739+05:30	2026-11-04 08:42:25.739+05:30	2026-11-04 08:32:54.831+05:30	2026-11-04 08:42:25.778+05:30
0e8368d2-61ca-44e7-9c39-54023f658c81	432cfb72-8a85-4588-a1d6-c188e87646c5	f8306f90125f8dc08d1e94594d3c52da2a7cf185bff32164f4e6d4b1d196c801	8c77e8fc-2308-49fd-8542-237de8053c0b	8	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 08:51:56.752+05:30	2026-11-04 08:51:56.752+05:30	2026-11-04 08:42:25.779+05:30	2026-11-04 08:51:56.801+05:30
346bd077-c7ca-4013-b65b-1b07f4a843f8	432cfb72-8a85-4588-a1d6-c188e87646c5	d1cd981f84af8da526bea4d97cd7082df6d0db8197e3421e5674dc6ba12a443d	8c77e8fc-2308-49fd-8542-237de8053c0b	9	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 09:01:27.743+05:30	2026-11-04 09:01:27.743+05:30	2026-11-04 08:51:56.802+05:30	2026-11-04 09:01:27.829+05:30
834b0fe9-35cb-4ea7-9af6-0f223ba53b5f	432cfb72-8a85-4588-a1d6-c188e87646c5	678175ba29b8d808cdc98224f83998749cf2c67ca4d551043641967a054a5688	8c77e8fc-2308-49fd-8542-237de8053c0b	10	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 09:10:58.752+05:30	2026-11-04 09:10:58.752+05:30	2026-11-04 09:01:27.835+05:30	2026-11-04 09:10:58.798+05:30
b096c619-ea98-498f-8e96-49b7caaca966	432cfb72-8a85-4588-a1d6-c188e87646c5	b6ed794a1c6cb396f688800fc8db32d2c0ecdac61dc63125c54fc90f6a22a9f5	8c77e8fc-2308-49fd-8542-237de8053c0b	11	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 09:20:29.763+05:30	2026-11-04 09:20:29.763+05:30	2026-11-04 09:10:58.799+05:30	2026-11-04 09:20:29.816+05:30
a4651006-3e6d-48d3-bbb4-fb8b73dcc317	432cfb72-8a85-4588-a1d6-c188e87646c5	bd35ba5bb7c1aaf5ff6c173d62b3c1f4562410d525ed8b0d97505ef541dea907	8c77e8fc-2308-49fd-8542-237de8053c0b	12	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 09:28:33.098+05:30	2026-11-04 09:28:33.098+05:30	2026-11-04 09:20:29.817+05:30	2026-11-04 09:28:33.197+05:30
63306826-ac98-4e79-ad10-2e7120f92053	432cfb72-8a85-4588-a1d6-c188e87646c5	50c194915deb09545de48f1e7885cbd2199718fbd8d0e3e34fe4f27a52f37bf6	8c77e8fc-2308-49fd-8542-237de8053c0b	13	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 09:38:03.353+05:30	2026-11-04 09:38:03.353+05:30	2026-11-04 09:28:33.201+05:30	2026-11-04 09:38:03.428+05:30
8021eca6-70ab-4a88-a8c1-c8e9eb9ea8e7	432cfb72-8a85-4588-a1d6-c188e87646c5	4a7a058dd2f17f2c548235cfef348eaefed808144b0c98d0913b0f2a4f02320b	8c77e8fc-2308-49fd-8542-237de8053c0b	14	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 09:47:33.802+05:30	2026-11-04 09:47:33.802+05:30	2026-11-04 09:38:03.435+05:30	2026-11-04 09:47:33.971+05:30
4944e6b9-85e9-4258-af38-8d260198d86b	432cfb72-8a85-4588-a1d6-c188e87646c5	193e9f45ca7b04aa909aa423c88d638427d2f1b2138b7a0ee477c854b4b942a4	8c77e8fc-2308-49fd-8542-237de8053c0b	15	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 09:55:17.389+05:30	2026-11-04 09:55:17.389+05:30	2026-11-04 09:47:33.976+05:30	2026-11-04 09:55:17.45+05:30
b0aa20c3-8730-470e-8664-b34857aaa4a9	432cfb72-8a85-4588-a1d6-c188e87646c5	4a7d0a116b2d8b66d0e0b154f9e24247aa5a45825ad2d25f43dc4c44b7d343b3	8c77e8fc-2308-49fd-8542-237de8053c0b	16	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 10:04:47.798+05:30	2026-11-04 10:04:47.798+05:30	2026-11-04 09:55:17.452+05:30	2026-11-04 10:04:47.833+05:30
610a57ff-9a3c-4430-b388-06b9f9b365c2	432cfb72-8a85-4588-a1d6-c188e87646c5	deb7dde3af6c3f7e51e78be310dcde05658609280b438cd85954926cc2c26783	8c77e8fc-2308-49fd-8542-237de8053c0b	17	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 10:14:17.909+05:30	2026-11-04 10:14:17.909+05:30	2026-11-04 10:04:47.834+05:30	2026-11-04 10:14:18.053+05:30
620091c0-c8c6-49fa-8130-b5645a427493	432cfb72-8a85-4588-a1d6-c188e87646c5	81ade2373751ce79ca7a90d56fcb47cb36c8720ac826b2cf6c1fc74db570baa7	8c77e8fc-2308-49fd-8542-237de8053c0b	18	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 10:23:48.841+05:30	2026-11-04 10:23:48.841+05:30	2026-11-04 10:14:18.055+05:30	2026-11-04 10:23:48.886+05:30
b0207096-c0e1-4d83-b28c-8f007bfca046	432cfb72-8a85-4588-a1d6-c188e87646c5	f52729b375a2c6a49dc8c4d88ae53013423a9b9d14527266c34fa67b553b916b	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	3	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 12:41:16.067+05:30	2026-11-05 12:41:16.067+05:30	2026-11-05 12:31:45.264+05:30	2026-11-05 12:41:16.114+05:30
24afdcaa-9d04-417a-9f4b-03fc891bde09	432cfb72-8a85-4588-a1d6-c188e87646c5	1286056a0cc647131894913b59f0f61f0bdfe2269fab187dce9117c50b17c124	8c77e8fc-2308-49fd-8542-237de8053c0b	19	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 10:33:19.852+05:30	2026-11-04 10:33:19.852+05:30	2026-11-04 10:23:48.891+05:30	2026-11-04 10:33:19.905+05:30
26d34b22-3120-4f9b-9c6b-5f8e566da9ae	432cfb72-8a85-4588-a1d6-c188e87646c5	0a9b7c8e6390f0c7e8cad1f30186bd1592033a6af64e26253059e5af5516b8cb	8c77e8fc-2308-49fd-8542-237de8053c0b	20	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 10:34:39.153+05:30	2026-11-04 10:34:39.153+05:30	2026-11-04 10:33:19.911+05:30	2026-11-04 10:34:39.201+05:30
4708df90-41c8-4698-b0ce-dd64e74630c7	432cfb72-8a85-4588-a1d6-c188e87646c5	0519a4e8b4e7ea6a3bdc28605384ff52c917986ca86ff20ee82d4dbb4e6f88e2	8c77e8fc-2308-49fd-8542-237de8053c0b	21	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-04 10:44:09.82+05:30	2026-11-04 10:44:09.82+05:30	2026-11-04 10:34:39.202+05:30	2026-11-04 10:44:09.863+05:30
da4be5c7-4c72-4932-a043-432a0c863c87	432cfb72-8a85-4588-a1d6-c188e87646c5	4a98540ce688df184402ba37bc4da58dbb7cf03d878ec3e175ee1aaf3e82a595	8c77e8fc-2308-49fd-8542-237de8053c0b	22	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 04:57:11.105+05:30	2026-11-05 04:57:11.105+05:30	2026-11-04 10:44:09.866+05:30	2026-11-05 04:57:11.454+05:30
f78ce1d6-bdc3-45a0-b3f6-f0b1b4813db8	432cfb72-8a85-4588-a1d6-c188e87646c5	383adeefe5c1228827b800c8c0a5c72bfbb28099803940327e6be67217493ef6	8c77e8fc-2308-49fd-8542-237de8053c0b	23	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 05:03:43.409+05:30	2026-11-05 05:03:43.409+05:30	2026-11-05 04:57:11.466+05:30	2026-11-05 05:03:43.492+05:30
69824780-70e8-44d2-9afc-a939636a150d	432cfb72-8a85-4588-a1d6-c188e87646c5	7806b8e427ef8e19738e6b8e721ac027a01752d122c99c45bc35d1f20c10ab8e	8c77e8fc-2308-49fd-8542-237de8053c0b	24	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 05:07:23.802+05:30	2026-11-05 05:07:23.802+05:30	2026-11-05 05:03:43.501+05:30	2026-11-05 05:07:23.853+05:30
4621d91b-1b91-4802-a26e-35e436f025a8	432cfb72-8a85-4588-a1d6-c188e87646c5	d8c41b1a78d81d98ac331d37e543be82e2ed901745e6baeda52212e0230db48a	8c77e8fc-2308-49fd-8542-237de8053c0b	25	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 05:16:54.729+05:30	2026-11-05 05:16:54.729+05:30	2026-11-05 05:07:23.855+05:30	2026-11-05 05:16:54.909+05:30
49cac75d-5270-4e6a-856b-47f363ce742e	432cfb72-8a85-4588-a1d6-c188e87646c5	0671cc9545fa1481b21fc0f61e7d17db90dc256d1347590625cca351401ae399	8c77e8fc-2308-49fd-8542-237de8053c0b	26	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 05:26:25.75+05:30	2026-11-05 05:26:25.75+05:30	2026-11-05 05:16:54.915+05:30	2026-11-05 05:26:25.821+05:30
7e8bdd84-d084-4dcc-989e-73ea773393c5	432cfb72-8a85-4588-a1d6-c188e87646c5	46f1ddd82620af4843574bfb417bd16d09fcbc6f635b75f7786b85c3d6a337d1	8c77e8fc-2308-49fd-8542-237de8053c0b	27	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 05:35:56.751+05:30	2026-11-05 05:35:56.751+05:30	2026-11-05 05:26:25.826+05:30	2026-11-05 05:35:56.799+05:30
e73b455b-02ba-4f24-b443-fd14d6bd0f91	432cfb72-8a85-4588-a1d6-c188e87646c5	80adf22a678fc59094f6fe72c70e5bf38c68ad58bb26d836065afaf9575c4c4a	8c77e8fc-2308-49fd-8542-237de8053c0b	28	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 05:45:27.752+05:30	2026-11-05 05:45:27.752+05:30	2026-11-05 05:35:56.803+05:30	2026-11-05 05:45:27.826+05:30
17d084dc-db4c-4f6f-98d3-2b11026cfb8e	432cfb72-8a85-4588-a1d6-c188e87646c5	410e76a9b5e3cce3d1fcb912a9493bcb027e497e78230ad92a68d3dc0d9e7536	8c77e8fc-2308-49fd-8542-237de8053c0b	29	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 05:53:58.876+05:30	2026-11-05 05:53:58.876+05:30	2026-11-05 05:45:27.832+05:30	2026-11-05 05:53:58.918+05:30
5ef3bcbf-44a2-4019-8388-678bf18fa166	432cfb72-8a85-4588-a1d6-c188e87646c5	01be4f222f4557922f9a4585f114aa05816e956174d09a14a88949e4514238a6	8c77e8fc-2308-49fd-8542-237de8053c0b	30	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 06:03:29.777+05:30	2026-11-05 06:03:29.777+05:30	2026-11-05 05:53:58.92+05:30	2026-11-05 06:03:29.865+05:30
7c22289b-ac62-4be0-9752-1a5f130c9a7d	432cfb72-8a85-4588-a1d6-c188e87646c5	433c6f6592ab1ffe629a759eb49f5464f7518fcfe728090045b1888a2aeb453b	8c77e8fc-2308-49fd-8542-237de8053c0b	31	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 06:13:00.775+05:30	2026-11-05 06:13:00.775+05:30	2026-11-05 06:03:29.887+05:30	2026-11-05 06:13:00.818+05:30
06e9f1b3-9c33-44e3-9582-18e3f36aad58	432cfb72-8a85-4588-a1d6-c188e87646c5	3ea2f171536ca8680dd258841c191987528e975dcfb180b5cb485a8bce803d8f	8c77e8fc-2308-49fd-8542-237de8053c0b	32	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 06:22:31.787+05:30	2026-11-05 06:22:31.787+05:30	2026-11-05 06:13:00.824+05:30	2026-11-05 06:22:31.829+05:30
6abcb273-6cbe-467a-a065-ae3bc323cf46	432cfb72-8a85-4588-a1d6-c188e87646c5	f376a1c71b0490a912f53b5ffcac2c62d5f8e22051e53ac06a3bd2a4392698a3	8c77e8fc-2308-49fd-8542-237de8053c0b	33	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 06:32:02.794+05:30	2026-11-05 06:32:02.794+05:30	2026-11-05 06:22:31.835+05:30	2026-11-05 06:32:02.84+05:30
9c891d79-5d4c-4dc0-b434-641b10e234f7	432cfb72-8a85-4588-a1d6-c188e87646c5	d660a50d573065f5427ddcaafa71b1cbcf6a2521e37399505938b4a755b6207e	8c77e8fc-2308-49fd-8542-237de8053c0b	34	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 06:41:33.775+05:30	2026-11-05 06:41:33.775+05:30	2026-11-05 06:32:02.845+05:30	2026-11-05 06:41:33.784+05:30
278b6914-fd05-41df-847f-f29d9c55c543	432cfb72-8a85-4588-a1d6-c188e87646c5	8db621880b936d62e7745eb75f50d4f835edd5f396827c101fde3c1749888bca	8c77e8fc-2308-49fd-8542-237de8053c0b	35	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 06:51:04.786+05:30	2026-11-05 06:51:04.786+05:30	2026-11-05 06:41:33.785+05:30	2026-11-05 06:51:04.797+05:30
a78f0795-35fc-41f1-9ef4-46518951db34	432cfb72-8a85-4588-a1d6-c188e87646c5	214e3b31699f5ae2a3587f8294a343086e79df52538164cff38653333a237a7d	8c77e8fc-2308-49fd-8542-237de8053c0b	36	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 07:00:35.79+05:30	2026-11-05 07:00:35.79+05:30	2026-11-05 06:51:04.798+05:30	2026-11-05 07:00:35.799+05:30
c7a8c218-c23f-41eb-a290-5bb9353230c7	432cfb72-8a85-4588-a1d6-c188e87646c5	883e32b0943a94bb4eb644e7479f40b1fb4015320f7e709a065533d46d093280	8c77e8fc-2308-49fd-8542-237de8053c0b	37	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 07:10:06.802+05:30	2026-11-05 07:10:06.802+05:30	2026-11-05 07:00:35.8+05:30	2026-11-05 07:10:06.813+05:30
ffe558e0-5953-4cd4-acac-bb87090ed054	432cfb72-8a85-4588-a1d6-c188e87646c5	e31ebb08404e58506435260d86ee447796111d05ebbab812ade836f8a58a1d1e	8c77e8fc-2308-49fd-8542-237de8053c0b	38	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 07:19:37.815+05:30	2026-11-05 07:19:37.815+05:30	2026-11-05 07:10:06.814+05:30	2026-11-05 07:19:37.838+05:30
4c5a33de-d931-409c-a2ed-26fde1795f56	432cfb72-8a85-4588-a1d6-c188e87646c5	b044833711b23ba913693ace80bdbdd3bf9f6d87e9c957838abacaa9a46eeda2	8c77e8fc-2308-49fd-8542-237de8053c0b	39	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 07:29:08.815+05:30	2026-11-05 07:29:08.815+05:30	2026-11-05 07:19:37.839+05:30	2026-11-05 07:29:08.851+05:30
ece87026-a50e-4372-ae0e-ea871f2d417e	432cfb72-8a85-4588-a1d6-c188e87646c5	b3017d1f5f19e8b6a94fd3353983506c9d172c8c31863b25fe96f4dbd35c7894	8c77e8fc-2308-49fd-8542-237de8053c0b	40	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 07:38:39.814+05:30	2026-11-05 07:38:39.814+05:30	2026-11-05 07:29:08.852+05:30	2026-11-05 07:38:39.847+05:30
3a1e1b12-69a7-4d0a-8c32-221898902c6a	432cfb72-8a85-4588-a1d6-c188e87646c5	14c18ac1150010a5114fd71b0e6d8c030122614e8eb2bd79c53d5e687d17e115	8c77e8fc-2308-49fd-8542-237de8053c0b	41	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 07:48:10.822+05:30	2026-11-05 07:48:10.822+05:30	2026-11-05 07:38:39.848+05:30	2026-11-05 07:48:10.863+05:30
17d09197-0190-448a-9c4d-743ddd1fac4d	432cfb72-8a85-4588-a1d6-c188e87646c5	a43c4d5b55144b2ce8290a22a56e145a76290678f98a6cfa7e67296b43cacb76	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	2	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 12:31:45.081+05:30	2026-11-05 12:31:45.081+05:30	2026-11-05 12:22:14.29+05:30	2026-11-05 12:31:45.259+05:30
ac8766d4-6647-4343-8be6-d93fa0a3a3fb	432cfb72-8a85-4588-a1d6-c188e87646c5	c2cd0dca29732571fe037fb1234bc2435e2364d6c2f12e35f466e94e7a2e9c9f	8c77e8fc-2308-49fd-8542-237de8053c0b	42	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 07:57:41.84+05:30	2026-11-05 07:57:41.84+05:30	2026-11-05 07:48:10.864+05:30	2026-11-05 07:57:41.875+05:30
cc328b87-6e68-49a3-9f3d-ded3c3baafce	432cfb72-8a85-4588-a1d6-c188e87646c5	d7198528cc7fe82d4bf80baf7a0396e8feaf3a57de3be15ca34fabcdff2b351f	8c77e8fc-2308-49fd-8542-237de8053c0b	43	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 08:07:12.834+05:30	2026-11-05 08:07:12.834+05:30	2026-11-05 07:57:41.876+05:30	2026-11-05 08:07:12.872+05:30
877cc090-c6e6-41ca-a94a-2f932493ff76	432cfb72-8a85-4588-a1d6-c188e87646c5	2efdf6da71b3097dda536b2a40da14df488523386a2d43b427090806855386ef	8c77e8fc-2308-49fd-8542-237de8053c0b	44	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 08:16:43.897+05:30	2026-11-05 08:16:43.897+05:30	2026-11-05 08:07:12.873+05:30	2026-11-05 08:16:43.941+05:30
9f788ff5-da4f-4af3-91c5-2d5e998d8d93	432cfb72-8a85-4588-a1d6-c188e87646c5	a4fadc1f99c8ff0047b713523faafb82683f63c36e6d9becae7aa9cc80e45925	8c77e8fc-2308-49fd-8542-237de8053c0b	45	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 08:26:14.863+05:30	2026-11-05 08:26:14.863+05:30	2026-11-05 08:16:43.946+05:30	2026-11-05 08:26:14.932+05:30
f0695c6e-4ea7-4828-8da2-f3166c86895f	432cfb72-8a85-4588-a1d6-c188e87646c5	3fe5b54a5ee2400357846d9077b2adaf7011841000f02bfd3fd7a77165f1e605	8c77e8fc-2308-49fd-8542-237de8053c0b	46	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 08:35:45.876+05:30	2026-11-05 08:35:45.876+05:30	2026-11-05 08:26:14.938+05:30	2026-11-05 08:35:45.927+05:30
b4aa18da-a66f-4f15-a54f-9d3b593d7770	432cfb72-8a85-4588-a1d6-c188e87646c5	5cf54c66089b9c1c5c3edf608847d9bd07a3fab2323361c57817fcef1e499c1f	8c77e8fc-2308-49fd-8542-237de8053c0b	47	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 08:45:16.872+05:30	2026-11-05 08:45:16.872+05:30	2026-11-05 08:35:45.933+05:30	2026-11-05 08:45:16.889+05:30
43533b8a-41e5-497a-aa50-4d0b764a3950	432cfb72-8a85-4588-a1d6-c188e87646c5	48ed396a8882dd1cfc241743e8be31a640e086040d72163adc28d60da7d81ddc	8c77e8fc-2308-49fd-8542-237de8053c0b	48	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 08:54:47.871+05:30	2026-11-05 08:54:47.871+05:30	2026-11-05 08:45:16.89+05:30	2026-11-05 08:54:47.88+05:30
b25fbd5c-4cf2-4a43-9e31-4b3d9a8c4f3d	432cfb72-8a85-4588-a1d6-c188e87646c5	66f16d8874aa91cee8418c5512a68751eb1d2cbdbb792329c97da90b8d9733a5	8c77e8fc-2308-49fd-8542-237de8053c0b	49	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 09:04:18.875+05:30	2026-11-05 09:04:18.875+05:30	2026-11-05 08:54:47.881+05:30	2026-11-05 09:04:18.89+05:30
86312847-ab39-4197-8557-c5d4874c5e94	432cfb72-8a85-4588-a1d6-c188e87646c5	639d737816fa0bbf4a244a6647932625e04fb12a3e172bd01ddd99df77121587	8c77e8fc-2308-49fd-8542-237de8053c0b	50	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 09:13:49.89+05:30	2026-11-05 09:13:49.89+05:30	2026-11-05 09:04:18.891+05:30	2026-11-05 09:13:49.903+05:30
2650dc58-c1c4-4dcf-9a39-d6fe53270e44	432cfb72-8a85-4588-a1d6-c188e87646c5	5f55fe513d5e07e0eebe208e7b35f5e82abfe9adb8b00f3fadd511c782e977e2	8c77e8fc-2308-49fd-8542-237de8053c0b	51	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 09:23:20.9+05:30	2026-11-05 09:23:20.9+05:30	2026-11-05 09:13:49.904+05:30	2026-11-05 09:23:20.91+05:30
793eeb88-2f88-488d-a7dd-be0c91b2276a	432cfb72-8a85-4588-a1d6-c188e87646c5	731195e17f8d037a19c0f4577e417bde539d0dba86cae06877cf6fac39daad02	8c77e8fc-2308-49fd-8542-237de8053c0b	52	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 09:32:51.898+05:30	2026-11-05 09:32:51.898+05:30	2026-11-05 09:23:20.911+05:30	2026-11-05 09:32:51.909+05:30
463b81b5-f88e-4bf2-bc30-30780ecb65fa	432cfb72-8a85-4588-a1d6-c188e87646c5	9ee72a85d7e571c35f12e447652593b9a07875fa218b7733d95f37b90ed813fa	8c77e8fc-2308-49fd-8542-237de8053c0b	53	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 09:42:22.912+05:30	2026-11-05 09:42:22.912+05:30	2026-11-05 09:32:51.911+05:30	2026-11-05 09:42:22.923+05:30
e88fa189-c426-44a1-ab03-70226e8cc82f	432cfb72-8a85-4588-a1d6-c188e87646c5	3de2d2080ffa83048fc091596e2a9db7f80e192f1f40fb5dbdab11785f5022a3	8c77e8fc-2308-49fd-8542-237de8053c0b	54	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 09:51:53.929+05:30	2026-11-05 09:51:53.929+05:30	2026-11-05 09:42:22.924+05:30	2026-11-05 09:51:53.965+05:30
c3c3159a-8323-4f5b-9358-e56f42d7d3e2	432cfb72-8a85-4588-a1d6-c188e87646c5	998c8c376d4d6520c214d95ec4eb35a205424a7cb179b5345ca9446db975a7c5	8c77e8fc-2308-49fd-8542-237de8053c0b	55	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 10:01:24.917+05:30	2026-11-05 10:01:24.917+05:30	2026-11-05 09:51:53.966+05:30	2026-11-05 10:01:24.961+05:30
9c31a3dc-2db3-48ef-97fe-c5da0c87009f	432cfb72-8a85-4588-a1d6-c188e87646c5	82fe9ba25e6f4084ed0f7632a8848afb8a07870b8b048f2ced94240057a89854	8c77e8fc-2308-49fd-8542-237de8053c0b	56	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 10:04:42.647+05:30	2026-11-05 10:04:42.647+05:30	2026-11-05 10:01:24.962+05:30	2026-11-05 10:04:42.695+05:30
9030e726-8a02-45cd-8462-495c172d2367	432cfb72-8a85-4588-a1d6-c188e87646c5	4eeb1bf5da975537898a160c425667ef2b572a02941f6f7965f47aa210251f59	8c77e8fc-2308-49fd-8542-237de8053c0b	57	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 10:14:12.964+05:30	2026-11-05 10:14:12.964+05:30	2026-11-05 10:04:42.698+05:30	2026-11-05 10:14:13.011+05:30
c68bc7c0-7ddb-4174-b3bf-526c07b2a31c	432cfb72-8a85-4588-a1d6-c188e87646c5	358f3aeaba60b12b97566b22b717ab3a09657d902d422855f63893f33ea51c30	8c77e8fc-2308-49fd-8542-237de8053c0b	58	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 10:23:43.98+05:30	2026-11-05 10:23:43.98+05:30	2026-11-05 10:14:13.015+05:30	2026-11-05 10:23:44.021+05:30
b820ab2f-5e2e-480a-aca0-1a77366c1687	432cfb72-8a85-4588-a1d6-c188e87646c5	6f9b866563ec80bb18dcb19c9e4ca9f6ff362af49d442059ecf72e2d7eb1f656	8c77e8fc-2308-49fd-8542-237de8053c0b	59	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-04 07:28:42.17+05:30	2026-11-05 10:23:43.98+05:30	\N	2026-11-05 10:23:44.025+05:30	2026-11-05 10:23:44.025+05:30
5b12a61f-3a91-4604-896d-e6c6f6dd5308	432cfb72-8a85-4588-a1d6-c188e87646c5	81bbcd4ed356dc64be8a8ef2f01bef8e9999a1b03f31694e99ccede669b93929	5c228178-85bd-4178-8292-d6f14980e39c	0	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 10:55:53.442+05:30	2026-11-05 11:03:48.386+05:30	2026-11-05 11:03:48.386+05:30	2026-11-05 10:55:53.461+05:30	2026-11-05 11:03:48.458+05:30
cb52fa28-36d4-442b-9bc3-7ddeb1acb718	432cfb72-8a85-4588-a1d6-c188e87646c5	d2c64529ae2dedfee0c56fdec592ec32695b339a4beec4be190d5107dd8bd671	5c228178-85bd-4178-8292-d6f14980e39c	1	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 10:55:53.442+05:30	2026-11-05 11:03:48.386+05:30	\N	2026-11-05 11:03:48.467+05:30	2026-11-05 11:03:48.467+05:30
90f8a605-ab46-4020-923c-02c6ae53a3f7	432cfb72-8a85-4588-a1d6-c188e87646c5	0d115247e6979b2237d2daa96cc7ef4cf1343117168b484e5c5958370101f2d9	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	0	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 12:12:34.206+05:30	2026-11-05 12:12:34.206+05:30	2026-11-05 12:03:00.198+05:30	2026-11-05 12:12:34.979+05:30
2c34e907-7233-4287-b0ee-51b8decd8be4	432cfb72-8a85-4588-a1d6-c188e87646c5	b64d0abe2c49761d37a27839f072e420e7061ef497cfb4d73564f9ce28e30dff	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	1	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 12:22:14.121+05:30	2026-11-05 12:22:14.121+05:30	2026-11-05 12:12:35.098+05:30	2026-11-05 12:22:14.28+05:30
f858b694-4325-4e9e-8e93-5b0cc09081da	432cfb72-8a85-4588-a1d6-c188e87646c5	25fe1ae791f16d18fcebcecc610d6fc2bbb3f19690f531112a97334d520cfe3a	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	77	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 00:25:30.605+05:30	2026-11-06 00:25:30.605+05:30	2026-11-06 00:15:59.645+05:30	2026-11-06 00:25:30.619+05:30
e9b25726-2782-45ce-aab1-55c54de4a6e0	432cfb72-8a85-4588-a1d6-c188e87646c5	efe58ec26c80ee5298e0e36d4d59bd02169f2baa0901ef06691f670e837cba8c	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	5	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 13:00:18.074+05:30	2026-11-05 13:00:18.074+05:30	2026-11-05 12:50:47.117+05:30	2026-11-05 13:00:18.106+05:30
b81c1a07-5aab-47b6-9248-bd62891212c8	432cfb72-8a85-4588-a1d6-c188e87646c5	7f435da14e0c847e1e0f3e09da3f0d95fc2d8d550976bd158e8b1b8a7f54d356	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	6	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 13:09:49.082+05:30	2026-11-05 13:09:49.082+05:30	2026-11-05 13:00:18.107+05:30	2026-11-05 13:09:49.126+05:30
37cce428-a9d0-4145-96d6-38cfbac628d9	432cfb72-8a85-4588-a1d6-c188e87646c5	c9b58fc9ca47d54877af01b76a911549a2e53e269371ed4d4769b9125901ce3c	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	7	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 13:19:20.097+05:30	2026-11-05 13:19:20.097+05:30	2026-11-05 13:09:49.127+05:30	2026-11-05 13:19:20.131+05:30
459bcf03-5f80-460e-8714-64bf23b9776d	432cfb72-8a85-4588-a1d6-c188e87646c5	3994147681b35a785281e40588943fd965901de23802388658ed2c71c39d6c40	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	8	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 13:28:51.105+05:30	2026-11-05 13:28:51.105+05:30	2026-11-05 13:19:20.132+05:30	2026-11-05 13:28:51.115+05:30
28c3cab6-bbeb-45d9-8d98-0f84e916aa82	432cfb72-8a85-4588-a1d6-c188e87646c5	3882ae768f763757bbdd0b8e5fe28f49415e962116874ed3c533327a1d7bca2d	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	9	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 13:38:22.113+05:30	2026-11-05 13:38:22.113+05:30	2026-11-05 13:28:51.116+05:30	2026-11-05 13:38:22.123+05:30
2f26945e-c77e-42ce-97fe-ef0861015753	432cfb72-8a85-4588-a1d6-c188e87646c5	b0c5244f1a57d7afc7c8c5cef627322f851e48503567070e2506e3f432567498	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	10	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 13:47:53.118+05:30	2026-11-05 13:47:53.118+05:30	2026-11-05 13:38:22.124+05:30	2026-11-05 13:47:53.129+05:30
6371c33d-ff0c-4a83-a166-8dc8fe302898	432cfb72-8a85-4588-a1d6-c188e87646c5	adb6d13e289ee20f60cfd57d8859d2af3b03a09ba98935a6ea80565513197f78	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	11	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 13:57:24.107+05:30	2026-11-05 13:57:24.107+05:30	2026-11-05 13:47:53.13+05:30	2026-11-05 13:57:24.117+05:30
50153a60-d5f5-487f-90cc-77e660d68acc	432cfb72-8a85-4588-a1d6-c188e87646c5	0379acb2a4b2a9ecec552ae2743f26d253f68785e247ebfed67ce4f3513ab538	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	12	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 14:06:55.131+05:30	2026-11-05 14:06:55.131+05:30	2026-11-05 13:57:24.118+05:30	2026-11-05 14:06:55.141+05:30
4d74ec70-392a-4b89-bfaa-91969da67497	432cfb72-8a85-4588-a1d6-c188e87646c5	0cdc5b79e6806a788c849f95fbb52618735970039f57d07df5fbf30ff7091409	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	13	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 14:16:26.137+05:30	2026-11-05 14:16:26.137+05:30	2026-11-05 14:06:55.142+05:30	2026-11-05 14:16:26.149+05:30
ce471e67-8940-4401-8b79-c28429657d0c	432cfb72-8a85-4588-a1d6-c188e87646c5	327bb1b69aecc981daee9557f1d80066bb059e05ac6adbdab76c1ce411f2aa1f	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	14	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 14:25:57.151+05:30	2026-11-05 14:25:57.151+05:30	2026-11-05 14:16:26.15+05:30	2026-11-05 14:25:57.161+05:30
60371d29-944d-4014-8591-a98281bfa1f1	432cfb72-8a85-4588-a1d6-c188e87646c5	53174f1b3da27505fca6ca60d3dc778eb071eb4d2b17fde97aff1c971b826962	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	15	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 14:35:28.142+05:30	2026-11-05 14:35:28.142+05:30	2026-11-05 14:25:57.162+05:30	2026-11-05 14:35:28.155+05:30
7e2ab585-ca2f-4e25-baaf-6d3cc91b14e7	432cfb72-8a85-4588-a1d6-c188e87646c5	bf2da714a01288d147a0df73ce32059f6710e3669ec16f73c8436184c5e02b4c	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	16	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 14:44:59.152+05:30	2026-11-05 14:44:59.152+05:30	2026-11-05 14:35:28.156+05:30	2026-11-05 14:44:59.161+05:30
6f25c54e-f062-4a5c-86c3-3f546a818c75	432cfb72-8a85-4588-a1d6-c188e87646c5	3d4abf29cc1742478d16555be7ecf1856e4025183746b3b9ba84b6d9e73543a6	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	17	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 14:54:30.156+05:30	2026-11-05 14:54:30.156+05:30	2026-11-05 14:44:59.162+05:30	2026-11-05 14:54:30.178+05:30
c0f5d21d-a3c8-4442-8919-e30483905b76	432cfb72-8a85-4588-a1d6-c188e87646c5	ae94b685f03eb6b899a02057b7dda7b2f621a2b9359c91983619395ce8b62572	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	18	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 15:04:01.182+05:30	2026-11-05 15:04:01.182+05:30	2026-11-05 14:54:30.18+05:30	2026-11-05 15:04:01.191+05:30
4b0944fb-4dea-41d8-9552-ee7b2302c3ff	432cfb72-8a85-4588-a1d6-c188e87646c5	4123b669b8b6f5e8a4b4c59f10ab2fd95730bcab349005035ace75d0ab86fd0e	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	19	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 15:13:32.177+05:30	2026-11-05 15:13:32.177+05:30	2026-11-05 15:04:01.192+05:30	2026-11-05 15:13:32.188+05:30
f1387804-df4e-42a2-b632-72ca7bdffe10	432cfb72-8a85-4588-a1d6-c188e87646c5	a6ec417ee65d9f7b67acc17176022cd52d7e94a2c5025ee73829d9e7b6574280	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	20	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 15:23:03.179+05:30	2026-11-05 15:23:03.179+05:30	2026-11-05 15:13:32.189+05:30	2026-11-05 15:23:03.191+05:30
8a0e76f4-10e9-4a07-bc62-e04536571104	432cfb72-8a85-4588-a1d6-c188e87646c5	1ced5d5c1c5d46aadcce31843f919e617a338faf27d249a15b3b9dbf92a62bab	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	21	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 15:32:34.192+05:30	2026-11-05 15:32:34.192+05:30	2026-11-05 15:23:03.191+05:30	2026-11-05 15:32:34.208+05:30
94bc3391-7d30-4470-8440-704dddd00628	432cfb72-8a85-4588-a1d6-c188e87646c5	20d253d39921bfe2da143dc2caa660fb9a7f153501a4fda14e96bed5b569820b	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	22	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 15:42:05.203+05:30	2026-11-05 15:42:05.203+05:30	2026-11-05 15:32:34.209+05:30	2026-11-05 15:42:05.215+05:30
0947ca05-194f-4395-8547-1f632554c880	432cfb72-8a85-4588-a1d6-c188e87646c5	2bdc739c4322e7a2f78b727939eacf0c0c77f74961641c5ea4bc444289569178	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	23	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 15:51:36.205+05:30	2026-11-05 15:51:36.205+05:30	2026-11-05 15:42:05.217+05:30	2026-11-05 15:51:36.238+05:30
a9175d78-acea-42fa-b22e-812c4e27785a	432cfb72-8a85-4588-a1d6-c188e87646c5	4345c3f0ed9b2c3d20243907cf6ed241105f3b95ffda7b4370015c1981ac362e	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	24	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 16:01:07.218+05:30	2026-11-05 16:01:07.218+05:30	2026-11-05 15:51:36.239+05:30	2026-11-05 16:01:07.263+05:30
1d1ffdac-0a40-439d-9128-f6c201d62225	432cfb72-8a85-4588-a1d6-c188e87646c5	aaab613e33f419b5f5c2828b50fa24b1940b001388fa8a2a1dfb04104131d2c4	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	25	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 16:10:38.213+05:30	2026-11-05 16:10:38.213+05:30	2026-11-05 16:01:07.264+05:30	2026-11-05 16:10:38.244+05:30
25ba808a-2a8b-4c57-88a3-23c2f2c1344f	432cfb72-8a85-4588-a1d6-c188e87646c5	997e15a1c68a90053495290fae24e063f982f9364cfbc0d6eef43c779fe37cbf	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	26	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 16:20:09.229+05:30	2026-11-05 16:20:09.229+05:30	2026-11-05 16:10:38.245+05:30	2026-11-05 16:20:09.267+05:30
18d0249b-00d5-4afb-b8c8-384610dc8ef3	432cfb72-8a85-4588-a1d6-c188e87646c5	e5cdcd1fb14d70f7ac622b441b26c2c7bfb74caa919e1ae3c1fd956834a10961	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	27	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 16:29:40.238+05:30	2026-11-05 16:29:40.238+05:30	2026-11-05 16:20:09.268+05:30	2026-11-05 16:29:40.278+05:30
53231714-1b0c-4292-9b14-3427a1ea4341	432cfb72-8a85-4588-a1d6-c188e87646c5	74fcbcda8d3db16b1c71adeb365f6b2b8e44030e318313a5920ed21f257528ef	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	28	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 16:39:11.247+05:30	2026-11-05 16:39:11.247+05:30	2026-11-05 16:29:40.279+05:30	2026-11-05 16:39:11.286+05:30
75a64b03-dbab-4483-a0cc-3270b0a4287e	432cfb72-8a85-4588-a1d6-c188e87646c5	78e6368fb13d602eed81d3415bf27e91e1a26e6818122e9947f6a6688eaf4084	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	80	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 00:54:03.648+05:30	2026-11-06 00:54:03.648+05:30	2026-11-06 00:44:32.66+05:30	2026-11-06 00:54:03.668+05:30
d910f8af-dccb-4bca-bf3c-f1103326eddb	432cfb72-8a85-4588-a1d6-c188e87646c5	ff719aa27d186763f9a472480efa7d723a29ff91173df74ebd7d41195e3ff330	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	29	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 16:48:42.244+05:30	2026-11-05 16:48:42.244+05:30	2026-11-05 16:39:11.287+05:30	2026-11-05 16:48:42.282+05:30
02023e3e-b95d-4102-8661-dc86b9ba6920	432cfb72-8a85-4588-a1d6-c188e87646c5	a4488147fa5ff345ee647fdfd634d163fa80c53edba934cc7f39ba0b23a7b001	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	30	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 16:58:13.251+05:30	2026-11-05 16:58:13.251+05:30	2026-11-05 16:48:42.283+05:30	2026-11-05 16:58:13.262+05:30
49731403-8410-45d4-98f4-c8e185ed651a	432cfb72-8a85-4588-a1d6-c188e87646c5	43bdf745dbeb392ea9b413247dc145b4d2d2ce942f0f9fcd03c3c0a295ea76a0	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	31	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 17:07:44.251+05:30	2026-11-05 17:07:44.251+05:30	2026-11-05 16:58:13.263+05:30	2026-11-05 17:07:44.262+05:30
04cdf8db-c2c4-4a20-89f4-64033198ee35	432cfb72-8a85-4588-a1d6-c188e87646c5	7b6c461035f706610055c0d3ff4c74ab278a30ebd19de5b669dc9d773a56c097	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	32	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 17:17:15.277+05:30	2026-11-05 17:17:15.277+05:30	2026-11-05 17:07:44.262+05:30	2026-11-05 17:17:15.286+05:30
3d387a3e-6f1c-4ae0-872d-6ceb82895890	432cfb72-8a85-4588-a1d6-c188e87646c5	9ecdad80a5500dfa0bf6e52f91115099e151d0aaa44822003913522052584ac5	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	33	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 17:26:46.279+05:30	2026-11-05 17:26:46.279+05:30	2026-11-05 17:17:15.287+05:30	2026-11-05 17:26:46.292+05:30
63da753b-9cfd-438a-9c17-061866ba38cd	432cfb72-8a85-4588-a1d6-c188e87646c5	f659989802651fee2d6c2a1a49847b9586809f983fdc475548f4d601db6ad8c5	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	34	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 17:36:17.284+05:30	2026-11-05 17:36:17.284+05:30	2026-11-05 17:26:46.293+05:30	2026-11-05 17:36:17.291+05:30
284d9ae3-f527-4d93-a778-cfd5f86acdea	432cfb72-8a85-4588-a1d6-c188e87646c5	30c9f33d4b01d03a889677557c167961b5797d536cbc9ed17478c64303f84824	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	35	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 17:45:48.294+05:30	2026-11-05 17:45:48.294+05:30	2026-11-05 17:36:17.292+05:30	2026-11-05 17:45:48.309+05:30
3c2bc4e7-5b77-4aba-a0f4-0626872d380a	432cfb72-8a85-4588-a1d6-c188e87646c5	1e0e7697072cf218635ff487140d83ae55776f3d918bb4fa4e7a58125a470c93	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	36	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 17:55:19.32+05:30	2026-11-05 17:55:19.32+05:30	2026-11-05 17:45:48.31+05:30	2026-11-05 17:55:19.33+05:30
589b56e4-c0b1-451d-99a3-464f9540093f	432cfb72-8a85-4588-a1d6-c188e87646c5	8f3c283f2d360a1c1119fd54081c4ba719904bfc613490ff9d7cba4bf43ff73d	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	37	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 18:04:50.314+05:30	2026-11-05 18:04:50.314+05:30	2026-11-05 17:55:19.331+05:30	2026-11-05 18:04:50.328+05:30
6e555177-1d9a-443e-bead-fa22aca710b0	432cfb72-8a85-4588-a1d6-c188e87646c5	a7fe738dcbcfe7539c70bd80328a98b9bc95362d8fe4c649abd9d2ff83109e83	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	38	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 18:14:21.323+05:30	2026-11-05 18:14:21.323+05:30	2026-11-05 18:04:50.329+05:30	2026-11-05 18:14:21.333+05:30
f2ac559c-66ee-445c-96f3-1644289cae31	432cfb72-8a85-4588-a1d6-c188e87646c5	6b5b7d1bb17d9b7bed1ba48836b424bd53b1fece3818d0b7af416b584d6008b4	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	39	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 18:23:52.311+05:30	2026-11-05 18:23:52.311+05:30	2026-11-05 18:14:21.334+05:30	2026-11-05 18:23:52.322+05:30
bc0cc3f8-15ec-4f76-b50d-09d36a011cad	432cfb72-8a85-4588-a1d6-c188e87646c5	c4d0ff187ecbe75d0d958c2dc0a6a4894315741446dc6c892e706a3c101e5d13	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	40	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 18:33:23.324+05:30	2026-11-05 18:33:23.324+05:30	2026-11-05 18:23:52.323+05:30	2026-11-05 18:33:23.337+05:30
dc0327f3-4fae-49ba-83c9-873e15bf5344	432cfb72-8a85-4588-a1d6-c188e87646c5	4db5498a710f4476382e432ebdcbbc4d100db6449a0fa9eb8aa795ba9d9c91b1	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	41	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 18:42:54.331+05:30	2026-11-05 18:42:54.331+05:30	2026-11-05 18:33:23.338+05:30	2026-11-05 18:42:54.344+05:30
96a643a4-b956-48b0-9518-64b9c677e2bd	432cfb72-8a85-4588-a1d6-c188e87646c5	520fdeb126ded2607c6fb7989601e5cd38f4e0034c78ec1402acf39a42a2bf08	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	42	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 18:52:25.342+05:30	2026-11-05 18:52:25.342+05:30	2026-11-05 18:42:54.345+05:30	2026-11-05 18:52:25.357+05:30
bc18d4fa-532a-4ab7-92f5-191405539710	432cfb72-8a85-4588-a1d6-c188e87646c5	f6d38d12da799b4ccaa64113dd7128fcbfa2de0e1c973bfbed0d037b383fcdfe	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	43	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 19:01:56.344+05:30	2026-11-05 19:01:56.344+05:30	2026-11-05 18:52:25.359+05:30	2026-11-05 19:01:56.383+05:30
fa430229-ab56-4e28-9f43-b3f13df42663	432cfb72-8a85-4588-a1d6-c188e87646c5	10007e4ae2704288a49ea570fbeefb76125fec0552f10dc09b85a225f427a7b4	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	44	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 19:11:27.345+05:30	2026-11-05 19:11:27.345+05:30	2026-11-05 19:01:56.384+05:30	2026-11-05 19:11:27.38+05:30
27efb2c6-c514-4b8e-b4d2-5cbf509343fa	432cfb72-8a85-4588-a1d6-c188e87646c5	ae02902c8412fb417b63e60cd80f3fcea979b7d002352a233d07d7b6172d51bf	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	45	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 19:20:58.364+05:30	2026-11-05 19:20:58.364+05:30	2026-11-05 19:11:27.381+05:30	2026-11-05 19:20:58.407+05:30
98c75eb6-d9c0-4c89-a810-abdddeb46fd2	432cfb72-8a85-4588-a1d6-c188e87646c5	8e54bfbe0c36539db3555bce0d08a4ed9cdd88a73019491c6e961129e8ea4884	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	46	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 19:30:29.361+05:30	2026-11-05 19:30:29.361+05:30	2026-11-05 19:20:58.408+05:30	2026-11-05 19:30:29.398+05:30
a3817dae-6ca6-48ca-ac4c-455a6ad8c244	432cfb72-8a85-4588-a1d6-c188e87646c5	98cef7198fb384d14543588989a611d362b55ae665edbe7d5332ee690bcf10dd	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	47	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 19:40:00.378+05:30	2026-11-05 19:40:00.378+05:30	2026-11-05 19:30:29.399+05:30	2026-11-05 19:40:00.407+05:30
51014f31-6390-4f77-a27c-033ef1a0bff7	432cfb72-8a85-4588-a1d6-c188e87646c5	7220002cd3e4a93e9658e1714f9c632be7650a806ce86379416c8ed1790c038a	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	48	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 19:49:31.404+05:30	2026-11-05 19:49:31.404+05:30	2026-11-05 19:40:00.408+05:30	2026-11-05 19:49:31.446+05:30
fcefcc81-6518-42d5-bf55-2539ebe19990	432cfb72-8a85-4588-a1d6-c188e87646c5	285320deac9fceb1195538356b5a539337dab202a8ebd155cb839d8fcf087d45	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	49	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 19:59:02.396+05:30	2026-11-05 19:59:02.396+05:30	2026-11-05 19:49:31.447+05:30	2026-11-05 19:59:02.548+05:30
2268ec2b-5431-47f5-99dc-7041a4fc2619	432cfb72-8a85-4588-a1d6-c188e87646c5	2a6891f2f3937dce09dd61b846153dc231e67c13bc498e144a6b545f99e82825	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	50	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 20:08:33.428+05:30	2026-11-05 20:08:33.428+05:30	2026-11-05 19:59:02.549+05:30	2026-11-05 20:08:33.466+05:30
c3ada21d-d95e-420c-bdc9-0474ff50884c	432cfb72-8a85-4588-a1d6-c188e87646c5	4ed3e6edc8b25a4cd7678eec9ed672a719a41e93e08c45937f739fda6e7b897b	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	78	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 00:35:01.637+05:30	2026-11-06 00:35:01.637+05:30	2026-11-06 00:25:30.626+05:30	2026-11-06 00:35:01.646+05:30
6fd66716-2be8-417f-941a-97efa56f30d1	432cfb72-8a85-4588-a1d6-c188e87646c5	d3a3fe14ed526cdd67f6ab9e4acddafb0d473bfb96c74936856cd89245b38a55	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	51	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 20:18:04.412+05:30	2026-11-05 20:18:04.412+05:30	2026-11-05 20:08:33.467+05:30	2026-11-05 20:18:04.428+05:30
bf02f06a-3ad6-4301-a7b4-f18fe528a211	432cfb72-8a85-4588-a1d6-c188e87646c5	094b994c83fb7aadad22c3d6bc7d882b855052462e6d6d527e6952c1a9753f4a	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	52	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 20:27:35.434+05:30	2026-11-05 20:27:35.434+05:30	2026-11-05 20:18:04.429+05:30	2026-11-05 20:27:35.443+05:30
bc1ff2c7-b466-406a-ab03-370d2fb21762	432cfb72-8a85-4588-a1d6-c188e87646c5	a113016c07ec00d5d1d7daf35587300464443fa07962b9bd17e6787c0313e454	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	53	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 20:37:06.43+05:30	2026-11-05 20:37:06.43+05:30	2026-11-05 20:27:35.443+05:30	2026-11-05 20:37:06.451+05:30
9f8261a0-3121-403d-b3a9-da346253f2ce	432cfb72-8a85-4588-a1d6-c188e87646c5	548e4816cb73f3940ed4d1c555bbe99426988acd276b08de079611a58c2fc203	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	54	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 20:46:37.445+05:30	2026-11-05 20:46:37.445+05:30	2026-11-05 20:37:06.453+05:30	2026-11-05 20:46:37.456+05:30
87f0fa3e-e234-437b-88d5-3ff412e6e22e	432cfb72-8a85-4588-a1d6-c188e87646c5	e3e5bf2fb6f6c457ba73c1fc3da583a8e18ed2606daf05830d25b5195be09034	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	55	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 20:56:08.447+05:30	2026-11-05 20:56:08.447+05:30	2026-11-05 20:46:37.457+05:30	2026-11-05 20:56:08.464+05:30
b57dcb4b-6b81-4ebd-82a0-22f3e1ab610e	432cfb72-8a85-4588-a1d6-c188e87646c5	91ade61e6f091380b09e238808072b705fb9750f960e108415cbe786fb4b54b3	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	56	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 21:05:39.451+05:30	2026-11-05 21:05:39.451+05:30	2026-11-05 20:56:08.465+05:30	2026-11-05 21:05:39.467+05:30
8aa0f8f7-9349-4f06-9871-43a81491bc4d	432cfb72-8a85-4588-a1d6-c188e87646c5	387ef50ba1ab57b599a192b395f2c6280795b92d32d6dfdfe130e2066292e507	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	57	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 21:15:10.468+05:30	2026-11-05 21:15:10.468+05:30	2026-11-05 21:05:39.468+05:30	2026-11-05 21:15:10.489+05:30
3eaa77fc-3380-4afd-b136-5181bcd8ab9a	432cfb72-8a85-4588-a1d6-c188e87646c5	705697735e33a35df9a40d449c682c25ebce108462ebe65425a4785626e185aa	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	58	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 21:24:41.483+05:30	2026-11-05 21:24:41.483+05:30	2026-11-05 21:15:10.49+05:30	2026-11-05 21:24:41.491+05:30
b9c61a28-8a2f-428e-a5a7-37923bc80c99	432cfb72-8a85-4588-a1d6-c188e87646c5	7dab27a2b5954ee0666e89425c89c4a4d69ec384499053190a6bd14e15e37818	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	59	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 21:34:12.476+05:30	2026-11-05 21:34:12.476+05:30	2026-11-05 21:24:41.492+05:30	2026-11-05 21:34:12.501+05:30
12daa762-fc54-4d9e-b1d6-0e2df4526688	432cfb72-8a85-4588-a1d6-c188e87646c5	3ced3999cd80ff5445bb43d0381d894330f9f64ea5157f917883ef7f703b3275	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	60	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 21:43:43.481+05:30	2026-11-05 21:43:43.481+05:30	2026-11-05 21:34:12.509+05:30	2026-11-05 21:43:43.491+05:30
05582802-6583-4248-a0cb-c6806207197b	432cfb72-8a85-4588-a1d6-c188e87646c5	f8ac72e777eb27564438d4993221cc0833784ccd9a67ea4bee18109be60800c9	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	61	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 21:53:14.493+05:30	2026-11-05 21:53:14.493+05:30	2026-11-05 21:43:43.493+05:30	2026-11-05 21:53:14.501+05:30
1a8fb0f2-bbff-4707-b25f-4077ec3d5fe6	432cfb72-8a85-4588-a1d6-c188e87646c5	eaff7da44f039afe6edb2f2527d99adfb31a84d4147cdb40e614e019d88ab7f8	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	62	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 22:02:45.506+05:30	2026-11-05 22:02:45.506+05:30	2026-11-05 21:53:14.502+05:30	2026-11-05 22:02:45.523+05:30
67efd63a-faa3-4b3c-9bcc-6d1e21f915a7	432cfb72-8a85-4588-a1d6-c188e87646c5	ea16574c0acd6bde3090364ad5e9a4adfb3d5d90735281c0dd75dd63b23ee23d	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	63	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 22:12:16.523+05:30	2026-11-05 22:12:16.523+05:30	2026-11-05 22:02:45.525+05:30	2026-11-05 22:12:16.532+05:30
86913e8b-172f-40e3-b66b-78fa91c2a22d	432cfb72-8a85-4588-a1d6-c188e87646c5	1134df33bfbf6e80afad87881f52b832e22e87cd12ef0ce6c30683ce7bebd4ff	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	64	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 22:21:47.512+05:30	2026-11-05 22:21:47.512+05:30	2026-11-05 22:12:16.533+05:30	2026-11-05 22:21:47.653+05:30
b53ca3f5-8cd6-4694-b004-1b13fded0714	432cfb72-8a85-4588-a1d6-c188e87646c5	3c63476f671f9e9281b37378a965c670a82cd8265cd6f9ea7bced4902d7bb895	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	65	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 22:31:18.518+05:30	2026-11-05 22:31:18.518+05:30	2026-11-05 22:21:47.654+05:30	2026-11-05 22:31:18.559+05:30
31af12c2-f85c-4c0f-9ccd-1481e1b6009e	432cfb72-8a85-4588-a1d6-c188e87646c5	807f09800b5e19f17a67e06f6dec1fcb6745af36af12795862329d88b1e384f6	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	66	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 22:40:49.524+05:30	2026-11-05 22:40:49.524+05:30	2026-11-05 22:31:18.56+05:30	2026-11-05 22:40:49.563+05:30
f6bf0370-a4f7-4e2a-a319-4f23680f114b	432cfb72-8a85-4588-a1d6-c188e87646c5	617f5ad53b865aa0bdcdec7c6f82ba30e44c2dd9375f8a8c83815d8a7989d3da	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	67	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 22:50:20.54+05:30	2026-11-05 22:50:20.54+05:30	2026-11-05 22:40:49.564+05:30	2026-11-05 22:50:20.581+05:30
3d109587-8829-46ac-b86d-9c3da87bd998	432cfb72-8a85-4588-a1d6-c188e87646c5	282388d4bddfe851d42c33f7902a6b64d44954a9ad7e3a4b5aa0120063b1db2d	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	68	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 22:59:51.54+05:30	2026-11-05 22:59:51.54+05:30	2026-11-05 22:50:20.582+05:30	2026-11-05 22:59:51.58+05:30
15130967-30d0-41c0-8e28-be19d94fcf07	432cfb72-8a85-4588-a1d6-c188e87646c5	81274ee8fbc068e034b4019a44dea701e5132b8a19143d2704010f410590034c	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	69	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 23:09:22.55+05:30	2026-11-05 23:09:22.55+05:30	2026-11-05 22:59:51.581+05:30	2026-11-05 23:09:22.703+05:30
3e16ac05-d683-4c39-a046-a90c8113f39e	432cfb72-8a85-4588-a1d6-c188e87646c5	38779081ec9746dd0885a7a67a2f5386a63e9805fc6c61c75f05aba67cd1f327	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	70	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 23:18:53.573+05:30	2026-11-05 23:18:53.573+05:30	2026-11-05 23:09:22.704+05:30	2026-11-05 23:18:53.609+05:30
0e3f4876-c56a-4bcd-8fe8-9c258e66f0ea	432cfb72-8a85-4588-a1d6-c188e87646c5	bffe657aa19730653d36ab2718d12d5c8858ec41808140e2027ad465e653d0a1	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	71	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 23:28:24.591+05:30	2026-11-05 23:28:24.591+05:30	2026-11-05 23:18:53.61+05:30	2026-11-05 23:28:24.738+05:30
e20796eb-bd5c-41bc-89e1-19109a2854e8	432cfb72-8a85-4588-a1d6-c188e87646c5	e3270e63969e9a15bbac677e7925119d29e813020f4daa3730a36f4ce3e91a92	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	72	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 23:37:55.585+05:30	2026-11-05 23:37:55.585+05:30	2026-11-05 23:28:24.74+05:30	2026-11-05 23:37:55.599+05:30
822e19f5-4b87-4f16-b295-0195cf11ee84	432cfb72-8a85-4588-a1d6-c188e87646c5	726a1a0f3e1085afa72de81224207c5034cb7f14e39876d7413d7938aad3873f	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	73	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 23:47:26.584+05:30	2026-11-05 23:47:26.584+05:30	2026-11-05 23:37:55.601+05:30	2026-11-05 23:47:26.598+05:30
83bfdf0f-6e90-4e63-9a35-4e8033406f26	432cfb72-8a85-4588-a1d6-c188e87646c5	d06bfd6c15346e7a82cb426073c1c55639709ccc6b0e867569116013a60b9a61	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	76	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 00:15:59.617+05:30	2026-11-06 00:15:59.617+05:30	2026-11-06 00:06:28.601+05:30	2026-11-06 00:15:59.644+05:30
379b9a50-938c-439f-ab4b-53c072779252	432cfb72-8a85-4588-a1d6-c188e87646c5	4623b222605b5397297fd2846cff5e3163957d3d212969b1a1b622e3a95c7117	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	74	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-05 23:56:57.6+05:30	2026-11-05 23:56:57.6+05:30	2026-11-05 23:47:26.599+05:30	2026-11-05 23:56:57.612+05:30
66470f9a-c3de-4d67-b722-1325d75d338e	432cfb72-8a85-4588-a1d6-c188e87646c5	11e21612f18afee2159acbcba10e595737763dd2765cca2f89120da81683b27a	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	75	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 00:06:28.588+05:30	2026-11-06 00:06:28.588+05:30	2026-11-05 23:56:57.613+05:30	2026-11-06 00:06:28.6+05:30
a27339dd-7978-4175-ad9c-6a5d38d92f9c	432cfb72-8a85-4588-a1d6-c188e87646c5	1f93ad7062063121ea1ce8096f08dfaa42c02818e227c1a3ee29709bdfa699be	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	79	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 00:44:32.63+05:30	2026-11-06 00:44:32.63+05:30	2026-11-06 00:35:01.658+05:30	2026-11-06 00:44:32.652+05:30
914628a0-0908-4f6a-a0f4-d198595fae93	432cfb72-8a85-4588-a1d6-c188e87646c5	d50e03f78d29446b438470b0b74a65705a198abc14f07ea5bc67c2f8c253d6f0	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	81	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 01:03:34.649+05:30	2026-11-06 01:03:34.649+05:30	2026-11-06 00:54:03.67+05:30	2026-11-06 01:03:34.659+05:30
ccc62cfe-3eee-45da-ac4a-b1ef9ee295aa	432cfb72-8a85-4588-a1d6-c188e87646c5	df863a86a724652c3a3cbbd2dd36df60e6a3e9baea5fb71cb309cf30f4bea38c	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	82	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 01:13:05.645+05:30	2026-11-06 01:13:05.645+05:30	2026-11-06 01:03:34.66+05:30	2026-11-06 01:13:05.654+05:30
daf35838-67b9-4756-b231-a138cc22a7ce	432cfb72-8a85-4588-a1d6-c188e87646c5	7d8854205066390988226ec7013c465035baabcabc70d227a0d3469f17c9160d	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	83	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 01:22:36.658+05:30	2026-11-06 01:22:36.658+05:30	2026-11-06 01:13:05.655+05:30	2026-11-06 01:22:36.672+05:30
35ade9d7-21e8-44d4-b1ea-cbcab0d30869	432cfb72-8a85-4588-a1d6-c188e87646c5	91a58a653cec71442a2f74d34c6e9af6be0f6d88379f0d905f72606cbbc09dd4	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	84	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 01:32:07.67+05:30	2026-11-06 01:32:07.67+05:30	2026-11-06 01:22:36.673+05:30	2026-11-06 01:32:07.681+05:30
26f63a73-2be1-4b8e-afd5-0294fcf307a1	432cfb72-8a85-4588-a1d6-c188e87646c5	beacabe13b0f8827bf023755d529030ba6e964692ebbd1e747392332ed568d88	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	85	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 01:41:38.668+05:30	2026-11-06 01:41:38.668+05:30	2026-11-06 01:32:07.682+05:30	2026-11-06 01:41:38.698+05:30
844d323c-1f8c-4b95-a70c-643f333affad	432cfb72-8a85-4588-a1d6-c188e87646c5	10927f4b5d98c796f8f375d73fff32466058e66fd411bf3e495ed6be66980b64	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	86	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 05:56:35.11+05:30	2026-11-06 05:56:35.11+05:30	2026-11-06 01:41:38.699+05:30	2026-11-06 05:56:35.215+05:30
b2208f45-59d9-4297-a173-950e4864766b	432cfb72-8a85-4588-a1d6-c188e87646c5	adf2372b4f313bc42c6803a0d47810d565885e300e7c2b52802758bea8958865	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	87	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 06:06:05.272+05:30	2026-11-06 06:06:05.272+05:30	2026-11-06 05:56:35.231+05:30	2026-11-06 06:06:05.288+05:30
49124519-6098-4b3e-8e8f-8afbf737bdfd	432cfb72-8a85-4588-a1d6-c188e87646c5	ff4ea9219087c7fc95f2a8fc76a0ca776ee09ea0374df3f756a8178c3a4850b3	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	88	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 06:15:35.341+05:30	2026-11-06 06:15:35.341+05:30	2026-11-06 06:06:05.289+05:30	2026-11-06 06:15:35.35+05:30
2743602f-0491-4706-a10d-7ac44f9f3cae	432cfb72-8a85-4588-a1d6-c188e87646c5	de34ba2a0ff04b7f0f245dc67c254311ae04bf7f737d43151ce0f904f0f492f0	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	89	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 06:25:06.376+05:30	2026-11-06 06:25:06.376+05:30	2026-11-06 06:15:35.352+05:30	2026-11-06 06:25:06.457+05:30
adbbf49a-60f3-4188-ae9e-3033560ef9eb	432cfb72-8a85-4588-a1d6-c188e87646c5	2186ee73dc610bfeb7cbcff87abe67ed551059ee0d2f9ccd43219f41151f1d2d	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	90	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 06:34:37.341+05:30	2026-11-06 06:34:37.341+05:30	2026-11-06 06:25:06.464+05:30	2026-11-06 06:34:37.375+05:30
198f700a-3ab9-4dce-917b-93fd99e1cb26	432cfb72-8a85-4588-a1d6-c188e87646c5	c635aa8625b31e6c7f71f06c8fe42cf68329cd1f2dc58a0baa7d590a7a1fafe9	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	91	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 06:44:08.339+05:30	2026-11-06 06:44:08.339+05:30	2026-11-06 06:34:37.376+05:30	2026-11-06 06:44:08.376+05:30
cc60d665-6078-4b42-b22b-bcb2936a3e28	432cfb72-8a85-4588-a1d6-c188e87646c5	fc30a2cdf8f29972a26e38ffa63028e03829f4faee223df0a8208b5db898e2e0	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	92	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 06:53:39.359+05:30	2026-11-06 06:53:39.359+05:30	2026-11-06 06:44:08.377+05:30	2026-11-06 06:53:39.404+05:30
fc8581d7-b273-4766-a8c4-0b110824e720	432cfb72-8a85-4588-a1d6-c188e87646c5	af37cf2b7587446f31e289e8be38358332e8345f7a45faee7edf268df645d16f	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	93	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 07:03:10.343+05:30	2026-11-06 07:03:10.343+05:30	2026-11-06 06:53:39.409+05:30	2026-11-06 07:03:10.353+05:30
f45aa0bf-83bf-4b33-a71f-76f45e7e3062	432cfb72-8a85-4588-a1d6-c188e87646c5	8bce4ac572bf62b2846fbcbab756952015b2985bf748fc3daab0d58ab0f04ced	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	94	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 07:12:41.342+05:30	2026-11-06 07:12:41.342+05:30	2026-11-06 07:03:10.355+05:30	2026-11-06 07:12:41.35+05:30
114be846-d96b-4cba-92a1-110faaf866df	432cfb72-8a85-4588-a1d6-c188e87646c5	2b0cee475565607281a5eb84462b3cee0f897f451d5a9b25a82fce7e8d02f016	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	95	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 07:22:12.362+05:30	2026-11-06 07:22:12.362+05:30	2026-11-06 07:12:41.352+05:30	2026-11-06 07:22:12.403+05:30
d7e7dceb-1e73-429d-ad19-d9cd29c1e58b	432cfb72-8a85-4588-a1d6-c188e87646c5	53d492c3d715daa629e751627c5928af6f81e0e54fceb327a8094f4150057cbb	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	96	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 07:31:43.341+05:30	2026-11-06 07:31:43.341+05:30	2026-11-06 07:22:12.408+05:30	2026-11-06 07:31:43.35+05:30
a325dd54-83bd-4316-9d57-80f88135d1af	432cfb72-8a85-4588-a1d6-c188e87646c5	9f74668347ddf5721455770aa15c497fc227c35da83a851a7a0ddfb5c8a29f25	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	97	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 07:41:14.343+05:30	2026-11-06 07:41:14.343+05:30	2026-11-06 07:31:43.351+05:30	2026-11-06 07:41:14.354+05:30
c9d4a8b8-4168-4adb-b367-3633982d8bd6	432cfb72-8a85-4588-a1d6-c188e87646c5	543ce3db55946d46efc2677205bbeac5520fd15ee22ca968fb609f9d91f89272	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	98	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 07:50:45.359+05:30	2026-11-06 07:50:45.359+05:30	2026-11-06 07:41:14.355+05:30	2026-11-06 07:50:45.368+05:30
152448d5-2a41-458c-96c7-1ccfa08f6c3f	432cfb72-8a85-4588-a1d6-c188e87646c5	17d01cd8b97c8bc316e0f212cacbdecf19985929f19af6e0a6165c95008283e7	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	99	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 08:00:16.34+05:30	2026-11-06 08:00:16.34+05:30	2026-11-06 07:50:45.368+05:30	2026-11-06 08:00:16.353+05:30
f3fac872-81bf-4245-ae60-7287bba23515	432cfb72-8a85-4588-a1d6-c188e87646c5	28ba583dd5beaa6f1e1d1ba596ec108efa69ad7e8bb1ab6e3b733d50b62508a1	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	100	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 08:09:47.351+05:30	2026-11-06 08:09:47.351+05:30	2026-11-06 08:00:16.354+05:30	2026-11-06 08:09:47.362+05:30
e18c2710-2dea-45c5-9fe2-820f4dad6d5f	432cfb72-8a85-4588-a1d6-c188e87646c5	d9da2f4b5b545fb88e01037b15bd1330f79ba0574c9508e86169e655da87f6a7	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	101	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 08:19:18.332+05:30	2026-11-06 08:19:18.332+05:30	2026-11-06 08:09:47.363+05:30	2026-11-06 08:19:18.34+05:30
8294242f-faad-4177-bea2-b2d173dc5ba2	432cfb72-8a85-4588-a1d6-c188e87646c5	a1ede533aedd8712ec291c7c2c7aa2dd4dcaea97f448eeb06a9df7fa1a229259	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	102	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 08:28:49.352+05:30	2026-11-06 08:28:49.352+05:30	2026-11-06 08:19:18.341+05:30	2026-11-06 08:28:49.362+05:30
5c797a27-5feb-41c4-ad8f-8044c32458f5	432cfb72-8a85-4588-a1d6-c188e87646c5	58f8e56ebf594b293b386db5ab2474e54d89ba099152a68ccb1643371f353627	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	103	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 08:38:20.343+05:30	2026-11-06 08:38:20.343+05:30	2026-11-06 08:28:49.363+05:30	2026-11-06 08:38:20.386+05:30
a085d49f-5c35-4b86-867c-9fefd97ffe88	432cfb72-8a85-4588-a1d6-c188e87646c5	54d58e1bfc70def885a0172541a35d7944ebf7dfe70bc667e00b11443ab027f9	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	104	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 08:47:51.355+05:30	2026-11-06 08:47:51.355+05:30	2026-11-06 08:38:20.387+05:30	2026-11-06 08:47:51.393+05:30
c757b16b-b0ac-4d1b-a3aa-f91c7a35a94c	432cfb72-8a85-4588-a1d6-c188e87646c5	3e8207e777ff91522b4a8f807d11c4f47a5b7fc45e41f969f1024042ae919d76	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	105	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 08:57:22.341+05:30	2026-11-06 08:57:22.341+05:30	2026-11-06 08:47:51.394+05:30	2026-11-06 08:57:22.377+05:30
357144eb-f685-4906-89f8-ce2ca6ac93a6	432cfb72-8a85-4588-a1d6-c188e87646c5	aec41d2fb8268bdb53514783f213b8f5afa9bbf54293c518ae18af9907de171f	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	106	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 09:06:53.355+05:30	2026-11-06 09:06:53.355+05:30	2026-11-06 08:57:22.378+05:30	2026-11-06 09:06:53.398+05:30
6389ba26-6504-4410-8c15-a4dba0888538	432cfb72-8a85-4588-a1d6-c188e87646c5	8f77f149ed0e1b907ec61fb44260a7a6c77e9f19927fbf3cb11cfce9506aad02	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	107	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 09:16:24.34+05:30	2026-11-06 09:16:24.34+05:30	2026-11-06 09:06:53.399+05:30	2026-11-06 09:16:24.374+05:30
5589e166-b1be-4c33-96fd-0f0df08c62aa	432cfb72-8a85-4588-a1d6-c188e87646c5	0d04b61be16cf99dd45eb13757833d05cd747718c0b3c929e799527c79bf8b67	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	108	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 09:25:55.358+05:30	2026-11-06 09:25:55.358+05:30	2026-11-06 09:16:24.375+05:30	2026-11-06 09:25:55.393+05:30
f7a64abc-580f-411d-87d3-5b6705bb1998	432cfb72-8a85-4588-a1d6-c188e87646c5	0e6e45c2c99925f50eaf6698039a4686b33701082c08d8bd9fb48757973ad174	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	109	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 09:35:26.338+05:30	2026-11-06 09:35:26.338+05:30	2026-11-06 09:25:55.393+05:30	2026-11-06 09:35:26.344+05:30
09d17e51-a94c-4559-94ae-db0f30664388	432cfb72-8a85-4588-a1d6-c188e87646c5	f1bdadf0a1a1c413405a5c0b74239c480b646f2ca81f4a8479a35d26358a0372	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	110	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 09:44:57.352+05:30	2026-11-06 09:44:57.352+05:30	2026-11-06 09:35:26.345+05:30	2026-11-06 09:44:57.362+05:30
30794074-b21b-4714-8193-0e78a28e0130	432cfb72-8a85-4588-a1d6-c188e87646c5	09c37e88088bb12a18fe1f09e9afb05bb4921ab7273216dbb4ba8dad12646900	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	111	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 09:54:28.349+05:30	2026-11-06 09:54:28.349+05:30	2026-11-06 09:44:57.378+05:30	2026-11-06 09:54:28.358+05:30
50db6b1e-4004-4647-824f-7317bcc5804c	432cfb72-8a85-4588-a1d6-c188e87646c5	a1d6759b6419f7721ab121dc839d833a6b8f0d686e62e8b3a654d7c210377a44	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	112	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 10:03:59.343+05:30	2026-11-06 10:03:59.343+05:30	2026-11-06 09:54:28.359+05:30	2026-11-06 10:03:59.351+05:30
29eb6082-31c2-4b89-ae7c-3450602cc154	432cfb72-8a85-4588-a1d6-c188e87646c5	0b1d86c65a09a38d61005fc5cf17e252709ece40dfba029e811480afef847406	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	113	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 10:13:30.348+05:30	2026-11-06 10:13:30.348+05:30	2026-11-06 10:03:59.352+05:30	2026-11-06 10:13:30.357+05:30
ea219bea-0f37-4a6b-8f4a-4ab7168bbdf2	432cfb72-8a85-4588-a1d6-c188e87646c5	e092d7a6a16f289626e0e44981baef892dd1fac2ff3d94693847046509240f85	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	114	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 10:16:41.796+05:30	2026-11-06 10:16:41.796+05:30	2026-11-06 10:13:30.358+05:30	2026-11-06 10:16:41.807+05:30
2d137ae8-5e9f-4b0b-b877-f554135c234f	432cfb72-8a85-4588-a1d6-c188e87646c5	cf9ce0104b840115d3e0dbdb718f811d7edf4e867090389ea44cb5c3250213cc	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	115	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 10:26:12.38+05:30	2026-11-06 10:26:12.38+05:30	2026-11-06 10:16:41.81+05:30	2026-11-06 10:26:12.421+05:30
e0b2e788-67f5-46d1-b0b1-edcd524f335c	432cfb72-8a85-4588-a1d6-c188e87646c5	e9aace23c5dd9955dbe5a2c8abd7d26ac7cff6290f8c9338e2f7c742c65564a9	9ff6eabc-cf50-46ea-8d71-425fb40d45b1	116	\N	\N	\N	::1	Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36	2026-12-05 12:03:00.181+05:30	2026-11-06 10:26:12.38+05:30	\N	2026-11-06 10:26:12.426+05:30	2026-11-06 10:26:12.426+05:30
\.


--
-- Data for Name: Venue; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."Venue" (id, "conferenceEditionId", name, address, description, "isActive", "createdAt", "updatedAt", "accessibilityInfo", category, city, "contactName", "contactPhone", country, latitude, longitude, "mapUrl", "parkingInfo", "postalCode", state, "venueCode") FROM stdin;
d788d9b3-afd3-46ef-9cd6-bb879a6480e5	8bd43ec1-7048-4a63-80aa-e28b5a80763a	fsdfsfsdf	dfdsfdsf	fdsfdsf	t	2026-11-05 05:08:14.082+05:30	2026-11-05 05:08:14.082+05:30	\N	OTHER	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N
\.


--
-- Data for Name: VolunteerDuty; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."VolunteerDuty" (id, "conferenceEditionId", "teamId", name, code, description, "venueId", "roomId", "requiredSkills", "requiredVolunteerCount", priority, "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: VolunteerProfile; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."VolunteerProfile" (id, "membershipId", "conferenceEditionId", status, skills, languages, "preferredDutyAreas", "availabilityNotes", "emergencyContactName", "emergencyContactPhone", "adminNotes", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: VolunteerShift; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."VolunteerShift" (id, "conferenceEditionId", "dutyId", "venueId", "roomId", "locationDetails", "startTime", "endTime", timezone, "requiredVolunteerCount", status, notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: VolunteerShiftAssignment; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."VolunteerShiftAssignment" (id, "shiftId", "volunteerProfileId", "conferenceEditionId", status, "assignedById", "assignedAt", "confirmedAt", "declinedAt", "declineReason", "isCapacityOverride", notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: VolunteerShiftAttendance; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."VolunteerShiftAttendance" (id, "conferenceEditionId", "shiftAssignmentId", "volunteerProfileId", "shiftId", status, "checkInTime", "checkOutTime", "checkInMethod", "checkOutMethod", "verifiedById", "correctionReason", notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: VolunteerTeam; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."VolunteerTeam" (id, "conferenceEditionId", name, code, description, "coordinatorMembershipId", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: VolunteerTeamMember; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public."VolunteerTeamMember" (id, "teamId", "volunteerProfileId", "conferenceEditionId", role, "isActive", "joinedAt", "leftAt", notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: _prisma_migrations; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public._prisma_migrations (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count) FROM stdin;
b4a2bea5-9a19-43a0-b640-f78c0dced5ab	23ada9a8957d23de3f01e1465e76eaca8813b58e7121c7ef82914f8b3ed2669d	2026-11-02 16:34:49.659628+05:30	20261102110449_init	\N	\N	2026-11-02 16:34:49.654036+05:30	1
60874230-b16c-4834-9445-ca9e90f754fb	b722e3b3d7ff57cb42724c2d4743fdbe5eb802bbeebd04edbb811ccece85e913	\N	20261105121500_attendance_qr_replay_protection	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20261105121500_attendance_qr_replay_protection\n\nDatabase error code: 42830\n\nDatabase error:\nERROR: there is no unique constraint matching given keys for referenced table "EventAttendance"\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42830), message: "there is no unique constraint matching given keys for referenced table \\"EventAttendance\\"", detail: None, hint: None, position: None, where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("tablecmds.c"), line: Some(13611), routine: Some("transformFkeyCheckAttrs") }\n\n	2026-11-05 13:59:21.642056+05:30	2026-11-05 13:59:11.930713+05:30	0
6d6f6402-7323-469c-82be-989389e285c5	23b02cd2e085e282a196adb8b53ec5eb3af510f31237acf5e9504314b3bca1bf	2026-11-02 16:48:52.197299+05:30	20261102111510_multi_tenant_conference_architecture	\N	\N	2026-11-02 16:48:52.073408+05:30	1
3dbfcdc9-a249-42eb-8512-2de6e2060b4b	c18915cf9f7774a83aef124f21fc1992520a6975d9c742f295b8de207cae361c	2026-11-05 11:04:41.258014+05:30	20261105110000_programme_concurrency_authorization	\N	\N	2026-11-05 11:04:41.187462+05:30	1
4be70474-aa3f-4525-997c-2144f831cd01	42607203326bc6552433a5392dc13e1014711c1d1fd4c0e0b0130c2ea66ef5b7	2026-11-02 16:49:14.068909+05:30	20261102111852_tenant_fk_lookup_indexes	\N	\N	2026-11-02 16:49:14.029458+05:30	1
c0944ba0-80c9-4cc8-8d80-19a45aa43ced	88116806b30f06fef39c5603a3481d15959123ed290c15b95ec194c5fcc7182c	2026-11-02 17:25:41.209899+05:30	20261102115445_auth_user_sessions	\N	\N	2026-11-02 17:25:41.167506+05:30	1
d33c896c-71e2-4c47-be07-80012ab25401	1b5d7fd16faa49c87c2d54ea163503b14286268d79d904d726c48c640fab7082	2026-11-02 17:43:50.911215+05:30	20261102120923_login_brute_force_protection	\N	\N	2026-11-02 17:43:50.875007+05:30	1
c876d8ba-7a31-4724-b635-2f54e1eb4c94	690e6f8b905af76ba670e09f1fb1dc5914f276d85a5a4b6673a5f46bf81b3a8a	2026-11-05 11:33:57.836086+05:30	20261105130000_announcements_management	\N	\N	2026-11-05 11:33:57.779363+05:30	1
cbfa8ad7-0823-4b6e-8caf-ca9e2b34f0c1	be73b23053a47ed07ce9a0ea620e9aa29868f29a353122a221b892fca9a92ca8	2026-11-04 13:13:55.521493+05:30	20261104074355_participant_lifecycle_import	\N	\N	2026-11-04 13:13:55.428124+05:30	1
537066ce-1b54-4a6c-a279-ec9f8ca106bf	6b063b12bcf7a94277180183b827f6f19e9343dbc70f81298d599d0c39d382e0	2026-11-04 15:11:25.341835+05:30	20261104094500_speaker_management	\N	\N	2026-11-04 15:11:25.25809+05:30	1
99bbf884-384b-4b10-b3d0-787f8c4ad1d8	faf612dcba241aae6de11b099d36710902342278b4f343b1673ab8d9a7d0673a	2026-11-04 16:20:49.339953+05:30	20261104113000_speaker_membership_restrict	\N	\N	2026-11-04 16:20:49.322317+05:30	1
2a7c696b-bb93-4aa5-9794-a4fe220c8721	ea1941d6be620b17bda287ff7a6226377e784c4f17b83be19753c4027bfbb8cc	\N	20261105110000_attendance_management	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20261105110000_attendance_management\n\nDatabase error code: 42601\n\nDatabase error:\nERROR: syntax error at or near "﻿CREATE"\n\nPosition:\n[1m  0[0m\n[1m  1[1;31m ﻿CREATE TYPE "AttendanceMethod" AS ENUM ('QR_SCAN', 'MANUAL');[0m\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42601), message: "syntax error at or near \\"\\u{feff}CREATE\\"", detail: None, hint: None, position: Some(Original(1)), where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("scan.l"), line: Some(1240), routine: Some("scanner_yyerror") }\n\n	2026-11-05 13:45:10.618268+05:30	2026-11-05 13:45:02.314118+05:30	0
a1e8fe08-b685-4cff-a915-6c66528bdd62	ee61b13202d2fff632da37ad0e777b8282c15e3c6d6b46baeb739418fbcea234	2026-11-04 17:40:19.501743+05:30	20261104123000_programme_schedule_management	\N	\N	2026-11-04 17:40:19.405478+05:30	1
edc406af-22f5-41d3-9396-c1021e7c8aa2	84a7dc9d5d8c2347d220feabe2921c2bba6cc40705a6f5514f71f77c72ccaf8c	\N	20261105110000_programme_concurrency_authorization	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20261105110000_programme_concurrency_authorization\n\nDatabase error code: 42601\n\nDatabase error:\nERROR: syntax error at or near "﻿CREATE"\n\nPosition:\n[1m  0[0m\n[1m  1[1;31m ﻿CREATE TABLE "ProgrammeTrackChair" ([0m\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42601), message: "syntax error at or near \\"\\u{feff}CREATE\\"", detail: None, hint: None, position: Some(Original(1)), where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("scan.l"), line: Some(1240), routine: Some("scanner_yyerror") }\n\n	2026-11-05 11:04:39.741555+05:30	2026-11-05 11:04:05.298594+05:30	0
8d05ea83-2836-4957-8d13-c709102a44d3	ccf7dbe6082a2daf6e86b8c8ddb17499f90ff51e907b1e07331ff8762e63f304	\N	20261105121500_attendance_qr_replay_protection	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20261105121500_attendance_qr_replay_protection\n\nDatabase error code: 42P07\n\nDatabase error:\nERROR: relation "event_attendance_id_edition_key" already exists\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42P07), message: "relation \\"event_attendance_id_edition_key\\" already exists", detail: None, hint: None, position: None, where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("index.c"), line: Some(902), routine: Some("index_create") }\n\n	2026-11-05 13:59:29.826689+05:30	2026-11-05 13:59:23.596091+05:30	0
36a5a887-709a-4c20-acf4-d589a65a175c	1639083624c11b5c9f79bc84934dcd696c2a098103c40b44fbee4756cf6b2e85	2026-11-05 13:45:12.501806+05:30	20261105110000_attendance_management	\N	\N	2026-11-05 13:45:12.466643+05:30	1
8970fd8c-62f2-4a49-88c9-4523d22dc883	b128830ef37967c73740af9ddc84d8ff0f703f0c3f1e4368de409ac78d8b11ab	\N	20261105121500_attendance_qr_replay_protection	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20261105121500_attendance_qr_replay_protection\n\nDatabase error code: 42P07\n\nDatabase error:\nERROR: relation "event_attendance_id_edition_key" already exists\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42P07), message: "relation \\"event_attendance_id_edition_key\\" already exists", detail: None, hint: None, position: None, where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("index.c"), line: Some(902), routine: Some("index_create") }\n\n	2026-11-05 13:59:47.540342+05:30	2026-11-05 13:59:41.707175+05:30	0
72966f2e-bd2a-4440-925d-b26c44479f42	b9c040f919327234de3ce4da7ec1695489e742297c6248b4953e391b2181697d	\N	20261105121500_attendance_qr_replay_protection	A migration failed to apply. New migrations cannot be applied before the error is recovered from. Read more about how to resolve migration issues in a production database: https://pris.ly/d/migrate-resolve\n\nMigration name: 20261105121500_attendance_qr_replay_protection\n\nDatabase error code: 42P07\n\nDatabase error:\nERROR: relation "AttendanceTokenUse" already exists\n\nDbError { severity: "ERROR", parsed_severity: Some(Error), code: SqlState(E42P07), message: "relation \\"AttendanceTokenUse\\" already exists", detail: None, hint: None, position: None, where_: None, schema: None, table: None, column: None, datatype: None, constraint: None, file: Some("heap.c"), line: Some(1179), routine: Some("heap_create_with_catalog") }\n\n	2026-11-05 14:00:38.443827+05:30	2026-11-05 13:59:55.454168+05:30	0
931ee4e3-0681-4c95-ba95-35794d6da4d4	b128830ef37967c73740af9ddc84d8ff0f703f0c3f1e4368de409ac78d8b11ab	2026-11-05 14:00:38.453842+05:30	20261105121500_attendance_qr_replay_protection		\N	2026-11-05 14:00:38.453842+05:30	0
e1063f07-c313-4439-bbf6-fb2f96556c60	b27696c54e953a26ab5ade4e0fd632203c231b821eb7382ff67245113705ee34	2026-11-05 16:13:06.186297+05:30	20261105150000_venue_location_management	\N	\N	2026-11-05 16:13:06.044332+05:30	1
5397137b-668e-4b97-89d2-15a78054a63b	f80283edd6e04b3f4429d887701c1da324b0b924ae2180233656e55c30689586	2026-11-05 16:54:28.167279+05:30	20261105160000_transport_management	\N	\N	2026-11-05 16:54:28.014829+05:30	1
be3dbd43-3824-460d-92de-c52422693244	00c57b1ba1e12dd806d60a479324d6ae9cd189cd237c1f234d1503dcc4a9409c	2026-11-05 17:44:07.521984+05:30	20261105170000_transport_integrity_guards	\N	\N	2026-11-05 17:44:07.490343+05:30	1
2c308de8-3651-4c86-9857-6ab64df3902d	957f3fbd94bd2d7105281dabd365a42fa565b04aad70554456752f552fdf1c00	2026-11-05 17:54:10.348756+05:30	20261105173000_transport_capacity_vehicle_lock	\N	\N	2026-11-05 17:54:10.333352+05:30	1
0ab7da3c-e0a6-4ac7-8de7-c00096536141	e4b651e0c1d4cd1117a3a2d7f1eb1f93cbfd6f3a440c81b95ce1f55981018d64	2026-11-06 11:46:25.332895+05:30	20261106120000_volunteer_operations_management	\N	\N	2026-11-06 11:46:25.177927+05:30	1
527e76de-01bb-454e-b194-0da75787b61f	827f8c79ccdd88283353e9e11d23575a070935395b4734f8265956201bb6300f	2026-11-06 12:19:47.816473+05:30	20261106140000_dynamic_role_permission_management	\N	\N	2026-11-06 12:19:47.742585+05:30	1
aac4fb0e-3c71-4168-ad8c-85134a513d3b	5056112c5de46973febc60eab82e26dd01d7c42d2f03283c618896c5d86947f8	2026-11-06 16:10:44.141637+05:30	20261106161500_rbac_role_activation_support	\N	\N	2026-11-06 16:10:44.094006+05:30	1
\.


--
-- Name: AnnouncementAudience AnnouncementAudience_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementAudience"
    ADD CONSTRAINT "AnnouncementAudience_pkey" PRIMARY KEY ("announcementId", audience);


--
-- Name: AnnouncementRecipient AnnouncementRecipient_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementRecipient"
    ADD CONSTRAINT "AnnouncementRecipient_pkey" PRIMARY KEY ("announcementId", "membershipId");


--
-- Name: AnnouncementTrack AnnouncementTrack_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementTrack"
    ADD CONSTRAINT "AnnouncementTrack_pkey" PRIMARY KEY ("announcementId", "trackId");


--
-- Name: Announcement Announcement_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Announcement"
    ADD CONSTRAINT "Announcement_pkey" PRIMARY KEY (id);


--
-- Name: AttendanceTokenUse AttendanceTokenUse_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AttendanceTokenUse"
    ADD CONSTRAINT "AttendanceTokenUse_pkey" PRIMARY KEY (id);


--
-- Name: AuditLog AuditLog_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_pkey" PRIMARY KEY (id);


--
-- Name: Building Building_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Building"
    ADD CONSTRAINT "Building_pkey" PRIMARY KEY (id);


--
-- Name: ConferenceEdition ConferenceEdition_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceEdition"
    ADD CONSTRAINT "ConferenceEdition_pkey" PRIMARY KEY (id);


--
-- Name: ConferenceMembership ConferenceMembership_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceMembership"
    ADD CONSTRAINT "ConferenceMembership_pkey" PRIMARY KEY (id);


--
-- Name: ConferenceRole ConferenceRole_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceRole"
    ADD CONSTRAINT "ConferenceRole_pkey" PRIMARY KEY (id);


--
-- Name: ConferenceSeries ConferenceSeries_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceSeries"
    ADD CONSTRAINT "ConferenceSeries_pkey" PRIMARY KEY (id);


--
-- Name: EventAttendance EventAttendance_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EventAttendance"
    ADD CONSTRAINT "EventAttendance_pkey" PRIMARY KEY (id);


--
-- Name: Facility Facility_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Facility"
    ADD CONSTRAINT "Facility_pkey" PRIMARY KEY (id);


--
-- Name: Invitation Invitation_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_pkey" PRIMARY KEY (id);


--
-- Name: MembershipPermissionOverride MembershipPermissionOverride_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipPermissionOverride"
    ADD CONSTRAINT "MembershipPermissionOverride_pkey" PRIMARY KEY (id);


--
-- Name: MembershipRole MembershipRole_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipRole"
    ADD CONSTRAINT "MembershipRole_pkey" PRIMARY KEY ("membershipId", "conferenceRoleId");


--
-- Name: Organization Organization_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Organization"
    ADD CONSTRAINT "Organization_pkey" PRIMARY KEY (id);


--
-- Name: ParticipantImportBatch ParticipantImportBatch_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantImportBatch"
    ADD CONSTRAINT "ParticipantImportBatch_pkey" PRIMARY KEY (id);


--
-- Name: ParticipantImportRow ParticipantImportRow_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantImportRow"
    ADD CONSTRAINT "ParticipantImportRow_pkey" PRIMARY KEY (id);


--
-- Name: ParticipantProfile ParticipantProfile_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantProfile"
    ADD CONSTRAINT "ParticipantProfile_pkey" PRIMARY KEY (id);


--
-- Name: Permission Permission_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Permission"
    ADD CONSTRAINT "Permission_pkey" PRIMARY KEY (id);


--
-- Name: PlatformMetadata PlatformMetadata_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."PlatformMetadata"
    ADD CONSTRAINT "PlatformMetadata_pkey" PRIMARY KEY (key);


--
-- Name: ProgrammeTrackChair ProgrammeTrackChair_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProgrammeTrackChair"
    ADD CONSTRAINT "ProgrammeTrackChair_pkey" PRIMARY KEY ("membershipId", "trackId");


--
-- Name: ProgrammeTrack ProgrammeTrack_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProgrammeTrack"
    ADD CONSTRAINT "ProgrammeTrack_pkey" PRIMARY KEY (id);


--
-- Name: RolePermission RolePermission_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."RolePermission"
    ADD CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("conferenceRoleId", "permissionId");


--
-- Name: Room Room_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Room"
    ADD CONSTRAINT "Room_pkey" PRIMARY KEY (id);


--
-- Name: SessionAttendance SessionAttendance_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SessionAttendance"
    ADD CONSTRAINT "SessionAttendance_pkey" PRIMARY KEY (id);


--
-- Name: SessionSpeaker SessionSpeaker_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SessionSpeaker"
    ADD CONSTRAINT "SessionSpeaker_pkey" PRIMARY KEY (id);


--
-- Name: Session Session_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Session"
    ADD CONSTRAINT "Session_pkey" PRIMARY KEY (id);


--
-- Name: SpeakerProfile SpeakerProfile_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SpeakerProfile"
    ADD CONSTRAINT "SpeakerProfile_pkey" PRIMARY KEY (id);


--
-- Name: TransportAllocation TransportAllocation_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportAllocation"
    ADD CONSTRAINT "TransportAllocation_pkey" PRIMARY KEY (id);


--
-- Name: TransportDriver TransportDriver_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportDriver"
    ADD CONSTRAINT "TransportDriver_pkey" PRIMARY KEY (id);


--
-- Name: TransportLocation TransportLocation_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportLocation"
    ADD CONSTRAINT "TransportLocation_pkey" PRIMARY KEY (id);


--
-- Name: TransportRequest TransportRequest_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRequest"
    ADD CONSTRAINT "TransportRequest_pkey" PRIMARY KEY (id);


--
-- Name: TransportRouteStop TransportRouteStop_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRouteStop"
    ADD CONSTRAINT "TransportRouteStop_pkey" PRIMARY KEY (id);


--
-- Name: TransportRoute TransportRoute_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRoute"
    ADD CONSTRAINT "TransportRoute_pkey" PRIMARY KEY (id);


--
-- Name: TransportTrip TransportTrip_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportTrip"
    ADD CONSTRAINT "TransportTrip_pkey" PRIMARY KEY (id);


--
-- Name: TransportVehicle TransportVehicle_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportVehicle"
    ADD CONSTRAINT "TransportVehicle_pkey" PRIMARY KEY (id);


--
-- Name: UserSession UserSession_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."UserSession"
    ADD CONSTRAINT "UserSession_pkey" PRIMARY KEY (id);


--
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- Name: Venue Venue_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Venue"
    ADD CONSTRAINT "Venue_pkey" PRIMARY KEY (id);


--
-- Name: VolunteerDuty VolunteerDuty_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerDuty"
    ADD CONSTRAINT "VolunteerDuty_pkey" PRIMARY KEY (id);


--
-- Name: VolunteerProfile VolunteerProfile_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerProfile"
    ADD CONSTRAINT "VolunteerProfile_pkey" PRIMARY KEY (id);


--
-- Name: VolunteerShiftAssignment VolunteerShiftAssignment_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAssignment"
    ADD CONSTRAINT "VolunteerShiftAssignment_pkey" PRIMARY KEY (id);


--
-- Name: VolunteerShiftAttendance VolunteerShiftAttendance_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAttendance"
    ADD CONSTRAINT "VolunteerShiftAttendance_pkey" PRIMARY KEY (id);


--
-- Name: VolunteerShift VolunteerShift_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShift"
    ADD CONSTRAINT "VolunteerShift_pkey" PRIMARY KEY (id);


--
-- Name: VolunteerTeamMember VolunteerTeamMember_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerTeamMember"
    ADD CONSTRAINT "VolunteerTeamMember_pkey" PRIMARY KEY (id);


--
-- Name: VolunteerTeam VolunteerTeam_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerTeam"
    ADD CONSTRAINT "VolunteerTeam_pkey" PRIMARY KEY (id);


--
-- Name: _prisma_migrations _prisma_migrations_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public._prisma_migrations
    ADD CONSTRAINT _prisma_migrations_pkey PRIMARY KEY (id);


--
-- Name: AttendanceTokenUse_conferenceEditionId_membershipId_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "AttendanceTokenUse_conferenceEditionId_membershipId_idx" ON public."AttendanceTokenUse" USING btree ("conferenceEditionId", "membershipId");


--
-- Name: AttendanceTokenUse_expiresAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "AttendanceTokenUse_expiresAt_idx" ON public."AttendanceTokenUse" USING btree ("expiresAt");


--
-- Name: EventAttendance_conferenceEditionId_checkInAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EventAttendance_conferenceEditionId_checkInAt_idx" ON public."EventAttendance" USING btree ("conferenceEditionId", "checkInAt");


--
-- Name: EventAttendance_membershipId_checkInAt_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "EventAttendance_membershipId_checkInAt_idx" ON public."EventAttendance" USING btree ("membershipId", "checkInAt");


--
-- Name: SessionAttendance_conferenceEditionId_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX "SessionAttendance_conferenceEditionId_status_idx" ON public."SessionAttendance" USING btree ("conferenceEditionId", status);


--
-- Name: announcement_audience_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_audience_edition_idx ON public."AnnouncementAudience" USING btree ("conferenceEditionId", audience);


--
-- Name: announcement_edition_expiry_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_edition_expiry_idx ON public."Announcement" USING btree ("conferenceEditionId", "expiresAt");


--
-- Name: announcement_edition_published_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_edition_published_idx ON public."Announcement" USING btree ("conferenceEditionId", "publishedAt");


--
-- Name: announcement_edition_scheduled_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_edition_scheduled_idx ON public."Announcement" USING btree ("conferenceEditionId", "scheduledAt");


--
-- Name: announcement_edition_status_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_edition_status_created_idx ON public."Announcement" USING btree ("conferenceEditionId", status, "createdAt");


--
-- Name: announcement_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX announcement_id_edition_key ON public."Announcement" USING btree (id, "conferenceEditionId");


--
-- Name: announcement_recipient_edition_read_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_recipient_edition_read_idx ON public."AnnouncementRecipient" USING btree ("conferenceEditionId", "announcementId", "readAt");


--
-- Name: announcement_recipient_membership_read_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_recipient_membership_read_idx ON public."AnnouncementRecipient" USING btree ("membershipId", "conferenceEditionId", "readAt");


--
-- Name: announcement_track_track_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX announcement_track_track_edition_idx ON public."AnnouncementTrack" USING btree ("trackId", "conferenceEditionId");


--
-- Name: attendance_token_use_hash_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX attendance_token_use_hash_key ON public."AttendanceTokenUse" USING btree ("tokenHash");


--
-- Name: audit_log_actor_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX audit_log_actor_created_idx ON public."AuditLog" USING btree ("actorUserId", "createdAt");


--
-- Name: audit_log_edition_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX audit_log_edition_created_idx ON public."AuditLog" USING btree ("conferenceEditionId", "createdAt");


--
-- Name: audit_log_edition_organization_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX audit_log_edition_organization_idx ON public."AuditLog" USING btree ("conferenceEditionId", "organizationId");


--
-- Name: audit_log_entity_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX audit_log_entity_idx ON public."AuditLog" USING btree ("entityType", "entityId");


--
-- Name: audit_log_organization_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX audit_log_organization_created_idx ON public."AuditLog" USING btree ("organizationId", "createdAt");


--
-- Name: building_edition_venue_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX building_edition_venue_active_idx ON public."Building" USING btree ("conferenceEditionId", "venueId", "isActive");


--
-- Name: building_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX building_id_edition_key ON public."Building" USING btree (id, "conferenceEditionId");


--
-- Name: building_id_venue_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX building_id_venue_edition_key ON public."Building" USING btree (id, "venueId", "conferenceEditionId");


--
-- Name: building_venue_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX building_venue_code_key ON public."Building" USING btree ("venueId", "buildingCode");


--
-- Name: conference_edition_date_range_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_edition_date_range_idx ON public."ConferenceEdition" USING btree ("startDate", "endDate");


--
-- Name: conference_edition_id_organization_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_edition_id_organization_key ON public."ConferenceEdition" USING btree (id, "organizationId");


--
-- Name: conference_edition_organization_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_edition_organization_status_idx ON public."ConferenceEdition" USING btree ("organizationId", status);


--
-- Name: conference_edition_series_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_edition_series_code_key ON public."ConferenceEdition" USING btree ("conferenceSeriesId", "editionCode");


--
-- Name: conference_edition_series_year_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_edition_series_year_idx ON public."ConferenceEdition" USING btree ("conferenceSeriesId", year);


--
-- Name: conference_membership_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_membership_edition_status_idx ON public."ConferenceMembership" USING btree ("conferenceEditionId", status);


--
-- Name: conference_membership_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_membership_id_edition_key ON public."ConferenceMembership" USING btree (id, "conferenceEditionId");


--
-- Name: conference_membership_id_edition_user_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_membership_id_edition_user_key ON public."ConferenceMembership" USING btree (id, "conferenceEditionId", "userId");


--
-- Name: conference_membership_registration_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_membership_registration_edition_key ON public."ConferenceMembership" USING btree ("registrationId", "conferenceEditionId");


--
-- Name: conference_membership_user_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_membership_user_edition_key ON public."ConferenceMembership" USING btree ("userId", "conferenceEditionId");


--
-- Name: conference_membership_user_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_membership_user_status_idx ON public."ConferenceMembership" USING btree ("userId", status);


--
-- Name: conference_role_edition_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_role_edition_active_idx ON public."ConferenceRole" USING btree ("conferenceEditionId", "isActive");


--
-- Name: conference_role_edition_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_role_edition_code_key ON public."ConferenceRole" USING btree ("conferenceEditionId", code);


--
-- Name: conference_role_edition_system_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_role_edition_system_idx ON public."ConferenceRole" USING btree ("conferenceEditionId", "isSystemRole");


--
-- Name: conference_role_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_role_id_edition_key ON public."ConferenceRole" USING btree (id, "conferenceEditionId");


--
-- Name: conference_series_id_organization_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_series_id_organization_key ON public."ConferenceSeries" USING btree (id, "organizationId");


--
-- Name: conference_series_organization_slug_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX conference_series_organization_slug_key ON public."ConferenceSeries" USING btree ("organizationId", slug);


--
-- Name: conference_series_organization_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX conference_series_organization_status_idx ON public."ConferenceSeries" USING btree ("organizationId", status);


--
-- Name: event_attendance_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX event_attendance_id_edition_key ON public."EventAttendance" USING btree (id, "conferenceEditionId");


--
-- Name: event_attendance_one_open_visit_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX event_attendance_one_open_visit_key ON public."EventAttendance" USING btree ("membershipId", "conferenceEditionId") WHERE ("checkOutAt" IS NULL);


--
-- Name: facility_building_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX facility_building_active_idx ON public."Facility" USING btree ("buildingId", "isActive");


--
-- Name: facility_edition_type_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX facility_edition_type_active_idx ON public."Facility" USING btree ("conferenceEditionId", "facilityType", "isActive");


--
-- Name: facility_room_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX facility_room_active_idx ON public."Facility" USING btree ("roomId", "isActive");


--
-- Name: facility_venue_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX facility_venue_active_idx ON public."Facility" USING btree ("venueId", "isActive");


--
-- Name: invitation_creator_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX invitation_creator_edition_idx ON public."Invitation" USING btree ("createdByMembershipId", "conferenceEditionId");


--
-- Name: invitation_membership_expiration_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX invitation_membership_expiration_idx ON public."Invitation" USING btree ("conferenceMembershipId", "expiresAt");


--
-- Name: invitation_membership_identity_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX invitation_membership_identity_idx ON public."Invitation" USING btree ("conferenceMembershipId", "conferenceEditionId", "userId");


--
-- Name: invitation_token_hash_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX invitation_token_hash_key ON public."Invitation" USING btree ("tokenHash");


--
-- Name: invitation_user_expiration_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX invitation_user_expiration_idx ON public."Invitation" USING btree ("userId", "expiresAt");


--
-- Name: membership_permission_override_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_permission_override_edition_idx ON public."MembershipPermissionOverride" USING btree ("conferenceEditionId");


--
-- Name: membership_permission_override_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX membership_permission_override_edition_key ON public."MembershipPermissionOverride" USING btree ("membershipId", "permissionId", "conferenceEditionId");


--
-- Name: membership_permission_override_expires_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_permission_override_expires_idx ON public."MembershipPermissionOverride" USING btree ("expiresAt");


--
-- Name: membership_permission_override_membership_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_permission_override_membership_edition_idx ON public."MembershipPermissionOverride" USING btree ("membershipId", "conferenceEditionId");


--
-- Name: membership_permission_override_permission_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_permission_override_permission_idx ON public."MembershipPermissionOverride" USING btree ("permissionId");


--
-- Name: membership_role_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_role_edition_idx ON public."MembershipRole" USING btree ("conferenceEditionId");


--
-- Name: membership_role_membership_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_role_membership_edition_idx ON public."MembershipRole" USING btree ("membershipId", "conferenceEditionId");


--
-- Name: membership_role_role_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_role_role_edition_idx ON public."MembershipRole" USING btree ("conferenceRoleId", "conferenceEditionId");


--
-- Name: membership_role_role_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX membership_role_role_idx ON public."MembershipRole" USING btree ("conferenceRoleId");


--
-- Name: organization_slug_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX organization_slug_key ON public."Organization" USING btree (slug);


--
-- Name: organization_status_created_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX organization_status_created_at_idx ON public."Organization" USING btree (status, "createdAt");


--
-- Name: participant_import_edition_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX participant_import_edition_created_idx ON public."ParticipantImportBatch" USING btree ("conferenceEditionId", "createdAt");


--
-- Name: participant_import_edition_key_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX participant_import_edition_key_key ON public."ParticipantImportBatch" USING btree ("conferenceEditionId", "idempotencyKey");


--
-- Name: participant_import_row_batch_number_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX participant_import_row_batch_number_key ON public."ParticipantImportRow" USING btree ("batchId", "rowNumber");


--
-- Name: participant_import_row_batch_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX participant_import_row_batch_status_idx ON public."ParticipantImportRow" USING btree ("batchId", status);


--
-- Name: participant_import_status_updated_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX participant_import_status_updated_idx ON public."ParticipantImportBatch" USING btree (status, "updatedAt");


--
-- Name: participant_profile_membership_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX participant_profile_membership_key ON public."ParticipantProfile" USING btree ("membershipId");


--
-- Name: permission_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX permission_code_key ON public."Permission" USING btree (code);


--
-- Name: programme_track_chair_membership_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX programme_track_chair_membership_edition_idx ON public."ProgrammeTrackChair" USING btree ("membershipId", "conferenceEditionId");


--
-- Name: programme_track_chair_track_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX programme_track_chair_track_edition_idx ON public."ProgrammeTrackChair" USING btree ("trackId", "conferenceEditionId");


--
-- Name: programme_track_edition_active_order_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX programme_track_edition_active_order_idx ON public."ProgrammeTrack" USING btree ("conferenceEditionId", "isActive", "displayOrder");


--
-- Name: programme_track_edition_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX programme_track_edition_name_key ON public."ProgrammeTrack" USING btree ("conferenceEditionId", name);


--
-- Name: programme_track_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX programme_track_id_edition_key ON public."ProgrammeTrack" USING btree (id, "conferenceEditionId");


--
-- Name: role_permission_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX role_permission_edition_idx ON public."RolePermission" USING btree ("conferenceEditionId");


--
-- Name: role_permission_permission_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX role_permission_permission_idx ON public."RolePermission" USING btree ("permissionId");


--
-- Name: role_permission_role_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX role_permission_role_edition_idx ON public."RolePermission" USING btree ("conferenceRoleId", "conferenceEditionId");


--
-- Name: room_building_floor_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX room_building_floor_idx ON public."Room" USING btree ("buildingId", "floorNumber");


--
-- Name: room_edition_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX room_edition_active_idx ON public."Room" USING btree ("conferenceEditionId", "isActive");


--
-- Name: room_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX room_id_edition_key ON public."Room" USING btree (id, "conferenceEditionId");


--
-- Name: room_venue_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX room_venue_code_key ON public."Room" USING btree ("venueId", "roomCode");


--
-- Name: session_attendance_session_membership_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX session_attendance_session_membership_key ON public."SessionAttendance" USING btree ("sessionId", "membershipId");


--
-- Name: session_edition_date_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX session_edition_date_idx ON public."Session" USING btree ("conferenceEditionId", "sessionDate");


--
-- Name: session_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX session_edition_status_idx ON public."Session" USING btree ("conferenceEditionId", status);


--
-- Name: session_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX session_id_edition_key ON public."Session" USING btree (id, "conferenceEditionId");


--
-- Name: session_room_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX session_room_time_idx ON public."Session" USING btree ("roomId", "startTime", "endTime");


--
-- Name: session_speaker_edition_role_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX session_speaker_edition_role_idx ON public."SessionSpeaker" USING btree ("conferenceEditionId", role);


--
-- Name: session_speaker_session_speaker_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX session_speaker_session_speaker_key ON public."SessionSpeaker" USING btree ("sessionId", "speakerProfileId");


--
-- Name: session_speaker_speaker_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX session_speaker_speaker_edition_idx ON public."SessionSpeaker" USING btree ("speakerProfileId", "conferenceEditionId");


--
-- Name: session_track_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX session_track_idx ON public."Session" USING btree ("trackId");


--
-- Name: speaker_profile_edition_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX speaker_profile_edition_created_idx ON public."SpeakerProfile" USING btree ("conferenceEditionId", "createdAt");


--
-- Name: speaker_profile_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX speaker_profile_edition_status_idx ON public."SpeakerProfile" USING btree ("conferenceEditionId", status);


--
-- Name: speaker_profile_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX speaker_profile_id_edition_key ON public."SpeakerProfile" USING btree (id, "conferenceEditionId");


--
-- Name: speaker_profile_membership_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX speaker_profile_membership_edition_key ON public."SpeakerProfile" USING btree ("membershipId", "conferenceEditionId");


--
-- Name: speaker_profile_membership_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX speaker_profile_membership_key ON public."SpeakerProfile" USING btree ("membershipId");


--
-- Name: transport_allocation_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_allocation_id_edition_key ON public."TransportAllocation" USING btree (id, "conferenceEditionId");


--
-- Name: transport_allocation_member_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_allocation_member_status_idx ON public."TransportAllocation" USING btree ("conferenceEditionId", "membershipId", status);


--
-- Name: transport_allocation_request_active_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_allocation_request_active_key ON public."TransportAllocation" USING btree ("requestId") WHERE (status <> 'CANCELLED'::public."TransportAllocationStatus");


--
-- Name: transport_allocation_trip_member_active_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_allocation_trip_member_active_key ON public."TransportAllocation" USING btree ("tripId", "membershipId") WHERE (status <> 'CANCELLED'::public."TransportAllocationStatus");


--
-- Name: transport_allocation_trip_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_allocation_trip_status_idx ON public."TransportAllocation" USING btree ("conferenceEditionId", "tripId", status);


--
-- Name: transport_driver_edition_active_name_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_driver_edition_active_name_idx ON public."TransportDriver" USING btree ("conferenceEditionId", "isActive", name);


--
-- Name: transport_driver_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_driver_id_edition_key ON public."TransportDriver" USING btree (id, "conferenceEditionId");


--
-- Name: transport_location_edition_type_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_location_edition_type_active_idx ON public."TransportLocation" USING btree ("conferenceEditionId", "locationType", "isActive");


--
-- Name: transport_location_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_location_id_edition_key ON public."TransportLocation" USING btree (id, "conferenceEditionId");


--
-- Name: transport_location_venue_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_location_venue_idx ON public."TransportLocation" USING btree ("venueId");


--
-- Name: transport_request_edition_status_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_request_edition_status_time_idx ON public."TransportRequest" USING btree ("conferenceEditionId", status, "requestedPickupAt");


--
-- Name: transport_request_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_request_id_edition_key ON public."TransportRequest" USING btree (id, "conferenceEditionId");


--
-- Name: transport_request_id_edition_member_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_request_id_edition_member_key ON public."TransportRequest" USING btree (id, "conferenceEditionId", "membershipId");


--
-- Name: transport_request_member_edition_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_request_member_edition_created_idx ON public."TransportRequest" USING btree ("membershipId", "conferenceEditionId", "createdAt");


--
-- Name: transport_route_edition_active_name_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_route_edition_active_name_idx ON public."TransportRoute" USING btree ("conferenceEditionId", "isActive", name);


--
-- Name: transport_route_edition_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_route_edition_code_key ON public."TransportRoute" USING btree ("conferenceEditionId", "routeCode");


--
-- Name: transport_route_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_route_id_edition_key ON public."TransportRoute" USING btree (id, "conferenceEditionId");


--
-- Name: transport_route_stop_edition_route_sequence_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_route_stop_edition_route_sequence_idx ON public."TransportRouteStop" USING btree ("conferenceEditionId", "routeId", sequence);


--
-- Name: transport_route_stop_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_route_stop_id_edition_key ON public."TransportRouteStop" USING btree (id, "conferenceEditionId");


--
-- Name: transport_route_stop_sequence_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_route_stop_sequence_key ON public."TransportRouteStop" USING btree ("routeId", sequence);


--
-- Name: transport_trip_driver_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_trip_driver_time_idx ON public."TransportTrip" USING btree ("driverId", "scheduledDepartureAt", "scheduledArrivalAt");


--
-- Name: transport_trip_edition_status_departure_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_trip_edition_status_departure_idx ON public."TransportTrip" USING btree ("conferenceEditionId", status, "scheduledDepartureAt");


--
-- Name: transport_trip_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_trip_id_edition_key ON public."TransportTrip" USING btree (id, "conferenceEditionId");


--
-- Name: transport_trip_vehicle_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_trip_vehicle_time_idx ON public."TransportTrip" USING btree ("vehicleId", "scheduledDepartureAt", "scheduledArrivalAt");


--
-- Name: transport_vehicle_edition_active_type_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX transport_vehicle_edition_active_type_idx ON public."TransportVehicle" USING btree ("conferenceEditionId", "isActive", "vehicleType");


--
-- Name: transport_vehicle_edition_registration_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_vehicle_edition_registration_key ON public."TransportVehicle" USING btree ("conferenceEditionId", "registrationNumber");


--
-- Name: transport_vehicle_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX transport_vehicle_id_edition_key ON public."TransportVehicle" USING btree (id, "conferenceEditionId");


--
-- Name: user_login_blocked_until_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_login_blocked_until_idx ON public."User" USING btree ("loginBlockedUntil");


--
-- Name: user_normalized_email_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX user_normalized_email_key ON public."User" USING btree ("normalizedEmail");


--
-- Name: user_session_device_user_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_session_device_user_idx ON public."UserSession" USING btree ("deviceId", "userId");


--
-- Name: user_session_expiration_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_session_expiration_idx ON public."UserSession" USING btree ("expiresAt");


--
-- Name: user_session_family_generation_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX user_session_family_generation_key ON public."UserSession" USING btree ("tokenFamilyId", generation);


--
-- Name: user_session_family_revoked_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_session_family_revoked_idx ON public."UserSession" USING btree ("tokenFamilyId", "revokedAt");


--
-- Name: user_session_one_active_generation_per_family_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX user_session_one_active_generation_per_family_key ON public."UserSession" USING btree ("tokenFamilyId") WHERE ("revokedAt" IS NULL);


--
-- Name: user_session_token_hash_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX user_session_token_hash_key ON public."UserSession" USING btree ("tokenHash");


--
-- Name: user_session_user_active_expiry_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_session_user_active_expiry_idx ON public."UserSession" USING btree ("userId", "revokedAt", "expiresAt");


--
-- Name: user_status_created_at_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX user_status_created_at_idx ON public."User" USING btree (status, "createdAt");


--
-- Name: venue_edition_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX venue_edition_active_idx ON public."Venue" USING btree ("conferenceEditionId", "isActive");


--
-- Name: venue_edition_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX venue_edition_code_key ON public."Venue" USING btree ("conferenceEditionId", "venueCode");


--
-- Name: venue_edition_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX venue_edition_name_key ON public."Venue" USING btree ("conferenceEditionId", name);


--
-- Name: venue_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX venue_id_edition_key ON public."Venue" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_duty_edition_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_duty_edition_active_idx ON public."VolunteerDuty" USING btree ("conferenceEditionId", "isActive");


--
-- Name: volunteer_duty_edition_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_duty_edition_code_key ON public."VolunteerDuty" USING btree ("conferenceEditionId", code);


--
-- Name: volunteer_duty_edition_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_duty_edition_name_key ON public."VolunteerDuty" USING btree ("conferenceEditionId", name);


--
-- Name: volunteer_duty_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_duty_id_edition_key ON public."VolunteerDuty" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_duty_team_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_duty_team_active_idx ON public."VolunteerDuty" USING btree ("teamId", "isActive");


--
-- Name: volunteer_profile_edition_created_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_profile_edition_created_idx ON public."VolunteerProfile" USING btree ("conferenceEditionId", "createdAt");


--
-- Name: volunteer_profile_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_profile_edition_status_idx ON public."VolunteerProfile" USING btree ("conferenceEditionId", status);


--
-- Name: volunteer_profile_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_profile_id_edition_key ON public."VolunteerProfile" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_profile_membership_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_profile_membership_edition_key ON public."VolunteerProfile" USING btree ("membershipId", "conferenceEditionId");


--
-- Name: volunteer_profile_membership_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_profile_membership_key ON public."VolunteerProfile" USING btree ("membershipId");


--
-- Name: volunteer_shift_assignment_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_assignment_edition_status_idx ON public."VolunteerShiftAssignment" USING btree ("conferenceEditionId", status);


--
-- Name: volunteer_shift_assignment_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_shift_assignment_id_edition_key ON public."VolunteerShiftAssignment" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_shift_assignment_shift_volunteer_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_shift_assignment_shift_volunteer_key ON public."VolunteerShiftAssignment" USING btree ("shiftId", "volunteerProfileId");


--
-- Name: volunteer_shift_assignment_volunteer_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_assignment_volunteer_edition_status_idx ON public."VolunteerShiftAssignment" USING btree ("volunteerProfileId", "conferenceEditionId", status);


--
-- Name: volunteer_shift_attendance_assignment_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_shift_attendance_assignment_edition_key ON public."VolunteerShiftAttendance" USING btree ("shiftAssignmentId", "conferenceEditionId");


--
-- Name: volunteer_shift_attendance_assignment_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_shift_attendance_assignment_key ON public."VolunteerShiftAttendance" USING btree ("shiftAssignmentId");


--
-- Name: volunteer_shift_attendance_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_attendance_edition_status_idx ON public."VolunteerShiftAttendance" USING btree ("conferenceEditionId", status, "checkInTime");


--
-- Name: volunteer_shift_attendance_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_shift_attendance_id_edition_key ON public."VolunteerShiftAttendance" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_shift_attendance_shift_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_attendance_shift_edition_idx ON public."VolunteerShiftAttendance" USING btree ("shiftId", "conferenceEditionId");


--
-- Name: volunteer_shift_attendance_volunteer_edition_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_attendance_volunteer_edition_idx ON public."VolunteerShiftAttendance" USING btree ("volunteerProfileId", "conferenceEditionId");


--
-- Name: volunteer_shift_duty_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_duty_time_idx ON public."VolunteerShift" USING btree ("dutyId", "startTime");


--
-- Name: volunteer_shift_edition_status_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_edition_status_idx ON public."VolunteerShift" USING btree ("conferenceEditionId", status);


--
-- Name: volunteer_shift_edition_time_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_shift_edition_time_idx ON public."VolunteerShift" USING btree ("conferenceEditionId", "startTime", "endTime");


--
-- Name: volunteer_shift_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_shift_id_edition_key ON public."VolunteerShift" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_team_edition_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_team_edition_active_idx ON public."VolunteerTeam" USING btree ("conferenceEditionId", "isActive");


--
-- Name: volunteer_team_edition_code_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_team_edition_code_key ON public."VolunteerTeam" USING btree ("conferenceEditionId", code);


--
-- Name: volunteer_team_edition_name_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_team_edition_name_key ON public."VolunteerTeam" USING btree ("conferenceEditionId", name);


--
-- Name: volunteer_team_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_team_id_edition_key ON public."VolunteerTeam" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_team_member_edition_volunteer_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_team_member_edition_volunteer_idx ON public."VolunteerTeamMember" USING btree ("conferenceEditionId", "volunteerProfileId", "isActive");


--
-- Name: volunteer_team_member_id_edition_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_team_member_id_edition_key ON public."VolunteerTeamMember" USING btree (id, "conferenceEditionId");


--
-- Name: volunteer_team_member_team_active_idx; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX volunteer_team_member_team_active_idx ON public."VolunteerTeamMember" USING btree ("teamId", "isActive");


--
-- Name: volunteer_team_member_team_volunteer_key; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX volunteer_team_member_team_volunteer_key ON public."VolunteerTeamMember" USING btree ("teamId", "volunteerProfileId");


--
-- Name: TransportAllocation transport_allocation_capacity_guard; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER transport_allocation_capacity_guard BEFORE INSERT OR UPDATE OF "tripId", "requestId", status ON public."TransportAllocation" FOR EACH ROW EXECUTE FUNCTION public.enforce_transport_trip_capacity();


--
-- Name: TransportRequest transport_request_passenger_count_guard; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER transport_request_passenger_count_guard BEFORE UPDATE OF "passengerCount" ON public."TransportRequest" FOR EACH ROW EXECUTE FUNCTION public.prevent_allocated_request_passenger_change();


--
-- Name: AnnouncementAudience AnnouncementAudience_announcement_edition_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementAudience"
    ADD CONSTRAINT "AnnouncementAudience_announcement_edition_fkey" FOREIGN KEY ("announcementId", "conferenceEditionId") REFERENCES public."Announcement"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AnnouncementRecipient AnnouncementRecipient_announcement_edition_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementRecipient"
    ADD CONSTRAINT "AnnouncementRecipient_announcement_edition_fkey" FOREIGN KEY ("announcementId", "conferenceEditionId") REFERENCES public."Announcement"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AnnouncementRecipient AnnouncementRecipient_membership_edition_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementRecipient"
    ADD CONSTRAINT "AnnouncementRecipient_membership_edition_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AnnouncementTrack AnnouncementTrack_announcement_edition_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementTrack"
    ADD CONSTRAINT "AnnouncementTrack_announcement_edition_fkey" FOREIGN KEY ("announcementId", "conferenceEditionId") REFERENCES public."Announcement"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AnnouncementTrack AnnouncementTrack_track_edition_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AnnouncementTrack"
    ADD CONSTRAINT "AnnouncementTrack_track_edition_fkey" FOREIGN KEY ("trackId", "conferenceEditionId") REFERENCES public."ProgrammeTrack"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Announcement Announcement_author_edition_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Announcement"
    ADD CONSTRAINT "Announcement_author_edition_fkey" FOREIGN KEY ("authorMembershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Announcement Announcement_edition_org_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Announcement"
    ADD CONSTRAINT "Announcement_edition_org_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES public."ConferenceEdition"(id, "organizationId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: AttendanceTokenUse AttendanceTokenUse_attendanceId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AttendanceTokenUse"
    ADD CONSTRAINT "AttendanceTokenUse_attendanceId_conferenceEditionId_fkey" FOREIGN KEY ("attendanceId", "conferenceEditionId") REFERENCES public."EventAttendance"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: AttendanceTokenUse AttendanceTokenUse_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AttendanceTokenUse"
    ADD CONSTRAINT "AttendanceTokenUse_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: AttendanceTokenUse AttendanceTokenUse_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AttendanceTokenUse"
    ADD CONSTRAINT "AttendanceTokenUse_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: AuditLog AuditLog_actorUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: AuditLog AuditLog_conferenceEditionId_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_conferenceEditionId_organizationId_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES public."ConferenceEdition"(id, "organizationId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: AuditLog AuditLog_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."AuditLog"
    ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Building Building_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Building"
    ADD CONSTRAINT "Building_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Building Building_venueId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Building"
    ADD CONSTRAINT "Building_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES public."Venue"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ConferenceEdition ConferenceEdition_conferenceSeriesId_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceEdition"
    ADD CONSTRAINT "ConferenceEdition_conferenceSeriesId_organizationId_fkey" FOREIGN KEY ("conferenceSeriesId", "organizationId") REFERENCES public."ConferenceSeries"(id, "organizationId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ConferenceEdition ConferenceEdition_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceEdition"
    ADD CONSTRAINT "ConferenceEdition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ConferenceMembership ConferenceMembership_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceMembership"
    ADD CONSTRAINT "ConferenceMembership_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ConferenceMembership ConferenceMembership_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceMembership"
    ADD CONSTRAINT "ConferenceMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ConferenceRole ConferenceRole_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceRole"
    ADD CONSTRAINT "ConferenceRole_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ConferenceSeries ConferenceSeries_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ConferenceSeries"
    ADD CONSTRAINT "ConferenceSeries_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: EventAttendance EventAttendance_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EventAttendance"
    ADD CONSTRAINT "EventAttendance_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: EventAttendance EventAttendance_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."EventAttendance"
    ADD CONSTRAINT "EventAttendance_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Facility Facility_buildingId_buildingEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Facility"
    ADD CONSTRAINT "Facility_buildingId_buildingEditionId_fkey" FOREIGN KEY ("buildingId", "buildingEditionId") REFERENCES public."Building"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Facility Facility_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Facility"
    ADD CONSTRAINT "Facility_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Facility Facility_roomId_roomEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Facility"
    ADD CONSTRAINT "Facility_roomId_roomEditionId_fkey" FOREIGN KEY ("roomId", "roomEditionId") REFERENCES public."Room"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Facility Facility_venueId_venueEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Facility"
    ADD CONSTRAINT "Facility_venueId_venueEditionId_fkey" FOREIGN KEY ("venueId", "venueEditionId") REFERENCES public."Venue"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Invitation Invitation_conferenceMembershipId_conferenceEditionId_user_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_conferenceMembershipId_conferenceEditionId_user_fkey" FOREIGN KEY ("conferenceMembershipId", "conferenceEditionId", "userId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId", "userId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Invitation Invitation_createdByMembershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_createdByMembershipId_conferenceEditionId_fkey" FOREIGN KEY ("createdByMembershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Invitation Invitation_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Invitation"
    ADD CONSTRAINT "Invitation_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: MembershipPermissionOverride MembershipPermissionOverride_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipPermissionOverride"
    ADD CONSTRAINT "MembershipPermissionOverride_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: MembershipPermissionOverride MembershipPermissionOverride_grantedByMembershipId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipPermissionOverride"
    ADD CONSTRAINT "MembershipPermissionOverride_grantedByMembershipId_fkey" FOREIGN KEY ("grantedByMembershipId") REFERENCES public."ConferenceMembership"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: MembershipPermissionOverride MembershipPermissionOverride_membershipId_conferenceEditionId_f; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipPermissionOverride"
    ADD CONSTRAINT "MembershipPermissionOverride_membershipId_conferenceEditionId_f" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: MembershipPermissionOverride MembershipPermissionOverride_permissionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipPermissionOverride"
    ADD CONSTRAINT "MembershipPermissionOverride_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES public."Permission"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: MembershipRole MembershipRole_conferenceRoleId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipRole"
    ADD CONSTRAINT "MembershipRole_conferenceRoleId_conferenceEditionId_fkey" FOREIGN KEY ("conferenceRoleId", "conferenceEditionId") REFERENCES public."ConferenceRole"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: MembershipRole MembershipRole_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."MembershipRole"
    ADD CONSTRAINT "MembershipRole_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ParticipantImportBatch ParticipantImportBatch_conferenceEditionId_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantImportBatch"
    ADD CONSTRAINT "ParticipantImportBatch_conferenceEditionId_organizationId_fkey" FOREIGN KEY ("conferenceEditionId", "organizationId") REFERENCES public."ConferenceEdition"(id, "organizationId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ParticipantImportBatch ParticipantImportBatch_organizationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantImportBatch"
    ADD CONSTRAINT "ParticipantImportBatch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES public."Organization"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ParticipantImportBatch ParticipantImportBatch_requestedByUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantImportBatch"
    ADD CONSTRAINT "ParticipantImportBatch_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ParticipantImportRow ParticipantImportRow_batchId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantImportRow"
    ADD CONSTRAINT "ParticipantImportRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES public."ParticipantImportBatch"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ParticipantImportRow ParticipantImportRow_membershipId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantImportRow"
    ADD CONSTRAINT "ParticipantImportRow_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES public."ConferenceMembership"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ParticipantProfile ParticipantProfile_membershipId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ParticipantProfile"
    ADD CONSTRAINT "ParticipantProfile_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES public."ConferenceMembership"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProgrammeTrackChair ProgrammeTrackChair_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProgrammeTrackChair"
    ADD CONSTRAINT "ProgrammeTrackChair_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProgrammeTrackChair ProgrammeTrackChair_trackId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProgrammeTrackChair"
    ADD CONSTRAINT "ProgrammeTrackChair_trackId_conferenceEditionId_fkey" FOREIGN KEY ("trackId", "conferenceEditionId") REFERENCES public."ProgrammeTrack"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ProgrammeTrack ProgrammeTrack_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."ProgrammeTrack"
    ADD CONSTRAINT "ProgrammeTrack_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: RolePermission RolePermission_conferenceRoleId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."RolePermission"
    ADD CONSTRAINT "RolePermission_conferenceRoleId_conferenceEditionId_fkey" FOREIGN KEY ("conferenceRoleId", "conferenceEditionId") REFERENCES public."ConferenceRole"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: RolePermission RolePermission_permissionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."RolePermission"
    ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES public."Permission"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Room Room_buildingId_buildingVenueId_buildingEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Room"
    ADD CONSTRAINT "Room_buildingId_buildingVenueId_buildingEditionId_fkey" FOREIGN KEY ("buildingId", "buildingVenueId", "buildingEditionId") REFERENCES public."Building"(id, "venueId", "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Room Room_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Room"
    ADD CONSTRAINT "Room_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Room Room_venueId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Room"
    ADD CONSTRAINT "Room_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES public."Venue"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SessionAttendance SessionAttendance_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SessionAttendance"
    ADD CONSTRAINT "SessionAttendance_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SessionAttendance SessionAttendance_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SessionAttendance"
    ADD CONSTRAINT "SessionAttendance_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SessionAttendance SessionAttendance_sessionId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SessionAttendance"
    ADD CONSTRAINT "SessionAttendance_sessionId_conferenceEditionId_fkey" FOREIGN KEY ("sessionId", "conferenceEditionId") REFERENCES public."Session"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SessionSpeaker SessionSpeaker_sessionId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SessionSpeaker"
    ADD CONSTRAINT "SessionSpeaker_sessionId_conferenceEditionId_fkey" FOREIGN KEY ("sessionId", "conferenceEditionId") REFERENCES public."Session"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: SessionSpeaker SessionSpeaker_speakerProfileId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SessionSpeaker"
    ADD CONSTRAINT "SessionSpeaker_speakerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("speakerProfileId", "conferenceEditionId") REFERENCES public."SpeakerProfile"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Session Session_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Session"
    ADD CONSTRAINT "Session_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Session Session_roomId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Session"
    ADD CONSTRAINT "Session_roomId_conferenceEditionId_fkey" FOREIGN KEY ("roomId", "conferenceEditionId") REFERENCES public."Room"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Session Session_trackId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Session"
    ADD CONSTRAINT "Session_trackId_conferenceEditionId_fkey" FOREIGN KEY ("trackId", "conferenceEditionId") REFERENCES public."ProgrammeTrack"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SpeakerProfile SpeakerProfile_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SpeakerProfile"
    ADD CONSTRAINT "SpeakerProfile_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: SpeakerProfile SpeakerProfile_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."SpeakerProfile"
    ADD CONSTRAINT "SpeakerProfile_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportAllocation TransportAllocation_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportAllocation"
    ADD CONSTRAINT "TransportAllocation_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportAllocation TransportAllocation_dropStopId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportAllocation"
    ADD CONSTRAINT "TransportAllocation_dropStopId_conferenceEditionId_fkey" FOREIGN KEY ("dropStopId", "conferenceEditionId") REFERENCES public."TransportRouteStop"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportAllocation TransportAllocation_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportAllocation"
    ADD CONSTRAINT "TransportAllocation_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportAllocation TransportAllocation_pickupStopId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportAllocation"
    ADD CONSTRAINT "TransportAllocation_pickupStopId_conferenceEditionId_fkey" FOREIGN KEY ("pickupStopId", "conferenceEditionId") REFERENCES public."TransportRouteStop"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportAllocation TransportAllocation_requestId_conferenceEditionId_membersh_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportAllocation"
    ADD CONSTRAINT "TransportAllocation_requestId_conferenceEditionId_membersh_fkey" FOREIGN KEY ("requestId", "conferenceEditionId", "membershipId") REFERENCES public."TransportRequest"(id, "conferenceEditionId", "membershipId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportAllocation TransportAllocation_tripId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportAllocation"
    ADD CONSTRAINT "TransportAllocation_tripId_conferenceEditionId_fkey" FOREIGN KEY ("tripId", "conferenceEditionId") REFERENCES public."TransportTrip"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportDriver TransportDriver_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportDriver"
    ADD CONSTRAINT "TransportDriver_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportLocation TransportLocation_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportLocation"
    ADD CONSTRAINT "TransportLocation_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportLocation TransportLocation_venueId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportLocation"
    ADD CONSTRAINT "TransportLocation_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES public."Venue"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRequest TransportRequest_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRequest"
    ADD CONSTRAINT "TransportRequest_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRequest TransportRequest_dropLocationId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRequest"
    ADD CONSTRAINT "TransportRequest_dropLocationId_conferenceEditionId_fkey" FOREIGN KEY ("dropLocationId", "conferenceEditionId") REFERENCES public."TransportLocation"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRequest TransportRequest_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRequest"
    ADD CONSTRAINT "TransportRequest_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRequest TransportRequest_pickupLocationId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRequest"
    ADD CONSTRAINT "TransportRequest_pickupLocationId_conferenceEditionId_fkey" FOREIGN KEY ("pickupLocationId", "conferenceEditionId") REFERENCES public."TransportLocation"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRouteStop TransportRouteStop_locationId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRouteStop"
    ADD CONSTRAINT "TransportRouteStop_locationId_conferenceEditionId_fkey" FOREIGN KEY ("locationId", "conferenceEditionId") REFERENCES public."TransportLocation"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRouteStop TransportRouteStop_routeId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRouteStop"
    ADD CONSTRAINT "TransportRouteStop_routeId_conferenceEditionId_fkey" FOREIGN KEY ("routeId", "conferenceEditionId") REFERENCES public."TransportRoute"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: TransportRoute TransportRoute_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRoute"
    ADD CONSTRAINT "TransportRoute_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRoute TransportRoute_destinationLocationId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRoute"
    ADD CONSTRAINT "TransportRoute_destinationLocationId_conferenceEditionId_fkey" FOREIGN KEY ("destinationLocationId", "conferenceEditionId") REFERENCES public."TransportLocation"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportRoute TransportRoute_originLocationId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportRoute"
    ADD CONSTRAINT "TransportRoute_originLocationId_conferenceEditionId_fkey" FOREIGN KEY ("originLocationId", "conferenceEditionId") REFERENCES public."TransportLocation"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportTrip TransportTrip_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportTrip"
    ADD CONSTRAINT "TransportTrip_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportTrip TransportTrip_destinationLocationId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportTrip"
    ADD CONSTRAINT "TransportTrip_destinationLocationId_conferenceEditionId_fkey" FOREIGN KEY ("destinationLocationId", "conferenceEditionId") REFERENCES public."TransportLocation"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportTrip TransportTrip_driverId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportTrip"
    ADD CONSTRAINT "TransportTrip_driverId_conferenceEditionId_fkey" FOREIGN KEY ("driverId", "conferenceEditionId") REFERENCES public."TransportDriver"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportTrip TransportTrip_originLocationId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportTrip"
    ADD CONSTRAINT "TransportTrip_originLocationId_conferenceEditionId_fkey" FOREIGN KEY ("originLocationId", "conferenceEditionId") REFERENCES public."TransportLocation"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportTrip TransportTrip_routeId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportTrip"
    ADD CONSTRAINT "TransportTrip_routeId_conferenceEditionId_fkey" FOREIGN KEY ("routeId", "conferenceEditionId") REFERENCES public."TransportRoute"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportTrip TransportTrip_vehicleId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportTrip"
    ADD CONSTRAINT "TransportTrip_vehicleId_conferenceEditionId_fkey" FOREIGN KEY ("vehicleId", "conferenceEditionId") REFERENCES public."TransportVehicle"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TransportVehicle TransportVehicle_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."TransportVehicle"
    ADD CONSTRAINT "TransportVehicle_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: UserSession UserSession_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."UserSession"
    ADD CONSTRAINT "UserSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Venue Venue_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."Venue"
    ADD CONSTRAINT "Venue_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerDuty VolunteerDuty_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerDuty"
    ADD CONSTRAINT "VolunteerDuty_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerDuty VolunteerDuty_roomId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerDuty"
    ADD CONSTRAINT "VolunteerDuty_roomId_conferenceEditionId_fkey" FOREIGN KEY ("roomId", "conferenceEditionId") REFERENCES public."Room"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerDuty VolunteerDuty_teamId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerDuty"
    ADD CONSTRAINT "VolunteerDuty_teamId_conferenceEditionId_fkey" FOREIGN KEY ("teamId", "conferenceEditionId") REFERENCES public."VolunteerTeam"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerDuty VolunteerDuty_venueId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerDuty"
    ADD CONSTRAINT "VolunteerDuty_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES public."Venue"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerProfile VolunteerProfile_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerProfile"
    ADD CONSTRAINT "VolunteerProfile_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerProfile VolunteerProfile_membershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerProfile"
    ADD CONSTRAINT "VolunteerProfile_membershipId_conferenceEditionId_fkey" FOREIGN KEY ("membershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShiftAssignment VolunteerShiftAssignment_assignedById_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAssignment"
    ADD CONSTRAINT "VolunteerShiftAssignment_assignedById_conferenceEditionId_fkey" FOREIGN KEY ("assignedById", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShiftAssignment VolunteerShiftAssignment_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAssignment"
    ADD CONSTRAINT "VolunteerShiftAssignment_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShiftAssignment VolunteerShiftAssignment_shiftId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAssignment"
    ADD CONSTRAINT "VolunteerShiftAssignment_shiftId_conferenceEditionId_fkey" FOREIGN KEY ("shiftId", "conferenceEditionId") REFERENCES public."VolunteerShift"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: VolunteerShiftAssignment VolunteerShiftAssignment_volunteerProfileId_conferenceEditionId; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAssignment"
    ADD CONSTRAINT "VolunteerShiftAssignment_volunteerProfileId_conferenceEditionId" FOREIGN KEY ("volunteerProfileId", "conferenceEditionId") REFERENCES public."VolunteerProfile"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: VolunteerShiftAttendance VolunteerShiftAttendance_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAttendance"
    ADD CONSTRAINT "VolunteerShiftAttendance_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShiftAttendance VolunteerShiftAttendance_shiftAssignmentId_conferenceEditionId_; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAttendance"
    ADD CONSTRAINT "VolunteerShiftAttendance_shiftAssignmentId_conferenceEditionId_" FOREIGN KEY ("shiftAssignmentId", "conferenceEditionId") REFERENCES public."VolunteerShiftAssignment"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: VolunteerShiftAttendance VolunteerShiftAttendance_shiftId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAttendance"
    ADD CONSTRAINT "VolunteerShiftAttendance_shiftId_conferenceEditionId_fkey" FOREIGN KEY ("shiftId", "conferenceEditionId") REFERENCES public."VolunteerShift"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShiftAttendance VolunteerShiftAttendance_verifiedById_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAttendance"
    ADD CONSTRAINT "VolunteerShiftAttendance_verifiedById_conferenceEditionId_fkey" FOREIGN KEY ("verifiedById", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShiftAttendance VolunteerShiftAttendance_volunteerProfileId_conferenceEditionId; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShiftAttendance"
    ADD CONSTRAINT "VolunteerShiftAttendance_volunteerProfileId_conferenceEditionId" FOREIGN KEY ("volunteerProfileId", "conferenceEditionId") REFERENCES public."VolunteerProfile"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShift VolunteerShift_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShift"
    ADD CONSTRAINT "VolunteerShift_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShift VolunteerShift_dutyId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShift"
    ADD CONSTRAINT "VolunteerShift_dutyId_conferenceEditionId_fkey" FOREIGN KEY ("dutyId", "conferenceEditionId") REFERENCES public."VolunteerDuty"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShift VolunteerShift_roomId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShift"
    ADD CONSTRAINT "VolunteerShift_roomId_conferenceEditionId_fkey" FOREIGN KEY ("roomId", "conferenceEditionId") REFERENCES public."Room"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerShift VolunteerShift_venueId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerShift"
    ADD CONSTRAINT "VolunteerShift_venueId_conferenceEditionId_fkey" FOREIGN KEY ("venueId", "conferenceEditionId") REFERENCES public."Venue"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerTeamMember VolunteerTeamMember_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerTeamMember"
    ADD CONSTRAINT "VolunteerTeamMember_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerTeamMember VolunteerTeamMember_teamId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerTeamMember"
    ADD CONSTRAINT "VolunteerTeamMember_teamId_conferenceEditionId_fkey" FOREIGN KEY ("teamId", "conferenceEditionId") REFERENCES public."VolunteerTeam"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: VolunteerTeamMember VolunteerTeamMember_volunteerProfileId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerTeamMember"
    ADD CONSTRAINT "VolunteerTeamMember_volunteerProfileId_conferenceEditionId_fkey" FOREIGN KEY ("volunteerProfileId", "conferenceEditionId") REFERENCES public."VolunteerProfile"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: VolunteerTeam VolunteerTeam_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerTeam"
    ADD CONSTRAINT "VolunteerTeam_conferenceEditionId_fkey" FOREIGN KEY ("conferenceEditionId") REFERENCES public."ConferenceEdition"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: VolunteerTeam VolunteerTeam_coordinatorMembershipId_conferenceEditionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public."VolunteerTeam"
    ADD CONSTRAINT "VolunteerTeam_coordinatorMembershipId_conferenceEditionId_fkey" FOREIGN KEY ("coordinatorMembershipId", "conferenceEditionId") REFERENCES public."ConferenceMembership"(id, "conferenceEditionId") ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- PostgreSQL database dump complete
--

\unrestrict LmZSrFn5sZisWEm6EFVX5YvubRlUij3jixClrtoOp53QzZKEzWhrcLiVEjdnpaI

