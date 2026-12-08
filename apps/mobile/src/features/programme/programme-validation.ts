import type { DelayScope, SessionStatus, SessionType } from '../../types/programme';

export interface SessionFormValues {
  title: string;
  shortDescription: string;
  description: string;
  sessionType: SessionType;
  trackId: string;
  roomId: string;
  sessionDate: string;
  startTimeText: string;
  endTimeText: string;
  status: SessionStatus;
  displayOrder: string;
}

export interface TrackFormValues {
  name: string;
  description: string;
  displayOrder: string;
  isActive: boolean;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateSessionForm(
  values: SessionFormValues,
  options: { mode: 'create' | 'edit' }
): Record<string, string> {
  const errors: Record<string, string> = {};

  const title = values.title.trim();
  if (!title) {
    errors.title = 'Session title is required.';
  } else if (title.length > 255) {
    errors.title = 'Session title cannot exceed 255 characters.';
  }

  if (values.shortDescription.trim().length > 500) {
    errors.shortDescription = 'Short summary cannot exceed 500 characters.';
  }

  if (values.description.trim().length > 10000) {
    errors.description = 'Description cannot exceed 10000 characters.';
  }

  const dateText = values.sessionDate.trim();
  if (dateText && !isValidCalendarDate(dateText)) {
    errors.sessionDate = 'Date must be a valid YYYY-MM-DD value.';
  }

  const startText = values.startTimeText.trim();
  const endText = values.endTimeText.trim();

  if (startText && !TIME_PATTERN.test(startText)) {
    errors.startTimeText = 'Start time must use 24-hour HH:MM format (e.g. 09:30).';
  }
  if (endText && !TIME_PATTERN.test(endText)) {
    errors.endTimeText = 'End time must use 24-hour HH:MM format (e.g. 11:00).';
  }

  if ((startText || endText) && !dateText) {
    errors.sessionDate = 'Session date is required when setting start or end times.';
  }

  if (startText && !endText) {
    errors.endTimeText = 'End time is required when a start time is provided.';
  } else if (!startText && endText) {
    errors.startTimeText = 'Start time is required when an end time is provided.';
  } else if (
    startText &&
    endText &&
    TIME_PATTERN.test(startText) &&
    TIME_PATTERN.test(endText) &&
    endText <= startText
  ) {
    errors.endTimeText = 'End time must be after start time.';
  }

  if (options.mode === 'create' && values.status === 'SCHEDULED') {
    if (!dateText) {
      errors.sessionDate = 'Scheduled sessions require a date.';
    }
    if (!startText) {
      errors.startTimeText = 'Scheduled sessions require a start time.';
    }
    if (!endText) {
      errors.endTimeText = 'Scheduled sessions require an end time.';
    }
  }

  const parsedOrder = Number.parseInt(values.displayOrder.trim() || '0', 10);
  if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
    errors.displayOrder = 'Display order must be 0 or greater.';
  }

  return errors;
}

export function validateTrackForm(values: TrackFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = values.name.trim();
  if (!name) {
    errors.name = 'Track name is required.';
  } else if (name.length > 200) {
    errors.name = 'Track name cannot exceed 200 characters.';
  }

  if (values.description.trim().length > 2000) {
    errors.description = 'Description cannot exceed 2000 characters.';
  }

  const parsedOrder = Number.parseInt(values.displayOrder.trim() || '0', 10);
  if (Number.isNaN(parsedOrder) || parsedOrder < 0) {
    errors.displayOrder = 'Display order must be 0 or greater.';
  }

  return errors;
}

export interface DelayFormValues {
  delayMinutesText: string;
  scope: DelayScope;
  fromSessionId: string;
  sessionDate: string;
  reason: string;
}

export function validateDelayForm(values: DelayFormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmedMins = values.delayMinutesText.trim();
  const mins = Number(trimmedMins);
  if (!trimmedMins || !Number.isInteger(mins) || mins < 1 || mins > 720) {
    errors.delayMinutesText = 'Delay must be a whole number between 1 and 720 minutes.';
  }

  if (values.scope === 'FROM_SESSION' && !values.fromSessionId.trim()) {
    errors.fromSessionId = 'Please select the starting session.';
  }

  if (values.scope === 'ALL_ON_DATE') {
    const dateVal = values.sessionDate.trim();
    if (!dateVal || !isValidCalendarDate(dateVal)) {
      errors.sessionDate = 'Please enter a valid date in YYYY-MM-DD format.';
    }
  }

  if (values.reason.trim().length > 300) {
    errors.reason = 'Reason cannot exceed 300 characters.';
  }

  return errors;
}
