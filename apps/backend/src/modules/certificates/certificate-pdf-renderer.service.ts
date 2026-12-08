import { PDFDocument, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import { AppError } from '../../common/errors/app-error.js';
import {
  loadCertificateFontBytes,
  type CertificateFontFamilyKey,
  type CertificateFontWeight,
} from './certificate-fonts.js';
import { readCertificateAssetFile } from './certificate-image-storage.js';
import {
  CANONICAL_REFERENCE_WIDTH,
  type CertificateFieldConfig,
} from './certificate-validation.js';

export interface RenderedFieldDiagnostic {
  fieldId: string;
  sourceKey: string;
  renderedText: string;
  effectiveFontSizePt: number;
  baseFontSizePt: number;
  lineCount: number;
  shrunk: boolean;
  unsupportedGlyphsRemoved: boolean;
}

export interface RenderCertificatePdfResult {
  pdfBytes: Uint8Array;
  pageWidthPt: number;
  pageHeightPt: number;
  warnings: string[];
  fieldDiagnostics: RenderedFieldDiagnostic[];
}

function parseHexRgb(hex: string) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

/**
 * Strips characters that cannot be encoded by the embedded TTF font so rendering
 * never crashes mid-batch, while returning a boolean flag so callers can warn admins.
 */
function sanitizeTextForFont(text: string, font: PDFFont): { safeText: string; stripped: boolean } {
  const fontkitFont = (font as unknown as {
    embedder?: { font?: { hasGlyphForCodePoint?: (cp: number) => boolean } };
  }).embedder?.font;

  let safeText = '';
  let stripped = false;
  for (const ch of text) {
    if (ch === '\n' || ch === '\r' || ch === ' ') {
      safeText += ch;
      continue;
    }
    const cp = ch.codePointAt(0);
    if (cp !== undefined && fontkitFont?.hasGlyphForCodePoint && !fontkitFont.hasGlyphForCodePoint(cp)) {
      stripped = true;
      continue;
    }
    try {
      font.encodeText(ch);
      safeText += ch;
    } catch {
      stripped = true;
    }
  }
  return { safeText: safeText.trimEnd(), stripped };
}

function wrapTextToWidth(text: string, font: PDFFont, fontSizePt: number, maxWidthPt: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let currentLine = words[0] ?? '';
    for (let i = 1; i < words.length; i++) {
      const nextWord = words[i]!;
      const candidate = `${currentLine} ${nextWord}`;
      if (font.widthOfTextAtSize(candidate, fontSizePt) <= maxWidthPt) {
        currentLine = candidate;
      } else {
        lines.push(currentLine);
        currentLine = nextWord;
      }
    }
    lines.push(currentLine);
  }

  return lines;
}

/**
 * Canonical Certificate Rendering Engine (shared specification between Admin Web Preview and PDF output).
 * - Canvas uses normalized [0, 1] bounding boxes relative to natural background dimensions.
 * - Font sizes are expressed relative to CANONICAL_REFERENCE_WIDTH (1000 units), scaled linearly
 *   to pageWidthPt = naturalWidthPx * 0.75 (96 DPI -> 72 pt/in) so aspect ratio and proportions match identically.
 */
