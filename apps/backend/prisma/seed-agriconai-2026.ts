import { randomUUID } from 'node:crypto';
import type { PrismaClient, SessionType, SpeakerSessionRole } from '../src/generated/prisma/client.js';
import { prisma } from '../src/infrastructure/database/prisma.js';
import type { AuthorizationContext } from '../src/modules/authorization/authorization.service.js';
import { LocationService } from '../src/modules/locations/location.service.js';
import { AdminProgrammeService } from '../src/modules/programme/admin-programme.service.js';

const EDITION_CODE = 'AGRICONAI-2026';
const EDITION_NAME = 'AgriConAI-2026';
const TIMEZONE = 'Asia/Kolkata';

const VENUE_CONV_DATA = {
  name: 'IGNOU B. R. Ambedkar Convention Centre',
  venueCode: 'IGNOU-CONV',
  category: 'CONFERENCE_CENTER' as const,
  address:
    'Baba Saheb Ambedkar Convention Centre, IGNOU Headquarters, IGNOU Campus Road, Maidan Garhi, New Delhi, Delhi 110068, India',
  city: 'New Delhi',
  state: 'Delhi',
  country: 'India',
  postalCode: '110068',
  latitude: 28.4945,
  longitude: 77.2046,
  mapZoom: 17,
  description: 'Testing dataset venue mapped to IGNOU Maidan Garhi Convention Centre.',
  isActive: true,
};

const VENUE_ACAD_DATA = {
  name: 'IGNOU Academic Block',
  venueCode: 'IGNOU-ACAD',
  category: 'UNIVERSITY' as const,
  address: 'Academic Block, IGNOU Campus, Maidan Garhi, New Delhi, Delhi 110068, India',
  city: 'New Delhi',
  state: 'Delhi',
  country: 'India',
  postalCode: '110068',
  latitude: 28.498501,
  longitude: 77.197939,
  mapZoom: 17,
  description: 'Testing dataset venue mapped to IGNOU Maidan Garhi Academic Block for Parallel Technical Sessions.',
  isActive: true,
};

interface SeedSpeakerDef {
  key: string;
  name: string;
  designation: string;
  affiliation: string;
  role: SpeakerSessionRole;
  isModerator?: boolean;
}

const SPEAKERS: Record<string, SeedSpeakerDef> = {
  yashpal_malik: {
    key: 'yashpal-malik',
    name: 'Dr. Yashpal S. Malik',
    designation: 'DDG (Education)',
    affiliation: 'ICAR, New Delhi',
    role: 'KEYNOTE_SPEAKER',
  },
  shivendra_kashyap: {
    key: 'shivendra-kashyap',
    name: 'Dr. Shivendra Kumar Kashyap',
    designation: "Hon'ble Vice-Chancellor",
    affiliation: 'GBPUAT, Pantnagar',
    role: 'MODERATOR',
    isModerator: true,
  },
  kanwaljeet_arora: {
    key: 'kanwaljeet-arora',
    name: 'Mr. Kanwaljeet Singh Arora',
    designation: 'AI & Blockchain Consultant and Trainer',
    affiliation: 'Gurugram, Haryana',
    role: 'KEYNOTE_SPEAKER',
  },
  baishali_chakraborty: {
    key: 'baishali-chakraborty',
    name: 'Ms. Baishali Chakraborty',
    designation: 'Lead Speaker',
    affiliation: 'Digital India Bhashini Division (DIBD)',
    role: 'PRESENTER',
  },
  bhavesh_patel: {
    key: 'bhavesh-patel',
    name: 'Mr. Bhavesh Patel',
    designation: 'SLP – IT Applications',
    affiliation: 'IIM Ahmedabad',
    role: 'PRESENTER',
  },
  sukhdev_singh: {
    key: 'sukhdev-singh',
    name: 'Dr. Sukhdev Singh',
    designation: 'Former DDG',
    affiliation: 'National Informatics Centre',
    role: 'PRESENTER',
  },
  sps_kushwaha: {
    key: 'sps-kushwaha',
    name: 'Dr. SPS Kushwaha',
    designation: 'University Librarian',
    affiliation: 'Rani Lakshmi Bai Central Agricultural University, Jhansi',
    role: 'PRESENTER',
  },
  vinit_kumar: {
    key: 'vinit-kumar',
    name: 'Dr. Vinit Kumar',
    designation: 'Associate Professor, DLIS',
    affiliation: 'BBAU, Lucknow',
    role: 'PRESENTER',
  },
  shriram_pandey: {
    key: 'shriram-pandey',
    name: 'Dr. Shriram Pandey',
    designation: 'Prof & Head, DLIS',
    affiliation: 'Central University of Haryana, Mahendragarh, Haryana',
    role: 'PRESENTER',
  },
  rs_jadoun: {
    key: 'rs-jadoun',
    name: 'Dr. R. S. Jadoun',
    designation: 'Dean, College of Agribusiness Management',
    affiliation: 'Pantnagar',
    role: 'KEYNOTE_SPEAKER',
  },
  nabi_hassan: {
    key: 'nabi-hassan',
    name: 'Dr. Nabi Hassan',
    designation: 'Lead Speaker / Conference Director & Librarian',
    affiliation: 'IIT Delhi',
    role: 'PRESENTER',
  },
};

