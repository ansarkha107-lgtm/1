import { PocketId, RailId, ShotMode, TABLE, Vec2 } from './mirrorEngine';

export type CodeLanguage = 'typescript' | 'javascript' | 'python';

export interface CodeSnapshotParams {
  cue: Vec2;
  object: Vec2;
  pocketId: PocketId;
  rails: RailId[];
  mode: ShotMode;
  english: number;
}

export function generateMirrorCode(lang: CodeLanguage, params: CodeSnapshotParams): string {
  const railsJson = JSON.stringify(params.rails);
  const cx = Math.round(params.cue.x);
  const cy = Math.round(params.cue.y);
  const ox = Math.round(params.object.x);
  const oy = Math.round(params.object.y);

  if (lang === 'typescript') {
    return `/**
 * 8-Ball Pool (8BP) Mirror Shot Geometry Engine
 * Computes 1, 2, or 3-rail bank & kick trajectories via virtual table unfolding.
 */

export type RailId = 'top' | 'bottom' | 'left' | 'right';
export type ShotMode = 'bank' | 'kick_hit' | 'kick_pot' | 'cushion';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TableConfig {
  width: number;
  height: number;
  ballRadius: number;
}

export const DEFAULT_TABLE: TableConfig = {
  width: ${TABLE.width},
  height: ${TABLE.height},
  ballRadius: ${TABLE.ballRadius},
};

const POCKETS: Record<string, Vec2> = {
  TL: { x: 0, y: 0 },
  TM: { x: ${TABLE.width / 2}, y: 0 },
  TR: { x: ${TABLE.width}, y: 0 },
  BL: { x: 0, y: ${TABLE.height} },
  BM: { x: ${TABLE.width / 2}, y: ${TABLE.height} },
  BR: { x: ${TABLE.width}, y: ${TABLE.height} },
};

const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
const scale = (v: Vec2, s: number): Vec2 => ({ x: v.x * s, y: v.y * s });
const norm = (v: Vec2): Vec2 => {
  const len = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / len, y: v.y / len };
};

export function reflectAcrossRail(pt: Vec2, rail: RailId, table = DEFAULT_TABLE): Vec2 {
  const r = table.ballRadius;
  const bounds = { left: r, right: table.width - r, top: r, bottom: table.height - r };
  switch (rail) {
    case 'top':    return { x: pt.x, y: 2 * bounds.top - pt.y };
    case 'bottom': return { x: pt.x, y: 2 * bounds.bottom - pt.y };
    case 'left':   return { x: 2 * bounds.left - pt.x, y: pt.y };
    case 'right':  return { x: 2 * bounds.right - pt.x, y: pt.y };
  }
}

export function unfoldVirtualTarget(target: Vec2, rails: RailId[], table = DEFAULT_TABLE): Vec2 {
  let virtualPt = { ...target };
  for (let i = rails.length - 1; i >= 0; i--) {
    virtualPt = reflectAcrossRail(virtualPt, rails[i], table);
  }
  return virtualPt;
}

export function intersectFirstRail(origin: Vec2, dir: Vec2, table = DEFAULT_TABLE) {
  const r = table.ballRadius;
  const bounds = { left: r, right: table.width - r, top: r, bottom: table.height - r };
  const candidates: Array<{ rail: RailId; t: number }> = [];

  if (dir.y < -1e-6) candidates.push({ rail: 'top', t: (bounds.top - origin.y) / dir.y });
  if (dir.y > 1e-6)  candidates.push({ rail: 'bottom', t: (bounds.bottom - origin.y) / dir.y });
  if (dir.x < -1e-6) candidates.push({ rail: 'left', t: (bounds.left - origin.x) / dir.x });
  if (dir.x > 1e-6)  candidates.push({ rail: 'right', t: (bounds.right - origin.x) / dir.x });

  const best = candidates.filter((c) => c.t > 1e-4).sort((a, b) => a.t - b.t)[0];
  if (!best) return null;

  const point = add(origin, scale(dir, best.t));
  const diamond =
    best.rail === 'top' || best.rail === 'bottom'
      ? Number(((point.x / table.width) * 8).toFixed(2))
      : Number(((point.y / table.height) * 4).toFixed(2));

  return { rail: best.rail, point, diamond };
}

export function solveMirrorShot(
  cue: Vec2,
  objectBall: Vec2,
  pocketId: keyof typeof POCKETS,
  rails: RailId[],
  mode: ShotMode = 'bank',
  table = DEFAULT_TABLE
) {
  const rawPocket = POCKETS[pocketId];
  const pocketTarget: Vec2 = {
    x: Math.max(table.ballRadius, Math.min(table.width - table.ballRadius, rawPocket.x)),
    y: Math.max(table.ballRadius, Math.min(table.height - table.ballRadius, rawPocket.y)),
  };

  if (mode === 'bank') {
    const virtualPocket = unfoldVirtualTarget(pocketTarget, rails, table);
    const dir = norm(sub(virtualPocket, objectBall));
    const firstHit = intersectFirstRail(objectBall, dir, table);
    if (!firstHit) return null;

    const objLaunch = norm(sub(firstHit.point, objectBall));
    const ghostBall = sub(objectBall, scale(objLaunch, table.ballRadius * 2));
    const aimDir = norm(sub(ghostBall, cue));
    return { mode, virtualTarget: virtualPocket, firstHit, ghostBall, aimDir };
  }

  if (mode === 'cushion' && rails.length >= 2) {
    const cueRails = rails.slice(0, -1);
    const objRails = [rails[rails.length - 1]];
    const virtualPocket = unfoldVirtualTarget(pocketTarget, objRails, table);
    const objFirstHit = intersectFirstRail(objectBall, norm(sub(virtualPocket, objectBall)), table);
    if (!objFirstHit) return null;

    const objLaunch = norm(sub(objFirstHit.point, objectBall));
    const ghostBall = sub(objectBall, scale(objLaunch, table.ballRadius * 2));
    const virtualTarget = unfoldVirtualTarget(ghostBall, cueRails, table);
    const aimDir = norm(sub(virtualTarget, cue));
    const firstHit = intersectFirstRail(cue, aimDir, table);
    return { mode, virtualTarget, firstHit, objFirstHit, ghostBall, aimDir };
  }

  const kickTarget =
    mode === 'kick_pot' || mode === 'cushion'
      ? sub(objectBall, scale(norm(sub(pocketTarget, objectBall)), table.ballRadius * 2))
      : objectBall;

  const virtualTarget = unfoldVirtualTarget(kickTarget, rails, table);
  const aimDir = norm(sub(virtualTarget, cue));
  const firstHit = intersectFirstRail(cue, aimDir, table);
  return {
    mode,
    virtualTarget,
    firstHit,
    ghostBall: mode === 'kick_pot' || mode === 'cushion' ? kickTarget : null,
    aimDir,
  };
}

// Live parameters synced from 8BP Mirror Studio:
const solution = solveMirrorShot(
  { x: ${cx}, y: ${cy} },
  { x: ${ox}, y: ${oy} },
  '${params.pocketId}',
  ${railsJson},
  '${params.mode}'
);
console.log('Mirror Solution:', solution);`;
  }

  if (lang === 'javascript') {
    return `<!-- Standalone HTML5 Canvas 8BP Mirror Visualizer -->
<canvas id="pool-mirror" width="${TABLE.width}" height="${TABLE.height}" style="background:#0F5132;border:12px solid #2B1B17;border-radius:10px;"></canvas>
<script>
const TABLE = { width: ${TABLE.width}, height: ${TABLE.height}, ballRadius: ${TABLE.ballRadius} };
const POCKETS = {
  TL: { x: 0, y: 0 }, TM: { x: 400, y: 0 }, TR: { x: 800, y: 0 },
  BL: { x: 0, y: 400 }, BM: { x: 400, y: 400 }, BR: { x: 800, y: 400 }
};

function reflectPoint(pt, rail) {
  const r = TABLE.ballRadius;
  if (rail === 'top')    return { x: pt.x, y: 2 * r - pt.y };
  if (rail === 'bottom') return { x: pt.x, y: 2 * (TABLE.height - r) - pt.y };
  if (rail === 'left')   return { x: 2 * r - pt.x, y: pt.y };
  return { x: 2 * (TABLE.width - r) - pt.x, y: pt.y };
}

function getVirtualTarget(target, rails) {
  let p = { ...target };
  for (let i = rails.length - 1; i >= 0; i--) p = reflectPoint(p, rails[i]);
  return p;
}

function traceBounces(origin, virtualTarget, count) {
  const r = TABLE.ballRadius;
  const bounds = { left: r, right: TABLE.width - r, top: r, bottom: TABLE.height - r };
  const pts = [{ ...origin }];
  let cur = { ...origin };
  let dx = virtualTarget.x - origin.x;
  let dy = virtualTarget.y - origin.y;
  const m = Math.hypot(dx, dy) || 1;
  dx /= m; dy /= m;

  for (let i = 0; i < count; i++) {
    const hits = [];
    if (dy < -1e-6) hits.push({ rail: 'top', t: (bounds.top - cur.y) / dy });
    if (dy > 1e-6)  hits.push({ rail: 'bottom', t: (bounds.bottom - cur.y) / dy });
    if (dx < -1e-6) hits.push({ rail: 'left', t: (bounds.left - cur.x) / dx });
    if (dx > 1e-6)  hits.push({ rail: 'right', t: (bounds.right - cur.x) / dx });
    const hit = hits.filter(h => h.t > 1e-4).sort((a, b) => a.t - b.t)[0];
    if (!hit) break;
    cur = { x: cur.x + dx * hit.t, y: cur.y + dy * hit.t };
    pts.push(cur);
    if (hit.rail === 'top' || hit.rail === 'bottom') dy = -dy;
    else dx = -dx;
  }
  return pts;
}

const canvas = document.getElementById('pool-mirror');
const ctx = canvas.getContext('2d');
const cue = { x: ${cx}, y: ${cy} };
const obj = { x: ${ox}, y: ${oy} };
const rails = ${railsJson};
const pocket = POCKETS['${params.pocketId}'];
const origin = '${params.mode}' === 'bank' ? obj : cue;
const targetRails = '${params.mode}' === 'cushion' && rails.length >= 2 ? rails.slice(0, -1) : rails;
const virtualPt = getVirtualTarget(pocket, targetRails);
const path = traceBounces(origin, virtualPt, targetRails.length);
path.push(pocket);

// Draw aim ray & balls
ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
ctx.lineWidth = 2.5;
ctx.beginPath();
path.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
ctx.stroke();

[ [cue, '#ffffff'], [obj, '#ef4444'] ].forEach(([b, color]) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(b.x, b.y, TABLE.ballRadius, 0, Math.PI * 2);
  ctx.fill();
});
</script>`;
  }

  return `# 8-Ball Pool (8BP) Mirror Shot Geometry Solver (Python 3)
import math
from dataclasses import dataclass
from typing import List, Tuple, Literal

RailId = Literal["top", "bottom", "left", "right"]

@dataclass
class Vec2:
    x: float
    y: float

TABLE_W, TABLE_H, BALL_R = ${TABLE.width}.0, ${TABLE.height}.0, ${TABLE.ballRadius}

POCKETS = {
    "TL": Vec2(0, 0),
    "TM": Vec2(TABLE_W / 2, 0),
    "TR": Vec2(TABLE_W, 0),
    "BL": Vec2(0, TABLE_H),
    "BM": Vec2(TABLE_W / 2, TABLE_H),
    "BR": Vec2(TABLE_W, TABLE_H),
}

def reflect_across_rail(pt: Vec2, rail: RailId) -> Vec2:
    left, right = BALL_R, TABLE_W - BALL_R
    top, bottom = BALL_R, TABLE_H - BALL_R
    if rail == "top":
        return Vec2(pt.x, 2 * top - pt.y)
    if rail == "bottom":
        return Vec2(pt.x, 2 * bottom - pt.y)
    if rail == "left":
        return Vec2(2 * left - pt.x, pt.y)
    return Vec2(2 * right - pt.x, pt.y)

def compute_virtual_target(target: Vec2, rails: List[RailId]) -> Vec2:
    virtual_pt = Vec2(target.x, target.y)
    for rail in reversed(rails):
        virtual_pt = reflect_across_rail(virtual_pt, rail)
    return virtual_pt

def trace_mirror_bounces(origin: Vec2, virtual_target: Vec2, num_rails: int) -> List[Tuple[RailId, Vec2, float]]:
    left, right = BALL_R, TABLE_W - BALL_R
    top, bottom = BALL_R, TABLE_H - BALL_R
    dx, dy = virtual_target.x - origin.x, virtual_target.y - origin.y
    mag = math.hypot(dx, dy) or 1.0
    dx, dy = dx / mag, dy / mag
    cur = Vec2(origin.x, origin.y)
    bounces = []

    for _ in range(num_rails):
        candidates = []
        if dy < -1e-6: candidates.append(("top", (top - cur.y) / dy))
        if dy > 1e-6:  candidates.append(("bottom", (bottom - cur.y) / dy))
        if dx < -1e-6: candidates.append(("left", (left - cur.x) / dx))
        if dx > 1e-6:  candidates.append(("right", (right - cur.x) / dx))
        valid = [(r, t) for r, t in candidates if t > 1e-4]
        if not valid:
            break
        rail, best_t = min(valid, key=lambda item: item[1])
        cur = Vec2(cur.x + dx * best_t, cur.y + dy * best_t)
        diamond = (cur.x / TABLE_W) * 8.0 if rail in ("top", "bottom") else (cur.y / TABLE_H) * 4.0
        bounces.append((rail, cur, round(diamond, 2)))
        if rail in ("top", "bottom"):
            dy = -dy
        else:
            dx = -dx
    return bounces

if __name__ == "__main__":
    cue = Vec2(${cx}, ${cy})
    obj = Vec2(${ox}, ${oy})
    pocket = POCKETS["${params.pocketId}"]
    rails: List[RailId] = ${railsJson}
    virtual_target = compute_virtual_target(pocket, rails)
    origin = obj if "${params.mode}" == "bank" else cue
    for idx, (rail, pt, diamond) in enumerate(trace_mirror_bounces(origin, virtual_target, len(rails)), 1):
        print(f"Bounce {idx}: {rail.upper()} rail @ ({pt.x:.1f}, {pt.y:.1f}) | Diamond {diamond}")
`;
}
