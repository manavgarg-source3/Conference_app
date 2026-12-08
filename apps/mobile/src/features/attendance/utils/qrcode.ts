/**
 * Pure TypeScript QR Code generator (ISO/IEC 18004).
 * Generates a 2D boolean matrix where true = dark module and false = light module.
 * No external dependencies or native libraries required.
 */

// Galois Field GF(256) with primitive polynomial 0x11d (285)
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    EXP[i + 255] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
})();

function gfMul(x: number, y: number): number {
  if (x === 0 || y === 0) return 0;
  return EXP[LOG[x] + LOG[y]];
}

function polyMul(p1: Uint8Array, p2: Uint8Array): Uint8Array {
  const result = new Uint8Array(p1.length + p2.length - 1);
  for (let i = 0; i < p1.length; i++) {
    for (let j = 0; j < p2.length; j++) {
      result[i + j] ^= gfMul(p1[i], p2[j]);
    }
  }
  return result;
}

function polyRest(dividend: Uint8Array, divisor: Uint8Array): Uint8Array {
  const result = new Uint8Array(dividend);
  for (let i = 0; i <= result.length - divisor.length; i++) {
    const coef = result[i];
    if (coef !== 0) {
      for (let j = 0; j < divisor.length; j++) {
        result[i + j] ^= gfMul(divisor[j], coef);
      }
    }
  }
  return result.slice(result.length - divisor.length + 1);
}

function getGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    poly = new Uint8Array(polyMul(poly, new Uint8Array([1, EXP[i]])));
  }
  return poly;
}

function stringToUtf8Bytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0xd800 || code >= 0xe000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      i++;
      code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    }
  }
  return bytes;
}

// Version table constants for QR code: capacity and EC info for Level L and M
interface VersionInfo {
  version: number;
  totalBytes: number;
  dataBytes: number;
  ecBytes: number;
  numBlocks: number;
  alignment: number[];
}

const VERSIONS: VersionInfo[] = [
  { version: 1, totalBytes: 26, dataBytes: 19, ecBytes: 7, numBlocks: 1, alignment: [] },
  { version: 2, totalBytes: 44, dataBytes: 34, ecBytes: 10, numBlocks: 1, alignment: [6, 18] },
  { version: 3, totalBytes: 70, dataBytes: 55, ecBytes: 15, numBlocks: 1, alignment: [6, 22] },
  { version: 4, totalBytes: 100, dataBytes: 80, ecBytes: 20, numBlocks: 1, alignment: [6, 26] },
  { version: 5, totalBytes: 134, dataBytes: 108, ecBytes: 26, numBlocks: 1, alignment: [6, 30] },
  { version: 6, totalBytes: 172, dataBytes: 136, ecBytes: 36, numBlocks: 2, alignment: [6, 34] },
  { version: 7, totalBytes: 196, dataBytes: 156, ecBytes: 40, numBlocks: 2, alignment: [6, 22, 38] },
  { version: 8, totalBytes: 242, dataBytes: 194, ecBytes: 48, numBlocks: 2, alignment: [6, 24, 42] },
  { version: 9, totalBytes: 292, dataBytes: 232, ecBytes: 60, numBlocks: 2, alignment: [6, 26, 46] },
  { version: 10, totalBytes: 346, dataBytes: 274, ecBytes: 72, numBlocks: 4, alignment: [6, 28, 50] },
  { version: 11, totalBytes: 404, dataBytes: 324, ecBytes: 80, numBlocks: 4, alignment: [6, 30, 54] },
  { version: 12, totalBytes: 466, dataBytes: 370, ecBytes: 96, numBlocks: 4, alignment: [6, 32, 58] },
  { version: 13, totalBytes: 532, dataBytes: 428, ecBytes: 104, numBlocks: 4, alignment: [6, 34, 62] },
];

