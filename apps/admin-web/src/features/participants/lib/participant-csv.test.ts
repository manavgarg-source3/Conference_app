import { describe, expect, it } from 'vitest';
import { parseParticipantCsv, validateParticipantCsvRows } from './participant-csv';

const header = 'name,email,registrationId,participantCategory,affiliation';

describe('participant CSV import', () => {
  it('parses BOM, CRLF, quoted commas and escaped quotes', () => {
    const rows = parseParticipantCsv(`\uFEFF${header}\r\n"Jane, A.",jane@example.com,reg-1,RESEARCHER,"Institute ""North"""`);
    expect(rows).toEqual([{ rowNumber: 2, values: { name: 'Jane, A.', email: 'jane@example.com', registrationId: 'reg-1', participantCategory: 'RESEARCHER', affiliation: 'Institute "North"' } }]);
  });

  it('rejects missing, duplicate, unsupported and oversized columns/rows', () => {
    expect(() => parseParticipantCsv('name,email\nJane,jane@example.com')).toThrow(/Required columns/);
    expect(() => parseParticipantCsv(`${header},email\nJane,jane@example.com,reg-1,RESEARCHER,Institute,jane@example.com`)).toThrow(/duplicate column/);
    expect(() => parseParticipantCsv(`${header},password\nJane,jane@example.com,reg-1,RESEARCHER,Institute,secret`)).toThrow(/Unsupported CSV columns/);
    expect(() => parseParticipantCsv(`${header}\n${Array.from({ length: 101 }, (_, index) => `Jane${index},jane${index}@example.com,reg-${index},RESEARCHER`).join('\n')}`)).toThrow(/at most 100/);
  });

  it('validates rows and flags duplicate emails and registration IDs locally', () => {
    const rows = parseParticipantCsv(`${header}\nJane,jane@example.com,reg-1,RESEARCHER\nJohn,JANE@example.com,reg-2,RESEARCHER\nSam,sam@example.com,REG-1,RESEARCHER\nBad,not-email,reg-3,RESEARCHER`);
    const result = validateParticipantCsvRows(rows);
    expect(result.map(({ errorCode }) => errorCode)).toEqual([undefined, 'DUPLICATE_EMAIL_IN_FILE', 'DUPLICATE_REGISTRATION_ID_IN_FILE', 'ROW_INVALID']);
  });
});
