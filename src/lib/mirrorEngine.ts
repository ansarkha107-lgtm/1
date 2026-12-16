export type RailId = 'top' | 'bottom' | 'left' | 'right';
export type ShotMode = 'bank' | 'kick_hit' | 'kick_pot' | 'cushion';
export type PocketId = 'TL' | 'TM' | 'TR' | 'BL' | 'BM' | 'BR';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Pocket {
  id: PocketId;
  label: string;
  x: number;
  y: number;
  radius: number;
}

export interface TableConfig {
  width: number;
  height: number;
  ballRadius: number;
}

export const TABLE: TableConfig = {
  width: 800,
  height: 400,
  ballRadius: 12.5,
};

export const POCKETS: Pocket[] = [
  { id: 'TL', label: 'Top Left', x: 0, y: 0, radius: 22 },
  { id: 'TM', label: 'Top Side', x: 400, y: 0, radius: 20 },
  { id: 'TR', label: 'Top Right', x: 800, y: 0, radius: 22 },
  { id: 'BL', label: 'Bottom Left', x: 0, y: 400, radius: 22 },
  { id: 'BM', label: 'Bottom Side', x: 400, y: 400, radius: 20 },
  { id: 'BR', label: 'Bottom Right', x: 800, y: 400, radius: 22 },
];

export interface BouncePoint {
  rail: RailId;
  point: Vec2;
  diamond: number;
  incidenceDeg: number;
}

export interface BallStyle {
  id: number;
  color: string;
  stripe: boolean;
  label: string;
}

export const POOL_BALL_STYLES: Record<number, BallStyle> = {
  1: { id: 1, color: '#eab308', stripe: false, label: '1 Yellow' },
  2: { id: 2, color: '#2563eb', stripe: false, label: '2 Blue' },
  3: { id: 3, color: '#dc2626', stripe: false, label: '3 Red' },
  4: { id: 4, color: '#7c3aed', stripe: false, label: '4 Purple' },
  5: { id: 5, color: '#ea580c', stripe: false, label: '5 Orange' },
  6: { id: 6, color: '#16a34a', stripe: false, label: '6 Green' },
  7: { id: 7, color: '#881337', stripe: false, label: '7 Maroon' },
  8: { id: 8, color: '#0f172a', stripe: false, label: '8 Black' },
  9: { id: 9, color: '#eab308', stripe: true, label: '9 Stripe' },
  10: { id: 10, color: '#2563eb', stripe: true, label: '10 Stripe' },
  11: { id: 11, color: '#dc2626', stripe: true, label: '11 Stripe' },
  12: { id: 12, color: '#7c3aed', stripe: true, label: '12 Stripe' },
  13: { id: 13, color: '#ea580c', stripe: true, label: '13 Stripe' },
  14: { id: 14, color: '#16a34a', stripe: true, label: '14 Stripe' },
  15: { id: 15, color: '#881337', stripe: true, label: '15 Stripe' },
};

export interface TableBall {
  id: number;
  x: number;
  y: number;
}

export type RackLayout = 'focus' | 'rack' | 'scatter';

export function createBallRack(layout: RackLayout): { cue: Vec2; balls: TableBall[] } {
  if (layout === 'focus') {
    return {
      cue: { x: 240, y: 295 },
      balls: [{ id: 8, x: 355, y: 185 }],
    };
  }

  if (layout === 'rack') {
    const startX = 590;
    const centerY = 200;
    const r = TABLE.ballRadius;
    const dx = r * Math.sqrt(3) + 0.8;
    const dy = r * 2 + 0.8;
    // Standard 8-ball triangle order (8-ball in center of row 3)
    const order = [1, 9, 2, 10, 8, 3, 11, 4, 14, 5, 12, 6, 15, 7, 13];
    const balls: TableBall[] = [];
    let idx = 0;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col <= row; col++) {
        const x = startX + row * dx;
        const y = centerY + (col - row / 2) * dy;
        balls.push({ id: order[idx++], x, y });
      }
    }
    return {
      cue: { x: 200, y: 200 },
      balls,
    };
  }

  // Mid-game scatter with all 15 object balls + cue ball
  return {
    cue: { x: 240, y: 295 },
    balls: [
      { id: 1, x: 135, y: 105 },
      { id: 2, x: 265, y: 120 },
      { id: 3, x: 470, y: 95 },
      { id: 4, x: 575, y: 120 },
      { id: 5, x: 690, y: 95 },
      { id: 6, x: 125, y: 325 },
      { id: 7, x: 310, y: 335 },
      { id: 8, x: 355, y: 185 },
      { id: 9, x: 505, y: 285 },
      { id: 10, x: 645, y: 235 },
      { id: 11, x: 715, y: 320 },
      { id: 12, x: 535, y: 195 },
      { id: 13, x: 215, y: 65 },
      { id: 14, x: 615, y: 340 },
      { id: 15, x: 735, y: 165 },
    ],
  };
}

export interface MirrorSolution {
  valid: boolean;
  reason?: string;
  blockedByBallId: number | null;
  mode: ShotMode;
  rails: RailId[];
  targetPocket: Pocket;
  virtualTarget: Vec2;
  objectVirtualTarget?: Vec2 | null;
  cueBounceCount?: number;
  ghostBall: Vec2 | null;
  cuePath: Vec2[];
  cueDeflectionPath: Vec2[];
  cueScratchPocket: Pocket | null;
  objectPath: Vec2[];
  bounces: BouncePoint[];
  cutAngleDeg: number | null;
  aimVector: Vec2;
  totalPathLength: number;
  diamondFormula: string;
}

export const PHYSICS = {
  friction: 0.991,
  railDamping: 0.95,
  ballRestitution: 0.97,
  stopSpeed: 0.08,
  diamondPx: TABLE.width / 8, // 100px = 1 diamond
};

export interface RangeAndForceMetrics {
  forcePct: number;
  launchSpeed: number;
  ballRangeDiamonds: number;
  ballRangePx: number;
  targetDistancePx: number;
  targetDistanceDiamonds: number;
  inBallRange: boolean;
  requiredForcePct: number;
  hasEnoughForce: boolean;
  maxReachPx: number;
  stopPoint: Vec2 | null;
}

export interface ShotPreset {
  id: string;
  name: string;
  category: '1-Rail' | '2-Rail' | '3-Rail' | 'Kick' | 'Cushion';
  mode: ShotMode;
  rails: RailId[];
  pocketId: PocketId;
  cue: Vec2;
  object: Vec2;
  description: string;
}

