import React, { useRef, useState } from 'react';

interface CueSpinPadProps {
  english: number; // -1 (Left) to +1 (Right)
  spinY: number;   // -1 (Back/Draw) to +1 (Top/Follow)
  onChange: (english: number, spinY: number) => void;
}

export const CueSpinPad: React.FC<CueSpinPadProps> = ({ english, spinY, onChange }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;

    let dx = (clientX - cx) / maxR;
    let dy = (cy - clientY) / maxR; // +Y is Top spin
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      dx /= mag;
      dy /= mag;
    }

    onChange(Number(dx.toFixed(2)), Number(dy.toFixed(2)));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging) return;
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  // Tip dot coords inside 112x112 pad
  const dotX = 56 + english * 42;
  const dotY = 56 - spinY * 42;

  const spinLabel = (() => {
    const parts: string[] = [];
    if (spinY > 0.15) parts.push('Top');
    else if (spinY < -0.15) parts.push('Back');
    if (english < -0.15) parts.push('Left');
    else if (english > 0.15) parts.push('Right');
    return parts.length > 0 ? parts.join(' + ') : 'Center Ball';
  })();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold text-slate-200">Cue Spin (Top / Back / Side)</span>
        <span className="font-mono text-xs tabular-nums text-emerald-300">{spinLabel}</span>
      </div>

      <div className="flex items-center gap-4">
        <div
          ref={padRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          role="slider"
          aria-label="Cue ball spin contact point"
          aria-valuetext={spinLabel}
          tabIndex={0}
          className="relative w-28 h-28 rounded-full shrink-0 border-2 border-slate-600 bg-gradient-to-br from-white via-slate-100 to-slate-300 shadow-inner cursor-crosshair touch-none select-none"
        >
          {/* Crosshair guide */}
          <div className="absolute inset-x-3 top-1/2 h-px bg-slate-400/50 pointer-events-none" />
          <div className="absolute inset-y-3 left-1/2 w-px bg-slate-400/50 pointer-events-none" />
          <div className="absolute inset-3 rounded-full border border-dashed border-slate-400/45 pointer-events-none" />

          {/* Tip hit marker */}
          <div
            className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-red-600 border-2 border-white shadow pointer-events-none"
            style={{ left: `${dotX}px`, top: `${dotY}px` }}
          />
        </div>

        <div className="flex-1 space-y-2 text-xs">
          <div className="flex items-center justify-between font-mono tabular-nums text-slate-300">
            <span>Top / Draw:</span>
            <span className="text-sky-300">{spinY >= 0 ? `+${spinY.toFixed(2)}` : spinY.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between font-mono tabular-nums text-slate-300">
            <span>Left / Right:</span>
            <span className="text-amber-300">
              {english >= 0 ? `+${english.toFixed(2)}` : english.toFixed(2)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => onChange(0, 0.75)}
              className="px-2 py-1 rounded border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600 cursor-pointer"
            >
              Top Follow
            </button>
            <button
              type="button"
              onClick={() => onChange(0, -0.75)}
              className="px-2 py-1 rounded border border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600 cursor-pointer"
            >
              Back Draw
            </button>
          </div>
          <button
            type="button"
            onClick={() => onChange(0, 0)}
            className="w-full px-2 py-1 rounded border border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            Reset Center
          </button>
        </div>
      </div>
    </div>
  );
};
