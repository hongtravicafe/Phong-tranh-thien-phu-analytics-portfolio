import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CalibrationPoint } from './visualizerUtils';
import {
  clampNormalized,
  distanceInNaturalImagePx,
  formatCm,
} from './visualizerUtils';

interface CalibrationRulerOverlayProps {
  stageRef: React.RefObject<HTMLDivElement | null>;
  pointA: CalibrationPoint;
  pointB: CalibrationPoint;
  naturalWidthPx: number;
  naturalHeightPx: number;
  referenceCm: number;
  pxPerCm: number;
  visible: boolean;
  onChangePoints: (nextA: CalibrationPoint, nextB: CalibrationPoint) => void;
  onCommitPoints: (finalA: CalibrationPoint, finalB: CalibrationPoint) => void;
}

type ActiveHandle = 'A' | 'B' | null;

export function CalibrationRulerOverlay({
  stageRef,
  pointA,
  pointB,
  naturalWidthPx,
  naturalHeightPx,
  referenceCm,
  pxPerCm,
  visible,
  onChangePoints,
  onCommitPoints,
}: CalibrationRulerOverlayProps) {
  const [draggingHandle, setDraggingHandle] = useState<ActiveHandle>(null);
  const latestPointsRef = useRef<{ a: CalibrationPoint; b: CalibrationPoint }>({
    a: pointA,
    b: pointB,
  });
  latestPointsRef.current = { a: pointA, b: pointB };

  const toNormalized = useCallback(
    (clientX: number, clientY: number): CalibrationPoint | null => {
      const stage = stageRef.current;
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      return {
        nx: clampNormalized((clientX - rect.left) / rect.width),
        ny: clampNormalized((clientY - rect.top) / rect.height),
      };
    },
    [stageRef]
  );

  const handlePointerDown = (
    handle: 'A' | 'B',
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraggingHandle(handle);
  };

  const handlePointerMove = (
    handle: 'A' | 'B',
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (draggingHandle !== handle) return;
    event.stopPropagation();
    const nextPt = toNormalized(event.clientX, event.clientY);
    if (!nextPt) return;
    if (handle === 'A') {
      latestPointsRef.current = { a: nextPt, b: latestPointsRef.current.b };
      onChangePoints(nextPt, latestPointsRef.current.b);
    } else {
      latestPointsRef.current = { a: latestPointsRef.current.a, b: nextPt };
      onChangePoints(latestPointsRef.current.a, nextPt);
    }
  };

  const handlePointerUp = (
    handle: 'A' | 'B',
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (draggingHandle !== handle) return;
    event.stopPropagation();
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer already released
    }
    setDraggingHandle(null);
    onCommitPoints(latestPointsRef.current.a, latestPointsRef.current.b);
  };

  if (!visible) return null;

  const pxDistance = distanceInNaturalImagePx(
    pointA,
    pointB,
    naturalWidthPx,
    naturalHeightPx
  );

  const axPct = pointA.nx * 100;
  const ayPct = pointA.ny * 100;
  const bxPct = pointB.nx * 100;
  const byPct = pointB.ny * 100;
  const midXPct = (axPct + bxPct) / 2;
  const midYPct = (ayPct + byPct) / 2;

  // Angle for crisp perpendicular caliper ticks in SVG viewBox space
  const angleRad = Math.atan2(
    (pointB.ny - pointA.ny) * naturalHeightPx,
    (pointB.nx - pointA.nx) * naturalWidthPx
  );
  const perpX = -Math.sin(angleRad) * 26;
  const perpY = Math.cos(angleRad) * 26;

  const x1 = pointA.nx * naturalWidthPx;
  const y1 = pointA.ny * naturalHeightPx;
  const x2 = pointB.nx * naturalWidthPx;
  const y2 = pointB.ny * naturalHeightPx;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 select-none"
      aria-label="Thanh căn tỷ lệ 2 giây"
    >
      {/* Crisp measurement line and caliper end ticks */}
      <svg
        className="h-full w-full"
        viewBox={`0 0 ${naturalWidthPx} ${naturalHeightPx}`}
        preserveAspectRatio="none"
      >
        {/* Subtle dark halo for contrast on bright cream walls */}
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="rgba(24,26,31,0.55)"
          strokeWidth={Math.max(6, naturalWidthPx * 0.005)}
          strokeLinecap="round"
        />
        {/* Vermilion calibrated line */}
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke="#C8282B"
          strokeWidth={Math.max(3, naturalWidthPx * 0.0028)}
          strokeDasharray={`${Math.max(10, naturalWidthPx * 0.009)} ${Math.max(6, naturalWidthPx * 0.005)}`}
          strokeLinecap="round"
        />
        {/* Perpendicular caliper ticks */}
        <line
          x1={x1 - perpX}
          y1={y1 - perpY}
          x2={x1 + perpX}
          y2={y1 + perpY}
          stroke="#F6F2EA"
          strokeWidth={Math.max(5, naturalWidthPx * 0.004)}
          strokeLinecap="round"
        />
        <line
          x1={x1 - perpX}
          y1={y1 - perpY}
          x2={x1 + perpX}
          y2={y1 + perpY}
          stroke="#C8282B"
          strokeWidth={Math.max(2.5, naturalWidthPx * 0.0022)}
          strokeLinecap="round"
        />
        <line
          x1={x2 - perpX}
          y1={y2 - perpY}
          x2={x2 + perpX}
          y2={y2 + perpY}
          stroke="#F6F2EA"
          strokeWidth={Math.max(5, naturalWidthPx * 0.004)}
          strokeLinecap="round"
        />
        <line
          x1={x2 - perpX}
          y1={y2 - perpY}
          x2={x2 + perpX}
          y2={y2 + perpY}
          stroke="#C8282B"
          strokeWidth={Math.max(2.5, naturalWidthPx * 0.0022)}
          strokeLinecap="round"
        />
      </svg>

      {/* Live pixel length & px/cm pill centered along the ruler */}
      <div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-sealVermilion/60 bg-ink/90 px-3 py-1 text-[11px] font-medium text-ricePaper shadow-lg backdrop-blur-sm sm:text-xs"
        style={{
          left: `${midXPct}%`,
          top: `calc(${midYPct}% - 22px)`,
        }}
      >
        <span className="font-semibold text-parchment">{Math.round(pxDistance)} px</span>
        <span className="mx-1.5 text-ricePaper/40">≈</span>
        <span>{formatCm(referenceCm)} cm</span>
        <span className="mx-1.5 text-ricePaper/40">•</span>
        <span className="font-semibold text-white">{pxPerCm.toFixed(2)} px/cm</span>
      </div>

      {/* Draggable Endpoint Handle A */}
      <button
        type="button"
        onPointerDown={(e) => handlePointerDown('A', e)}
        onPointerMove={(e) => handlePointerMove('A', e)}
        onPointerUp={(e) => handlePointerUp('A', e)}
        onPointerCancel={(e) => handlePointerUp('A', e)}
        aria-label="Điểm đầu A của thanh căn tỷ lệ"
        title="Kéo điểm A để đặt lên đầu vật mẫu trên tường"
        className={`pointer-events-auto absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full border-2 border-ricePaper bg-sealVermilion text-xs font-bold text-ricePaper shadow-lg transition-transform ${
          draggingHandle === 'A'
            ? 'scale-125 cursor-grabbing ring-4 ring-sealVermilion/40'
            : 'cursor-grab hover:scale-110'
        }`}
        style={{ left: `${axPct}%`, top: `${ayPct}%` }}
      >
        A
      </button>

      {/* Draggable Endpoint Handle B */}
      <button
        type="button"
        onPointerDown={(e) => handlePointerDown('B', e)}
        onPointerMove={(e) => handlePointerMove('B', e)}
        onPointerUp={(e) => handlePointerUp('B', e)}
        onPointerCancel={(e) => handlePointerUp('B', e)}
        aria-label="Điểm cuối B của thanh căn tỷ lệ"
        title="Kéo điểm B để đặt lên cuối vật mẫu trên tường"
        className={`pointer-events-auto absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full border-2 border-ricePaper bg-sealVermilion text-xs font-bold text-ricePaper shadow-lg transition-transform ${
          draggingHandle === 'B'
            ? 'scale-125 cursor-grabbing ring-4 ring-sealVermilion/40'
            : 'cursor-grab hover:scale-110'
        }`}
        style={{ left: `${bxPct}%`, top: `${byPct}%` }}
      >
        B
      </button>
    </div>
  );
}