export const SHOT_PRESETS: ShotPreset[] = [
  {
    id: 'cross-side-bank',
    name: 'Cross-Side Bank',
    category: '1-Rail',
    mode: 'bank',
    rails: ['top'],
    pocketId: 'BM',
    cue: { x: 240, y: 295 },
    object: { x: 355, y: 185 },
    description: 'Classic 1-rail cross-side bank off the top cushion into the bottom middle pocket.',
  },
  {
    id: 'corner-bank',
    name: 'Cross-Corner Bank',
    category: '1-Rail',
    mode: 'bank',
    rails: ['bottom'],
    pocketId: 'TR',
    cue: { x: 185, y: 150 },
    object: { x: 430, y: 225 },
    description: 'Long 1-rail bank off the bottom cushion straight into the top-right corner.',
  },
  {
    id: 'two-rail-z-bank',
    name: 'Two-Rail Z-Bank',
    category: '2-Rail',
    mode: 'bank',
    rails: ['top', 'bottom'],
    pocketId: 'TR',
    cue: { x: 130, y: 255 },
    object: { x: 270, y: 165 },
    description: 'Parallel Z-bank reflecting off top then bottom rail into the top-right pocket.',
  },
  {
    id: 'two-rail-corner-kick',
    name: 'Two-Rail Corner Kick',
    category: 'Kick',
    mode: 'kick_pot',
    rails: ['top', 'right'],
    pocketId: 'BR',
    cue: { x: 210, y: 275 },
    object: { x: 645, y: 245 },
    description: 'Escape kick shot off top and right rails into the ghost ball to pot bottom-right.',
  },
  {
    id: 'three-rail-escape',
    name: 'Three-Rail Snooker Escape',
    category: '3-Rail',
    mode: 'kick_hit',
    rails: ['top', 'left', 'bottom'],
    pocketId: 'BR',
    cue: { x: 540, y: 170 },
    object: { x: 520, y: 295 },
    description: 'Around-the-table 3-rail mirror kick hitting the object ball cleanly.',
  },
  {
    id: 'double-cushion-kick-bank',
    name: 'Kick-Bank Cushion',
    category: 'Cushion',
    mode: 'cushion',
    rails: ['bottom', 'top'],
    pocketId: 'BR',
    cue: { x: 180, y: 240 },
    object: { x: 420, y: 270 },
    description: 'Double cushion shot: cue rebounds off bottom rail into the 8-ball and banks it off top rail into bottom-right.',
  },
];

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

export function len(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function normalize(v: Vec2): Vec2 {
  const l = len(v);
  return l > 1e-6 ? { x: v.x / l, y: v.y / l } : { x: 1, y: 0 };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Ball-center bounce boundaries inside the cushions.
 */
export function getPlayBounds(table: TableConfig = TABLE) {
  const r = table.ballRadius;
  return {
    left: r,
    right: table.width - r,
    top: r,
    bottom: table.height - r,
  };
}

/**
 * Reflect a 2D point across a specific cushion bounce plane.
 */
export function reflectPointAcrossRail(
  pt: Vec2,
  rail: RailId,
  table: TableConfig = TABLE
): Vec2 {
  const bounds = getPlayBounds(table);
  switch (rail) {
    case 'top':
      return { x: pt.x, y: 2 * bounds.top - pt.y };
    case 'bottom':
      return { x: pt.x, y: 2 * bounds.bottom - pt.y };
    case 'left':
      return { x: 2 * bounds.left - pt.x, y: pt.y };
    case 'right':
      return { x: 2 * bounds.right - pt.x, y: pt.y };
  }
}

/**
 * Convert a cushion hit point into standard 8-rail / 4-rail diamond coordinate.
 */
export function pointToDiamond(rail: RailId, pt: Vec2, table: TableConfig = TABLE): number {
  if (rail === 'top' || rail === 'bottom') {
    return Number(((pt.x / table.width) * 8).toFixed(2));
  }
  return Number(((pt.y / table.height) * 4).toFixed(2));
}

/**
 * Compute the unfolded virtual target by reflecting backward through the rail list.
 * Note: For a ray starting at `start` and reflecting off rails[0], rails[1], ..., rails[n-1] to reach `target`,
 * we reflect `target` across rails[n-1], then rails[n-2], ..., down to rails[0].
 */
export function computeVirtualTarget(
  target: Vec2,
  rails: RailId[],
  table: TableConfig = TABLE
): Vec2 {
  let virtualPt = { ...target };
  for (let i = rails.length - 1; i >= 0; i--) {
    virtualPt = reflectPointAcrossRail(virtualPt, rails[i], table);
  }
  return virtualPt;
}

/**
 * Trace a ray from `origin` toward `aimTarget`, bouncing off `rails.length` cushions,
 * and applying optional spin/english deflection on each bounce.
 */
function traceMirrorBounces(
  origin: Vec2,
  aimTarget: Vec2,
  expectedRails: RailId[],
  englishOffset: number,
  table: TableConfig = TABLE
): { points: Vec2[]; bounces: BouncePoint[]; matchedOrder: boolean } {
  const bounds = getPlayBounds(table);
  const points: Vec2[] = [{ ...origin }];
  const bounces: BouncePoint[] = [];

  let current = { ...origin };
  let dir = normalize(sub(aimTarget, origin));

  for (let step = 0; step < expectedRails.length; step++) {
    // Find earliest intersection with the 4 bounce planes
    let bestT = Infinity;
    let hitRail: RailId | null = null;

    if (dir.y < -1e-6) {
      const t = (bounds.top - current.y) / dir.y;
      if (t > 1e-4 && t < bestT) {
        bestT = t;
        hitRail = 'top';
      }
    }
    if (dir.y > 1e-6) {
      const t = (bounds.bottom - current.y) / dir.y;
      if (t > 1e-4 && t < bestT) {
        bestT = t;
        hitRail = 'bottom';
      }
    }
    if (dir.x < -1e-6) {
      const t = (bounds.left - current.x) / dir.x;
      if (t > 1e-4 && t < bestT) {
        bestT = t;
        hitRail = 'left';
      }
    }
    if (dir.x > 1e-6) {
      const t = (bounds.right - current.x) / dir.x;
      if (t > 1e-4 && t < bestT) {
        bestT = t;
        hitRail = 'right';
      }
    }

    if (!hitRail || !Number.isFinite(bestT)) {
      return { points, bounces, matchedOrder: false };
    }

    const hitPt = add(current, scale(dir, bestT));
    points.push(hitPt);

    // Incidence angle relative to rail normal (0 deg = perpendicular)
    let incidenceDeg = 0;
    if (hitRail === 'top' || hitRail === 'bottom') {
      incidenceDeg = (Math.atan2(Math.abs(dir.x), Math.abs(dir.y)) * 180) / Math.PI;
    } else {
      incidenceDeg = (Math.atan2(Math.abs(dir.y), Math.abs(dir.x)) * 180) / Math.PI;
    }

    bounces.push({
      rail: hitRail,
      point: hitPt,
      diamond: pointToDiamond(hitRail, hitPt, table),
      incidenceDeg: Number(incidenceDeg.toFixed(1)),
    });

    if (hitRail !== expectedRails[step]) {
      return { points, bounces, matchedOrder: false };
    }

    // Reflect velocity vector across the rail normal
    let reflected =
      hitRail === 'top' || hitRail === 'bottom'
        ? { x: dir.x, y: -dir.y }
        : { x: -dir.x, y: dir.y };

    // Apply subtle English (side-spin) deflection on cushion contact
    if (Math.abs(englishOffset) > 0.001) {
      const baseAngle = Math.atan2(reflected.y, reflected.x);
      const maxSpinShiftRad = (englishOffset * 12 * Math.PI) / 180;
      const decay = Math.pow(0.65, step);
      const shiftedAngle = baseAngle + maxSpinShiftRad * decay;
      reflected = { x: Math.cos(shiftedAngle), y: Math.sin(shiftedAngle) };
    }

    dir = normalize(reflected);
    current = hitPt;
  }

  return { points, bounces, matchedOrder: true };
}

/**
 * Check whether line segment A->B passes too close to obstacle center C.
 */
function segmentIntersectsBall(a: Vec2, b: Vec2, c: Vec2, minSep: number): boolean {
  const ab = sub(b, a);
  const lenSq = dot(ab, ab);
  if (lenSq < 1e-6) return false;
  const t = Math.max(0, Math.min(1, dot(sub(c, a), ab) / lenSq));
  const closest = add(a, scale(ab, t));
  return dist(closest, c) < minSep;
}

/**
 * Trace cue ball's post-impact tangent deflection (with up to 1 rail bounce)
 * and detect if the cue ball is heading into a pocket (scratch risk).
 */
function traceCueDeflection(
  impactPt: Vec2,
  incomingDir: Vec2,
  objectLaunchDir: Vec2,
  spinY = 0,
  table: TableConfig = TABLE
): { path: Vec2[]; scratchPocket: Pocket | null } {
  const normalComponent = dot(incomingDir, objectLaunchDir);
  const tangentVec = sub(incomingDir, scale(objectLaunchDir, normalComponent));
  const spinAdjusted = add(tangentVec, scale(incomingDir, spinY * 0.72));
  const spinMag = len(spinAdjusted);
  if (spinMag < 0.06) {
    return { path: [impactPt], scratchPocket: null };
  }

  const dir = scale(spinAdjusted, 1 / spinMag);
  const maxTravel = Math.min(360, 110 + spinMag * 260);
  const bounds = getPlayBounds(table);

  // Check earliest rail intersection
  let bestT = Infinity;
  let hitRail: RailId | null = null;
  if (dir.y < -1e-6) {
    const t = (bounds.top - impactPt.y) / dir.y;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      hitRail = 'top';
    }
  }
  if (dir.y > 1e-6) {
    const t = (bounds.bottom - impactPt.y) / dir.y;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      hitRail = 'bottom';
    }
  }
  if (dir.x < -1e-6) {
    const t = (bounds.left - impactPt.x) / dir.x;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      hitRail = 'left';
    }
  }
  if (dir.x > 1e-6) {
    const t = (bounds.right - impactPt.x) / dir.x;
    if (t > 1e-4 && t < bestT) {
      bestT = t;
      hitRail = 'right';
    }
  }

  const path: Vec2[] = [impactPt];
  if (!hitRail || bestT >= maxTravel) {
    path.push(add(impactPt, scale(dir, maxTravel)));
  } else {
    const bouncePt = add(impactPt, scale(dir, bestT));
    path.push(bouncePt);
    const rem = (maxTravel - bestT) * 0.75;
    if (rem > 12) {
      const refl =
        hitRail === 'top' || hitRail === 'bottom'
          ? { x: dir.x, y: -dir.y }
          : { x: -dir.x, y: dir.y };
      path.push(add(bouncePt, scale(refl, rem)));
    }
  }

  // Check if any segment enters a pocket capture zone
  let scratchPocket: Pocket | null = null;
  for (let i = 0; i < path.length - 1; i++) {
    for (const p of POCKETS) {
      if (segmentIntersectsBall(path[i], path[i + 1], p, p.radius + 2)) {
        scratchPocket = p;
        path.splice(i + 1, path.length - i - 1, { x: p.x, y: p.y });
        return { path, scratchPocket };
      }
    }
  }

  return { path, scratchPocket };
}

