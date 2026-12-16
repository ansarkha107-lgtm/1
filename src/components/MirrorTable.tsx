import React, { useEffect, useRef, useState } from 'react';
import {
  MirrorSolution,
  PHYSICS,
  POCKETS,
  POOL_BALL_STYLES,
  PocketId,
  RailId,
  RangeAndForceMetrics,
  TABLE,
  TableBall,
  Vec2,
  add,
  dist,
  forceToSpeed,
  getPlayBounds,
  normalize,
  reflectPointAcrossRail,
  scale,
  sub,
} from '../lib/mirrorEngine';
import { playBallClick, playPocketDrop, playRailThud } from '../lib/audioFx';

export type AimLineStyle = 'dashed' | 'solid' | 'dotted' | 'pro';
export type AimLineColor = 'amber' | 'cyan' | 'emerald' | 'rose';
export type AimLineWidth = 'thin' | 'medium' | 'bold';
export type TapMoveTarget = 'none' | 'cue' | 'activeBall';
export type FeltThemeId = 'emerald' | 'blue' | 'crimson' | 'slate';
export type FrameThemeId = 'mahogany' | 'walnut' | 'carbon';
export type PocketScaleId = 'tight' | 'standard' | 'wide';

interface MirrorTableProps {
  cue: Vec2;
  balls: TableBall[];
  activeBallId: number;
  pocketId: PocketId;
  rails: RailId[];
  solution: MirrorSolution;
  rangeMetrics: RangeAndForceMetrics;
  forcePct: number;
  english: number;
  spinY: number;
  showMirrorPlane: boolean;
  showDiamonds: boolean;
  showRangeRing: boolean;
  lineStyle?: AimLineStyle;
  lineColor?: AimLineColor;
  lineWidth?: AimLineWidth;
  tapMoveTarget?: TapMoveTarget;
  feltTheme?: FeltThemeId;
  frameTheme?: FrameThemeId;
  pocketScale?: PocketScaleId;
  showStick?: boolean;
  showWhiteBallRed?: boolean;
  tableOverlayUrl?: string | null;
  overlayOpacity?: number;
  isPlaying: boolean;
  soundEnabled: boolean;
  onCueChange: (pos: Vec2) => void;
  onBallMove: (id: number, pos: Vec2) => void;
  onBallSelect: (id: number) => void;
  onPocketSelect: (id: PocketId) => void;
  onPlaybackEnd: () => void;
}

type DragTarget = { type: 'cue' } | { type: 'ball'; id: number } | null;

interface SimBall {
  id: number; // 0 = cue ball, 1..15 = object balls
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

const LINE_COLOR_MAP: Record<
  AimLineColor,
  { cue: string; obj: string; glow: string; deflect: string }
> = {
  amber: {
    cue: '#f8fafc',
    obj: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.28)',
    deflect: '#38bdf8',
  },
  cyan: {
    cue: '#e0f2fe',
    obj: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.28)',
    deflect: '#fbbf24',
  },
  emerald: {
    cue: '#ecfdf5',
    obj: '#34d399',
    glow: 'rgba(52, 211, 153, 0.28)',
    deflect: '#38bdf8',
  },
  rose: {
    cue: '#fff1f2',
    obj: '#fb7185',
    glow: 'rgba(251, 113, 133, 0.28)',
    deflect: '#38bdf8',
  },
};

const LINE_WIDTH_MAP: Record<
  AimLineWidth,
  { cue: number; obj: number; deflect: number; glow: number }
> = {
  thin: { cue: 1.5, obj: 1.8, deflect: 1.4, glow: 4.5 },
  medium: { cue: 2.2, obj: 2.6, deflect: 1.9, glow: 6.2 },
  bold: { cue: 3.1, obj: 3.8, deflect: 2.6, glow: 8.5 },
};

const FELT_THEMES: Record<FeltThemeId, { inner: string; mid: string; outer: string; bevel: string }> = {
  emerald: { inner: '#146c43', mid: '#0f5132', outer: '#093822', bevel: '#0b3e26' },
  blue: { inner: '#1d4ed8', mid: '#1e40af', outer: '#172554', bevel: '#172554' },
  crimson: { inner: '#991b1b', mid: '#7f1d1d', outer: '#450a0a', bevel: '#450a0a' },
  slate: { inner: '#334155', mid: '#1e293b', outer: '#0f172a', bevel: '#0f172a' },
};

const FRAME_THEMES: Record<FrameThemeId, { start: string; mid: string; end: string; stroke: string }> = {
  mahogany: { start: '#3d241c', mid: '#2b1812', end: '#1e100c', stroke: '#4b2f24' },
  walnut: { start: '#443222', mid: '#2c1f14', end: '#1c120b', stroke: '#57402c' },
  carbon: { start: '#27272a', mid: '#18181b', end: '#09090b', stroke: '#3f3f46' },
};

const POCKET_SCALE_FACTOR: Record<PocketScaleId, number> = {
  tight: 0.86,
  standard: 1,
  wide: 1.18,
};