interface SeedSessionDef {
  title: string;
  sessionDate: '2026-11-26' | '2026-11-27';
  startIso: string;
  endIso: string;
  sessionType: SessionType;
  track: 'main' | 'parallel' | 'breaks';
  venue: 'conv' | 'acad';
  shortDescription: string;
  description: string;
  speakerKeys?: string[];
  displayOrder: number;
}

const SESSIONS: SeedSessionDef[] = [
  // DAY 1 — 26 November 2026
  {
    title: 'On-spot Registration',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T09:00:00+05:30',
    endIso: '2026-11-26T10:00:00+05:30',
    sessionType: 'OTHER',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Registration (09:00 AM onwards)',
    description: 'Category: Registration\nOn-spot participant registration and badge collection (09:00 AM onwards).',
    displayOrder: 1,
  },
  {
    title: 'Inaugural Session',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T10:00:00+05:30',
    endIso: '2026-11-26T11:30:00+05:30',
    sessionType: 'KEYNOTE',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Chief Guest: Dr. Yashpal S. Malik | Chairman: Dr. Shivendra Kumar Kashyap',
    description:
      "Chief Guest: Dr. Yashpal S. Malik, DDG (Education), ICAR, New Delhi.\nChairman: Dr. Shivendra Kumar Kashyap, Hon'ble Vice-Chancellor, GBPUAT, Pantnagar.",
    speakerKeys: ['yashpal_malik', 'shivendra_kashyap'],
    displayOrder: 2,
  },
  {
    title: 'High Tea',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T11:30:00+05:30',
    endIso: '2026-11-26T11:50:00+05:30',
    sessionType: 'BREAK',
    track: 'breaks',
    venue: 'conv',
    shortDescription: 'Refreshment Break',
    description: 'Category: Break\nMorning High Tea.',
    displayOrder: 3,
  },
  {
    title: 'Workshop Session 1: Keynote Address — Artificial Intelligence – Transforming Agriculture, Education & Research',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T11:50:00+05:30',
    endIso: '2026-11-26T12:40:00+05:30',
    sessionType: 'KEYNOTE',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Speaker: Mr. Kanwaljeet Singh Arora | Coordinator: Dr. R. K. Sharma',
    description:
      'Theme: Artificial Intelligence – Transforming Agriculture, Education & Research.\nSpeaker: Mr. Kanwaljeet Singh Arora, AI & Blockchain Consultant and Trainer, Gurugram, Haryana.\nCoordinator: Dr. R. K. Sharma, President, ASIALA.',
    speakerKeys: ['kanwaljeet_arora'],
    displayOrder: 4,
  },
  {
    title: 'Workshop Session 2: From Preserving Knowledge to Enabling Access: Building Multilingual Agricultural Voice-first AI Ecosystems',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T12:40:00+05:30',
    endIso: '2026-11-26T13:30:00+05:30',
    sessionType: 'WORKSHOP',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Speaker: Ms. Baishali Chakraborty | Coordinator: Dr. Yogendra Singh',
    description:
      'Lead Speaker Talk: From Preserving Knowledge to Enabling Access: Building Multilingual Agricultural Voice-first AI Ecosystems.\nSpeaker: Ms. Baishali Chakraborty, Digital India Bhashini Division (DIBD).\nCoordinator: Dr. Yogendra Singh, Chief Librarian & Coordinator & University Librarian, SRHU, Dehradun.',
    speakerKeys: ['baishali_chakraborty'],
    displayOrder: 5,
  },
  {
    title: 'Working Lunch',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T13:30:00+05:30',
    endIso: '2026-11-26T14:15:00+05:30',
    sessionType: 'BREAK',
    track: 'breaks',
    venue: 'conv',
    shortDescription: 'Meal Break',
    description: 'Category: Meal\nWorking Lunch.',
    displayOrder: 6,
  },
  {
    title: 'Panel Discussion: Driving the AI Transition in NARS: Leadership, Data Infrastructure, and Capacity Building for Next-Gen Agriculture',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T14:15:00+05:30',
    endIso: '2026-11-26T15:00:00+05:30',
    sessionType: 'OTHER',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Panel Discussion | Coordinator: Mr. Himanshu Pandey',
    description:
      'Category: Panel Discussion\nTopic: Driving the AI Transition in NARS: Leadership, Data Infrastructure, and Capacity Building for Next-Gen Agriculture.\nCoordinator: Mr. Himanshu Pandey, Exports and Sales Lead, ARISE, IIP.',
    displayOrder: 7,
  },
  {
    title: 'Workshop Sessions 3 & 4: From Digital Collections to Intelligent Knowledge Hubs: Building RAG-Powered Chatbots for Agricultural Libraries',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T15:00:00+05:30',
    endIso: '2026-11-26T16:30:00+05:30',
    sessionType: 'WORKSHOP',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Speaker: Mr. Bhavesh Patel | Coordinator: Dr. R. N. Malviya',
    description:
      'From Digital Collections to Intelligent Knowledge Hubs: Building RAG-Powered Chatbots for Agricultural Libraries.\nSpeaker: Mr. Bhavesh Patel, SLP – IT Applications, IIM Ahmedabad.\nCoordinator: Dr. R. N. Malviya.',
    speakerKeys: ['bhavesh_patel'],
    displayOrder: 8,
  },
  {
    title: 'Session Tea',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T16:30:00+05:30',
    endIso: '2026-11-26T16:45:00+05:30',
    sessionType: 'BREAK',
    track: 'breaks',
    venue: 'conv',
    shortDescription: 'Refreshment Break',
    description: 'Category: Break\nAfternoon Session Tea.',
    displayOrder: 9,
  },
  {
    title: 'Parallel Technical Sessions (Day 1)',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T16:45:00+05:30',
    endIso: '2026-11-26T18:30:00+05:30',
    sessionType: 'OTHER',
    track: 'parallel',
    venue: 'acad',
    shortDescription: 'Parallel Technical Sessions — IGNOU Academic Block',
    description: 'Category: Parallel Technical Session\nParallel Technical Sessions scheduled at IGNOU Academic Block (testing venue mapping).',
    displayOrder: 10,
  },
  {
    title: 'Cultural Program',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T19:00:00+05:30',
    endIso: '2026-11-26T20:00:00+05:30',
    sessionType: 'OTHER',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Evening Cultural Program',
    description: 'Category: Cultural Program\nEvening Cultural Program.',
    displayOrder: 11,
  },
  {
    title: 'Dinner',
    sessionDate: '2026-11-26',
    startIso: '2026-11-26T20:00:00+05:30',
    endIso: '2026-11-26T21:30:00+05:30',
    sessionType: 'BREAK',
    track: 'breaks',
    venue: 'conv',
    shortDescription: 'Conference Dinner (08:00 PM onwards)',
    description: 'Category: Meal\nConference Dinner (08:00 PM onwards).',
    displayOrder: 12,
  },

  // DAY 2 — 27 November 2026
  {
    title: 'Workshop Sessions 5 & 6: AI-Assisted Research & Cataloguing with Custom GPTs: From Book to Koha (Part I)',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T09:30:00+05:30',
    endIso: '2026-11-27T10:15:00+05:30',
    sessionType: 'WORKSHOP',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Speaker: Dr. Sukhdev Singh | Coordinators: Dr. Mohd Asif Khan, Dr. Sunil Goria',
    description:
      'Lead Speaker Talk: AI-Assisted Research: How Librarians Can Power Discovery, Integrity and Impact and Cataloguing with Custom GPTs: From Book to Koha.\nSpeaker: Dr. Sukhdev Singh, Former DDG, National Informatics Centre.\nCoordinators: Dr. Mohd Asif Khan (Librarian, IIM Kashipur), Dr. Sunil Goria (University Librarian, BBAU, Lucknow).',
    speakerKeys: ['sukhdev_singh'],
    displayOrder: 1,
  },
  {
    title: 'Workshop Sessions 5 & 6 (Continuation): AI-Assisted Research & Cataloguing with Custom GPTs (Part II)',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T10:15:00+05:30',
    endIso: '2026-11-27T11:00:00+05:30',
    sessionType: 'WORKSHOP',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Continuation — Speaker: Dr. Sukhdev Singh | Coordinators: Dr. Mohd Asif Khan, Dr. Sunil Goria',
    description:
      'Continuation of Workshop Sessions 5 & 6.\nSpeaker: Dr. Sukhdev Singh, Former DDG, National Informatics Centre.\nCoordinators: Dr. Mohd Asif Khan (Librarian, IIM Kashipur), Dr. Sunil Goria (University Librarian, BBAU, Lucknow).',
    speakerKeys: ['sukhdev_singh'],
    displayOrder: 2,
  },
  {
    title: 'Tea Break (Morning)',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T11:00:00+05:30',
    endIso: '2026-11-27T11:15:00+05:30',
    sessionType: 'BREAK',
    track: 'breaks',
    venue: 'conv',
    shortDescription: 'Refreshment Break',
    description: 'Category: Break\nMorning Tea Break.',
    displayOrder: 3,
  },
  {
    title: 'Workshop Session 7: Strategic Implementation of AI and Digital Infrastructure in Agricultural Universities',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T11:15:00+05:30',
    endIso: '2026-11-27T12:00:00+05:30',
    sessionType: 'WORKSHOP',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Speaker: Dr. SPS Kushwaha | Coordinator: Dr. P. Visakhi',
    description:
      'Lead Speaker Talk: Strategic Implementation of AI and Digital Infrastructure in Agricultural Universities.\nSpeaker: Dr. SPS Kushwaha, University Librarian, Rani Lakshmi Bai Central Agricultural University, Jhansi.\nCoordinator: Dr. P. Visakhi, Ex. University Librarian, IISER, Mohali.',
    speakerKeys: ['sps_kushwaha'],
    displayOrder: 4,
  },
  {
    title: 'Workshop Session 8: Responsible Research in the Age of Generative AI',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T12:00:00+05:30',
    endIso: '2026-11-27T12:45:00+05:30',
    sessionType: 'WORKSHOP',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Speaker: Dr. Vinit Kumar | Coordinator: Dr. Ritu Singh',
    description:
      'Lead Speaker Talk: Responsible Research in the Age of Generative AI.\nSpeaker: Dr. Vinit Kumar, Associate Professor, DLIS, BBAU, Lucknow.\nCoordinator: Dr. Ritu Singh, Dr. S. R. Ranganathan Institute of Library and Information Science, Bundelkhand University, Jhansi.',
    speakerKeys: ['vinit_kumar'],
    displayOrder: 5,
  },
  {
    title: 'Workshop Session 9: From Boolean to Conversational: Translating Librarian Search Expertise into Effective Prompt Engineering',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T12:45:00+05:30',
    endIso: '2026-11-27T13:30:00+05:30',
    sessionType: 'WORKSHOP',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Speaker: Dr. Shriram Pandey | Coordinator: Dr. Dev Bukhsh Singh',
    description:
      'Lead Speaker Talk: From Boolean to Conversational: Translating Librarian Search Expertise into Effective Prompt Engineering.\nSpeaker: Dr. Shriram Pandey, Prof & Head, DLIS, Central University of Haryana, Mahendragarh, Haryana.\nCoordinator: Dr. Dev Bukhsh Singh, Assistant Professor, Department of Biotechnology, Siddhartha University, Siddhartha Nagar, Uttar Pradesh.',
    speakerKeys: ['shriram_pandey'],
    displayOrder: 6,
  },
  {
    title: 'Panel Discussion (Day 2)',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T13:30:00+05:30',
    endIso: '2026-11-27T14:00:00+05:30',
    sessionType: 'OTHER',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Panel Discussion',
    description: 'Category: Panel Discussion\nDay 2 Panel Discussion.',
    displayOrder: 7,
  },
  {
    title: 'Conference Lunch',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T14:00:00+05:30',
    endIso: '2026-11-27T14:45:00+05:30',
    sessionType: 'BREAK',
    track: 'breaks',
    venue: 'conv',
    shortDescription: 'Meal Break',
    description: 'Category: Meal\nConference Lunch.',
    displayOrder: 8,
  },
  {
    title: 'Parallel Technical Sessions (Day 2)',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T14:45:00+05:30',
    endIso: '2026-11-27T15:45:00+05:30',
    sessionType: 'OTHER',
    track: 'parallel',
    venue: 'acad',
    shortDescription: 'Parallel Technical Sessions — IGNOU Academic Block',
    description: 'Category: Parallel Technical Session\nDay 2 Parallel Technical Sessions scheduled at IGNOU Academic Block (testing venue mapping).',
    displayOrder: 9,
  },
  {
    title: 'Tea Break (Afternoon)',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T15:45:00+05:30',
    endIso: '2026-11-27T16:00:00+05:30',
    sessionType: 'BREAK',
    track: 'breaks',
    venue: 'conv',
    shortDescription: 'Refreshment Break',
    description: 'Category: Break\nAfternoon Tea Break.',
    displayOrder: 10,
  },
  {
    title: 'Valedictory Session',
    sessionDate: '2026-11-27',
    startIso: '2026-11-27T16:00:00+05:30',
    endIso: '2026-11-27T17:00:00+05:30',
    sessionType: 'KEYNOTE',
    track: 'main',
    venue: 'conv',
    shortDescription: 'Chief Guest: Dr. R. S. Jadoun | Lead Speaker / Conference Director: Dr. Nabi Hassan',
    description:
      'Category: Valedictory\nChief Guest: Dr. R. S. Jadoun, Dean, College of Agribusiness Management, Pantnagar.\nLead Speaker / Conference Director: Dr. Nabi Hassan, Librarian, IIT Delhi.',
    speakerKeys: ['rs_jadoun', 'nabi_hassan'],
    displayOrder: 11,
  },
];

