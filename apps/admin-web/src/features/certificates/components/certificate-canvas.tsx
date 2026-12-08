'use client';

import { useEffect, useRef, useState } from 'react';
import {
  CANONICAL_REFERENCE_WIDTH,
  type CertificateFieldConfig,
  type CertificateFieldSource,
  type CertificateFontDefinition,
} from '../api/certificate-types';
import { CertificateAssetPreview } from './certificate-asset-preview';

export type DesignerPreviewMode = 'DESIGN' | 'SAMPLE' | 'LONG_NAME';

interface CertificateCanvasProps {
  editionId: string;
  backgroundAssetId: string | null;
  canvasWidthPx: number;
  canvasHeightPx: number;
  fields: CertificateFieldConfig[];
  selectedFieldId: string | null;
  zoom: number;
  showOverlays: boolean;
  previewMode: DesignerPreviewMode;
  clickToAddMode: boolean;
  fieldRegistry: CertificateFieldSource[];
  fonts: CertificateFontDefinition[];
  resolvedSampleValues: Record<string, string>;
  resolvedLongValues: Record<string, string>;
  readOnly?: boolean;
  onSelectField: (fieldId: string | null) => void;
  onAddFieldAt: (xNorm: number, yNorm: number) => void;
  onUpdateField: (fieldId: string, patch: Partial<CertificateFieldConfig>, commitHistory?: boolean) => void;
  onRequestDeleteField: (fieldId: string) => void;
}

type DragState =
  | {
      mode: 'MOVE';
      fieldId: string;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
      width: number;
      height: number;
    }
  | {
      mode: 'RESIZE';
      fieldId: string;
      startClientX: number;
      startClientY: number;
      x: number;
      y: number;
      origWidth: number;
      origHeight: number;
    };

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function round4(val: number): number {
  return Math.round(val * 10000) / 10000;
}

