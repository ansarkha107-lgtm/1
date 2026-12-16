import { POOL_BALL_STYLES, TABLE, TableBall, Vec2 } from './mirrorEngine';

export interface TableVisionResult {
  tableBounds: { x: number; y: number; width: number; height: number };
  imageWidth: number;
  imageHeight: number;
  detectedRatio: string;
  previewDataUrl: string;
  cue: Vec2;
  balls: TableBall[];
  summary: string;
}

function rgbToHsv(r: number, g: number, b: number) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 1e-4) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

/**
 * Check if pixel belongs to common pool table baize (green, blue, teal, or tournament purple/grey).
 */
function isFeltLike(r: number, g: number, b: number, dominantHue: number): boolean {
  const { h, s, v } = rgbToHsv(r, g, b);
  if (v < 0.14 || v > 0.88) return false;
  if (s < 0.18) return false;
  const hueDiff = Math.min(Math.abs(h - dominantHue), 360 - Math.abs(h - dominantHue));
  return hueDiff < 32;
}

/**
 * Match a cluster's average RGB color to the closest 8-Ball Pool ball ID (1..15).
 */
function matchBallId(r: number, g: number, b: number, used: Set<number>): number {
  const { s, v } = rgbToHsv(r, g, b);
  // Very dark ball -> 8-ball if unused
  if (v < 0.25 && s < 0.45 && !used.has(8)) return 8;

  let bestId = 1;
  let bestDist = Infinity;
  for (let id = 1; id <= 15; id++) {
    if (used.has(id)) continue;
    const hex = POOL_BALL_STYLES[id].color;
    const br = parseInt(hex.slice(1, 3), 16);
    const bg = parseInt(hex.slice(3, 5), 16);
    const bb = parseInt(hex.slice(5, 7), 16);
    const d = Math.hypot(r - br, g - bg, b - bb);
    if (d < bestDist) {
      bestDist = d;
      bestId = id;
    }
  }
  return bestId;
}

/**
 * Automatically detect pool table bounds (for any phone screenshot aspect ratio)
 * and locate Cue + Object balls from an uploaded image or phone camera capture.
 */
