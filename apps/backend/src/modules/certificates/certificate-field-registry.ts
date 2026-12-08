export type CertificateFieldCategory =
  | 'RECIPIENT'
  | 'CONFERENCE'
  | 'PARTICIPATION'
  | 'CERTIFICATE'
  | 'CUSTOM';

export type CertificateFieldDataType = 'STRING' | 'DATE' | 'STATIC_TEXT';

export interface CertificateFieldSourceDefinition {
  sourceKey: string;
  category: CertificateFieldCategory;
  label: string;
  dataType: CertificateFieldDataType;
  description: string;
  applicableRecipientTypes: Array<'PARTICIPANT' | 'SPEAKER' | 'VOLUNTEER' | 'ALL'>;
  formattingRule: string;
  requiredForIssuance: boolean;
  available: boolean;
  sampleValue: string;
  longSampleValue: string;
}

export const CERTIFICATE_FIELD_REGISTRY: readonly CertificateFieldSourceDefinition[] = [
  {
    sourceKey: 'recipient.fullName',
    category: 'RECIPIENT',
    label: 'Recipient Full Name',
    dataType: 'STRING',
    description: 'Full display name of the authenticated conference member.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Trimmed UTF-8 text; supports auto-shrink and line wrapping.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Dr. Aarav Sharma',
    longSampleValue: 'Prof. Dr. Venkatanarasimharajuvaripeta Subramanian-Chandrasekharan',
  },
  {
    sourceKey: 'recipient.firstName',
    category: 'RECIPIENT',
    label: 'Recipient First Name',
    dataType: 'STRING',
    description: 'Derived first token of User.name.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'First whitespace-delimited segment of full name.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Aarav',
    longSampleValue: 'Venkatanarasimharajuvaripeta',
  },
  {
    sourceKey: 'recipient.lastName',
    category: 'RECIPIENT',
    label: 'Recipient Last Name',
    dataType: 'STRING',
    description: 'Derived remainder of User.name after the first token.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Remaining segments after first name; empty if single-word name.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Sharma',
    longSampleValue: 'Subramanian-Chandrasekharan',
  },
  {
    sourceKey: 'recipient.email',
    category: 'RECIPIENT',
    label: 'Recipient Email',
    dataType: 'STRING',
    description: 'Verified email address on the recipient User account.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Lowercase email string.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'aarav.sharma@ignou.ac.in',
    longSampleValue: 'dr.v.subramanian.chandrasekharan@agricultural-research-institute.org.in',
  },
  {
    sourceKey: 'recipient.registrationId',
    category: 'RECIPIENT',
    label: 'Registration ID',
    dataType: 'STRING',
    description: 'ConferenceMembership.registrationId assigned to this edition.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Monospace-friendly registration identifier.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'IIIC2027-DEL-0412',
    longSampleValue: 'IIIC2027-INTERNATIONAL-DELEGATE-REG-000412',
  },
  {
    sourceKey: 'recipient.participantCategory',
    category: 'RECIPIENT',
    label: 'Participant Category',
    dataType: 'STRING',
    description: 'Assigned ParticipantCategory or ParticipantProfile category label.',
    applicableRecipientTypes: ['PARTICIPANT'],
    formattingRule: 'Title-cased category name.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Research Scholar',
    longSampleValue: 'International Keynote Delegate & Fellow',
  },
  {
    sourceKey: 'conference.name',
    category: 'CONFERENCE',
    label: 'Conference Name',
    dataType: 'STRING',
    description: 'Official name of the active ConferenceEdition.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Official edition title.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'IGNOU Innovation Information Conclave 2027',
    longSampleValue: 'International Conference on Artificial Intelligence in Sustainable Agriculture 2027',
  },
  {
    sourceKey: 'conference.edition',
    category: 'CONFERENCE',
    label: 'Conference Edition Code',
    dataType: 'STRING',
    description: 'Edition code and year of the ConferenceEdition.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Uppercase edition code.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'IIIC-2027',
    longSampleValue: 'AGRICON-AI-EDITION-2027-NEW-DELHI',
  },
  {
    sourceKey: 'conference.startDate',
    category: 'CONFERENCE',
    label: 'Conference Start Date',
    dataType: 'DATE',
    description: 'Formatted ConferenceEdition.startDate in edition timezone.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Medium localized date (e.g. Jan 12, 2027).',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Jan 12, 2027',
    longSampleValue: 'Tuesday, January 12, 2027 (IST)',
  },
  {
    sourceKey: 'conference.endDate',
    category: 'CONFERENCE',
    label: 'Conference End Date',
    dataType: 'DATE',
    description: 'Formatted ConferenceEdition.endDate in edition timezone.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Medium localized date.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Jan 14, 2027',
    longSampleValue: 'Thursday, January 14, 2027 (IST)',
  },
  {
    sourceKey: 'conference.location',
    category: 'CONFERENCE',
    label: 'Conference Location / Venue',
    dataType: 'STRING',
    description: 'ConferenceEdition.venueName or venueAddress.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Venue name and city where configured.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'IGNOU Convention Centre, New Delhi',
    longSampleValue: 'Dr. B. R. Ambedkar Convention Centre, IGNOU Maidan Garhi, New Delhi 110068',
  },
  {
    sourceKey: 'participation.sessionName',
    category: 'PARTICIPATION',
    label: 'Session Name',
    dataType: 'STRING',
    description: 'Title of the Programme Session (for session/speaker certificates).',
    applicableRecipientTypes: ['PARTICIPANT', 'SPEAKER'],
    formattingRule: 'Session title from Programme Session.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Keynote: Generative AI for Precision Farming',
    longSampleValue: 'Plenary Symposium on Multi-Modal Foundation Models for Climate-Resilient Agriculture',
  },
  {
    sourceKey: 'participation.speakerRole',
    category: 'PARTICIPATION',
    label: 'Speaker Role',
    dataType: 'STRING',
    description: 'Assigned SpeakerSessionRole on SessionSpeaker.',
    applicableRecipientTypes: ['SPEAKER'],
    formattingRule: 'Formatted role (e.g. Keynote Speaker, Panelist).',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Keynote Speaker',
    longSampleValue: 'Distinguished Keynote Speaker & Session Moderator',
  },
  {
    sourceKey: 'participation.volunteerRole',
    category: 'PARTICIPATION',
    label: 'Volunteer Team / Role',
    dataType: 'STRING',
    description: 'Assigned VolunteerTeamMember role & team name.',
    applicableRecipientTypes: ['VOLUNTEER'],
    formattingRule: 'Volunteer team & role label.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Programme Hospitality Lead',
    longSampleValue: 'Senior Delegate Registration & Programme Operations Coordinator',
  },
  {
    sourceKey: 'certificate.type',
    category: 'CERTIFICATE',
    label: 'Certificate Type',
    dataType: 'STRING',
    description: 'Logical certificate classification (resolved during Phase 2 issuance).',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Human-readable certificate category.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Certificate of Participation',
    longSampleValue: 'Certificate of Distinguished Scientific Contribution & Participation',
  },
  {
    sourceKey: 'certificate.number',
    category: 'CERTIFICATE',
    label: 'Certificate Serial Number',
    dataType: 'STRING',
    description: 'Unique verifiable certificate number assigned at Phase 2 issuance.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Uppercase alphanumeric serial code.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'CERT-IIIC2027-000184',
    longSampleValue: 'CERT-IIIC2027-VERIFY-9F8A-000184-NEWDELHI',
  },
  {
    sourceKey: 'certificate.verificationQr',
    category: 'CERTIFICATE',
    label: 'Verification QR Code',
    dataType: 'STRING',
    description: 'Scannable verification QR encoding the privacy-safe HTTPS verification URL.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Square QR code matrix; never embeds personal data.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'https://conference.local/verify/SAMPLE_TOKEN',
    longSampleValue: 'https://conference.local/verify/SAMPLE_VERIFICATION_TOKEN_123456',
  },
  {
    sourceKey: 'custom.staticText',
    category: 'CUSTOM',
    label: 'Static Custom Text',
    dataType: 'STATIC_TEXT',
    description: 'Fixed text configured by the administrator on the template.',
    applicableRecipientTypes: ['ALL'],
    formattingRule: 'Rendered verbatim as authored.',
    requiredForIssuance: false,
    available: true,
    sampleValue: 'Awarded in recognition of active participation',
    longSampleValue: 'Awarded in recognition of distinguished contribution and active scholarly participation',
  },
] as const;

