import { AppError } from '../../common/errors/app-error.js';

export const PARTICIPANT_PASS_TYPES = ['CONFERENCE_ONLY', 'WORKSHOP_ONLY', 'BOTH'] as const;
export type ParticipantPassType = (typeof PARTICIPANT_PASS_TYPES)[number];

export type AttendanceGateType = 'ALL' | 'CONFERENCE' | 'WORKSHOP';

const PASS_TYPE_ALIASES: Record<string, ParticipantPassType> = {
  CONFERENCE_ONLY: 'CONFERENCE_ONLY',
  CONFERENCE: 'CONFERENCE_ONLY',
  'CONFERENCE ONLY': 'CONFERENCE_ONLY',
  'CONFERENCE-ONLY': 'CONFERENCE_ONLY',
  WORKSHOP_ONLY: 'WORKSHOP_ONLY',
  WORKSHOP: 'WORKSHOP_ONLY',
  'WORKSHOP ONLY': 'WORKSHOP_ONLY',
  'WORKSHOP-ONLY': 'WORKSHOP_ONLY',
  BOTH: 'BOTH',
  ALL: 'BOTH',
  FULL: 'BOTH',
  FULL_ACCESS: 'BOTH',
  'CONFERENCE + WORKSHOP': 'BOTH',
  'CONFERENCE & WORKSHOP': 'BOTH',
  'CONFERENCE AND WORKSHOP': 'BOTH',
};

export function normalizePassTypeInput(value: unknown): ParticipantPassType | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const normalizedKey = trimmed.toUpperCase().replace(/\s+/g, ' ');
  return PASS_TYPE_ALIASES[normalizedKey] ?? null;
}

export function isValidPassType(value: unknown): value is ParticipantPassType {
  return typeof value === 'string' && (PARTICIPANT_PASS_TYPES as readonly string[]).includes(value);
}

export function formatPassTypeLabel(passType: ParticipantPassType): string {
  switch (passType) {
    case 'CONFERENCE_ONLY':
      return 'Conference Only';
    case 'WORKSHOP_ONLY':
      return 'Workshop Only';
    case 'BOTH':
      return 'Conference + Workshop';
  }
}

export function assertPassTypeAllowsSession(passType: ParticipantPassType, sessionType: string): void {
  const isWorkshop = sessionType === 'WORKSHOP';
  if (isWorkshop && passType === 'CONFERENCE_ONLY') {
    throw new AppError(
      'Access denied: This participant has a Conference Only pass and cannot check in to a Workshop session.',
      403,
      'PASS_TYPE_NOT_ELIGIBLE',
    );
  }
  if (!isWorkshop && passType === 'WORKSHOP_ONLY') {
    throw new AppError(
      'Access denied: This participant has a Workshop Only pass and cannot check in to a Conference session.',
      403,
      'PASS_TYPE_NOT_ELIGIBLE',
    );
  }
}

export function assertPassTypeAllowsGate(passType: ParticipantPassType, gateType: AttendanceGateType): void {
  if (gateType === 'CONFERENCE' && passType === 'WORKSHOP_ONLY') {
    throw new AppError(
      'Access denied: This participant has a Workshop Only pass and is not eligible for the Conference gate.',
      403,
      'PASS_TYPE_NOT_ELIGIBLE',
    );
  }
  if (gateType === 'WORKSHOP' && passType === 'CONFERENCE_ONLY') {
    throw new AppError(
      'Access denied: This participant has a Conference Only pass and is not eligible for the Workshop gate.',
      403,
      'PASS_TYPE_NOT_ELIGIBLE',
    );
  }
}