export async function renderCertificatePreviewPdf(params: {
  backgroundMimeType: 'image/png' | 'image/jpeg';
  backgroundStorageKey: string;
  canvasWidthPx: number;
  canvasHeightPx: number;
  fields: CertificateFieldConfig[];
  resolvedValues: Record<string, string>;
}): Promise<RenderCertificatePdfResult> {
  if (params.canvasWidthPx <= 0 || params.canvasHeightPx <= 0) {
    throw new AppError('Canvas dimensions must be positive.', 400, 'INVALID_CANVAS_DIMENSIONS');
  }

  const pageWidthPt = params.canvasWidthPx * 0.75;
  const pageHeightPt = params.canvasHeightPx * 0.75;
  const scaleFactor = pageWidthPt / CANONICAL_REFERENCE_WIDTH;

  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const page = doc.addPage([pageWidthPt, pageHeightPt]);

  // Embed exact background asset bytes preserving natural dimensions and aspect ratio
  const bgBytes = await readCertificateAssetFile(params.backgroundStorageKey);
  const bgImage =
    params.backgroundMimeType === 'image/png'
      ? await doc.embedPng(bgBytes)
      : await doc.embedJpg(bgBytes);

  page.drawImage(bgImage, {
    x: 0,
    y: 0,
    width: pageWidthPt,
    height: pageHeightPt,
  });

  const embeddedFonts = new Map<string, PDFFont>();
  const sortedFields = [...params.fields]
    .filter((f) => f.visible !== false)
    .sort((a, b) => a.zIndex - b.zIndex);

  const warnings: string[] = [];
  const fieldDiagnostics: RenderedFieldDiagnostic[] = [];

  for (const field of sortedFields) {
    const rawValue =
      field.fieldType === 'STATIC_TEXT' || field.sourceKey === 'custom.staticText'
        ? field.staticText ?? ''
        : params.resolvedValues[field.sourceKey] ?? '';

    const boxXPt = field.x * pageWidthPt;
    const boxTopFromBottomPt = pageHeightPt - field.y * pageHeightPt;
    const boxWidthPt = Math.min(field.width, field.maxWidth) * pageWidthPt;
    const boxHeightPt = field.height * pageHeightPt;

    if (field.sourceKey === 'certificate.verificationQr') {
      const qrText = rawValue.trim() || 'https://conference.local/verify/SAMPLE';
      const qrPng = await QRCode.toBuffer(qrText, {
        type: 'png',
        width: 280,
        margin: 1,
        errorCorrectionLevel: 'M',
      });
      const qrImage = await doc.embedPng(qrPng);
      const sizePt = Math.max(24, Math.min(boxWidthPt, boxHeightPt));
      const drawX = boxXPt + (boxWidthPt - sizePt) / 2;
      const drawY = boxTopFromBottomPt - (boxHeightPt + sizePt) / 2;
      page.drawImage(qrImage, {
        x: drawX,
        y: drawY,
        width: sizePt,
        height: sizePt,
      });
      fieldDiagnostics.push({
        fieldId: field.id,
        sourceKey: field.sourceKey,
        renderedText: qrText,
        effectiveFontSizePt: 0,
        baseFontSizePt: 0,
        lineCount: 1,
        shrunk: false,
        unsupportedGlyphsRemoved: false,
      });
      continue;
    }

    const fontCacheKey = `${field.fontFamily}:${field.fontWeight}`;
    let pdfFont = embeddedFonts.get(fontCacheKey);
    if (!pdfFont) {
      const fontBytes = await loadCertificateFontBytes(
        field.fontFamily as CertificateFontFamilyKey,
        field.fontWeight as CertificateFontWeight
      );
      pdfFont = await doc.embedFont(fontBytes, { subset: false });
      embeddedFonts.set(fontCacheKey, pdfFont);
    }

    const { safeText, stripped } = sanitizeTextForFont(rawValue, pdfFont);
    if (stripped) {
      warnings.push(
        `Field "${field.label}" contains characters not covered by ${field.fontFamily}; unsupported glyphs were omitted.`
      );
    }

    const baseFontSizePt = field.fontSize * scaleFactor;
    const minFontSizePt = Math.max(6 * scaleFactor, baseFontSizePt * 0.45);

    let effectiveFontSizePt = baseFontSizePt;
    let lines: string[] = [safeText];

    const allowShrink = field.autoShrink || field.overflowPolicy !== 'WRAP';
    const allowWrap = field.overflowPolicy === 'WRAP' || field.overflowPolicy === 'WRAP_AND_SHRINK';

    while (effectiveFontSizePt >= minFontSizePt) {
      if (allowWrap) {
        lines = wrapTextToWidth(safeText, pdfFont, effectiveFontSizePt, boxWidthPt);
      } else {
        lines = [safeText];
      }

      const lineHeightPt = effectiveFontSizePt * field.lineHeight;
      const totalHeightPt = lines.length * lineHeightPt;
      const maxLineWidthPt = lines.reduce(
        (acc, line) => Math.max(acc, pdfFont!.widthOfTextAtSize(line, effectiveFontSizePt)),
        0
      );

      const fitsWidth = maxLineWidthPt <= boxWidthPt + 0.5;
      const fitsHeight = totalHeightPt <= boxHeightPt + effectiveFontSizePt * 0.4;

      if ((fitsWidth && fitsHeight) || !allowShrink) {
        break;
      }

      effectiveFontSizePt = Math.max(minFontSizePt, effectiveFontSizePt - 1 * scaleFactor);
      if (effectiveFontSizePt === minFontSizePt) {
        if (allowWrap) {
          lines = wrapTextToWidth(safeText, pdfFont, effectiveFontSizePt, boxWidthPt);
        }
        break;
      }
    }

    const lineHeightPt = effectiveFontSizePt * field.lineHeight;
    const totalBlockHeightPt = lines.length * lineHeightPt;
    const color = parseHexRgb(field.color);

    let startTopY = boxTopFromBottomPt;
    if (field.verticalAlign === 'MIDDLE') {
      startTopY = boxTopFromBottomPt - Math.max(0, (boxHeightPt - totalBlockHeightPt) / 2);
    } else if (field.verticalAlign === 'BOTTOM') {
      startTopY = boxTopFromBottomPt - Math.max(0, boxHeightPt - totalBlockHeightPt);
    }

    for (let idx = 0; idx < lines.length; idx++) {
      const lineText = lines[idx] ?? '';
      if (!lineText) continue;

      const textWidthPt = pdfFont.widthOfTextAtSize(lineText, effectiveFontSizePt);
      let drawX = boxXPt;
      if (field.textAlign === 'CENTER') {
        drawX = boxXPt + (boxWidthPt - textWidthPt) / 2;
      } else if (field.textAlign === 'RIGHT') {
        drawX = boxXPt + (boxWidthPt - textWidthPt);
      }

      const baselineY = startTopY - (idx + 0.82) * lineHeightPt;

      page.drawText(lineText, {
        x: drawX,
        y: baselineY,
        size: effectiveFontSizePt,
        font: pdfFont,
        color,
      });
    }

    fieldDiagnostics.push({
      fieldId: field.id,
      sourceKey: field.sourceKey,
      renderedText: safeText,
      effectiveFontSizePt: Number(effectiveFontSizePt.toFixed(2)),
      baseFontSizePt: Number(baseFontSizePt.toFixed(2)),
      lineCount: lines.length,
      shrunk: effectiveFontSizePt < baseFontSizePt - 0.05,
      unsupportedGlyphsRemoved: stripped,
    });
  }

  const pdfBytes = await doc.save();
  return {
    pdfBytes,
    pageWidthPt,
    pageHeightPt,
    warnings,
    fieldDiagnostics,
  };
}