async function cleanupOldTestProgramme(db: PrismaClient, existingEditionId: string) {
  // Remove old test sessions & junk venues from the previous dev edition
  const oldSessions = await db.session.findMany({
    where: { conferenceEditionId: existingEditionId },
    select: { id: true },
  });
  const oldSessionIds = oldSessions.map((s) => s.id);
  if (oldSessionIds.length > 0) {
    await db.sessionSpeaker.deleteMany({ where: { sessionId: { in: oldSessionIds } } });
    await db.sessionBookmark.deleteMany({ where: { sessionId: { in: oldSessionIds } } });
    await db.sessionAttendance.deleteMany({ where: { sessionId: { in: oldSessionIds } } });
    await db.session.deleteMany({ where: { id: { in: oldSessionIds } } });
  }
  await db.programmeTrack.deleteMany({ where: { conferenceEditionId: existingEditionId } });
  await db.venue.deleteMany({
    where: {
      conferenceEditionId: existingEditionId,
      name: { in: ['fsdfsfsdf', 'sasS'] },
    },
  });
  return oldSessionIds.length;
}

async function removeSeparateEditionIfExists(db: PrismaClient, baseEditionId: string) {
  const extra = await db.conferenceEdition.findFirst({
    where: { editionCode: EDITION_CODE, id: { not: baseEditionId } },
    select: { id: true },
  });
  if (!extra) return false;

  const extraId = extra.id;
  await db.auditLog.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.sessionSpeaker.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.sessionBookmark.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.sessionAttendance.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.session.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.speakerProfile.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.programmeTrack.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.room.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.floor.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.building.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.venue.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.membershipRole.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.conferenceMembership.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.rolePermission.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.conferenceRole.deleteMany({ where: { conferenceEditionId: extraId } });
  await db.conferenceEdition.delete({ where: { id: extraId } });
  return true;
}

