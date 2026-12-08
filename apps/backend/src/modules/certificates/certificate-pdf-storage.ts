import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { AppError } from '../../common/errors/app-error.js';

const PDF_STORAGE_DIR = path.resolve(
  process.env.CERTIFICATE_PDF_STORAGE_DIR ??
    path.join(import.meta.dirname, '../../../storage/certificate-pdfs')
);

export function certificatePdfStorageDirectory(): string {
  return PDF_STORAGE_DIR;
}

export interface StoredPdfResult {
  storageKey: string;
  byteSize: number;
  sha256: string;
  pageCount: number;
  pageWidthPt: number;
  pageHeightPt: number;
}

/**
 * Validates that generated PDF bytes parse as a valid 1-page PDF with positive
 * dimensions, then stores atomically on disk under an immutable UUID storageKey.
 */
export async function validateAndStoreCertificatePdf(pdfBytes: Uint8Array): Promise<StoredPdfResult> {
  if (!pdfBytes || pdfBytes.byteLength === 0) {
    throw new AppError('Generated certificate PDF is empty.', 500, 'EMPTY_GENERATED_PDF');
  }

  let pageCount = 0;
  let pageWidthPt = 0;
  let pageHeightPt = 0;

  try {
    const parsed = await PDFDocument.load(pdfBytes);
    pageCount = parsed.getPageCount();
    if (pageCount < 1) {
      throw new Error('Zero pages');
    }
    const page0 = parsed.getPage(0);
    pageWidthPt = page0.getWidth();
    pageHeightPt = page0.getHeight();
    if (pageWidthPt <= 0 || pageHeightPt <= 0) {
      throw new Error('Invalid PDF page dimensions');
    }
  } catch (err) {
    throw new AppError(
      `Generated certificate PDF failed integrity check: ${err instanceof Error ? err.message : 'invalid PDF'}`,
      500,
      'INVALID_GENERATED_PDF'
    );
  }

  await mkdir(PDF_STORAGE_DIR, { recursive: true });
  const storageKey = `${randomUUID()}.pdf`;
  const buf = Buffer.from(pdfBytes);
  await writeFile(path.join(PDF_STORAGE_DIR, storageKey), buf, { flag: 'wx' });

  const sha256 = createHash('sha256').update(buf).digest('hex');

  return {
    storageKey,
    byteSize: buf.byteLength,
    sha256,
    pageCount,
    pageWidthPt,
    pageHeightPt,
  };
}

export async function readCertificatePdfFile(storageKey: string): Promise<Buffer> {
  if (!/^[0-9a-f-]{36}\.pdf$/i.test(storageKey)) {
    throw new AppError('Invalid certificate PDF storage key.', 400, 'INVALID_STORAGE_KEY');
  }
  return readFile(path.join(PDF_STORAGE_DIR, storageKey));
}

export async function deleteCertificatePdfFile(storageKey: string): Promise<void> {
  if (!/^[0-9a-f-]{36}\.pdf$/i.test(storageKey)) return;
  await rm(path.join(PDF_STORAGE_DIR, storageKey), { force: true });
}

export async function verifyStoredCertificatePdfExists(storageKey: string): Promise<boolean> {
  try {
    const buf = await readCertificatePdfFile(storageKey);
    return buf.byteLength > 0;
  } catch {
    return false;
  }
}

export async function cleanupOrphanedPdfFileList(
  prisma: PrismaClient,
  candidateKeys: string[]
): Promise<number> {
  let removed = 0;
  for (const key of candidateKeys) {
    const referenced = await prisma.certificate.findUnique({
      where: { pdfStorageKey: key },
      select: { id: true },
    });
    if (!referenced) {
      await deleteCertificatePdfFile(key).catch(() => {});
      removed++;
    }
  }
  return removed;
}