export function encodeQRCode(text: string): boolean[][] {
  const textBytes = stringToUtf8Bytes(text);

  // Find smallest version that fits textBytes in byte mode (4 bits mode + 8/16 bits length + text)
  let selectedVersion: VersionInfo | null = null;
  for (const v of VERSIONS) {
    const lengthBits = v.version < 10 ? 8 : 16;
    const requiredBits = 4 + lengthBits + textBytes.length * 8;
    const availableBits = v.dataBytes * 8;
    if (requiredBits <= availableBits) {
      selectedVersion = v;
      break;
    }
  }

  if (!selectedVersion) {
    throw new RangeError('QR content exceeds the supported maximum size.');
  }

  const { version, totalBytes, dataBytes, ecBytes, numBlocks, alignment } = selectedVersion;
  const size = 17 + 4 * version;

  // 1. Bit Buffer encoding: Byte mode (0100)
  const bits: number[] = [];
  function pushBits(val: number, len: number) {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  }

  pushBits(0b0100, 4); // Byte mode indicator
  const lengthBits = version < 10 ? 8 : 16;
  pushBits(textBytes.length, lengthBits);
  for (let i = 0; i < textBytes.length; i++) {
    pushBits(textBytes[i], 8);
  }

  // Terminator
  const maxDataBits = dataBytes * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, terminatorLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Pad bytes 0xEC, 0x11
  const padPatterns = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxDataBits) {
    pushBits(padPatterns[padIdx % 2], 8);
    padIdx++;
  }

  // Convert bits to data bytes
  const dataByteList = new Uint8Array(dataBytes);
  for (let i = 0; i < dataBytes; i++) {
    let byteVal = 0;
    for (let b = 0; b < 8; b++) {
      byteVal = (byteVal << 1) | bits[i * 8 + b];
    }
    dataByteList[i] = byteVal;
  }

  // 2. Error Correction Codewords (Reed-Solomon)
  const dataPerBlock = Math.floor(dataBytes / numBlocks);
  const ecPerBlock = Math.floor(ecBytes / numBlocks);
  const longBlockCount = dataBytes % numBlocks;
  const shortBlockCount = numBlocks - longBlockCount;
  const genPoly = getGeneratorPoly(ecPerBlock);

  const blocksData: Uint8Array[] = [];
  const blocksEC: Uint8Array[] = [];

  for (let b = 0; b < numBlocks; b++) {
    const start = b * dataPerBlock + Math.max(0, b - shortBlockCount);
    const blockLength = dataPerBlock + (b >= shortBlockCount ? 1 : 0);
    const blockData = dataByteList.slice(start, start + blockLength);
    blocksData.push(blockData);

    const padded = new Uint8Array(blockData.length + ecPerBlock);
    padded.set(blockData, 0);
    const ec = polyRest(padded, genPoly);
    blocksEC.push(ec);
  }

  // Interleave data and EC bytes
  const interleavedCodewords: number[] = [];
  const longestBlockLength = dataPerBlock + (longBlockCount > 0 ? 1 : 0);
  for (let i = 0; i < longestBlockLength; i++) {
    for (let b = 0; b < numBlocks; b++) {
      const codeword = blocksData[b]?.[i];
      if (codeword !== undefined) interleavedCodewords.push(codeword);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (let b = 0; b < numBlocks; b++) {
      interleavedCodewords.push(blocksEC[b]![i]!);
    }
  }
  const finalCodewords = Uint8Array.from(interleavedCodewords);
  if (finalCodewords.length !== totalBytes) {
    throw new Error('QR error-correction block layout is invalid.');
  }

  // 3. Matrix Construction
  const matrix: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );

  function setModule(r: number, c: number, val: boolean, func = true) {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      matrix[r][c] = val;
      if (func) isFunction[r][c] = true;
    }
  }

  // Finder patterns (top-left, top-right, bottom-left)
  function drawFinderPattern(row: number, col: number) {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const nr = row + r;
        const nc = col + c;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
          if (
            (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
            (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4)
          ) {
            setModule(nr, nc, true);
          } else {
            setModule(nr, nc, false);
          }
        }
      }
    }
  }

  drawFinderPattern(0, 0);
  drawFinderPattern(0, size - 7);
  drawFinderPattern(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const val = i % 2 === 0;
    if (!isFunction[6][i]) setModule(6, i, val);
    if (!isFunction[i][6]) setModule(i, 6, val);
  }

  // Alignment patterns
  for (let r = 0; r < alignment.length; r++) {
    for (let c = 0; c < alignment.length; c++) {
      const ar = alignment[r];
      const ac = alignment[c];
      // Alignment patterns on timing row/column are valid and must replace
      // those timing modules. Only omit the three positions covered by finder
      // patterns; checking isFunction here incorrectly drops them for v7+.
      if (
        (ar === 6 && ac === 6) ||
        (ar === 6 && ac === size - 7) ||
        (ar === size - 7 && ac === 6)
      ) continue;

      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isBlack =
            Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0);
          setModule(ar + dr, ac + dc, isBlack);
        }
      }
    }
  }

  // Dark module
  setModule(size - 8, 8, true);

  // Version information (required by QR readers for versions 7 and above).
  if (version >= 7) {
    let remainder = version;
    for (let i = 0; i < 12; i++) {
      remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
    }
    const versionBits = (version << 12) | remainder;
    for (let i = 0; i < 18; i++) {
      const bit = ((versionBits >>> i) & 1) === 1;
      const rowOrColumn = Math.floor(i / 3);
      const offset = size - 11 + (i % 3);
      setModule(rowOrColumn, offset, bit);
      setModule(offset, rowOrColumn, bit);
    }
  }

  // Reserve format information area
  for (let i = 0; i < 9; i++) {
    if (!isFunction[8][i]) isFunction[8][i] = true;
    if (!isFunction[i][8]) isFunction[i][8] = true;
    if (i < 8) {
      if (!isFunction[8][size - 1 - i]) isFunction[8][size - 1 - i] = true;
      if (!isFunction[size - 1 - i][8]) isFunction[size - 1 - i][8] = true;
    }
  }

  // 4. Place Data Codewords (zigzag traversal)
  let bitIdx = 0;
  const totalBitLen = totalBytes * 8;
  const allBits: boolean[] = [];
  for (let i = 0; i < totalBytes; i++) {
    const byte = finalCodewords[i];
    for (let b = 7; b >= 0; b--) {
      allBits.push(((byte >> b) & 1) === 1);
    }
  }

  let col = size - 1;
  let upward = true;

  while (col > 0) {
    if (col === 6) col--; // Skip timing column
    const rows = upward
      ? Array.from({ length: size }, (_, i) => size - 1 - i)
      : Array.from({ length: size }, (_, i) => i);

    for (const r of rows) {
      for (const c of [col, col - 1]) {
        if (!isFunction[r][c]) {
          const bitVal = bitIdx < totalBitLen ? allBits[bitIdx++] : false;
          // Apply standard mask 0: (row + col) % 2 === 0
          const mask = (r + c) % 2 === 0;
          matrix[r][c] = mask ? !bitVal : bitVal;
        }
      }
    }
    col -= 2;
    upward = !upward;
  }

  // 5. Format Information: Mask 000, Error Correction L (01) => Format bits 0x77c4
  // Format string for (L, Mask 0) with BCH error correction and XOR mask 0x5412 = 0x77c4
  const formatBits = 0x77c4;
  for (let i = 0; i < 15; i++) {
    const bit = ((formatBits >> (14 - i)) & 1) === 1;
    // Top-left format placement
    if (i < 6) matrix[8][i] = bit;
    else if (i === 6) matrix[8][7] = bit;
    else if (i === 7) matrix[8][8] = bit;
    else if (i === 8) matrix[7][8] = bit;
    else matrix[14 - i][8] = bit;

    // Split format placement
    if (i < 8) matrix[size - 1 - i][8] = bit;
    else matrix[8][size - 15 + i] = bit;
  }

  // Format information overlaps the always-dark module in the lower-left copy.
  matrix[size - 8]![8] = true;

  return matrix;
}
