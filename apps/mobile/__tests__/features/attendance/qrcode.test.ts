import { encodeQRCode } from '../../../src/features/attendance/utils/qrcode';

describe('encodeQRCode', () => {
  it('generates a valid square matrix for short registration strings', () => {
    const matrix = encodeQRCode('REG-1001-ALPHA');
    expect(Array.isArray(matrix)).toBe(true);
    const size = matrix.length;
    expect(size).toBeGreaterThanOrEqual(21);
    expect(matrix[0].length).toBe(size);

    // Verify top-left finder pattern 7x7
    // Center 3x3 must be true (black)
    expect(matrix[2][2]).toBe(true);
    expect(matrix[3][3]).toBe(true);
    expect(matrix[4][4]).toBe(true);
    // Outer border of finder pattern must be true
    expect(matrix[0][0]).toBe(true);
    expect(matrix[0][6]).toBe(true);
    expect(matrix[6][0]).toBe(true);
    expect(matrix[6][6]).toBe(true);
  });

  it('generates matrix for long JWT tokens (~220 chars)', () => {
    const longToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJtaWQiOiIxMjM0NTY3OC0xMjM0LTEyMzQtMTIzNC0xMjM0NTY3ODkwMTIiLCJlaWQiOiI4NzY1NDMyMS00MzIxLTQzMjEtNDMyMS0yMTA5ODc2NTQzMjEiLCJpc3MiOiJjb25mZXJlbmNlLXBsYXRmb3JtLWF0dGVuZGFuY2UiLCJhdWQiOiJhdHRlbmRhbmNlLXNjYW4ifQ.signature';
    const matrix = encodeQRCode(longToken);
    expect(Array.isArray(matrix)).toBe(true);
    const size = matrix.length;
    expect(size).toBeGreaterThanOrEqual(45);
    expect(matrix[0].length).toBe(size);
  });
});