export function CertificateCanvas({
  editionId,
  backgroundAssetId,
  canvasWidthPx,
  canvasHeightPx,
  fields,
  selectedFieldId,
  zoom,
  showOverlays,
  previewMode,
  clickToAddMode,
  fieldRegistry,
  fonts,
  resolvedSampleValues,
  resolvedLongValues,
  readOnly = false,
  onSelectField,
  onAddFieldAt,
  onUpdateField,
  onRequestDeleteField,
}: CertificateCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [renderedWidth, setRenderedWidth] = useState<number>(800);
  const [dragState, setDragState] = useState<DragState | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) setRenderedWidth(rect.width);
    };
    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [zoom, canvasWidthPx, canvasHeightPx]);

  useEffect(() => {
    if (!selectedFieldId || readOnly) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const field = fields.find((f) => f.id === selectedFieldId);
      if (!field) return;

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        onRequestDeleteField(selectedFieldId);
        return;
      }

      const step = e.shiftKey ? 0.002 : 0.01;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onUpdateField(selectedFieldId, { x: round4(clamp(field.x - step, 0, 1 - field.width)) }, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onUpdateField(selectedFieldId, { x: round4(clamp(field.x + step, 0, 1 - field.width)) }, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        onUpdateField(selectedFieldId, { y: round4(clamp(field.y - step, 0, 1 - field.height)) }, true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        onUpdateField(selectedFieldId, { y: round4(clamp(field.y + step, 0, 1 - field.height)) }, true);
      } else if (e.key === 'Escape') {
        onSelectField(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedFieldId, fields, readOnly, onRequestDeleteField, onUpdateField, onSelectField]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState || !containerRef.current || readOnly) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dxNorm = (e.clientX - dragState.startClientX) / rect.width;
    const dyNorm = (e.clientY - dragState.startClientY) / rect.height;

    if (dragState.mode === 'MOVE') {
      const nextX = round4(clamp(dragState.origX + dxNorm, 0, 1 - dragState.width));
      const nextY = round4(clamp(dragState.origY + dyNorm, 0, 1 - dragState.height));
      onUpdateField(dragState.fieldId, { x: nextX, y: nextY }, false);
    } else if (dragState.mode === 'RESIZE') {
      const nextWidth = round4(clamp(dragState.origWidth + dxNorm, 0.05, 1 - dragState.x));
      const nextHeight = round4(clamp(dragState.origHeight + dyNorm, 0.03, 1 - dragState.y));
      onUpdateField(
        dragState.fieldId,
        { width: nextWidth, maxWidth: nextWidth, height: nextHeight },
        false
      );
    }
  };

  const handlePointerUp = () => {
    if (!dragState) return;
    const current = fields.find((f) => f.id === dragState.fieldId);
    if (current) {
      onUpdateField(current.id, { x: current.x, y: current.y, width: current.width, height: current.height }, true);
    }
    setDragState(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;
    if (clickToAddMode && !readOnly && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const xNorm = round4(clamp((e.clientX - rect.left) / rect.width - 0.2, 0, 0.6));
      const yNorm = round4(clamp((e.clientY - rect.top) / rect.height - 0.04, 0, 0.9));
      onAddFieldAt(xNorm, yNorm);
    } else {
      onSelectField(null);
    }
  };

  const scaleFactor = renderedWidth / CANONICAL_REFERENCE_WIDTH;
  const baseWidthPx = Math.round(780 * zoom);

  const fontCssMap = new Map(fonts.map((f) => [f.key, f.cssFamily]));

  const resolveDisplayText = (field: CertificateFieldConfig): string => {
    if (field.fieldType === 'STATIC_TEXT' || field.sourceKey === 'custom.staticText') {
      return field.staticText || field.label || 'Static Text';
    }
    if (previewMode === 'LONG_NAME') {
      return (
        resolvedLongValues[field.sourceKey] ||
        fieldRegistry.find((r) => r.sourceKey === field.sourceKey)?.longSampleValue ||
        field.label
      );
    }
    if (previewMode === 'SAMPLE') {
      return (
        resolvedSampleValues[field.sourceKey] ||
        fieldRegistry.find((r) => r.sourceKey === field.sourceKey)?.sampleValue ||
        field.label
      );
    }
    return `{${field.sourceKey}}`;
  };

  return (
    <div
      className="flex flex-1 items-center justify-center overflow-auto rounded-xl border border-zinc-200 bg-zinc-100/90 p-6 min-h-[480px]"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div
        ref={containerRef}
        data-testid="certificate-designer-canvas"
        onClick={handleCanvasClick}
        style={{
          width: `${baseWidthPx}px`,
          maxWidth: zoom <= 1 ? '100%' : 'none',
          aspectRatio: `${canvasWidthPx} / ${canvasHeightPx}`,
          touchAction: 'none',
        }}
        className={`relative shrink-0 overflow-hidden bg-white shadow-lg ring-1 ring-zinc-300 select-none ${
          clickToAddMode && !readOnly ? 'cursor-crosshair' : 'cursor-default'
        }`}
      >
        {/* Background Artwork Preserving Exact Aspect Ratio */}
        <div data-canvas-bg="true" className="pointer-events-none absolute inset-0">
          {backgroundAssetId ? (
            <CertificateAssetPreview
              editionId={editionId}
              assetId={backgroundAssetId}
              alt="Certificate background artwork"
              className="h-full w-full object-fill"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-zinc-50 text-xs text-zinc-400">
              No background image uploaded
            </div>
          )}
        </div>

        {/* Field Overlays */}
        {fields.map((field) => {
          if (!field.visible && previewMode !== 'DESIGN') return null;

          const isSelected = field.id === selectedFieldId;
          const fontSizePx = Math.max(6, field.fontSize * scaleFactor);
          const cssFontFamily = fontCssMap.get(field.fontFamily) ?? 'CertDejaVuSerif, serif';
          const displayText = resolveDisplayText(field);

          const justifyClass =
            field.verticalAlign === 'TOP'
              ? 'justify-start'
              : field.verticalAlign === 'BOTTOM'
                ? 'justify-end'
                : 'justify-center';

          const textAlignCss =
            field.textAlign === 'LEFT'
              ? 'left'
              : field.textAlign === 'RIGHT'
                ? 'right'
                : 'center';

          return (
            <div
              key={field.id}
              data-testid={`canvas-field-${field.id}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                onSelectField(field.id);
                if (readOnly) return;
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                setDragState({
                  mode: 'MOVE',
                  fieldId: field.id,
                  startClientX: e.clientX,
                  startClientY: e.clientY,
                  origX: field.x,
                  origY: field.y,
                  width: field.width,
                  height: field.height,
                });
              }}
              style={{
                left: `${field.x * 100}%`,
                top: `${field.y * 100}%`,
                width: `${field.width * 100}%`,
                height: `${field.height * 100}%`,
                zIndex: field.zIndex + (isSelected ? 500 : 10),
                touchAction: 'none',
              }}
              className={`absolute flex flex-col ${justifyClass} ${
                readOnly ? 'cursor-pointer' : 'cursor-move'
              } ${
                showOverlays || isSelected
                  ? isSelected
                    ? 'border-2 border-indigo-600 bg-indigo-500/10 ring-2 ring-indigo-300/60'
                    : 'border border-dashed border-sky-500/70 bg-sky-400/5 hover:border-indigo-400'
                  : 'border border-transparent'
              } ${!field.visible ? 'opacity-40' : ''}`}
            >
              <div
                style={{
                  fontFamily: cssFontFamily,
                  fontSize: `${fontSizePx}px`,
                  fontWeight: field.fontWeight,
                  lineHeight: field.lineHeight,
                  color: field.color,
                  textAlign: textAlignCss,
                  wordBreak: 'break-word',
                  overflowWrap: 'break-word',
                }}
                className="w-full overflow-hidden px-0.5"
              >
                {displayText}
              </div>

              {isSelected && showOverlays && !readOnly && (
                <>
                  <div className="pointer-events-none -top-5 left-0 absolute whitespace-nowrap rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                    {field.label}
                  </div>
                  <div
                    role="button"
                    aria-label="Resize field"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                      setDragState({
                        mode: 'RESIZE',
                        fieldId: field.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        x: field.x,
                        y: field.y,
                        origWidth: field.width,
                        origHeight: field.height,
                      });
                    }}
                    className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border border-white bg-indigo-600 shadow"
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