function findBlockingBall(
  paths: Vec2[][],
  obstacles: TableBall[],
  ballRadius: number
): number | null {
  if (obstacles.length === 0) return null;
  const minSep = ballRadius * 1.96;
  for (const segList of paths) {
    for (let i = 0; i < segList.length - 1; i++) {
      for (const b of obstacles) {
        if (segmentIntersectsBall(segList[i], segList[i + 1], b, minSep)) {
          return b.id;
        }
      }
    }
  }
  return null;
}

function findBouncePocketCollision(bounces: BouncePoint[]): Pocket | null {
  for (const b of bounces) {
    for (const p of POCKETS) {
      if (dist(b.point, p) < p.radius * 0.92) {
        return p;
      }
    }
  }
  return null;
}

/**
 * Solve the 8-Ball Pool Mirror geometry for a given cue, object, target pocket, and rail sequence.
 */
export function solveMirrorShot(params: {
  cue: Vec2;
  object: Vec2;
  pocketId: PocketId;
  rails: RailId[];
  mode: ShotMode;
  english?: number;
  spinY?: number;
  obstacles?: TableBall[];
  table?: TableConfig;
}): MirrorSolution {
  const table = params.table ?? TABLE;
  const english = params.english ?? 0;
  const spinY = params.spinY ?? 0;
  const obstacles = params.obstacles ?? [];
  const pocket = POCKETS.find((p) => p.id === params.pocketId) ?? POCKETS[0];
  const { cue, object, rails, mode } = params;

  // Pocket center slightly inset to ball-center capture point
  const pocketTarget: Vec2 = {
    x: Math.max(table.ballRadius, Math.min(table.width - table.ballRadius, pocket.x)),
    y: Math.max(table.ballRadius, Math.min(table.height - table.ballRadius, pocket.y)),
  };

  // Direct Aim (0 Rails)
  if (rails.length === 0) {
    if (mode === 'cushion') {
      return {
        valid: false,
        reason: 'Cushion Shot requires at least 1 rail. Select rails or click Auto Cushion.',
        blockedByBallId: null,
        mode,
        rails: [],
        targetPocket: pocket,
        virtualTarget: object,
        objectVirtualTarget: null,
        cueBounceCount: 0,
        ghostBall: null,
        cuePath: [cue],
        cueDeflectionPath: [],
        cueScratchPocket: null,
        objectPath: [],
        bounces: [],
        cutAngleDeg: null,
        aimVector: normalize(sub(object, cue)),
        totalPathLength: 0,
        diamondFormula: 'Select 1–3 cushion rails',
      };
    }

    if (mode === 'kick_hit') {
      const aimVector = normalize(sub(object, cue));
      const cuePath = [cue, object];
      const blockedByBallId = findBlockingBall([cuePath], obstacles, table.ballRadius);
      return {
        valid: blockedByBallId === null,
        reason:
          blockedByBallId !== null
            ? `Direct hit blocked by Ball #${blockedByBallId}. Try a Kick rail or move Ball #${blockedByBallId}.`
            : undefined,
        blockedByBallId,
        mode,
        rails: [],
        targetPocket: pocket,
        virtualTarget: object,
        ghostBall: null,
        cuePath,
        cueDeflectionPath: [],
        cueScratchPocket: null,
        objectPath: [],
        bounces: [],
        cutAngleDeg: 0,
        aimVector,
        totalPathLength: Math.round(dist(cue, object)),
        diamondFormula: 'Direct Hit (0 Rails)',
      };
    }

    const objLaunchDir = normalize(sub(pocketTarget, object));
    const ghostBall = sub(object, scale(objLaunchDir, table.ballRadius * 2));
    const cueToGhost = normalize(sub(ghostBall, cue));
    const alignment = Math.max(-1, Math.min(1, dot(cueToGhost, objLaunchDir)));
    const cutAngleDeg = Number(((Math.acos(alignment) * 180) / Math.PI).toFixed(1));
    const cutValid = cutAngleDeg <= 86;
    const cuePath = [cue, ghostBall];
    const objectPath = [object, pocketTarget];
    const deflection = traceCueDeflection(ghostBall, cueToGhost, objLaunchDir, spinY, table);
    const blockedByBallId = findBlockingBall([cuePath, objectPath], obstacles, table.ballRadius);
    const isValid = cutValid && blockedByBallId === null;
    const reason = !cutValid
      ? `Cut angle (${cutAngleDeg}°) exceeds 86° — try a Bank or Kick rail.`
      : blockedByBallId !== null
        ? `Direct line blocked by Ball #${blockedByBallId}. Try Auto Aim or a Bank/Kick rail.`
        : undefined;

    return {
      valid: isValid,
      reason,
      blockedByBallId,
      mode,
      rails: [],
      targetPocket: pocket,
      virtualTarget: pocketTarget,
      ghostBall,
      cuePath,
      cueDeflectionPath: deflection.path,
      cueScratchPocket: deflection.scratchPocket,
      objectPath,
      bounces: [],
      cutAngleDeg,
      aimVector: cueToGhost,
      totalPathLength: Math.round(dist(cue, ghostBall) + dist(object, pocketTarget)),
      diamondFormula: 'Direct Pot (0 Rails)',
    };
  }

  if (mode === 'bank') {
    // Object ball must bounce off rails[] into pocketTarget
    const virtualTarget = computeVirtualTarget(pocketTarget, rails, table);
    const trace = traceMirrorBounces(object, virtualTarget, rails, english, table);

    if (!trace.matchedOrder || trace.bounces.length === 0) {
      return {
        valid: false,
        reason: 'Selected rail order is geometrically blocked or unreachable from object ball.',
        blockedByBallId: null,
        mode,
        rails,
        targetPocket: pocket,
        virtualTarget,
        ghostBall: null,
        cuePath: [cue],
        cueDeflectionPath: [],
        cueScratchPocket: null,
        objectPath: [object],
        bounces: trace.bounces,
        cutAngleDeg: null,
        aimVector: { x: 1, y: 0 },
        totalPathLength: 0,
        diamondFormula: 'Invalid rail sequence',
      };
    }

    // Final segment of object ball from last bounce toward pocket
    const lastBounce = trace.points[trace.points.length - 1];
    const objDirAfterLast = (() => {
      if (Math.abs(english) < 0.001) {
        return normalize(sub(pocketTarget, lastBounce));
      }
      // Project forward by distance to pocket
      const prev = trace.points[trace.points.length - 2];
      const inVec = normalize(sub(lastBounce, prev));
      const r = rails[rails.length - 1];
      const ref =
        r === 'top' || r === 'bottom'
          ? { x: inVec.x, y: -inVec.y }
          : { x: -inVec.x, y: inVec.y };
      const shift = (english * 12 * Math.PI) / 180 * Math.pow(0.65, rails.length - 1);
      const ang = Math.atan2(ref.y, ref.x) + shift;
      return { x: Math.cos(ang), y: Math.sin(ang) };
    })();

    const finalDist = dist(lastBounce, pocketTarget);
    const finalEnd =
      Math.abs(english) < 0.001
        ? pocketTarget
        : add(lastBounce, scale(objDirAfterLast, finalDist));

    const objectPath = [...trace.points, finalEnd];

    // Ghost ball position so cue ball drives object ball along (object -> firstBounce)
    const firstBounce = trace.bounces[0].point;
    const objLaunchDir = normalize(sub(firstBounce, object));
    const ghostBall = sub(object, scale(objLaunchDir, table.ballRadius * 2));

    // Check cut angle between cue->ghostBall and objLaunchDir
    const cueToGhost = normalize(sub(ghostBall, cue));
    const alignment = Math.max(-1, Math.min(1, dot(cueToGhost, objLaunchDir)));
    const cutAngleDeg = Number(((Math.acos(alignment) * 180) / Math.PI).toFixed(1));

    const cutValid = cutAngleDeg <= 86;
    const cuePath = [cue, ghostBall];
    const deflection = traceCueDeflection(ghostBall, cueToGhost, objLaunchDir, spinY, table);
    const blockedByBallId = findBlockingBall([cuePath, objectPath], obstacles, table.ballRadius);

    let totalLen = dist(cue, ghostBall);
    for (let i = 0; i < objectPath.length - 1; i++) {
      totalLen += dist(objectPath[i], objectPath[i + 1]);
    }

    const diamondStr = trace.bounces
      .map((b) => `${b.rail.toUpperCase()} ${b.diamond}`)
      .join(' -> ');

    const bouncePocket = findBouncePocketCollision(trace.bounces);
    const isValid = cutValid && blockedByBallId === null && bouncePocket === null;
    const reason = !cutValid
      ? `Cut angle (${cutAngleDeg}°) exceeds 86° — physically impossible back-cut.`
      : bouncePocket !== null
        ? `Bounce hits pocket ${bouncePocket.id} mouth instead of the cushion.`
        : blockedByBallId !== null
          ? `Path is blocked by Ball #${blockedByBallId}. Drag Ball #${blockedByBallId} out of the line or select it as target.`
          : undefined;

    return {
      valid: isValid,
      reason,
      blockedByBallId,
      mode,
      rails,
      targetPocket: pocket,
      virtualTarget,
      ghostBall,
      cuePath,
      cueDeflectionPath: deflection.path,
      cueScratchPocket: deflection.scratchPocket,
      objectPath,
      bounces: trace.bounces,
      cutAngleDeg,
      aimVector: cueToGhost,
      totalPathLength: Math.round(totalLen),
      diamondFormula: diamondStr,
    };
  }

  // CUSHION SHOT MODE:
  // - 1 rail: Cue rebounds off rails[0] into ghost ball -> object straight to pocket (cushion-first pot)
  // - 2–3 rails: Cue rebounds off rails[0..-2] into ghost ball, AND object banks off rails[-1] into pocket (Kick-Bank double cushion)
  if (mode === 'cushion') {
    const bounds = getPlayBounds(table);

    if (rails.length >= 2) {
      const cueRails = rails.slice(0, -1);
      const objRails = [rails[rails.length - 1]];

      const objVirtualTarget = computeVirtualTarget(pocketTarget, objRails, table);
      const objTrace = traceMirrorBounces(object, objVirtualTarget, objRails, english, table);

      if (!objTrace.matchedOrder || objTrace.bounces.length === 0) {
        return {
          valid: false,
          reason: 'Object ball cannot bank off the final cushion into this pocket cleanly.',
          blockedByBallId: null,
          mode,
          rails,
          targetPocket: pocket,
          virtualTarget: objVirtualTarget,
          objectVirtualTarget: objVirtualTarget,
          cueBounceCount: 0,
          ghostBall: null,
          cuePath: [cue],
          cueDeflectionPath: [],
          cueScratchPocket: null,
          objectPath: [object],
          bounces: objTrace.bounces,
          cutAngleDeg: null,
          aimVector: { x: 1, y: 0 },
          totalPathLength: 0,
          diamondFormula: 'Invalid object cushion',
        };
      }

      const lastObjBounce = objTrace.points[objTrace.points.length - 1];
      const objDirAfterLast = (() => {
        if (Math.abs(english) < 0.001) {
          return normalize(sub(pocketTarget, lastObjBounce));
        }
        const prev = objTrace.points[objTrace.points.length - 2];
        const inVec = normalize(sub(lastObjBounce, prev));
        const r = objRails[objRails.length - 1];
        const ref =
          r === 'top' || r === 'bottom'
            ? { x: inVec.x, y: -inVec.y }
            : { x: -inVec.x, y: inVec.y };
        const shift = ((english * 12 * Math.PI) / 180) * Math.pow(0.65, objRails.length - 1);
        const ang = Math.atan2(ref.y, ref.x) + shift;
        return { x: Math.cos(ang), y: Math.sin(ang) };
      })();

      const finalObjDist = dist(lastObjBounce, pocketTarget);
      const finalObjEnd =
        Math.abs(english) < 0.001
          ? pocketTarget
          : add(lastObjBounce, scale(objDirAfterLast, finalObjDist));
      const objectPath = [...objTrace.points, finalObjEnd];

      const firstObjBounce = objTrace.bounces[0].point;
      const objLaunchDir = normalize(sub(firstObjBounce, object));
      const ghostBall = sub(object, scale(objLaunchDir, table.ballRadius * 2));

      const ghostOutOfBounds =
        ghostBall.x < bounds.left - 0.5 ||
        ghostBall.x > bounds.right + 0.5 ||
        ghostBall.y < bounds.top - 0.5 ||
        ghostBall.y > bounds.bottom + 0.5;

      if (ghostOutOfBounds) {
        return {
          valid: false,
          reason: 'Object ball is too close to the cushion to strike the ghost ball for this bank angle.',
          blockedByBallId: null,
          mode,
          rails,
          targetPocket: pocket,
          virtualTarget: objVirtualTarget,
          objectVirtualTarget: objVirtualTarget,
          cueBounceCount: 0,
          ghostBall,
          cuePath: [cue],
          cueDeflectionPath: [],
          cueScratchPocket: null,
          objectPath,
          bounces: objTrace.bounces,
          cutAngleDeg: null,
          aimVector: { x: 1, y: 0 },
          totalPathLength: 0,
          diamondFormula: 'Ghost ball outside cushion',
        };
      }

      const cueVirtualTarget = computeVirtualTarget(ghostBall, cueRails, table);
      const cueTrace = traceMirrorBounces(cue, cueVirtualTarget, cueRails, english, table);

      if (!cueTrace.matchedOrder || cueTrace.bounces.length === 0) {
        return {
          valid: false,
          reason: 'Cue ball cannot reach the selected cushion sequence cleanly before striking the ghost ball.',
          blockedByBallId: null,
          mode,
          rails,
          targetPocket: pocket,
          virtualTarget: cueVirtualTarget,
          objectVirtualTarget: objVirtualTarget,
          cueBounceCount: cueTrace.bounces.length,
          ghostBall,
          cuePath: [cue],
          cueDeflectionPath: [],
          cueScratchPocket: null,
          objectPath,
          bounces: [...cueTrace.bounces, ...objTrace.bounces],
          cutAngleDeg: null,
          aimVector: { x: 1, y: 0 },
          totalPathLength: 0,
          diamondFormula: 'Invalid cue cushion',
        };
      }

      const lastCueBounce = cueTrace.points[cueTrace.points.length - 1];
      const finalCueDir = (() => {
        if (Math.abs(english) < 0.001) {
          return normalize(sub(ghostBall, lastCueBounce));
        }
        const prev = cueTrace.points[cueTrace.points.length - 2];
        const inVec = normalize(sub(lastCueBounce, prev));
        const r = cueRails[cueRails.length - 1];
        const ref =
          r === 'top' || r === 'bottom'
            ? { x: inVec.x, y: -inVec.y }
            : { x: -inVec.x, y: inVec.y };
        const shift = ((english * 12 * Math.PI) / 180) * Math.pow(0.65, cueRails.length - 1);
        const ang = Math.atan2(ref.y, ref.x) + shift;
        return { x: Math.cos(ang), y: Math.sin(ang) };
      })();

      const finalCueDist = dist(lastCueBounce, ghostBall);
      const finalCueEnd =
        Math.abs(english) < 0.001
          ? ghostBall
          : add(lastCueBounce, scale(finalCueDir, finalCueDist));
      const cuePath = [...cueTrace.points, finalCueEnd];

      let prematureHit = false;
      for (let i = 0; i < cuePath.length - 2; i++) {
        if (segmentIntersectsBall(cuePath[i], cuePath[i + 1], object, table.ballRadius * 1.95)) {
          prematureHit = true;
          break;
        }
      }

      const alignment = Math.max(-1, Math.min(1, dot(finalCueDir, objLaunchDir)));
      const cutAngleDeg = Number(((Math.acos(alignment) * 180) / Math.PI).toFixed(1));
      const cutValid = cutAngleDeg <= 86;
      const deflection = traceCueDeflection(ghostBall, finalCueDir, objLaunchDir, spinY, table);
      const blockedByBallId = findBlockingBall([cuePath, objectPath], obstacles, table.ballRadius);

      let totalLen = 0;
      for (let i = 0; i < cuePath.length - 1; i++) totalLen += dist(cuePath[i], cuePath[i + 1]);
      for (let i = 0; i < objectPath.length - 1; i++) totalLen += dist(objectPath[i], objectPath[i + 1]);

      const cueStr = cueTrace.bounces.map((b) => `${b.rail.toUpperCase()} ${b.diamond}`).join('->');
      const objStr = objTrace.bounces.map((b) => `${b.rail.toUpperCase()} ${b.diamond}`).join('->');
      const diamondStr = `Cue ${cueStr} · Obj ${objStr}`;

      const allBounces = [...cueTrace.bounces, ...objTrace.bounces];
      const bouncePocket = findBouncePocketCollision(allBounces);
      const isValid = !prematureHit && blockedByBallId === null && cutValid && bouncePocket === null;
      const reason = prematureHit
        ? 'Object ball blocks the cue ball before completing the cushion sequence.'
        : bouncePocket !== null
          ? `Cushion bounce hits pocket ${bouncePocket.id} mouth instead of rebounding.`
          : blockedByBallId !== null
            ? `Path is blocked by Ball #${blockedByBallId}. Drag Ball #${blockedByBallId} out of the line or select it as target.`
            : !cutValid
              ? `Cushion cut angle (${cutAngleDeg}°) exceeds 86° — try another rail pair.`
              : undefined;

      return {
        valid: isValid,
        reason,
        blockedByBallId,
        mode,
        rails,
        targetPocket: pocket,
        virtualTarget: cueVirtualTarget,
        objectVirtualTarget: objVirtualTarget,
        cueBounceCount: cueTrace.bounces.length,
        ghostBall,
        cuePath,
        cueDeflectionPath: deflection.path,
        cueScratchPocket: deflection.scratchPocket,
        objectPath,
        bounces: allBounces,
        cutAngleDeg,
        aimVector: normalize(sub(cueTrace.bounces[0].point, cue)),
        totalPathLength: Math.round(totalLen),
        diamondFormula: diamondStr,
      };
    }
  }

  // KICK MODES (and 1-rail Cushion-First): Cue ball bounces off rails[] to hit either object center (kick_hit) or ghost ball (kick_pot / 1-rail cushion)
  let kickTarget = { ...object };
  let ghostBall: Vec2 | null = null;
  let objectPath: Vec2[] = [];

  if (mode === 'kick_pot' || mode === 'cushion') {
    const objToPocket = normalize(sub(pocketTarget, object));
    ghostBall = sub(object, scale(objToPocket, table.ballRadius * 2));
    kickTarget = ghostBall;
    objectPath = [object, pocketTarget];
  }

  const virtualTarget = computeVirtualTarget(kickTarget, rails, table);
  const trace = traceMirrorBounces(cue, virtualTarget, rails, english, table);

  if (!trace.matchedOrder || trace.bounces.length === 0) {
    return {
      valid: false,
      reason: 'Cue ball cannot reach the selected rail sequence cleanly.',
      blockedByBallId: null,
      mode,
      rails,
      targetPocket: pocket,
      virtualTarget,
      cueBounceCount: trace.bounces.length,
      ghostBall,
      cuePath: [cue],
      cueDeflectionPath: [],
      cueScratchPocket: null,
      objectPath,
      bounces: trace.bounces,
      cutAngleDeg: null,
      aimVector: { x: 1, y: 0 },
      totalPathLength: 0,
      diamondFormula: 'Invalid rail sequence',
    };
  }

  // Final cue segment after last bounce
  const lastBounce = trace.points[trace.points.length - 1];
  const finalCueDir = (() => {
    if (Math.abs(english) < 0.001) {
      return normalize(sub(kickTarget, lastBounce));
    }
    const prev = trace.points[trace.points.length - 2];
    const inVec = normalize(sub(lastBounce, prev));
    const r = rails[rails.length - 1];
    const ref =
      r === 'top' || r === 'bottom'
        ? { x: inVec.x, y: -inVec.y }
        : { x: -inVec.x, y: inVec.y };
    const shift = (english * 12 * Math.PI) / 180 * Math.pow(0.65, rails.length - 1);
    const ang = Math.atan2(ref.y, ref.x) + shift;
    return { x: Math.cos(ang), y: Math.sin(ang) };
  })();

  const finalCueDist = dist(lastBounce, kickTarget);
  const finalCueEnd =
    Math.abs(english) < 0.001
      ? kickTarget
      : add(lastBounce, scale(finalCueDir, finalCueDist));

  const cuePath = [...trace.points, finalCueEnd];

  // Verify cue path doesn't hit object ball prematurely before final segment
  let prematureHit = false;
  for (let i = 0; i < cuePath.length - 2; i++) {
    if (segmentIntersectsBall(cuePath[i], cuePath[i + 1], object, table.ballRadius * 1.95)) {
      prematureHit = true;
      break;
    }
  }

  let cutAngleDeg: number | null = null;
  let deflection: { path: Vec2[]; scratchPocket: Pocket | null } = {
    path: [],
    scratchPocket: null,
  };
  if (mode === 'kick_pot' || mode === 'cushion') {
    const objDir = normalize(sub(pocketTarget, object));
    const alignment = Math.max(-1, Math.min(1, dot(finalCueDir, objDir)));
    cutAngleDeg = Number(((Math.acos(alignment) * 180) / Math.PI).toFixed(1));
    deflection = traceCueDeflection(kickTarget, finalCueDir, objDir, spinY, table);
  }

  const blockedByBallId = findBlockingBall([cuePath, objectPath], obstacles, table.ballRadius);

  let totalLen = 0;
  for (let i = 0; i < cuePath.length - 1; i++) {
    totalLen += dist(cuePath[i], cuePath[i + 1]);
  }
  for (let i = 0; i < objectPath.length - 1; i++) {
    totalLen += dist(objectPath[i], objectPath[i + 1]);
  }

  const diamondStr = trace.bounces
    .map((b) => `${b.rail.toUpperCase()} ${b.diamond}`)
    .join(' -> ');

  const bouncePocket = findBouncePocketCollision(trace.bounces);
  const isValid =
    !prematureHit &&
    blockedByBallId === null &&
    bouncePocket === null &&
    (cutAngleDeg === null || cutAngleDeg <= 86);

  const reason = prematureHit
    ? 'Object ball blocks the cue ball before completing the rail sequence.'
    : bouncePocket !== null
      ? `Cue bounce hits pocket ${bouncePocket.id} mouth instead of rebounding.`
      : blockedByBallId !== null
        ? `Path is blocked by Ball #${blockedByBallId}. Drag Ball #${blockedByBallId} out of the line or select it as target.`
        : cutAngleDeg !== null && cutAngleDeg > 86
          ? `Kick cut angle (${cutAngleDeg}°) exceeds 86°.`
          : undefined;

  return {
    valid: isValid,
    reason,
    blockedByBallId,
    mode,
    rails,
    targetPocket: pocket,
    virtualTarget,
    cueBounceCount: trace.bounces.length,
    ghostBall,
    cuePath,
    cueDeflectionPath: deflection.path,
    cueScratchPocket: deflection.scratchPocket,
    objectPath,
    bounces: trace.bounces,
    cutAngleDeg,
    aimVector: normalize(sub(trace.bounces[0].point, cue)),
    totalPathLength: Math.round(totalLen),
    diamondFormula: mode === 'cushion' ? `Cue ${diamondStr}` : diamondStr,
  };
}