export const MirrorTable: React.FC<MirrorTableProps> = ({
  cue,
  balls,
  activeBallId,
  pocketId,
  rails,
  solution,
  rangeMetrics,
  forcePct,
  english,
  spinY,
  showMirrorPlane,
  showDiamonds,
  showRangeRing,
  lineStyle = 'dashed',
  lineColor = 'amber',
  lineWidth = 'medium',
  tapMoveTarget = 'none',
  feltTheme = 'emerald',
  frameTheme = 'mahogany',
  pocketScale = 'standard',
  showStick = true,
  showWhiteBallRed = true,
  tableOverlayUrl = null,
  overlayOpacity = 0.45,
  isPlaying,
  soundEnabled,
  onCueChange,
  onBallMove,
  onBallSelect,
  onPocketSelect,
  onPlaybackEnd,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<DragTarget>(null);
  const [animState, setAnimState] = useState<{
    cue: Vec2;
    cuePocketed: boolean;
    balls: Record<number, { x: number; y: number; pocketed: boolean }>;
  } | null>(null);

  const primaryMirrorRail = rails[0];
  const viewBox = (() => {
    if (!showMirrorPlane || !primaryMirrorRail) return '-56 -56 912 512';
    switch (primaryMirrorRail) {
      case 'top':
        return '-64 -235 928 700';
      case 'bottom':
        return '-64 -60 928 700';
      case 'left':
        return '-240 -56 1096 512';
      case 'right':
        return '-56 -56 1096 512';
    }
  })();

  const palette = LINE_COLOR_MAP[lineColor];
  const strokeWidths = LINE_WIDTH_MAP[lineWidth];
  const feltColors = FELT_THEMES[feltTheme];
  const frameColors = FRAME_THEMES[frameTheme];
  const pocketFactor = POCKET_SCALE_FACTOR[pocketScale];

  const cueDash =
    !solution.valid
      ? '3 4'
      : lineStyle === 'dashed'
        ? '6 4'
        : lineStyle === 'dotted'
          ? '1.5 5.5'
          : undefined;

  const objDash =
    lineStyle === 'dotted' ? '2 5.5' : lineStyle === 'dashed' ? undefined : undefined;

  const deflectDash =
    lineStyle === 'dotted' ? '1.5 4.5' : lineStyle === 'solid' ? '5 3' : '4 4';

  const clampBallPos = (pt: Vec2, others: Vec2[]): Vec2 => {
    const r = TABLE.ballRadius;
    let x = Math.max(r + 2, Math.min(TABLE.width - r - 2, pt.x));
    let y = Math.max(r + 2, Math.min(TABLE.height - r - 2, pt.y));
    const minSep = r * 2.08;
    for (const other of others) {
      const d = dist({ x, y }, other);
      if (d < minSep && d > 0.001) {
        const push = normalize(sub({ x, y }, other));
        x = Math.max(r + 2, Math.min(TABLE.width - r - 2, other.x + push.x * minSep));
        y = Math.max(r + 2, Math.min(TABLE.height - r - 2, other.y + push.y * minSep));
      }
    }
    return { x, y };
  };

  const clientToTable = (clientX: number, clientY: number): Vec2 | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const transformed = pt.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  };

  const handleCuePointerDown = (e: React.PointerEvent) => {
    if (isPlaying) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDragging({ type: 'cue' });
  };

  const handleBallPointerDown = (id: number) => (e: React.PointerEvent) => {
    if (isPlaying) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    onBallSelect(id);
    setDragging({ type: 'ball', id });
  };

  const handleFeltPointerDown = (e: React.PointerEvent) => {
    if (isPlaying || tapMoveTarget === 'none') return;
    const pt = clientToTable(e.clientX, e.clientY);
    if (!pt) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    if (tapMoveTarget === 'cue') {
      onCueChange(clampBallPos(pt, balls));
      setDragging({ type: 'cue' });
    } else {
      const others: Vec2[] = [cue, ...balls.filter((b) => b.id !== activeBallId)];
      onBallMove(activeBallId, clampBallPos(pt, others));
      setDragging({ type: 'ball', id: activeBallId });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging || isPlaying) return;
    const pt = clientToTable(e.clientX, e.clientY);
    if (!pt) return;
    if (dragging.type === 'cue') {
      onCueChange(clampBallPos(pt, balls));
    } else {
      const others: Vec2[] = [cue, ...balls.filter((b) => b.id !== dragging.id)];
      onBallMove(dragging.id, clampBallPos(pt, others));
    }
  };

  const handlePointerUp = () => {
    setDragging(null);
  };

  // Multi-ball 2D physics simulation loop when "Test Shot" is triggered
  useEffect(() => {
    if (!isPlaying) {
      setAnimState(null);
      return;
    }

    let rafId = 0;
    const bounds = getPlayBounds(TABLE);
    const speed = forceToSpeed(forcePct);
    const friction = PHYSICS.friction;

    const simBalls: SimBall[] = [
      {
        id: 0,
        x: cue.x,
        y: cue.y,
        vx: solution.aimVector.x * speed,
        vy: solution.aimVector.y * speed,
        pocketed: false,
      },
      ...balls.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        vx: 0,
        vy: 0,
        pocketed: false,
      })),
    ];

    let frames = 0;
    let lastSoundFrame = -10;
    let cueSpinApplied = false;
    const cushionBounceCounts: Record<number, number> = {};

    const checkPocket = (pos: Vec2) => {
      for (const p of POCKETS) {
        if (dist(pos, p) < p.radius * pocketFactor + 2) return true;
      }
      return false;
    };

    const applyEnglishOnRail = (b: SimBall, bouncedLeft: boolean, bouncedRight: boolean, bouncedTop: boolean, bouncedBottom: boolean) => {
      if (Math.abs(english) < 0.001) return;
      const isKickCue =
        b.id === 0 &&
        (solution.mode === 'kick_pot' || solution.mode === 'kick_hit' || solution.mode === 'cushion');
      const isBankTarget =
        b.id === activeBallId &&
        (solution.mode === 'bank' || (solution.mode === 'cushion' && solution.rails.length >= 2));
      if (!isKickCue && !isBankTarget) return;

      const idx = cushionBounceCounts[b.id] ?? 0;
      cushionBounceCounts[b.id] = idx + 1;
      const shiftRad = ((english * 12 * Math.PI) / 180) * Math.pow(0.65, idx);
      const spd = Math.hypot(b.vx, b.vy);
      if (spd < 1e-4) return;
      const newAng = Math.atan2(b.vy, b.vx) + shiftRad;
      let nvx = Math.cos(newAng) * spd;
      let nvy = Math.sin(newAng) * spd;

      // Ensure spin rotation never points the ball back outside the cushion
      if (bouncedLeft && nvx < 0.05) nvx = Math.abs(nvx) + 0.05;
      if (bouncedRight && nvx > -0.05) nvx = -Math.abs(nvx) - 0.05;
      if (bouncedTop && nvy < 0.05) nvy = Math.abs(nvy) + 0.05;
      if (bouncedBottom && nvy > -0.05) nvy = -Math.abs(nvy) - 0.05;

      b.vx = nvx;
      b.vy = nvy;
    };

    const step = () => {
      frames++;

      for (let s = 0; s < 4; s++) {
        const dt = 0.25;

        // Move & check pockets/rails
        for (const b of simBalls) {
          if (b.pocketed) continue;
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (checkPocket(b)) {
            b.pocketed = true;
            b.vx = 0;
            b.vy = 0;
            if (soundEnabled) playPocketDrop();
            continue;
          }

          let bouncedLeft = false;
          let bouncedRight = false;
          let bouncedTop = false;
          let bouncedBottom = false;

          if (b.x <= bounds.left) {
            b.x = bounds.left;
            b.vx = Math.abs(b.vx) * PHYSICS.railDamping;
            b.vy *= PHYSICS.railDamping;
            bouncedLeft = true;
          } else if (b.x >= bounds.right) {
            b.x = bounds.right;
            b.vx = -Math.abs(b.vx) * PHYSICS.railDamping;
            b.vy *= PHYSICS.railDamping;
            bouncedRight = true;
          }
          if (b.y <= bounds.top) {
            b.y = bounds.top;
            b.vy = Math.abs(b.vy) * PHYSICS.railDamping;
            b.vx *= PHYSICS.railDamping;
            bouncedTop = true;
          } else if (b.y >= bounds.bottom) {
            b.y = bounds.bottom;
            b.vy = -Math.abs(b.vy) * PHYSICS.railDamping;
            b.vx *= PHYSICS.railDamping;
            bouncedBottom = true;
          }

          const hitRail = bouncedLeft || bouncedRight || bouncedTop || bouncedBottom;
          if (hitRail) {
            applyEnglishOnRail(b, bouncedLeft, bouncedRight, bouncedTop, bouncedBottom);
            if (soundEnabled && frames - lastSoundFrame > 3 && Math.hypot(b.vx, b.vy) > 1.2) {
              lastSoundFrame = frames;
              playRailThud();
            }
          }
        }

        // Pairwise elastic ball-ball collisions
        const minDist = TABLE.ballRadius * 2;
        for (let i = 0; i < simBalls.length; i++) {
          const a = simBalls[i];
          if (a.pocketed) continue;
          for (let j = i + 1; j < simBalls.length; j++) {
            const b = simBalls[j];
            if (b.pocketed) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d < minDist && d > 1e-5) {
              const nx = dx / d;
              const ny = dy / d;
              const overlap = (minDist - d) * 0.5;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;

              const dvx = a.vx - b.vx;
              const dvy = a.vy - b.vy;
              const relNormal = dvx * nx + dvy * ny;
              if (relNormal > 0) {
                const cuePreSpeed = a.id === 0 ? Math.hypot(a.vx, a.vy) : 0;
                const cueDirX = cuePreSpeed > 1e-4 ? a.vx / cuePreSpeed : 0;
                const cueDirY = cuePreSpeed > 1e-4 ? a.vy / cuePreSpeed : 0;

                const impulse = relNormal * PHYSICS.ballRestitution;
                a.vx -= impulse * nx;
                a.vy -= impulse * ny;
                b.vx += impulse * nx;
                b.vy += impulse * ny;

                // Apply Top/Back spin impulse to Cue Ball on first object ball contact
                if (a.id === 0 && !cueSpinApplied && Math.abs(spinY) > 0.05 && cuePreSpeed > 0.5) {
                  cueSpinApplied = true;
                  const spinBoost = cuePreSpeed * spinY * 0.48;
                  a.vx += cueDirX * spinBoost;
                  a.vy += cueDirY * spinBoost;
                }

                if (soundEnabled && frames - lastSoundFrame > 2 && relNormal > 0.8) {
                  lastSoundFrame = frames;
                  playBallClick(Math.min(1, relNormal / 10));
                }
              }
            }
          }
        }
      }

      let anyMoving = false;
      for (const b of simBalls) {
        if (b.pocketed) continue;
        b.vx *= friction;
        b.vy *= friction;
        if (Math.hypot(b.vx, b.vy) > PHYSICS.stopSpeed) {
          anyMoving = true;
        }
      }

      const cueSim = simBalls[0];
      const ballMap: Record<number, { x: number; y: number; pocketed: boolean }> = {};
      for (let i = 1; i < simBalls.length; i++) {
        ballMap[simBalls[i].id] = {
          x: simBalls[i].x,
          y: simBalls[i].y,
          pocketed: simBalls[i].pocketed,
        };
      }

      setAnimState({
        cue: { x: cueSim.x, y: cueSim.y },
        cuePocketed: cueSim.pocketed,
        balls: ballMap,
      });

      if (anyMoving && frames < 450) {
        rafId = requestAnimationFrame(step);
      } else {
        setTimeout(() => {
          onPlaybackEnd();
        }, 350);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    cue,
    balls,
    activeBallId,
    solution.aimVector,
    solution.mode,
    forcePct,
    english,
    spinY,
    pocketFactor,
    soundEnabled,
    onPlaybackEnd,
  ]);

  const activeObj = balls.find((b) => b.id === activeBallId) ?? balls[0];
  const activeCue = animState ? animState.cue : cue;

  const mirrorBounds = (() => {
    if (!showMirrorPlane || !primaryMirrorRail) return null;
    const topLeft = reflectPointAcrossRail({ x: 0, y: 0 }, primaryMirrorRail, TABLE);
    const bottomRight = reflectPointAcrossRail(
      { x: TABLE.width, y: TABLE.height },
      primaryMirrorRail,
      TABLE
    );
    return {
      x: Math.min(topLeft.x, bottomRight.x),
      y: Math.min(topLeft.y, bottomRight.y),
      w: Math.abs(bottomRight.x - topLeft.x),
      h: Math.abs(bottomRight.y - topLeft.y),
    };
  })();

  const toPolyline = (pts: Vec2[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const mirrorOrigin = solution.mode === 'bank' && activeObj ? activeObj : cue;
  const cueDeflectEnd =
    solution.cueDeflectionPath.length > 1
      ? solution.cueDeflectionPath[solution.cueDeflectionPath.length - 1]
      : null;

  // Pro Guidelines: tangent cut plane + extended aiming line past ghost ball
  const proGuides = (() => {
    if (lineStyle !== 'pro' || !solution.valid || !solution.ghostBall || !activeObj) return null;
    const impactDir = normalize(sub(activeObj, solution.ghostBall));
    const tangent = { x: -impactDir.y, y: impactDir.x };
    const tLen = 36;
    const tangentA = add(solution.ghostBall, scale(tangent, tLen));
    const tangentB = add(solution.ghostBall, scale(tangent, -tLen));
    const cueLastStart =
      solution.cuePath.length >= 2
        ? solution.cuePath[solution.cuePath.length - 2]
        : cue;
    const aimDir = normalize(sub(solution.ghostBall, cueLastStart));
    const aimExtendEnd = add(solution.ghostBall, scale(aimDir, 68));
    return { tangentA, tangentB, aimExtendEnd };
  })();

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950/90">
      <svg
        ref={svgRef}
        viewBox={viewBox}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="w-full h-auto block select-none touch-none"
        role="img"
        aria-label="Interactive 8-Ball Pool Mirror Shot Geometry Table"
      >
        <defs>
          <radialGradient id="baizeGrad" cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor={feltColors.inner} />
            <stop offset="70%" stopColor={feltColors.mid} />
            <stop offset="100%" stopColor={feltColors.outer} />
          </radialGradient>
          <linearGradient id="woodFrame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={frameColors.start} />
            <stop offset="50%" stopColor={frameColors.mid} />
            <stop offset="100%" stopColor={frameColors.end} />
          </linearGradient>
          <linearGradient id="cueStickWood" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="48%" stopColor="#7c2d12" />
            <stop offset="70%" stopColor="#d6a76c" />
            <stop offset="96%" stopColor="#f3d6ad" />
            <stop offset="100%" stopColor="#e2e8f0" />
          </linearGradient>
          <radialGradient id="cueBallGrad" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </radialGradient>
          <pattern id="ghostGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="rgba(52, 211, 153, 0.12)"
              strokeWidth="1"
            />
          </pattern>
          <clipPath id="baizeClip">
            <rect x={0} y={0} width={TABLE.width} height={TABLE.height} />
          </clipPath>
          <marker id="arrowCue" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <path d="M 0 0.5 L 6.5 3.5 L 0 6.5 z" fill={palette.cue} />
          </marker>
          <marker id="arrowObj" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <path d="M 0 0.5 L 6.5 3.5 L 0 6.5 z" fill={palette.obj} />
          </marker>
          <marker id="arrowDeflect" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <path d="M 0 0.5 L 6.5 3.5 L 0 6.5 z" fill={palette.deflect} />
          </marker>
          <marker id="arrowScratch" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <path d="M 0 0.5 L 6.5 3.5 L 0 6.5 z" fill="#f87171" />
          </marker>
        </defs>

        {/* Mirrored Ghost Table Projection */}
        {showMirrorPlane && mirrorBounds && (
          <g>
            <rect
              x={mirrorBounds.x}
              y={mirrorBounds.y}
              width={mirrorBounds.w}
              height={mirrorBounds.h}
              rx={8}
              fill="url(#ghostGrid)"
              stroke="rgba(52, 211, 153, 0.28)"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <text
              x={mirrorBounds.x + 14}
              y={mirrorBounds.y + 22}
              fill="rgba(110, 231, 183, 0.55)"
              fontSize="11"
              fontFamily="JetBrains Mono, monospace"
            >
              MIRRORED TABLE ({primaryMirrorRail.toUpperCase()} RAIL)
            </text>

            {solution.valid && (
              <>
                <line
                  x1={mirrorOrigin.x}
                  y1={mirrorOrigin.y}
                  x2={solution.virtualTarget.x}
                  y2={solution.virtualTarget.y}
                  stroke="rgba(52, 211, 153, 0.45)"
                  strokeWidth="1.5"
                  strokeDasharray="5 5"
                />
                <circle
                  cx={solution.virtualTarget.x}
                  cy={solution.virtualTarget.y}
                  r={14}
                  fill="rgba(16, 185, 129, 0.14)"
                  stroke="#34d399"
                  strokeWidth="1.75"
                  strokeDasharray="3 3"
                />
                <text
                  x={solution.virtualTarget.x}
                  y={solution.virtualTarget.y - 20}
                  textAnchor="middle"
                  fill="#6ee7b7"
                  fontSize="11"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {solution.mode === 'cushion' && solution.objectVirtualTarget
                    ? 'Virtual Ghost'
                    : `Virtual ${solution.targetPocket.id}`}
                </text>
                {solution.mode === 'cushion' && solution.objectVirtualTarget && activeObj && (
                  <>
                    <line
                      x1={activeObj.x}
                      y1={activeObj.y}
                      x2={solution.objectVirtualTarget.x}
                      y2={solution.objectVirtualTarget.y}
                      stroke="rgba(251, 191, 36, 0.35)"
                      strokeWidth="1.3"
                      strokeDasharray="4 4"
                    />
                    <circle
                      cx={solution.objectVirtualTarget.x}
                      cy={solution.objectVirtualTarget.y}
                      r={12}
                      fill="rgba(251, 191, 36, 0.12)"
                      stroke="#fbbf24"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={solution.objectVirtualTarget.x}
                      y={solution.objectVirtualTarget.y - 17}
                      textAnchor="middle"
                      fill="#fde68a"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Obj Virtual {solution.targetPocket.id}
                    </text>
                  </>
                )}
              </>
            )}
          </g>
        )}

        {/* Mahogany / Custom Table Outer Frame */}
        <rect
          x={-34}
          y={-34}
          width={TABLE.width + 68}
          height={TABLE.height + 68}
          rx={18}
          fill="url(#woodFrame)"
          stroke={frameColors.stroke}
          strokeWidth="2"
        />

        {/* Engraved Brass Nameplate on Table Frame */}
        <rect
          x={250 - 38}
          y={TABLE.height + 14}
          width={76}
          height={14}
          rx={3}
          fill="#1b100c"
          stroke="#b45309"
          strokeWidth="0.9"
        />
        <text
          x={250}
          y={TABLE.height + 24}
          textAnchor="middle"
          fill="#fbbf24"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="1.2"
          fontFamily="JetBrains Mono, monospace"
        >
          RNAX107
        </text>

        {/* Cushion Inner Bevel */}
        <rect x={-8} y={-8} width={TABLE.width + 16} height={TABLE.height + 16} rx={8} fill={feltColors.bevel} />

        {/* Baize Playing Surface (supports Tap-to-Place when enabled) */}
        <rect
          x={0}
          y={0}
          width={TABLE.width}
          height={TABLE.height}
          fill="url(#baizeGrad)"
          stroke={tapMoveTarget !== 'none' ? 'rgba(56, 189, 248, 0.45)' : 'rgba(255,255,255,0.08)'}
          strokeWidth={tapMoveTarget !== 'none' ? '2' : '1'}
          onPointerDown={handleFeltPointerDown}
          className={tapMoveTarget !== 'none' && !isPlaying ? 'cursor-crosshair' : undefined}
        />

        {/* Uploaded 8BP Table Screenshot Practice Overlay */}
        {tableOverlayUrl && overlayOpacity > 0 && (
          <image
            href={tableOverlayUrl}
            x={0}
            y={0}
            width={TABLE.width}
            height={TABLE.height}
            preserveAspectRatio="none"
            opacity={overlayOpacity}
            clipPath="url(#baizeClip)"
            pointerEvents="none"
          />
        )}

        {/* Head String & Foot Spot Markings */}
        <line
          x1={TABLE.width * 0.25}
          y1={0}
          x2={TABLE.width * 0.25}
          y2={TABLE.height}
          stroke="rgba(255,255,255,0.10)"
          strokeWidth="1"
          pointerEvents="none"
        />
        <circle cx={TABLE.width * 0.25} cy={TABLE.height * 0.5} r={3} fill="rgba(255,255,255,0.22)" pointerEvents="none" />
        <circle cx={TABLE.width * 0.75} cy={TABLE.height * 0.5} r={3} fill="rgba(255,255,255,0.22)" pointerEvents="none" />

        {/* Ball Range Radius Overlay */}
        {showRangeRing && !isPlaying && (
          <g clipPath="url(#baizeClip)" pointerEvents="none">
            <circle
              cx={cue.x}
              cy={cue.y}
              r={rangeMetrics.ballRangePx}
              fill={rangeMetrics.inBallRange ? 'rgba(56, 189, 248, 0.06)' : 'rgba(245, 158, 11, 0.05)'}
              stroke={rangeMetrics.inBallRange ? 'rgba(56, 189, 248, 0.55)' : 'rgba(245, 158, 11, 0.55)'}
              strokeWidth="1.5"
              strokeDasharray="6 5"
            />
          </g>
        )}

        {/* Active Mirror Rails */}
        {rails.map((rail, idx) => {
          const isHoriz = rail === 'top' || rail === 'bottom';
          const y = rail === 'top' ? -4 : TABLE.height + 4;
          const x = rail === 'left' ? -4 : TABLE.width + 4;
          return isHoriz ? (
            <line
              key={`${rail}-${idx}`}
              x1={26}
              y1={y}
              x2={TABLE.width - 26}
              y2={y}
              stroke={palette.obj}
              strokeWidth="3"
              strokeOpacity="0.65"
            />
          ) : (
            <line
              key={`${rail}-${idx}`}
              x1={x}
              y1={26}
              x2={x}
              y2={TABLE.height - 26}
              stroke={palette.obj}
              strokeWidth="3"
              strokeOpacity="0.65"
            />
          );
        })}

        {/* Table Rail Diamonds (8 long x 4 short) */}
        {Array.from({ length: 7 }).map((_, i) => {
          const diamondNum = i + 1;
          if (diamondNum === 4) return null;
          const x = (TABLE.width / 8) * diamondNum;
          return (
            <g key={`d-long-${diamondNum}`}>
              <circle cx={x} cy={-21} r={3.2} fill="#e2e8f0" opacity={0.85} />
              <circle cx={x} cy={TABLE.height + 21} r={3.2} fill="#e2e8f0" opacity={0.85} />
              {showDiamonds && (
                <>
                  <text
                    x={x}
                    y={-28}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {diamondNum}
                  </text>
                  <text
                    x={x}
                    y={TABLE.height + 31}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {diamondNum}
                  </text>
                </>
              )}
            </g>
          );
        })}

        {Array.from({ length: 3 }).map((_, i) => {
          const diamondNum = i + 1;
          const y = (TABLE.height / 4) * diamondNum;
          return (
            <g key={`d-short-${diamondNum}`}>
              <circle cx={-21} cy={y} r={3.2} fill="#e2e8f0" opacity={0.85} />
              <circle cx={TABLE.width + 21} cy={y} r={3.2} fill="#e2e8f0" opacity={0.85} />
              {showDiamonds && (
                <>
                  <text
                    x={-29}
                    y={y + 3}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {diamondNum}
                  </text>
                  <text
                    x={TABLE.width + 29}
                    y={y + 3}
                    textAnchor="start"
                    fill="#94a3b8"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {diamondNum}
                  </text>
                </>
              )}
            </g>
          );
        })}

        {/* 6 Interactive Pockets */}
        {POCKETS.map((p) => {
          const isTarget = p.id === pocketId;
          const isScratch = solution.cueScratchPocket?.id === p.id;
          const scaledRadius = p.radius * pocketFactor;
          return (
            <g
              key={p.id}
              onClick={() => !isPlaying && onPocketSelect(p.id)}
              className="cursor-pointer"
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={scaledRadius}
                fill="#070a10"
                stroke={isScratch ? '#f87171' : isTarget ? palette.obj : '#475569'}
                strokeWidth={isScratch || isTarget ? 3 : 1.5}
              />
              {isTarget && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={scaledRadius + 6}
                  fill="none"
                  stroke={palette.obj}
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                  opacity="0.85"
                />
              )}
              <text
                x={p.x}
                y={p.y + 3.5}
                textAnchor="middle"
                fill={isScratch ? '#f87171' : isTarget ? palette.obj : '#64748b'}
                fontSize="9"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {p.id}
              </text>
            </g>
          );
        })}

        {/* Trajectory Lines & Destination Indicators */}
        {!isPlaying && (
          <g pointerEvents="none">
            {/* Pro/Solid Glow Underlay */}
            {(lineStyle === 'solid' || lineStyle === 'pro') && solution.valid && (
              <>
                {solution.cuePath.length >= 2 && (
                  <polyline
                    points={toPolyline(solution.cuePath)}
                    fill="none"
                    stroke="rgba(248, 250, 252, 0.2)"
                    strokeWidth={strokeWidths.glow}
                    strokeLinecap="round"
                  />
                )}
                {solution.objectPath.length >= 2 && (
                  <polyline
                    points={toPolyline(solution.objectPath)}
                    fill="none"
                    stroke={palette.glow}
                    strokeWidth={strokeWidths.glow + 0.8}
                    strokeLinecap="round"
                  />
                )}
              </>
            )}

            {/* Cue Ball Approach Path */}
            {solution.cuePath.length >= 2 && (
              <polyline
                points={toPolyline(solution.cuePath)}
                fill="none"
                stroke={solution.valid ? palette.cue : '#ef4444'}
                strokeWidth={strokeWidths.cue}
                strokeDasharray={cueDash}
                strokeLinecap={lineStyle === 'dotted' ? 'round' : 'butt'}
                strokeOpacity="0.92"
                markerEnd={solution.valid ? 'url(#arrowCue)' : undefined}
              />
            )}

            {/* Pro Guidelines: Tangent Cut Plane & Aim Extension */}
            {proGuides && solution.ghostBall && (
              <g>
                <line
                  x1={solution.ghostBall.x}
                  y1={solution.ghostBall.y}
                  x2={proGuides.aimExtendEnd.x}
                  y2={proGuides.aimExtendEnd.y}
                  stroke={palette.cue}
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  strokeOpacity="0.5"
                />
                <line
                  x1={proGuides.tangentA.x}
                  y1={proGuides.tangentA.y}
                  x2={proGuides.tangentB.x}
                  y2={proGuides.tangentB.y}
                  stroke={palette.deflect}
                  strokeWidth="1.2"
                  strokeDasharray="2 3"
                  strokeOpacity="0.6"
                />
              </g>
            )}

            {/* Cue Ball Post-Impact Deflection Path ("Where Cue Ball Goes") */}
            {solution.valid && solution.cueDeflectionPath.length >= 2 && cueDeflectEnd && (
              <g>
                <polyline
                  points={toPolyline(solution.cueDeflectionPath)}
                  fill="none"
                  stroke={solution.cueScratchPocket ? '#f87171' : palette.deflect}
                  strokeWidth={strokeWidths.deflect}
                  strokeDasharray={deflectDash}
                  strokeLinecap={lineStyle === 'dotted' ? 'round' : 'butt'}
                  strokeOpacity="0.88"
                  markerEnd={solution.cueScratchPocket ? 'url(#arrowScratch)' : 'url(#arrowDeflect)'}
                />
                <circle
                  cx={cueDeflectEnd.x}
                  cy={cueDeflectEnd.y}
                  r={6.5}
                  fill="rgba(56, 189, 248, 0.14)"
                  stroke={solution.cueScratchPocket ? '#f87171' : palette.deflect}
                  strokeWidth="1.5"
                />
                <text
                  x={cueDeflectEnd.x}
                  y={cueDeflectEnd.y < 30 ? cueDeflectEnd.y + 18 : cueDeflectEnd.y - 11}
                  textAnchor="middle"
                  fill={solution.cueScratchPocket ? '#fca5a5' : '#7dd3fc'}
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {solution.cueScratchPocket
                    ? `SCRATCH (${solution.cueScratchPocket.id})`
                    : 'CUE END'}
                </text>
              </g>
            )}

            {/* Target Object Ball Path ("Where Object Ball Goes") */}
            {solution.objectPath.length >= 2 && (
              <polyline
                points={toPolyline(solution.objectPath)}
                fill="none"
                stroke={solution.valid ? palette.obj : '#f87171'}
                strokeWidth={strokeWidths.obj}
                strokeDasharray={objDash}
                strokeLinecap={lineStyle === 'dotted' ? 'round' : 'butt'}
                strokeOpacity="0.96"
                markerEnd={solution.valid ? 'url(#arrowObj)' : undefined}
              />
            )}

            {/* Cushion Bounce Markers */}
            {solution.bounces.map((b, idx) => {
              const isDoubleCushion = solution.mode === 'cushion' && solution.rails.length >= 2;
              const isCueBounce = idx < (solution.cueBounceCount ?? 0);
              const markerColor = isDoubleCushion && isCueBounce ? palette.deflect : palette.obj;
              const labelPrefix = isDoubleCushion ? (isCueBounce ? 'CUE ' : 'OBJ ') : '';
              return (
                <g key={`bounce-${idx}`}>
                  <circle cx={b.point.x} cy={b.point.y} r={5.5} fill="#0f172a" stroke={markerColor} strokeWidth="2" />
                  <text
                    x={b.point.x}
                    y={b.rail === 'top' ? b.point.y + 18 : b.point.y - 12}
                    textAnchor="middle"
                    fill={isDoubleCushion && isCueBounce ? '#bae6fd' : '#fde68a'}
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {labelPrefix}D{b.diamond}
                  </text>
                </g>
              );
            })}

            {/* Ghost Ball Aim Point */}
            {solution.ghostBall && (
              <g>
                <circle
                  cx={solution.ghostBall.x}
                  cy={solution.ghostBall.y}
                  r={TABLE.ballRadius}
                  fill="rgba(255, 255, 255, 0.14)"
                  stroke={solution.valid ? palette.deflect : '#ef4444'}
                  strokeWidth="1.75"
                  strokeDasharray={lineStyle === 'pro' ? undefined : '3 3'}
                />
                <circle
                  cx={solution.ghostBall.x}
                  cy={solution.ghostBall.y}
                  r={2.5}
                  fill={solution.valid ? palette.deflect : '#ef4444'}
                />
              </g>
            )}

            {/* Force Shortfall Stop Point Marker */}
            {solution.valid && !rangeMetrics.hasEnoughForce && rangeMetrics.stopPoint && (
              <g>
                <circle
                  cx={rangeMetrics.stopPoint.x}
                  cy={rangeMetrics.stopPoint.y}
                  r={7}
                  fill="rgba(239, 68, 68, 0.22)"
                  stroke="#f87171"
                  strokeWidth="2"
                />
                <text
                  x={rangeMetrics.stopPoint.x}
                  y={rangeMetrics.stopPoint.y - 12}
                  textAnchor="middle"
                  fill="#fca5a5"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  STOPS ({forcePct}%)
                </text>
              </g>
            )}
          </g>
        )}

        {/* All Object Balls (1–15) */}
        {balls.map((b) => {
          const live = animState?.balls[b.id];
          if (live?.pocketed) return null;
          const pos = live ?? b;
          const style = POOL_BALL_STYLES[b.id] ?? { id: b.id, color: '#0f172a', stripe: false };
          const isActive = b.id === activeBallId;
          const isBlocking = solution.blockedByBallId === b.id;

          return (
            <g
              key={b.id}
              onPointerDown={handleBallPointerDown(b.id)}
              className={isPlaying ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}
            >
              {/* Active target or blocking highlight */}
              {(isActive || isBlocking) && (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={TABLE.ballRadius + 4}
                  fill="none"
                  stroke={isBlocking ? '#ef4444' : palette.obj}
                  strokeWidth="1.75"
                  strokeDasharray={isBlocking ? '3 2' : undefined}
                />
              )}
              <circle cx={pos.x + 2} cy={pos.y + 3} r={TABLE.ballRadius} fill="rgba(0,0,0,0.42)" />

              {style.stripe ? (
                <>
                  <circle cx={pos.x} cy={pos.y} r={TABLE.ballRadius} fill="#f8fafc" stroke="#64748b" strokeWidth="0.6" />
                  <rect
                    x={pos.x - TABLE.ballRadius + 1}
                    y={pos.y - TABLE.ballRadius * 0.56}
                    width={(TABLE.ballRadius - 1) * 2}
                    height={TABLE.ballRadius * 1.12}
                    rx={4}
                    fill={style.color}
                  />
                </>
              ) : (
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={TABLE.ballRadius}
                  fill={style.color}
                  stroke="#1e293b"
                  strokeWidth="0.7"
                />
              )}

              {/* Subtle 3D specular highlight */}
              <circle
                cx={pos.x - 4}
                cy={pos.y - 4}
                r={3.5}
                fill="rgba(255,255,255,0.22)"
              />

              {/* Number medallion */}
              <circle cx={pos.x} cy={pos.y} r={5.4} fill="#f8fafc" />
              <text
                x={pos.x}
                y={pos.y + 2.8}
                textAnchor="middle"
                fill="#0f172a"
                fontSize={b.id >= 10 ? '7.2' : '8.2'}
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                {b.id}
              </text>
            </g>
          );
        })}

        {/* Cue Ball */}
        {!(animState && animState.cuePocketed) && (
          <g
            onPointerDown={handleCuePointerDown}
            className={isPlaying ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'}
          >
            <circle cx={activeCue.x + 2} cy={activeCue.y + 3} r={TABLE.ballRadius} fill="rgba(0,0,0,0.45)" />
            <circle
              cx={activeCue.x}
              cy={activeCue.y}
              r={TABLE.ballRadius}
              fill="url(#cueBallGrad)"
              stroke={
                dragging?.type === 'cue' || tapMoveTarget === 'cue'
                  ? '#38bdf8'
                  : showWhiteBallRed
                    ? '#ef4444'
                    : '#94a3b8'
              }
              strokeWidth={dragging?.type === 'cue' || tapMoveTarget === 'cue' || showWhiteBallRed ? 1.8 : 0.8}
            />
            {showWhiteBallRed && (
              <g pointerEvents="none">
                <circle
                  cx={activeCue.x}
                  cy={activeCue.y}
                  r={TABLE.ballRadius - 4}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth="1.1"
                  strokeOpacity="0.65"
                  strokeDasharray="2 2"
                />
                <line
                  x1={activeCue.x - 7}
                  y1={activeCue.y}
                  x2={activeCue.x + 7}
                  y2={activeCue.y}
                  stroke="#ef4444"
                  strokeWidth="0.9"
                  strokeOpacity="0.6"
                />
                <line
                  x1={activeCue.x}
                  y1={activeCue.y - 7}
                  x2={activeCue.x}
                  y2={activeCue.y + 7}
                  stroke="#ef4444"
                  strokeWidth="0.9"
                  strokeOpacity="0.6"
                />
              </g>
            )}
            <circle
              cx={activeCue.x + english * 6}
              cy={activeCue.y - spinY * 6}
              r={showWhiteBallRed ? 2.8 : 2.1}
              fill="#dc2626"
              stroke="#ffffff"
              strokeWidth={showWhiteBallRed ? 0.8 : 0}
              opacity="0.95"
            />
          </g>
        )}

        {/* Pool Cue Stick with Force Pullback Indicator */}
        {showStick && !isPlaying && solution.aimVector && (() => {
          const aimDeg = (Math.atan2(solution.aimVector.y, solution.aimVector.x) * 180) / Math.PI;
          const pullback = 16 + (forcePct / 100) * 56;
          const tipX = -pullback;
          const buttX = tipX - 210;
          return (
            <g
              transform={`translate(${activeCue.x.toFixed(1)}, ${activeCue.y.toFixed(1)}) rotate(${aimDeg.toFixed(1)})`}
              pointerEvents="none"
            >
              {/* Pullback Power Guide Line from Tip to Cue Ball */}
              <line
                x1={-TABLE.ballRadius - 1}
                y1={0}
                x2={tipX + 2}
                y2={0}
                stroke={forcePct >= rangeMetrics.requiredForcePct ? '#34d399' : '#f59e0b'}
                strokeWidth="2"
                strokeDasharray="3 2"
                opacity="0.85"
              />
              {/* Cue Stick Shadow */}
              <polygon
                points={`${buttX + 2},${-4.5 + 3} ${tipX},${-1.9 + 3} ${tipX},${1.9 + 3} ${buttX + 2},${4.5 + 3}`}
                fill="rgba(0,0,0,0.35)"
              />
              {/* Main Cue Stick Body */}
              <polygon
                points={`${buttX},${-4.8} ${tipX - 5},${-2} ${tipX - 5},${2} ${buttX},${4.8}`}
                fill="url(#cueStickWood)"
                stroke="#1e293b"
                strokeWidth="0.6"
              />
              {/* Brass Ferrule + Blue Chalk Leather Tip */}
              <rect x={tipX - 6} y={-2} width={4} height={4} fill="#fbbf24" />
              <rect x={tipX - 2} y={-2} width={3} height={4} rx={1} fill="#38bdf8" />
              {/* Force % Pill Label on Shaft */}
              <rect x={tipX - 88} y={-15} width={52} height={11} rx={3} fill="rgba(9, 13, 22, 0.85)" stroke="#334155" strokeWidth="0.7" />
              <text
                x={tipX - 62}
                y={-7.2}
                textAnchor="middle"
                fill={forcePct >= rangeMetrics.requiredForcePct ? '#6ee7b7' : '#fcd34d'}
                fontSize="7.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {forcePct}% PWR
              </text>
            </g>
          );
        })()}
      </svg>
    </div>
  );
};
