import { CodeSnapshotParams } from './codeTemplates';
import { TABLE } from './mirrorEngine';

/**
 * Generates a 100% self-contained single-file HTML5 interactive 8BP Mirror App
 * that runs offline in any desktop or mobile browser without dependencies.
 */
export function generateStandaloneHtmlApp(params: CodeSnapshotParams): string {
  const cx = Math.round(params.cue.x);
  const cy = Math.round(params.cue.y);
  const ox = Math.round(params.object.x);
  const oy = Math.round(params.object.y);
  const railsJson = JSON.stringify(params.rails);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>8BP Mirror App — Standalone</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; background: #090d16; color: #f1f5f9; padding: 20px; display: flex; flex-direction: column; align-items: center; gap: 16px; }
    .bar { width: 100%; max-width: 900px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
    .controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    button, select { background: #1e293b; color: #f8fafc; border: 1px solid #334155; border-radius: 8px; padding: 7px 12px; font-size: 13px; cursor: pointer; }
    button.active { background: #059669; border-color: #10b981; }
    canvas { width: 100%; max-width: 900px; height: auto; border: 14px solid #2b1812; border-radius: 14px; background: #0f5132; touch-action: none; cursor: grab; }
    .info { width: 100%; max-width: 900px; font-family: ui-monospace, monospace; font-size: 13px; color: #cbd5e1; background: #0f172a; border: 1px solid #1e293b; padding: 12px 16px; border-radius: 10px; }
  </style>
</head>
<body>
  <div class="bar">
    <strong>8BP Mirror App (Offline Standalone)</strong>
    <div class="controls">
      <select id="mode">
        <option value="bank"${params.mode === 'bank' ? ' selected' : ''}>Bank Shot</option>
        <option value="kick_pot"${params.mode === 'kick_pot' ? ' selected' : ''}>Kick to Pot</option>
        <option value="kick_hit"${params.mode === 'kick_hit' ? ' selected' : ''}>Kick Escape</option>
        <option value="cushion"${params.mode === 'cushion' ? ' selected' : ''}>Cushion Shot</option>
      </select>
      <select id="pocket">
        <option value="TL"${params.pocketId === 'TL' ? ' selected' : ''}>Top Left (TL)</option>
        <option value="TM"${params.pocketId === 'TM' ? ' selected' : ''}>Top Side (TM)</option>
        <option value="TR"${params.pocketId === 'TR' ? ' selected' : ''}>Top Right (TR)</option>
        <option value="BL"${params.pocketId === 'BL' ? ' selected' : ''}>Bottom Left (BL)</option>
        <option value="BM"${params.pocketId === 'BM' ? ' selected' : ''}>Bottom Side (BM)</option>
        <option value="BR"${params.pocketId === 'BR' ? ' selected' : ''}>Bottom Right (BR)</option>
      </select>
      <button id="addTop">+ Top</button>
      <button id="addBottom">+ Bottom</button>
      <button id="addLeft">+ Left</button>
      <button id="addRight">+ Right</button>
      <button id="clearRails">Reset Rails</button>
    </div>
  </div>
  <canvas id="table" width="${TABLE.width}" height="${TABLE.height}"></canvas>
  <div class="info" id="telemetry">Drag Cue (white) or 8-Ball (black) on the table.</div>
  <script>
    const W = ${TABLE.width}, H = ${TABLE.height}, R = ${TABLE.ballRadius};
    const POCKETS = {
      TL: { x: 0, y: 0 }, TM: { x: W / 2, y: 0 }, TR: { x: W, y: 0 },
      BL: { x: 0, y: H }, BM: { x: W / 2, y: H }, BR: { x: W, y: H }
    };
    let cue = { x: ${cx}, y: ${cy} };
    let obj = { x: ${ox}, y: ${oy} };
    let rails = ${railsJson};
    let dragging = null;

    const canvas = document.getElementById('table');
    const ctx = canvas.getContext('2d');
    const modeEl = document.getElementById('mode');
    const pocketEl = document.getElementById('pocket');
    const telEl = document.getElementById('telemetry');

    const norm = (v) => { const m = Math.hypot(v.x, v.y) || 1; return { x: v.x / m, y: v.y / m }; };
    const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
    const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
    const scale = (v, s) => ({ x: v.x * s, y: v.y * s });

    function reflect(pt, rail) {
      if (rail === 'top') return { x: pt.x, y: 2 * R - pt.y };
      if (rail === 'bottom') return { x: pt.x, y: 2 * (H - R) - pt.y };
      if (rail === 'left') return { x: 2 * R - pt.x, y: pt.y };
      return { x: 2 * (W - R) - pt.x, y: pt.y };
    }

    function virtualTarget(target, railList) {
      let p = { ...target };
      for (let i = railList.length - 1; i >= 0; i--) p = reflect(p, railList[i]);
      return p;
    }

    function trace(origin, vt, expected) {
      const bounds = { left: R, right: W - R, top: R, bottom: H - R };
      const pts = [{ ...origin }];
      const bounces = [];
      let cur = { ...origin };
      let dir = norm(sub(vt, origin));
      for (let i = 0; i < expected.length; i++) {
        const hits = [];
        if (dir.y < -1e-6) hits.push({ rail: 'top', t: (bounds.top - cur.y) / dir.y });
        if (dir.y > 1e-6) hits.push({ rail: 'bottom', t: (bounds.bottom - cur.y) / dir.y });
        if (dir.x < -1e-6) hits.push({ rail: 'left', t: (bounds.left - cur.x) / dir.x });
        if (dir.x > 1e-6) hits.push({ rail: 'right', t: (bounds.right - cur.x) / dir.x });
        const hit = hits.filter(h => h.t > 1e-4).sort((a, b) => a.t - b.t)[0];
        if (!hit || hit.rail !== expected[i]) return { ok: false, pts, bounces };
        cur = add(cur, scale(dir, hit.t));
        pts.push(cur);
        const d = (hit.rail === 'top' || hit.rail === 'bottom') ? ((cur.x / W) * 8).toFixed(2) : ((cur.y / H) * 4).toFixed(2);
        bounces.push(hit.rail.toUpperCase() + ' D' + d);
        dir = (hit.rail === 'top' || hit.rail === 'bottom') ? { x: dir.x, y: -dir.y } : { x: -dir.x, y: dir.y };
      }
      return { ok: true, pts, bounces };
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#0f5132';
      ctx.fillRect(0, 0, W, H);

      // Diamonds
      ctx.fillStyle = '#e2e8f0';
      for (let i = 1; i <= 7; i++) {
        if (i === 4) continue;
        ctx.beginPath(); ctx.arc((W / 8) * i, 6, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc((W / 8) * i, H - 6, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath(); ctx.arc(6, (H / 4) * i, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(W - 6, (H / 4) * i, 2.5, 0, Math.PI * 2); ctx.fill();
      }

      // Pockets
      const targetId = pocketEl.value;
      Object.entries(POCKETS).forEach(([id, p]) => {
        ctx.fillStyle = '#070a10';
        ctx.strokeStyle = id === targetId ? '#fbbf24' : '#475569';
        ctx.lineWidth = id === targetId ? 3 : 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });

      const pRaw = POCKETS[targetId];
      const pTarget = { x: Math.max(R, Math.min(W - R, pRaw.x)), y: Math.max(R, Math.min(H - R, pRaw.y)) };
      const mode = modeEl.value;
      let vt, res, ghost = null;

      if (mode === 'bank') {
        vt = virtualTarget(pTarget, rails);
        res = trace(obj, vt, rails);
        if (res.ok && res.pts.length >= 2) {
          const launch = norm(sub(res.pts[1], obj));
          ghost = sub(obj, scale(launch, R * 2));
          ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
          ctx.beginPath(); ctx.moveTo(cue.x, cue.y); ctx.lineTo(ghost.x, ghost.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
          ctx.beginPath();
          [...res.pts, pTarget].forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
          ctx.stroke();
        }
      } else if (mode === 'cushion' && rails.length >= 2) {
        const cueRails = rails.slice(0, -1);
        const objRails = [rails[rails.length - 1]];
        const objVt = virtualTarget(pTarget, objRails);
        const objRes = trace(obj, objVt, objRails);
        if (objRes.ok && objRes.pts.length >= 2) {
          const launch = norm(sub(objRes.pts[1], obj));
          ghost = sub(obj, scale(launch, R * 2));
          vt = virtualTarget(ghost, cueRails);
          res = trace(cue, vt, cueRails);
          if (res.ok) {
            ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]);
            ctx.beginPath();
            [...res.pts, ghost].forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
            ctx.beginPath();
            [...objRes.pts, pTarget].forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
            ctx.stroke();
            res = { ok: true, pts: res.pts, bounces: [...res.bounces, ...objRes.bounces] };
          }
        }
      } else {
        const kickTarget = (mode === 'kick_pot' || mode === 'cushion') ? sub(obj, scale(norm(sub(pTarget, obj)), R * 2)) : obj;
        if (mode === 'kick_pot' || mode === 'cushion') ghost = kickTarget;
        vt = virtualTarget(kickTarget, rails);
        res = trace(cue, vt, rails);
        if (res.ok) {
          ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 4]);
          ctx.beginPath();
          [...res.pts, kickTarget].forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
          ctx.stroke();
          ctx.setLineDash([]);
          if (mode === 'kick_pot' || mode === 'cushion') {
            ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(obj.x, obj.y); ctx.lineTo(pTarget.x, pTarget.y); ctx.stroke();
          }
        }
      }

      if (ghost) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(ghost.x, ghost.y, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      }

      // Draw balls
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(obj.x, obj.y, R, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(obj.x, obj.y, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cue.x, cue.y, R, 0, Math.PI * 2); ctx.fill();

      telEl.textContent = 'Rails: [' + rails.join(' -> ').toUpperCase() + '] | ' +
        (res && res.ok ? 'Diamonds: ' + res.bounces.join(' -> ') : 'Invalid/blocked rail sequence');
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: ((e.clientX - rect.left) / rect.width) * W, y: ((e.clientY - rect.top) / rect.height) * H };
    }
    canvas.addEventListener('pointerdown', (e) => {
      const p = getPos(e);
      if (Math.hypot(p.x - cue.x, p.y - cue.y) <= R * 1.8) dragging = 'cue';
      else if (Math.hypot(p.x - obj.x, p.y - obj.y) <= R * 1.8) dragging = 'obj';
      if (dragging) canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const p = getPos(e);
      const clamped = { x: Math.max(R + 2, Math.min(W - R - 2, p.x)), y: Math.max(R + 2, Math.min(H - R - 2, p.y)) };
      if (dragging === 'cue') cue = clamped; else obj = clamped;
      draw();
    });
    canvas.addEventListener('pointerup', () => { dragging = null; });
    modeEl.addEventListener('change', draw);
    pocketEl.addEventListener('change', draw);
    const pushRail = (r) => { if (rails.length < 3 && ((modeEl.value === 'cushion' && rails.length >= 1) || rails[rails.length - 1] !== r)) { rails.push(r); draw(); } };
    document.getElementById('addTop').onclick = () => pushRail('top');
    document.getElementById('addBottom').onclick = () => pushRail('bottom');
    document.getElementById('addLeft').onclick = () => pushRail('left');
    document.getElementById('addRight').onclick = () => pushRail('right');
    document.getElementById('clearRails').onclick = () => { rails = ['top']; draw(); };
    draw();
  </script>
</body>
</html>`;
}