async function ensureEditionAndRoles(db: PrismaClient) {
  const edition = await db.conferenceEdition.findFirst({
    orderBy: { createdAt: 'asc' },
    include: {
      roles: { include: { rolePermissions: true } },
    },
  });
  if (!edition) {
    throw new Error('No ConferenceEdition found in database. Run base seed first.');
  }

  const removedSeparateEdition = await removeSeparateEditionIfExists(db, edition.id);

  // Resolve existing ADMINISTRATOR membership in this edition
  const adminMembership = await db.conferenceMembership.findFirst({
    where: {
      conferenceEditionId: edition.id,
      status: 'ACTIVE',
      membershipRoles: { some: { conferenceRole: { code: 'ADMINISTRATOR' } } },
    },
  });
  if (!adminMembership) {
    throw new Error('Could not resolve an ADMINISTRATOR membership for the IGNOU edition.');
  }

  const adminRole = await db.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: edition.id, code: 'ADMINISTRATOR' } },
  });
  const rolePerms = await db.rolePermission.findMany({
    where: { conferenceRoleId: adminRole.id },
    include: { permission: true },
  });

  const adminContext: AuthorizationContext = {
    userId: adminMembership.userId,
    sessionId: randomUUID(),
    organizationId: edition.organizationId,
    conferenceEditionId: edition.id,
    membershipId: adminMembership.id,
    roleCodes: ['ADMINISTRATOR'],
    permissionCodes: rolePerms.map((rp) => rp.permission.code),
  };

  return { edition, adminContext, removedSeparateEdition };
}

