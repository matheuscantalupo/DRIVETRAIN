import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSprocketPath,
  calculatePitchRadiusMm,
  calculateWheelOuterRadiusMm,
  computeDrivetrainSceneGeometry,
  sampleChainPathAtDistance,
} from '../src/animation/drivetrainGeometry';
import { CHAIN_PITCH_MM } from '../src/calculations/drivetrainMath';

test('sprocket pitch radius follows r = p / (2 * sin(pi / N))', () => {
  const r50 = calculatePitchRadiusMm(50, CHAIN_PITCH_MM);
  const expectedR50 = 12.7 / (2 * Math.sin(Math.PI / 50));
  assert.ok(Math.abs(r50 - expectedR50) < 1e-9);

  const r10 = calculatePitchRadiusMm(10, CHAIN_PITCH_MM);
  assert.ok(r50 > r10 * 4.8);
});

test('buildSprocketPath draws exact tooth count N for chainring and cog', () => {
  for (const teeth of [9, 10, 17, 34, 50, 52, 130]) {
    const d = buildSprocketPath(teeth);
    // Each tooth has exactly one flat chamfer tip command 'L '
    const tipSegments = d.match(/\bL\s/g) ?? [];
    assert.equal(tipSegments.length, teeth, `Expected ${teeth} teeth in SVG path`);
  }
});

test('wheel outer radius scales proportionally with tyre circumference (29" > 700x25C > 20")', () => {
  const r29 = calculateWheelOuterRadiusMm(2326);
  const r700 = calculateWheelOuterRadiusMm(2105);
  const r20 = calculateWheelOuterRadiusMm(1515);

  assert.ok(r29 > r700);
  assert.ok(r700 > r20);
  assert.ok(Math.abs(r700 - 2105 / (2 * Math.PI)) < 1e-9);
});

test('chain loop path is closed, continuous, and adapts to extreme gear ratios and crank lengths', () => {
  const cases = [
    { chainringTeeth: 50, cogTeeth: 10, circumferenceMm: 2105, tyreWidthMm: 25, crankLengthMm: 172.5 },
    { chainringTeeth: 20, cogTeeth: 52, circumferenceMm: 2326, tyreWidthMm: 60, crankLengthMm: 150 },
    { chainringTeeth: 130, cogTeeth: 9, circumferenceMm: 1515, tyreWidthMm: 44, crankLengthMm: 200 },
  ];

  for (const params of cases) {
    const geo = computeDrivetrainSceneGeometry(params);
    assert.equal(geo.crankLengthMm, params.crankLengthMm);
    assert.ok(geo.chainLinkCount % 2 === 0, 'Even link count keeps inner/outer links alternating');
    assert.ok(
      Math.abs(geo.effectivePitchMm - CHAIN_PITCH_MM) < 0.4,
      'Effective link pitch stays visually faithful to 12.7 mm'
    );

    const start = sampleChainPathAtDistance(geo, 0);
    const wrapEnd = sampleChainPathAtDistance(geo, geo.chainLoopLengthMm);
    assert.ok(Math.hypot(start.x - wrapEnd.x, start.y - wrapEnd.y) < 1e-6);

    // Check every sampled link is finite and consecutive links are separated by ~effectivePitchMm
    let prev = sampleChainPathAtDistance(geo, 0);
    for (let i = 1; i <= geo.chainLinkCount; i += 1) {
      const curr = sampleChainPathAtDistance(geo, i * geo.effectivePitchMm);
      assert.ok(Number.isFinite(curr.x) && Number.isFinite(curr.y) && Number.isFinite(curr.angleDeg));
      const chordDist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      assert.ok(chordDist > geo.effectivePitchMm * 0.7 && chordDist <= geo.effectivePitchMm + 0.01);
      prev = curr;
    }
  }
});