/**
 * Automatically search 0-rail, 1-rail, and 2-rail sequences to find the cleanest
 * unobstructed shot for the current ball positions and target pocket.
 */
export function findBestMirrorPath(params: {
  cue: Vec2;
  object: Vec2;
  pocketId: PocketId;
  mode: ShotMode;
  english?: number;
  spinY?: number;
  obstacles?: TableBall[];
}): { rails: RailId[]; solution: MirrorSolution } | null {
  const allRails: RailId[] = ['top', 'bottom', 'left', 'right'];
  const candidates: RailId[][] = params.mode === 'cushion' ? [] : [[]];
  for (const r1 of allRails) candidates.push([r1]);
  for (const r1 of allRails) {
    for (const r2 of allRails) {
      if (params.mode === 'cushion' || r1 !== r2) candidates.push([r1, r2]);
    }
  }

  let best: { rails: RailId[]; solution: MirrorSolution; score: number } | null = null;

  for (const seq of candidates) {
    const sol = solveMirrorShot({
      ...params,
      rails: seq,
    });
    if (!sol.valid) continue;

    // Prefer fewer rails, cleaner cut angle, and no cue scratch risk
    // In cushion mode, prefer true 2-rail double-cushion (Kick-Bank) slightly over 1-rail fallback if cut angle is clean
    const railPenalty =
      params.mode === 'cushion' && seq.length === 2 ? 25 : seq.length * 45;
    const score =
      railPenalty +
      (sol.cutAngleDeg ?? 0) * 1.1 +
      (sol.cueScratchPocket ? 120 : 0) +
      sol.totalPathLength * 0.02;

    if (!best || score < best.score) {
      best = { rails: seq, solution: sol, score };
    }
  }

  return best ? { rails: best.rails, solution: best.solution } : null;
}

