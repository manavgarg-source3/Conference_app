import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import type { CertificateAssetKind, PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';

export const CERTIFICATE_ASSET_LIMITS = {
  BACKGROUND_MAX_BYTES: 10 * 1024 * 1024, // 10 MB
  AUTHORITY_MAX_BYTES: 2 * 1024 * 1024,   // 2 MB for signature / seal
  MIN_BACKGROUND_DIM_PX: 200,
  MIN_AUTHORITY_DIM_PX: 32,
  MAX_DIMENSION_PX: 8000,
  MAX_PIXEL_COUNT: 25_000_000, // 25 megapixels (decompression-bomb protection)
} as const;

const STORAGE_DIR = path.resolve(
  process.env.CERTIFICATE_ASSET_STORAGE_DIR ??
    path.join(import.meta.dirname, '../../../storage/certificate-assets')
);

export function certificateAssetStorageDirectory(): string {
  return STORAGE_DIR;
}

export interface ValidatedImageMetadata {
  mimeType: 'image/png' | 'image/jpeg';
  extension: 'png' | 'jpg';
  widthPx: number;
  heightPx: number;
  byteSize: number;
  sha256: string;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function parsePngDimensions(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new AppError('Invalid PNG file signature.', 400, 'INVALID_IMAGE_SIGNATURE');
  }
  const chunkType = bytes.subarray(12, 16).toString('ascii');
  if (chunkType !== 'IHDR') {
    throw new AppError('Malformed PNG header (missing IHDR chunk).', 400, 'MALFORMED_IMAGE');
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  return { width, height };
}

function parseJpegDimensions(bytes: Buffer): { width: number; height: number } {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw new AppError('Invalid JPEG file signature.', 400, 'INVALID_IMAGE_SIGNATURE');
  }
  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === undefined) break;
    // Skip padding 0xFF
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);
    if (isSof) {
      if (offset + 9 > bytes.length) break;
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      return { width, height };
    }
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (offset + 4 > bytes.length) break;
    const segmentLength = bytes.readUInt16BE(offset + 2);
    if (segmentLength < 2) break;
    offset += 2 + segmentLength;
  }
  throw new AppError('Malformed JPEG image (dimensions not found).', 400, 'MALFORMED_IMAGE');
}

/**
 * Validates raw uploaded image bytes via binary magic signature, structural dimensions,
 * decompression-bomb pixel ceiling, and full PDF-lib image decoder verification.
 */
export async function validateCertificateImageBytes(
  bytes: Buffer,
  kind: CertificateAssetKind
): Promise<ValidatedImageMetadata> {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0) {
    throw new AppError('Image payload cannot be empty.', 400, 'EMPTY_IMAGE_UPLOAD');
  }

  const maxBytes =
    kind === 'BACKGROUND'
      ? CERTIFICATE_ASSET_LIMITS.BACKGROUND_MAX_BYTES
      : CERTIFICATE_ASSET_LIMITS.AUTHORITY_MAX_BYTES;

  if (bytes.length > maxBytes) {
    throw new AppError(
      `Image exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`,
      413,
      'IMAGE_TOO_LARGE'
    );
  }

  let mimeType: 'image/png' | 'image/jpeg';
  let extension: 'png' | 'jpg';
  let dims: { width: number; height: number };

  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    mimeType = 'image/png';
    extension = 'png';
    dims = parsePngDimensions(bytes);
  } else if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    mimeType = 'image/jpeg';
    extension = 'jpg';
    dims = parseJpegDimensions(bytes);
  } else {
    throw new AppError(
      'Unsupported image format. Please upload a valid PNG (recommended) or JPEG file.',
      400,
      'UNSUPPORTED_IMAGE_FORMAT'
    );
  }

  const minDim =
    kind === 'BACKGROUND'
      ? CERTIFICATE_ASSET_LIMITS.MIN_BACKGROUND_DIM_PX
      : CERTIFICATE_ASSET_LIMITS.MIN_AUTHORITY_DIM_PX;

  if (
    !Number.isFinite(dims.width) ||
    !Number.isFinite(dims.height) ||
    dims.width <= 0 ||
    dims.height <= 0
  ) {
    throw new AppError('Image has zero or invalid dimensions.', 400, 'INVALID_IMAGE_DIMENSIONS');
  }

  if (dims.width < minDim || dims.height < minDim) {
    throw new AppError(
      `Image dimensions (${dims.width}x${dims.height}) are smaller than minimum ${minDim}x${minDim}px.`,
      400,
      'IMAGE_DIMENSIONS_TOO_SMALL'
    );
  }

  if (
    dims.width > CERTIFICATE_ASSET_LIMITS.MAX_DIMENSION_PX ||
    dims.height > CERTIFICATE_ASSET_LIMITS.MAX_DIMENSION_PX ||
    dims.width * dims.height > CERTIFICATE_ASSET_LIMITS.MAX_PIXEL_COUNT
  ) {
    throw new AppError(
      'Image dimensions exceed security limits (max 8000px or 25 megapixels).',
      400,
      'IMAGE_DIMENSIONS_TOO_LARGE'
    );
  }

  // Decode via pdf-lib so corrupted/truncated PNG/JPEG streams fail immediately at upload time
  try {
    const probeDoc = await PDFDocument.create();
    if (mimeType === 'image/png') {
      await probeDoc.embedPng(bytes);
    } else {
      await probeDoc.embedJpg(bytes);
    }
  } catch {
    throw new AppError('Corrupted or unsupported PNG/JPEG image stream.', 400, 'CORRUPTED_IMAGE');
  }

  const sha256 = createHash('sha256').update(bytes).digest('hex');

  return {
    mimeType,
    extension,
    widthPx: dims.width,
    heightPx: dims.height,
    byteSize: bytes.length,
    sha256,
  };
}

export async function storeCertificateAssetFile(
  bytes: Buffer,
  extension: 'png' | 'jpg'
): Promise<string> {
  await mkdir(STORAGE_DIR, { recursive: true });
  const storageKey = `${randomUUID()}.${extension}`;
  await writeFile(path.join(STORAGE_DIR, storageKey), bytes, { flag: 'wx' });
  return storageKey;
}

export async function readCertificateAssetFile(storageKey: string): Promise<Buffer> {
  if (!/^[0-9a-f-]{36}\.(?:png|jpg)$/i.test(storageKey)) {
    throw new AppError('Invalid storage key.', 400, 'INVALID_STORAGE_KEY');
  }
  return readFile(path.join(STORAGE_DIR, storageKey));
}

export async function deleteCertificateAssetFile(storageKey: string): Promise<void> {
  if (!/^[0-9a-f-]{36}\.(?:png|jpg)$/i.test(storageKey)) return;
  await rm(path.join(STORAGE_DIR, storageKey), { force: true });
}

/**
 * Cleans up orphaned CertificateAsset records older than `olderThanHours` that are
 * not referenced by any CertificateTemplateVersion or CertificateSettings.
 */
export async function cleanupOrphanedCertificateAssets(
  prisma: PrismaClient,
  olderThanHours = 24
): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
  const orphans = await prisma.certificateAsset.findMany({
    where: {
      createdAt: { lt: cutoff },
      templateVersions: { none: {} },
      settingsAsSignature: { none: {} },
      settingsAsSeal: { none: {} },
    },
    select: { id: true, storageKey: true },
    take: 100,
  });

  let removed = 0;
  for (const asset of orphans) {
    await prisma.certificateAsset.delete({ where: { id: asset.id } }).catch(() => {});
    await deleteCertificateAssetFile(asset.storageKey).catch(() => {});
    removed++;
  }
  return removed;
}