export async function runAgriConAISeed() {
  const { edition, adminContext, removedSeparateEdition } = await ensureEditionAndRoles(prisma);

  // Clean up any non-AgriConAI junk sessions/venues in the IGNOU edition if present
  const junkVenuesDeleted = await prisma.venue.deleteMany({
    where: { conferenceEditionId: edition.id, name: { in: ['fsdfsfsdf', 'sasS'] } },
  });

  const locationService = new LocationService(prisma);
  const programmeService = new AdminProgrammeService(prisma);

  // 1. Upsert Venues via LocationService
  const upsertVenue = async (data: typeof VENUE_CONV_DATA | typeof VENUE_ACAD_DATA) => {
    const existing = await prisma.venue.findFirst({
      where: { conferenceEditionId: edition.id, venueCode: data.venueCode },
    });
    if (existing) {
      return locationService.updateVenue(adminContext, existing.id, data);
    }
    return locationService.createVenue(adminContext, data);
  };

  const venueConv = await upsertVenue(VENUE_CONV_DATA);
  const venueAcad = await upsertVenue(VENUE_ACAD_DATA);

  // 2. Ensure Building & Generic Testing Room Hierarchy
  let acadBuilding = await prisma.building.findFirst({
    where: { venueId: venueAcad.id, buildingCode: 'IGNOU-ACAD-B1' },
  });
  if (!acadBuilding) {
    acadBuilding = await locationService.createBuilding(adminContext, venueAcad.id, {
      name: 'IGNOU Academic Block',
      buildingCode: 'IGNOU-ACAD-B1',
      description: 'Academic Block building at IGNOU Maidan Garhi (Testing Hierarchy).',
      latitude: VENUE_ACAD_DATA.latitude,
      longitude: VENUE_ACAD_DATA.longitude,
      mapZoom: 17,
      isActive: true,
    });
  }

  let convRoom = await prisma.room.findFirst({
    where: { venueId: venueConv.id, roomCode: 'CONV-HALL-TEST' },
  });
  if (!convRoom) {
    convRoom = await locationService.createRoom(adminContext, venueConv.id, {
      name: 'Convention Centre Main Hall (Testing Room)',
      roomCode: 'CONV-HALL-TEST',
      roomType: 'AUDITORIUM',
      description: 'Generic testing room under IGNOU B. R. Ambedkar Convention Centre.',
      avEquipment: [],
      isActive: true,
    });
  }

  let acadRoom = await prisma.room.findFirst({
    where: { venueId: venueAcad.id, roomCode: 'ACAD-PARALLEL-TEST' },
  });
  if (!acadRoom) {
    acadRoom = await locationService.createRoom(adminContext, venueAcad.id, {
      name: 'Academic Block Parallel Session Hall (Testing Room)',
      roomCode: 'ACAD-PARALLEL-TEST',
      buildingId: acadBuilding.id,
      roomType: 'CONFERENCE_HALL',
      description: 'Generic testing room under IGNOU Academic Block for Parallel Technical Sessions.',
      avEquipment: [],
      isActive: true,
    });
  }

  // 3. Create Tracks
  const ensureTrack = async (name: string, displayOrder: number) => {
    const existing = await prisma.programmeTrack.findUnique({
      where: { conferenceEditionId_name: { conferenceEditionId: edition.id, name } },
    });
    if (existing) return existing;
    return programmeService.createTrack(adminContext, { name, displayOrder, isActive: true });
  };

  const trackMain = await ensureTrack('Main Conference & Workshops', 1);
  const trackParallel = await ensureTrack('Parallel Technical Sessions', 2);
  const trackBreaks = await ensureTrack('Breaks & Hospitality', 3);

  // 4. Create / Reuse Speakers (NO login accounts or invitations sent)
  const speakerRole = await prisma.conferenceRole.findUniqueOrThrow({
    where: { conferenceEditionId_code: { conferenceEditionId: edition.id, code: 'SPEAKER' } },
  });

  const speakerProfilesByKey = new Map<string, string>();
  let speakersCreated = 0;
  let speakersReused = 0;

  for (const [mapKey, sp] of Object.entries(SPEAKERS)) {
    const email = `speaker.${sp.key}@agriconai2026.test.local`;
    let user = await prisma.user.findUnique({ where: { normalizedEmail: email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          normalizedEmail: email,
          name: sp.name,
          status: 'ACTIVE',
        },
      });
    }

    let membership = await prisma.conferenceMembership.findUnique({
      where: { userId_conferenceEditionId: { userId: user.id, conferenceEditionId: edition.id } },
    });
    if (!membership) {
      membership = await prisma.conferenceMembership.create({
        data: {
          userId: user.id,
          conferenceEditionId: edition.id,
          registrationId: `SPK-${sp.key.toUpperCase()}`,
          status: 'ACTIVE',
        },
      });
      await prisma.membershipRole.create({
        data: {
          membershipId: membership.id,
          conferenceRoleId: speakerRole.id,
          conferenceEditionId: edition.id,
        },
      });
    }

    let profile = await prisma.speakerProfile.findUnique({
      where: { membershipId: membership.id },
    });
    if (!profile) {
      profile = await prisma.speakerProfile.create({
        data: {
          conferenceEditionId: edition.id,
          membershipId: membership.id,
          displayName: sp.name,
          designation: sp.designation,
          affiliation: sp.affiliation,
          status: 'CONFIRMED',
        },
      });
      speakersCreated += 1;
    } else {
      speakersReused += 1;
    }
    speakerProfilesByKey.set(mapKey, profile.id);
  }

  // 5. Create & Publish Sessions Idempotently via AdminProgrammeService
  let sessionsCreated = 0;
  let sessionsReused = 0;
  let sessionsPublished = 0;

  for (const def of SESSIONS) {
    const roomId = def.venue === 'conv' ? convRoom.id : acadRoom.id;
    const trackId =
      def.track === 'main' ? trackMain.id : def.track === 'parallel' ? trackParallel.id : trackBreaks.id;

    let session = await prisma.session.findFirst({
      where: {
        conferenceEditionId: edition.id,
        title: def.title,
        sessionDate: new Date(`${def.sessionDate}T00:00:00.000Z`),
      },
    });

    if (!session) {
      session = await programmeService.createSession(adminContext, {
        title: def.title,
        shortDescription: def.shortDescription,
        description: def.description,
        sessionType: def.sessionType,
        trackId,
        roomId,
        sessionDate: def.sessionDate,
        startTime: def.startIso,
        endTime: def.endIso,
        timezone: TIMEZONE,
        status: 'DRAFT',
        displayOrder: def.displayOrder,
      });
      sessionsCreated += 1;
    } else {
      sessionsReused += 1;
    }

    if (def.speakerKeys) {
      for (let i = 0; i < def.speakerKeys.length; i += 1) {
        const key = def.speakerKeys[i];
        if (!key) continue;
        const spDef = SPEAKERS[key];
        const profileId = speakerProfilesByKey.get(key);
        if (!profileId || !spDef) continue;
        const alreadyAssigned = await prisma.sessionSpeaker.findUnique({
          where: {
            sessionId_speakerProfileId: {
              sessionId: session.id,
              speakerProfileId: profileId,
            },
          },
        });
        if (!alreadyAssigned) {
          await programmeService.assignSpeaker(adminContext, session.id, {
            speakerProfileId: profileId,
            role: spDef.role,
            displayOrder: i,
            isModerator: Boolean(spDef.isModerator),
          });
        }
      }
    }

    if (session.status !== 'PUBLISHED') {
      await programmeService.transitionStatus(adminContext, session.id, { status: 'PUBLISHED' });
      sessionsPublished += 1;
    }
  }

  return {
    edition: { id: edition.id, name: edition.name, editionCode: edition.editionCode, timezone: edition.timezone },
    removedSeparateEdition,
    junkVenuesDeleted: junkVenuesDeleted.count,
    venues: {
      conventionCentre: { id: venueConv.id, lat: Number(venueConv.latitude), lng: Number(venueConv.longitude) },
      academicBlock: { id: venueAcad.id, lat: Number(venueAcad.latitude), lng: Number(venueAcad.longitude) },
    },
    rooms: { convRoomId: convRoom.id, acadRoomId: acadRoom.id },
    speakersCreated,
    speakersReused,
    sessionsCreated,
    sessionsReused,
    sessionsPublished,
  };
}

runAgriConAISeed()
  .then((summary) => {
    console.log(JSON.stringify(summary, null, 2));
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