/**
 * Find the highest-probability legal Cushion Shot (>= 1 rail: 1-rail bank, 1-rail kick, or 2-rail Kick-Bank cushion)
 * across the active ball or all balls & pockets. Never returns a 0-rail direct shot.
 */
export function findBestCushionShot(params: {
  cue: Vec2;
  balls: TableBall[];
  preferredBallId?: number;
  preferredPocketId?: PocketId;
  english?: number;
  spinY?: number;
}): {
  ballId: number;
  pocketId: PocketId;
  mode: ShotMode;
  rails: RailId[];
  solution: MirrorSolution;
} | null {
  const { cue, balls, preferredBallId, preferredPocketId, english = 0, spinY = 0 } = params;
  if (balls.length === 0) return null;

  const orderedBalls = [...balls].sort((a, b) => {
    if (a.id === preferredBallId) return -1;
    if (b.id === preferredBallId) return 1;
    if (a.id === 8) return -1;
    if (b.id === 8) return 1;
    return dist(cue, a) - dist(cue, b);
  });

  const candidateBalls = orderedBalls.slice(0, 6);
  const allRails: RailId[] = ['top', 'bottom', 'left', 'right'];
  const oneRailSeqs: RailId[][] = allRails.map((r) => [r]);
  const twoRailDistinct: RailId[][] = [];
  const twoRailAll: RailId[][] = [];
  for (const r1 of allRails) {
    for (const r2 of allRails) {
      twoRailAll.push([r1, r2]);
      if (r1 !== r2) twoRailDistinct.push([r1, r2]);
    }
  }

  const pocketsOrdered = preferredPocketId
    ? [
        ...POCKETS.filter((p) => p.id === preferredPocketId),
        ...POCKETS.filter((p) => p.id !== preferredPocketId),
      ]
    : POCKETS;

  let best: {
    ballId: number;
    pocketId: PocketId;
    mode: ShotMode;
    rails: RailId[];
    solution: MirrorSolution;
    score: number;
  } | null = null;

  for (const targetBall of candidateBalls) {
    const obstacles = balls.filter((b) => b.id !== targetBall.id);
    for (const pocket of pocketsOrdered) {
      const modeConfigs: Array<{ mode: ShotMode; seqs: RailId[][] }> = [
        { mode: 'bank', seqs: [...oneRailSeqs, ...twoRailDistinct] },
        { mode: 'kick_pot', seqs: oneRailSeqs },
        { mode: 'cushion', seqs: twoRailAll },
      ];

      for (const cfg of modeConfigs) {
        for (const seq of cfg.seqs) {
          const sol = solveMirrorShot({
            cue,
            object: targetBall,
            pocketId: pocket.id,
            rails: seq,
            mode: cfg.mode,
            english,
            spinY,
            obstacles,
          });
          if (!sol.valid) continue;

          const bonusPreferredBall = targetBall.id === preferredBallId ? -24 : 0;
          const bonusPreferredPocket = pocket.id === preferredPocketId ? -14 : 0;
          const modePenalty = cfg.mode === 'cushion' ? 14 : cfg.mode === 'kick_pot' ? 10 : 0;
          const score =
            seq.length * 36 +
            modePenalty +
            (sol.cutAngleDeg ?? 0) * 1.1 +
            (sol.cueScratchPocket ? 130 : 0) +
            sol.totalPathLength * 0.018 +
            bonusPreferredBall +
            bonusPreferredPocket;

          if (!best || score < best.score) {
            best = {
              ballId: targetBall.id,
              pocketId: pocket.id,
              mode: cfg.mode,
              rails: seq,
              solution: sol,
              score,
            };
          }
        }
      }
    }
  }

  return best
    ? {
        ballId: best.ballId,
        pocketId: best.pocketId,
        mode: best.mode,
        rails: best.rails,
        solution: best.solution,
      }
    : null;
}

