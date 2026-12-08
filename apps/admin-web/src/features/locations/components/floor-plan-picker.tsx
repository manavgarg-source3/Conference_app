'use client';

import React, { useState, useRef } from 'react';
import { Layers, MapPin, Eye, Info } from 'lucide-react';
import type { FloorRecord, RoomRecord } from '../location-types';

interface FloorPlanPickerProps {
  floorPlanUrl?: string | null;
  indoorX?: number | null;
  indoorY?: number | null;
  existingRooms?: RoomRecord[];
  activeRoomName?: string;
  onChange: (coords: { indoorX: number; indoorY: number }) => void;
}

export function FloorPlanPicker({
  floorPlanUrl,
  indoorX,
  indoorY,
  existingRooms = [],
  activeRoomName = 'This Room',
  onChange,
}: FloorPlanPickerProps) {
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const [posX, setPosX] = useState<number | null>(indoorX ?? null);
  const [posY, setPosY] = useState<number | null>(indoorY ?? null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Normalize to percentage 0.00 to 100.00%
    const normX = Number(Math.max(0, Math.min(100, (clickX / rect.width) * 100)).toFixed(2));
    const normY = Number(Math.max(0, Math.min(100, (clickY / rect.height) * 100)).toFixed(2));

    setPosX(normX);
    setPosY(normY);
    onChange({ indoorX: normX, indoorY: normY });
  };

  if (!floorPlanUrl) {
    return (
      <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground bg-muted/20">
        <Layers className="h-6 w-6 mx-auto mb-2 text-muted-foreground/60" />
        <p className="font-medium text-foreground">No floor plan image configured for this floor.</p>
        <p className="mt-1">Add a Floor Plan image URL on the building or floor record to enable indoor room placement.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <h4 className="text-xs font-semibold text-foreground">Indoor Floor Plan Marker</h4>
        </div>
        <span className="text-[11px] text-muted-foreground">
          Click image to set room location
        </span>
      </div>

      <div
        ref={imageContainerRef}
        onClick={handleClick}
        className="relative cursor-crosshair overflow-hidden rounded-lg border border-border bg-muted/40 select-none flex items-center justify-center min-h-[200px]"
      >
        <img
          src={floorPlanUrl}
          alt="Floor plan"
          onLoad={() => setImageLoaded(true)}
          onError={() => setImageError(true)}
          className="w-full h-auto object-contain block max-h-[380px]"
        />

        {imageError && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-destructive bg-destructive/10">
            Failed to load floor plan image from URL.
          </div>
        )}

        {/* Existing rooms on this floor */}
        {existingRooms.map((room) => {
          if (room.indoorX == null || room.indoorY == null) return null;
          return (
            <div
              key={room.id}
              style={{
                left: `${room.indoorX}%`,
                top: `${room.indoorY}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute pointer-events-none group flex flex-col items-center"
            >
              <div className="bg-muted-foreground/80 text-background text-[10px] px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap mb-0.5 font-medium">
                {room.name}
              </div>
              <div className="h-2.5 w-2.5 rounded-full bg-muted-foreground ring-2 ring-background" />
            </div>
          );
        })}

        {/* Currently selected room marker */}
        {posX != null && posY != null && (
          <div
            style={{
              left: `${posX}%`,
              top: `${posY}%`,
              transform: 'translate(-50%, -100%)',
            }}
            className="absolute pointer-events-none flex flex-col items-center z-10"
          >
            <div className="bg-primary text-primary-foreground text-[10px] px-2 py-0.5 rounded shadow-md whitespace-nowrap mb-0.5 font-bold flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              <span>{activeRoomName}</span>
            </div>
            <div className="h-3 w-3 rounded-full bg-primary ring-2 ring-background animate-pulse" />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
        <div className="flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5 text-primary" />
          <span>
            Position: {posX != null && posY != null ? `X: ${posX}%, Y: ${posY}%` : 'Not placed yet'}
          </span>
        </div>
        {posX != null && posY != null && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPosX(null);
              setPosY(null);
              onChange({ indoorX: 0, indoorY: 0 });
            }}
            className="text-[11px] text-destructive hover:underline"
          >
            Clear Marker
          </button>
        )}
      </div>
    </div>
  );
}
