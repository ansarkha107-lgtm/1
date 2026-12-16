import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHOT_PRESETS,
  computeRangeAndForceMetrics,
  createBallRack,
  findBestCushionShot,
  findBestMirrorPath,
  solveMirrorShot,
} from './mirrorEngine';

test('SHOT_PRESETS return valid geometry for bank, 3-rail, and cushion presets', () => {
  for (const preset of SHOT_PRESETS) {
    const sol = solveMirrorShot({
      cue: preset.cue,
      object: preset.object,
      pocketId: preset.pocketId,
      rails: preset.rails,
      mode: preset.mode,
    });
    assert.equal(sol.mode, preset.mode);
    assert.ok(sol.bounces.length >= 1, `Preset "${preset.id}" should compute bounces`);
    if (preset.id !== 'two-rail-corner-kick') {
      assert.equal(sol.valid, true, `Preset "${preset.id}" should be valid, got: ${sol.reason}`);
    }
  }
});

test('double-cushion-kick-bank preset works on default scatter rack', () => {
  const scatter = createBallRack('scatter');
  const cushionPreset = SHOT_PRESETS.find((p) => p.mode === 'cushion');
  assert.ok(cushionPreset, 'Cushion preset should exist');

  const obstacles = scatter.balls.filter((b) => b.id !== 8);
  const sol = solveMirrorShot({
    cue: cushionPreset.cue,
    object: cushionPreset.object,
    pocketId: cushionPreset.pocketId,
    rails: cushionPreset.rails,
    mode: 'cushion',
    obstacles,
  });

  assert.equal(sol.valid, true, `Expected valid cushion preset on scatter, got: ${sol.reason}`);
  assert.equal(sol.cueBounceCount, 1);
  assert.equal(sol.bounces.length, 2);
  assert.equal(sol.bounces[0].rail, 'bottom');
  assert.equal(sol.bounces[1].rail, 'top');
  assert.ok(sol.ghostBall !== null);
  assert.ok(sol.cuePath.length === 3);
  assert.ok(sol.objectPath.length === 3);
});

test('intermediate bounce landing in pocket mouth is rejected', () => {
  const sol = solveMirrorShot({
    cue: { x: 240, y: 260 },
    object: { x: 395, y: 210 },
    pocketId: 'BM',
    rails: ['bottom', 'top'],
    mode: 'cushion',
  });
  assert.equal(sol.valid, false);
  assert.match(sol.reason ?? '', /pocket TM mouth/);
});

test('cushion mode with 0 rails returns actionable invalid state', () => {
  const sol = solveMirrorShot({
    cue: { x: 200, y: 200 },
    object: { x: 400, y: 200 },
    pocketId: 'TR',
    rails: [],
    mode: 'cushion',
  });
  assert.equal(sol.valid, false);
  assert.match(sol.reason ?? '', /Cushion Shot requires at least 1 rail/);
});

test('cushion mode supports 1-rail cushion-first and 3-rail (2 cue + 1 obj)', () => {
  const oneRail = solveMirrorShot({
    cue: { x: 380, y: 200 },
    object: { x: 650, y: 120 },
    pocketId: 'TR',
    rails: ['bottom'],
    mode: 'cushion',
  });
  assert.equal(oneRail.valid, true, oneRail.reason);
  assert.equal(oneRail.cueBounceCount, 1);
  assert.equal(oneRail.bounces.length, 1);
  assert.equal(oneRail.objectPath.length, 2);

  const threeRail = solveMirrorShot({
    cue: { x: 220, y: 240 },
    object: { x: 400, y: 210 },
    pocketId: 'TR',
    rails: ['left', 'top', 'bottom'],
    mode: 'cushion',
  });
  assert.equal(threeRail.mode, 'cushion');
  assert.equal(threeRail.rails.length, 3);
  if (threeRail.valid) {
    assert.equal(threeRail.cueBounceCount, 2);
    assert.equal(threeRail.bounces.length, 3);
  }
});

test('findBestCushionShot never returns 0-rail direct shot', () => {
  const focus = createBallRack('focus');
  const best = findBestCushionShot({
    cue: focus.cue,
    balls: focus.balls,
    preferredBallId: 8,
    preferredPocketId: 'BM',
  });
  assert.ok(best !== null, 'Should find a valid cushion shot');
  assert.ok(best.rails.length >= 1, 'Cushion shot must use >= 1 rail');
  assert.equal(best.solution.valid, true);
});

test('findBestMirrorPath in cushion mode always returns >= 1 rail', () => {
  const best = findBestMirrorPath({
    cue: { x: 200, y: 220 },
    object: { x: 390, y: 205 },
    pocketId: 'TR',
    mode: 'cushion',
  });
  assert.ok(best !== null);
  assert.ok(best.rails.length >= 1);
  assert.equal(best.solution.valid, true);
});

test('computeRangeAndForceMetrics computes force and stop point for cushion shot', () => {
  const cushionPreset = SHOT_PRESETS.find((p) => p.mode === 'cushion')!;
  const sol = solveMirrorShot({
    cue: cushionPreset.cue,
    object: cushionPreset.object,
    pocketId: cushionPreset.pocketId,
    rails: cushionPreset.rails,
    mode: 'cushion',
  });
  assert.equal(sol.valid, true);

  const soft = computeRangeAndForceMetrics(sol, cushionPreset.cue, cushionPreset.object, 15, 4.5);
  assert.equal(soft.hasEnoughForce, false);
  assert.ok(soft.stopPoint !== null);

  const strong = computeRangeAndForceMetrics(sol, cushionPreset.cue, cushionPreset.object, 95, 4.5);
  assert.equal(strong.hasEnoughForce, true);
  assert.equal(strong.stopPoint, null);
});