/**
 * Automatically evaluate candidate target balls and all 6 pockets to pick
 * the highest-probability unobstructed aim (0, 1, or 2 rails).
 */
export function findBestShotAcrossPockets(params: {
  cue: Vec2;
  balls: TableBall[];
  preferredBallId?: number;
  english?: number;
  spinY?: number;
}): {
  ballId: number;
  pocketId: PocketId;
  mode: ShotMode;
  rails: RailId[];
  solution: MirrorSolution;
} | null {
  const { cue, balls, preferredBallId, english = 0, spinY = 0 } = params;
  if (balls.length === 0) return null;

  // Prioritize preferred ball and 8-ball, then nearest balls to cue
  const orderedBalls = [...balls].sort((a, b) => {
    if (a.id === preferredBallId) return -1;
    if (b.id === preferredBallId) return 1;
    if (a.id === 8) return -1;
    if (b.id === 8) return 1;
    return dist(cue, a) - dist(cue, b);
  });

  const candidateBalls = orderedBalls.slice(0, 6);
  const allRails: RailId[] = ['top', 'bottom', 'left', 'right'];
  const railCandidates: RailId[][] = [[]];
  for (const r1 of allRails) railCandidates.push([r1]);
  for (const r1 of allRails) {
    for (const r2 of allRails) {
      if (r1 !== r2) railCandidates.push([r1, r2]);
    }
  }

  let best: {
    ballId: number;
    pocketId: PocketId;
    mode: ShotMode;
    rails: RailId[];
    solution: MirrorSolution;
    score: number;
  } | null = null;

  for (const targetBall of candidateBalls) {
    const obstacles = balls.filter((b) => b.id !== targetBall.id);
    for (const pocket of POCKETS) {
      for (const mode of ['bank', 'kick_pot'] as ShotMode[]) {
        for (const seq of railCandidates) {
          // Skip redundant 2-rail kick unless needed
          if (mode === 'kick_pot' && seq.length > 1) continue;
          const sol = solveMirrorShot({
            cue,
            object: targetBall,
            pocketId: pocket.id,
            rails: seq,
            mode,
            english,
            spinY,
            obstacles,
          });
          if (!sol.valid) continue;

          const bonusPreferred = targetBall.id === preferredBallId ? -18 : 0;
          const score =
            seq.length * 48 +
            (mode === 'kick_pot' ? 18 : 0) +
            (sol.cutAngleDeg ?? 0) * 1.15 +
            (sol.cueScratchPocket ? 130 : 0) +
            sol.totalPathLength * 0.018 +
            bonusPreferred;

          if (!best || score < best.score) {
            best = {
              ballId: targetBall.id,
              pocketId: pocket.id,
              mode,
              rails: seq,
              solution: sol,
              score,
            };
          }
        }
      }
    }
  }

  return best
    ? {
        ballId: best.ballId,
        pocketId: best.pocketId,
        mode: best.mode,
        rails: best.rails,
        solution: best.solution,
      }
    : null;
}

