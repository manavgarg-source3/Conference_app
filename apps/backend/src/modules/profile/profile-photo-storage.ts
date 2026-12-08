import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const STORAGE_DIRECTORY = path.resolve(
  process.env.PROFILE_PHOTO_STORAGE_DIR ?? path.join(import.meta.dirname, '../../../storage/profile-photos'),
);

export function profilePhotoStorageDirectory(): string {
  return STORAGE_DIRECTORY;
}

export function maxPhotoBase64Length(): number {
  return Math.ceil(MAX_PHOTO_BYTES / 3) * 4;
}

export async function storeProfilePhoto(bytes: Buffer, extension: 'jpg' | 'png' | 'webp'): Promise<string> {
  await mkdir(STORAGE_DIRECTORY, { recursive: true });
  const fileName = `${randomUUID()}.${extension}`;
  await writeFile(path.join(STORAGE_DIRECTORY, fileName), bytes, { flag: 'wx' });
  return `/api/v1/profile-photos/${fileName}`;
}

export async function removeStoredProfilePhoto(url: string | null | undefined): Promise<void> {
  if (!url) return;
  const match = /^\/api\/v1\/profile-photos\/([0-9a-f-]{36})\.(?:jpg|png|webp)$/i.exec(url);
  if (!match) return;
  await rm(path.join(STORAGE_DIRECTORY, `${match[1]}${path.extname(url)}`), { force: true });
}

export function isStoredProfilePhotoUrl(url: string | null | undefined): boolean {
  return Boolean(url && /^\/api\/v1\/profile-photos\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(url));
}

export { MAX_PHOTO_BYTES };
