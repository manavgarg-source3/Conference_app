import type { CreateParticipantInput } from '../api/participant-types';
import { createParticipantFormSchema } from '../schemas/participant-schema';

export const participantCsvColumns = [
  'name', 'email', 'registrationId', 'participantCategory', 'passType', 'phone', 'affiliation', 'designation', 'department', 'country',
] as const;
const requiredColumns = ['name', 'email', 'registrationId', 'participantCategory'];

export interface ParsedParticipantCsvRow {
  rowNumber: number;
  values: Record<string, string>;
}

export interface ValidatedParticipantCsvRow {
  rowNumber: number;
  input?: CreateParticipantInput;
  errorFields: string[];
  errorCode?: string;
}

function parseCsvRecords(source: string): string[][] {
  const text = source.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let record: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]!;
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        cell += character;
      }
    } else if (character === '"') {
      if (cell.length !== 0) throw new Error('A quote must begin at the start of a CSV field.');
      quoted = true;
    } else if (character === ',') {
      record.push(cell);
      cell = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      record.push(cell);
      if (record.some((value) => value.length > 0)) records.push(record);
      record = [];
      cell = '';
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error('The CSV file contains an unclosed quoted field.');
  record.push(cell);
  if (record.some((value) => value.length > 0)) records.push(record);
  return records;
}

export function parseParticipantCsv(source: string): ParsedParticipantCsvRow[] {
  const records = parseCsvRecords(source);
  if (records.length < 2) throw new Error('The CSV file needs a header and at least one participant row.');
  const header = records[0]!.map((value) => value.trim());
  const duplicate = header.find((column, index) => header.indexOf(column) !== index);
  if (duplicate) throw new Error(`The CSV header contains the duplicate column “${duplicate}”.`);
  const missing = requiredColumns.filter((column) => !header.includes(column));
  if (missing.length) throw new Error(`Required columns are missing: ${missing.join(', ')}.`);
  const unsupported = header.filter((column) => !(participantCsvColumns as readonly string[]).includes(column));
  if (unsupported.length) throw new Error(`Unsupported CSV columns: ${unsupported.join(', ')}.`);
  if (records.length - 1 > 100) throw new Error('A CSV import can contain at most 100 data rows.');

  return records.slice(1).map((record, index) => {
    if (record.length > header.length) throw new Error(`CSV row ${index + 2} has more values than the header.`);
    const values: Record<string, string> = {};
    header.forEach((column, columnIndex) => { values[column] = (record[columnIndex] ?? '').trim(); });
    return { rowNumber: index + 2, values };
  });
}

export function validateParticipantCsvRows(rows: ParsedParticipantCsvRow[]): ValidatedParticipantCsvRow[] {
  const emails = new Set<string>();
  const registrationIds = new Set<string>();
  return rows.map(({ rowNumber, values }) => {
    const parsed = createParticipantFormSchema.safeParse(values);
    if (!parsed.success) {
      return { rowNumber, errorFields: [...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? 'row')))], errorCode: 'ROW_INVALID' };
    }
    const regId = (parsed.data.registrationId ?? '').toUpperCase();
    const input: CreateParticipantInput = {
      name: parsed.data.name,
      email: parsed.data.email,
      ...(regId ? { registrationId: regId } : {}),
      ...(parsed.data.participantCategory ? { participantCategory: parsed.data.participantCategory } : {}),
      ...(parsed.data.passType ? { passType: parsed.data.passType } : {}),
      ...(parsed.data.phone ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.affiliation ? { affiliation: parsed.data.affiliation } : {}),
      ...(parsed.data.designation ? { designation: parsed.data.designation } : {}),
      ...(parsed.data.department ? { department: parsed.data.department } : {}),
      ...(parsed.data.country ? { country: parsed.data.country } : {}),
    };
    const email = input.email.trim().toLowerCase();
    let errorCode: string | undefined;
    if (emails.has(email)) errorCode = 'DUPLICATE_EMAIL_IN_FILE';
    else emails.add(email);
    if (regId) {
      if (registrationIds.has(regId)) errorCode = 'DUPLICATE_REGISTRATION_ID_IN_FILE';
      else registrationIds.add(regId);
    }
    return { rowNumber, input, errorFields: errorCode ? [errorCode] : [], ...(errorCode ? { errorCode } : {}) };
  });
}