export function forceToSpeed(forcePct: number): number {
  const clamped = Math.max(5, Math.min(100, forcePct));
  return 1.6 + (clamped / 100) * 15.9;
}

function speedToForcePct(speed: number): number {
  const pct = ((speed - 1.6) / 15.9) * 100;
  return Math.max(5, Math.min(100, Math.ceil(pct)));
}

function polylineLength(pts: Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    sum += dist(pts[i], pts[i + 1]);
  }
  return sum;
}

function pointAlongPolyline(pts: Vec2[], distance: number): Vec2 {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (distance <= 0 || pts.length === 1) return pts[0];
  let remaining = distance;
  for (let i = 0; i < pts.length - 1; i++) {
    const segLen = dist(pts[i], pts[i + 1]);
    if (remaining <= segLen && segLen > 1e-6) {
      const t = remaining / segLen;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
      };
    }
    remaining -= segLen;
  }
  return pts[pts.length - 1];
}

/**
 * Evaluate ball range reach and required shot force based on friction, cut angle, and rail damping.
 */
export function computeRangeAndForceMetrics(
  solution: MirrorSolution,
  cue: Vec2,
  object: Vec2,
  forcePct: number,
  ballRangeDiamonds: number
): RangeAndForceMetrics {
  const launchSpeed = forceToSpeed(forcePct);
  const lossPerPx = 1 - PHYSICS.friction; // ~0.009 speed loss per pixel traveled
  const ballRangePx = ballRangeDiamonds * PHYSICS.diamondPx;

  // Primary target distance from cue ball (for Ball Range check)
  const primaryPt =
    solution.mode === 'bank'
      ? solution.ghostBall ?? object
      : solution.bounces[0]?.point ?? object;
  const targetDistancePx = dist(cue, primaryPt);
  const targetDistanceDiamonds = Number((targetDistancePx / PHYSICS.diamondPx).toFixed(2));
  const inBallRange = targetDistancePx <= ballRangePx;

  const cueLen = polylineLength(solution.cuePath);
  const objLen = polylineLength(solution.objectPath);

  if (!solution.valid) {
    const simpleMaxReach = Math.max(0, (launchSpeed - PHYSICS.stopSpeed) / lossPerPx);
    return {
      forcePct,
      launchSpeed: Number(launchSpeed.toFixed(2)),
      ballRangeDiamonds,
      ballRangePx,
      targetDistancePx: Math.round(targetDistancePx),
      targetDistanceDiamonds,
      inBallRange,
      requiredForcePct: 100,
      hasEnoughForce: false,
      maxReachPx: Math.round(simpleMaxReach),
      stopPoint: null,
    };
  }

  if (solution.mode === 'bank') {
    const cutRad = ((solution.cutAngleDeg ?? 0) * Math.PI) / 180;
    const cosCut = Math.max(0.08, Math.cos(cutRad));
    const railFactor = Math.pow(PHYSICS.railDamping, solution.rails.length);

    // Minimum speed needed at object ball impact to travel objLen across rails
    const neededObjSpeed =
      (PHYSICS.stopSpeed + (objLen * lossPerPx) / Math.max(0.5, railFactor)) /
      PHYSICS.ballRestitution;
    const neededCueSpeedAtImpact = neededObjSpeed / cosCut;
    const neededLaunchSpeed = neededCueSpeedAtImpact + cueLen * lossPerPx;
    const requiredForcePct = speedToForcePct(neededLaunchSpeed);

    // Simulate current force reach along cuePath -> objectPath
    const cueMaxReach = Math.max(0, (launchSpeed - PHYSICS.stopSpeed) / lossPerPx);
    if (cueMaxReach < cueLen) {
      return {
        forcePct,
        launchSpeed: Number(launchSpeed.toFixed(2)),
        ballRangeDiamonds,
        ballRangePx,
        targetDistancePx: Math.round(targetDistancePx),
        targetDistanceDiamonds,
        inBallRange,
        requiredForcePct,
        hasEnoughForce: false,
        maxReachPx: Math.round(cueMaxReach),
        stopPoint: pointAlongPolyline(solution.cuePath, cueMaxReach),
      };
    }

    const speedAtImpact = Math.max(0, launchSpeed - cueLen * lossPerPx);
    const objStartSpeed = speedAtImpact * PHYSICS.ballRestitution * cosCut;
    const objReach = Math.max(0, ((objStartSpeed - PHYSICS.stopSpeed) / lossPerPx) * railFactor);
    const totalReach = cueLen + objReach;
    const hasEnoughForce = objReach >= objLen;

    return {
      forcePct,
      launchSpeed: Number(launchSpeed.toFixed(2)),
      ballRangeDiamonds,
      ballRangePx,
      targetDistancePx: Math.round(targetDistancePx),
      targetDistanceDiamonds,
      inBallRange,
      requiredForcePct,
      hasEnoughForce,
      maxReachPx: Math.round(totalReach),
      stopPoint: hasEnoughForce ? null : pointAlongPolyline(solution.objectPath, objReach),
    };
  }

  // Kick modes & Cushion Shot mode (cue ball bounces off rails before hitting object/ghost ball)
  const cueRailCount =
    solution.mode === 'cushion' && solution.rails.length >= 2
      ? solution.rails.length - 1
      : solution.rails.length;
  const objRailCount =
    solution.mode === 'cushion' && solution.rails.length >= 2 ? 1 : 0;

  const cueRailFactor = Math.pow(PHYSICS.railDamping, cueRailCount);
  const objRailFactor = Math.pow(PHYSICS.railDamping, objRailCount);
  const cosCutAll = Math.max(0.08, Math.cos(((solution.cutAngleDeg ?? 0) * Math.PI) / 180));

  const neededCueLaunch = PHYSICS.stopSpeed + (cueLen * lossPerPx) / Math.max(0.45, cueRailFactor);
  const objExtra =
    solution.mode === 'kick_pot' || solution.mode === 'cushion'
      ? (objLen * lossPerPx) / (PHYSICS.ballRestitution * cosCutAll * Math.max(0.5, objRailFactor) * Math.max(0.5, cueRailFactor))
      : 0;
  const requiredForcePct = speedToForcePct(neededCueLaunch + objExtra);

  const cueReach = Math.max(0, ((launchSpeed - PHYSICS.stopSpeed) / lossPerPx) * cueRailFactor);
  if (cueReach < cueLen) {
    return {
      forcePct,
      launchSpeed: Number(launchSpeed.toFixed(2)),
      ballRangeDiamonds,
      ballRangePx,
      targetDistancePx: Math.round(targetDistancePx),
      targetDistanceDiamonds,
      inBallRange,
      requiredForcePct,
      hasEnoughForce: false,
      maxReachPx: Math.round(cueReach),
      stopPoint: pointAlongPolyline(solution.cuePath, cueReach),
    };
  }

  if (solution.mode === 'kick_pot' || solution.mode === 'cushion') {
    const cueSpeedAfterRails = Math.max(0, launchSpeed * cueRailFactor - cueLen * lossPerPx);
    const objStartSpeed = cueSpeedAfterRails * PHYSICS.ballRestitution * cosCutAll;
    const objReach = Math.max(0, ((objStartSpeed - PHYSICS.stopSpeed) / lossPerPx) * objRailFactor);
    const hasEnoughForce = objReach >= objLen;
    return {
      forcePct,
      launchSpeed: Number(launchSpeed.toFixed(2)),
      ballRangeDiamonds,
      ballRangePx,
      targetDistancePx: Math.round(targetDistancePx),
      targetDistanceDiamonds,
      inBallRange,
      requiredForcePct,
      hasEnoughForce,
      maxReachPx: Math.round(cueLen + objReach),
      stopPoint: hasEnoughForce ? null : pointAlongPolyline(solution.objectPath, objReach),
    };
  }

  return {
    forcePct,
    launchSpeed: Number(launchSpeed.toFixed(2)),
    ballRangeDiamonds,
    ballRangePx,
    targetDistancePx: Math.round(targetDistancePx),
    targetDistanceDiamonds,
    inBallRange,
    requiredForcePct,
    hasEnoughForce: true,
    maxReachPx: Math.round(cueReach),
    stopPoint: null,
  };
}