export async function analyzeTableScreenshot(file: File): Promise<TableVisionResult> {
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = imgUrl;
    });

    // Downscale to <= 480px wide for fast, phone-friendly pixel scanning
    const scaleFactor = Math.min(1, 480 / Math.max(img.width, img.height));
    const w = Math.max(80, Math.round(img.width * scaleFactor));
    const h = Math.max(60, Math.round(img.height * scaleFactor));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable.');
    ctx.drawImage(img, 0, 0, w, h);

    const { data } = ctx.getImageData(0, 0, w, h);

    // Step 1: Find dominant felt hue in the center 60% of the image
    const hueBuckets = new Int32Array(36);
    for (let y = Math.floor(h * 0.2); y < Math.floor(h * 0.8); y += 2) {
      for (let x = Math.floor(w * 0.2); x < Math.floor(w * 0.8); x += 2) {
        const idx = (y * w + x) * 4;
        const { h: hue, s, v } = rgbToHsv(data[idx], data[idx + 1], data[idx + 2]);
        if (s > 0.22 && v > 0.16 && v < 0.85) {
          hueBuckets[Math.floor(hue / 10) % 36]++;
        }
      }
    }
    let bestBucket = 14; // default emerald ~140deg
    let bestCount = -1;
    for (let i = 0; i < 36; i++) {
      if (hueBuckets[i] > bestCount) {
        bestCount = hueBuckets[i];
        bestBucket = i;
      }
    }
    const dominantHue = bestBucket * 10 + 5;

    // Step 2: Detect table felt bounding box from row/col felt density
    const rowCounts = new Int32Array(h);
    const colCounts = new Int32Array(w);
    const feltMask = new Uint8Array(w * h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (isFeltLike(data[idx], data[idx + 1], data[idx + 2], dominantHue)) {
          feltMask[y * w + x] = 1;
          rowCounts[y]++;
          colCounts[x]++;
        }
      }
    }

    const minRowFelt = Math.max(12, Math.floor(w * 0.22));
    const minColFelt = Math.max(10, Math.floor(h * 0.20));
    let top = 0;
    let bottom = h - 1;
    let left = 0;
    let right = w - 1;

    while (top < h - 1 && rowCounts[top] < minRowFelt) top++;
    while (bottom > top && rowCounts[bottom] < minRowFelt) bottom--;
    while (left < w - 1 && colCounts[left] < minColFelt) left++;
    while (right > left && colCounts[right] < minColFelt) right--;

    // Fallback to clean center crop if image doesn't show standard felt
    if (right - left < w * 0.25 || bottom - top < h * 0.2) {
      left = Math.round(w * 0.08);
      right = Math.round(w * 0.92);
      top = Math.round(h * 0.12);
      bottom = Math.round(h * 0.88);
    }

    const boxW = Math.max(40, right - left);
    const boxH = Math.max(30, bottom - top);

    // Step 3: Connected-component clustering for non-felt circular ball candidates inside table bounds
    const visited = new Uint8Array(w * h);
    const estBallRadius = Math.max(3, Math.min(22, Math.max(boxW, boxH) * 0.017));
    const minArea = Math.max(6, Math.PI * estBallRadius * estBallRadius * 0.35);
    const maxArea = Math.PI * estBallRadius * estBallRadius * 4.5;

    interface Candidate {
      cx: number;
      cy: number;
      area: number;
      avgR: number;
      avgG: number;
      avgB: number;
      whiteness: number;
    }

    const candidates: Candidate[] = [];
    const queueX = new Int16Array(w * h);
    const queueY = new Int16Array(w * h);

    for (let y = top + 3; y < bottom - 3; y++) {
      for (let x = left + 3; x < right - 3; x++) {
        const pos = y * w + x;
        if (visited[pos] || feltMask[pos]) continue;

        let head = 0;
        let tail = 0;
        queueX[tail] = x;
        queueY[tail] = y;
        tail++;
        visited[pos] = 1;

        let sumX = 0;
        let sumY = 0;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let minX = x;
        let maxX = x;
        let minY = y;
        let maxY = y;

        while (head < tail) {
          const cx = queueX[head];
          const cy = queueY[head];
          head++;
          const idx = (cy * w + cx) * 4;
          sumX += cx;
          sumY += cy;
          sumR += data[idx];
          sumG += data[idx + 1];
          sumB += data[idx + 2];
          if (cx < minX) minX = cx;
          if (cx > maxX) maxX = cx;
          if (cy < minY) minY = cy;
          if (cy > maxY) maxY = cy;

          const neighbors = [
            [cx + 1, cy],
            [cx - 1, cy],
            [cx, cy + 1],
            [cx, cy - 1],
          ];
          for (const [nx, ny] of neighbors) {
            if (nx < left + 2 || nx >= right - 2 || ny < top + 2 || ny >= bottom - 2) continue;
            const nPos = ny * w + nx;
            if (!visited[nPos] && !feltMask[nPos]) {
              visited[nPos] = 1;
              queueX[tail] = nx;
              queueY[tail] = ny;
              tail++;
            }
          }
        }

        const area = tail;
        const bw = maxX - minX + 1;
        const bh = maxY - minY + 1;
        const aspect = Math.max(bw, bh) / Math.max(1, Math.min(bw, bh));

        if (area >= minArea && area <= maxArea && aspect <= 1.8) {
          const cxAvg = sumX / area;
          const cyAvg = sumY / area;
          const u = (cxAvg - left) / boxW;
          const v = (cyAvg - top) / boxH;
          const nearEdgeY = v < 0.07 || v > 0.93;
          const nearCornerX = u < 0.065 || u > 0.935;
          const nearSideX = Math.abs(u - 0.5) < 0.055;
          const isPocketBlob = nearEdgeY && (nearCornerX || nearSideX);

          if (!isPocketBlob) {
            const avgR = sumR / area;
            const avgG = sumG / area;
            const avgB = sumB / area;
            const { s, v: val } = rgbToHsv(avgR, avgG, avgB);
            const whiteness = val * (1 - s * 0.85);
            candidates.push({
              cx: cxAvg,
              cy: cyAvg,
              area,
              avgR,
              avgG,
              avgB,
              whiteness,
            });
          }
        }
      }
    }

    // Handle portrait phone screenshots automatically by rotating landscape mapping if needed
    const isPortraitTable = boxH > boxW * 1.15;
    const mapPoint = (cx: number, cy: number): Vec2 => {
      const u = (cx - left) / boxW;
      const v = (cy - top) / boxH;
      const mappedX = isPortraitTable ? v * TABLE.width : u * TABLE.width;
      const mappedY = isPortraitTable ? (1 - u) * TABLE.height : v * TABLE.height;
      return {
        x: Math.max(TABLE.ballRadius + 4, Math.min(TABLE.width - TABLE.ballRadius - 4, mappedX)),
        y: Math.max(TABLE.ballRadius + 4, Math.min(TABLE.height - TABLE.ballRadius - 4, mappedY)),
      };
    };

    // Sort candidates: whitest circular blob is Cue Ball, rest up to 15 are Object Balls
    const sorted = [...candidates].sort((a, b) => b.whiteness - a.whiteness);
    const cue = sorted.length > 0 ? mapPoint(sorted[0].cx, sorted[0].cy) : { x: 240, y: 295 };

    const usedIds = new Set<number>();
    const detectedBalls: TableBall[] = [];
    for (let i = 1; i < sorted.length && detectedBalls.length < 15; i++) {
      const c = sorted[i];
      const id = matchBallId(c.avgR, c.avgG, c.avgB, usedIds);
      usedIds.add(id);
      const pos = mapPoint(c.cx, c.cy);
      detectedBalls.push({ id, x: pos.x, y: pos.y });
    }

    // Ensure at least Ball #8 exists if no object balls were found in a blank photo
    if (detectedBalls.length === 0) {
      detectedBalls.push({ id: 8, x: 400, y: 200 });
    }

    // Generate cropped felt preview data URL for optional practice screenshot overlay
    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = TABLE.width;
    previewCanvas.height = TABLE.height;
    const pCtx = previewCanvas.getContext('2d');
    let previewDataUrl = '';
    if (pCtx) {
      if (isPortraitTable) {
        pCtx.save();
        pCtx.translate(0, TABLE.height);
        pCtx.rotate(-Math.PI / 2);
        pCtx.drawImage(canvas, left, top, boxW, boxH, 0, 0, TABLE.height, TABLE.width);
        pCtx.restore();
      } else {
        pCtx.drawImage(canvas, left, top, boxW, boxH, 0, 0, TABLE.width, TABLE.height);
      }
      previewDataUrl = previewCanvas.toDataURL('image/jpeg', 0.82);
    }

    const ratio = (Math.max(boxW, boxH) / Math.max(1, Math.min(boxW, boxH))).toFixed(2);
    return {
      tableBounds: { x: left, y: top, width: boxW, height: boxH },
      imageWidth: img.width,
      imageHeight: img.height,
      detectedRatio: `${ratio}:1`,
      previewDataUrl,
      cue,
      balls: detectedBalls.sort((a, b) => a.id - b.id),
      summary: `Detected ${detectedBalls.length + 1} balls on ${img.width}×${img.height} (${ratio}:1 table)`,
    };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}