const SOURCE_KEY_SET = new Set(CERTIFICATE_FIELD_REGISTRY.map((f) => f.sourceKey));

export function isValidCertificateSourceKey(sourceKey: string): boolean {
  return SOURCE_KEY_SET.has(sourceKey);
}

export function getCertificateFieldDefinition(
  sourceKey: string
): CertificateFieldSourceDefinition | undefined {
  return CERTIFICATE_FIELD_REGISTRY.find((f) => f.sourceKey === sourceKey);
}

export function resolvePreviewFieldValues(params: {
  conferenceName: string;
  editionCode: string;
  startDate: Date;
  endDate: Date;
  timezone: string;
  venueName?: string | null;
  longNameMode?: boolean;
}): Record<string, string> {
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone: params.timezone || 'UTC',
      dateStyle: 'medium',
    }).format(d);

  const values: Record<string, string> = {};
  for (const field of CERTIFICATE_FIELD_REGISTRY) {
    values[field.sourceKey] = params.longNameMode ? field.longSampleValue : field.sampleValue;
  }

  values['conference.name'] = params.conferenceName;
  values['conference.edition'] = params.editionCode;
  values['conference.startDate'] = fmt(params.startDate);
  values['conference.endDate'] = fmt(params.endDate);
  if (params.venueName) {
    values['conference.location'] = params.venueName;
  }
  return values;
}
