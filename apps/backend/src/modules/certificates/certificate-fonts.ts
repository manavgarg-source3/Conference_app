import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type CertificateFontFamilyKey = 'DEJAVU_SANS' | 'DEJAVU_SERIF' | 'DEJAVU_MONO';
export type CertificateFontWeight = 300 | 400 | 700;

export interface CertificateFontDefinition {
  key: CertificateFontFamilyKey;
  label: string;
  cssFamily: string;
  license: string;
  weights: Array<{
    weight: CertificateFontWeight;
    label: string;
    fileName: string;
    publicUrl: string;
  }>;
}

const TTF_DIR = path.resolve(
  import.meta.dirname,
  '../../../node_modules/dejavu-fonts-ttf/ttf'
);

export const CERTIFICATE_FONT_REGISTRY: readonly CertificateFontDefinition[] = [
  {
    key: 'DEJAVU_SANS',
    label: 'DejaVu Sans (Clean Sans-Serif)',
    cssFamily: 'CertDejaVuSans',
    license: 'Bitstream Vera / DejaVu Open License',
    weights: [
      {
        weight: 300,
        label: 'Light (300)',
        fileName: 'DejaVuSans-ExtraLight.ttf',
        publicUrl: '/fonts/certificates/DejaVuSans-ExtraLight.ttf',
      },
      {
        weight: 400,
        label: 'Regular (400)',
        fileName: 'DejaVuSans.ttf',
        publicUrl: '/fonts/certificates/DejaVuSans.ttf',
      },
      {
        weight: 700,
        label: 'Bold (700)',
        fileName: 'DejaVuSans-Bold.ttf',
        publicUrl: '/fonts/certificates/DejaVuSans-Bold.ttf',
      },
    ],
  },
  {
    key: 'DEJAVU_SERIF',
    label: 'DejaVu Serif (Formal Certificate Serif)',
    cssFamily: 'CertDejaVuSerif',
    license: 'Bitstream Vera / DejaVu Open License',
    weights: [
      {
        weight: 400,
        label: 'Regular (400)',
        fileName: 'DejaVuSerif.ttf',
        publicUrl: '/fonts/certificates/DejaVuSerif.ttf',
      },
      {
        weight: 700,
        label: 'Bold (700)',
        fileName: 'DejaVuSerif-Bold.ttf',
        publicUrl: '/fonts/certificates/DejaVuSerif-Bold.ttf',
      },
    ],
  },
  {
    key: 'DEJAVU_MONO',
    label: 'DejaVu Sans Mono (Certificate IDs / Codes)',
    cssFamily: 'CertDejaVuMono',
    license: 'Bitstream Vera / DejaVu Open License',
    weights: [
      {
        weight: 400,
        label: 'Regular (400)',
        fileName: 'DejaVuSansMono.ttf',
        publicUrl: '/fonts/certificates/DejaVuSansMono.ttf',
      },
      {
        weight: 700,
        label: 'Bold (700)',
        fileName: 'DejaVuSansMono-Bold.ttf',
        publicUrl: '/fonts/certificates/DejaVuSansMono-Bold.ttf',
      },
    ],
  },
] as const;

const fontBytesCache = new Map<string, Uint8Array>();

export function getFontDefinition(key: string): CertificateFontDefinition | undefined {
  return CERTIFICATE_FONT_REGISTRY.find((f) => f.key === key);
}

export function isSupportedFontFamilyAndWeight(fontKey: string, weight: number): boolean {
  const def = getFontDefinition(fontKey);
  if (!def) return false;
  return def.weights.some((w) => w.weight === weight);
}

export async function loadCertificateFontBytes(
  fontKey: CertificateFontFamilyKey,
  weight: CertificateFontWeight
): Promise<Uint8Array> {
  const def = getFontDefinition(fontKey);
  const entry = def?.weights.find((w) => w.weight === weight) ?? def?.weights.find((w) => w.weight === 400);
  if (!entry) {
    throw new Error(`Unsupported certificate font: ${fontKey} weight=${weight}`);
  }

  const cached = fontBytesCache.get(entry.fileName);
  if (cached) return cached;

  const bytes = await readFile(path.join(TTF_DIR, entry.fileName));
  const uint8 = new Uint8Array(bytes);
  fontBytesCache.set(entry.fileName, uint8);
  return uint8;
}
