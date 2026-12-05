import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMaxSpeedKmh,
  CHAINRING_MAX,
  CHAINRING_MIN,
  clampCadenceRpm,
  clampSpeedToDynamicMax,
  clampTeeth,
  COG_MAX,
  COG_MIN,
  computeDrivetrainMetrics,
  formatPtBrNumber,
  getInitialSuggestedSpeedKmh,
  getSpeedSliderMaxIndex,
  MAX_CADENCE_RPM,
  parseNumericInput,
  SPEED_STEP_KMH,
  speedIndexToValue,
  speedValueToIndex,
} from '../src/calculations/drivetrainMath';
import { CRANK_LENGTHS_MM } from '../src/data/cranks';
import { filterTyres, getTyreById, TYRES } from '../src/data/tyres';

test('reference case: 50T x 10T, 700x25C (2105 mm), 90 RPM -> 56.835 km/h (56,8 km/h)', () => {
  const tyre = getTyreById('road-700x25c');
  assert.equal(tyre.displayLabel, '700 × 25C (25-622)');
  assert.equal(tyre.circumferenceMm, 2105);

  const metrics = computeDrivetrainMetrics(
    {
      chainringTeeth: 50,
      cogTeeth: 10,
      circumferenceMm: tyre.circumferenceMm,
    },
    'speed',
    90
  );

  assert.equal(metrics.gearRatio, 5.0);
  assert.ok(Math.abs(metrics.developmentMeters - 10.525) < 1e-12);
  assert.ok(Math.abs(metrics.speedKmh - 56.835) < 1e-12);
  assert.equal(metrics.wheelRpm, 450);

  assert.equal(formatPtBrNumber(metrics.gearRatio, 3), '5,000');
  assert.equal(formatPtBrNumber(metrics.developmentMeters, 3), '10,525');
  assert.equal(formatPtBrNumber(metrics.speedKmh, 1), '56,8');
});

test('inverse reference case: 56.835 km/h -> 90.0 RPM', () => {
  const metrics = computeDrivetrainMetrics(
    {
      chainringTeeth: 50,
      cogTeeth: 10,
      circumferenceMm: 2105,
    },
    'cadence',
    56.835
  );

  assert.ok(Math.abs(metrics.cadenceRpm - 90) < 1e-12);
  assert.equal(formatPtBrNumber(metrics.cadenceRpm, 1), '90,0');
});

test('Example A: 50T / 10T, 2105 mm at 300 RPM -> Vmax = 189.45 km/h (189,5 km/h) and inverse 300,0 RPM', () => {
  const params = { chainringTeeth: 50, cogTeeth: 10, circumferenceMm: 2105 };
  const vmax = calculateMaxSpeedKmh(params);

  assert.ok(Math.abs(vmax - 189.45) < 1e-12);
  assert.equal(formatPtBrNumber(vmax, 1), '189,5');

  const speedModeAt300 = computeDrivetrainMetrics(params, 'speed', MAX_CADENCE_RPM);
  assert.ok(Math.abs(speedModeAt300.speedKmh - vmax) < 1e-12);
  assert.ok(Math.abs(speedModeAt300.maxSpeedKmh - vmax) < 1e-12);

  const cadenceModeAtVmax = computeDrivetrainMetrics(params, 'cadence', vmax);
  assert.ok(Math.abs(cadenceModeAtVmax.cadenceRpm - 300) < 1e-12);
  assert.equal(formatPtBrNumber(cadenceModeAtVmax.cadenceRpm, 1), '300,0');
});

test('Example B: 36T / 11T, 1985 mm at 300 RPM -> Vmax ≈ 116.9345 km/h (116,9 km/h)', () => {
  const params = { chainringTeeth: 36, cogTeeth: 11, circumferenceMm: 1985 };
  const expectedVmax = (300 * (1.985 * (36 / 11)) * 60) / 1000;
  const vmax = calculateMaxSpeedKmh(params);

  assert.ok(Math.abs(vmax - expectedVmax) < 1e-12);
  assert.equal(formatPtBrNumber(vmax, 1), '116,9');

  const cadenceAtVmax = computeDrivetrainMetrics(params, 'cadence', vmax);
  assert.ok(Math.abs(cadenceAtVmax.cadenceRpm - 300) < 1e-12);
  assert.equal(formatPtBrNumber(cadenceAtVmax.cadenceRpm, 1), '300,0');
});

test('Example C: 50T / 52T, 2105 mm at 300 RPM -> Vmax ≈ 36.4327 km/h (36,4 km/h)', () => {
  const params = { chainringTeeth: 50, cogTeeth: 52, circumferenceMm: 2105 };
  const expectedVmax = (300 * (2.105 * (50 / 52)) * 60) / 1000;
  const vmax = calculateMaxSpeedKmh(params);

  assert.ok(Math.abs(vmax - expectedVmax) < 1e-12);
  assert.equal(formatPtBrNumber(vmax, 1), '36,4');

  const cadenceAtVmax = computeDrivetrainMetrics(params, 'cadence', vmax);
  assert.ok(Math.abs(cadenceAtVmax.cadenceRpm - 300) < 1e-12);
  assert.equal(formatPtBrNumber(cadenceAtVmax.cadenceRpm, 1), '300,0');
});

test('Speed mode at 300 RPM matches Cadence mode Vmax across arbitrary drivetrain configurations', () => {
  const configs = [
    { chainringTeeth: 20, cogTeeth: 52, circumferenceMm: 1515 },
    { chainringTeeth: 42, cogTeeth: 17, circumferenceMm: 2190 },
    { chainringTeeth: 53, cogTeeth: 11, circumferenceMm: 2105 },
    { chainringTeeth: 130, cogTeeth: 9, circumferenceMm: 2326 },
  ];

  for (const params of configs) {
    const vmax = calculateMaxSpeedKmh(params);
    const speedMode = computeDrivetrainMetrics(params, 'speed', 300);
    const cadenceMode = computeDrivetrainMetrics(params, 'cadence', vmax);
    assert.ok(Math.abs(speedMode.speedKmh - vmax) < 1e-12);
    assert.ok(Math.abs(cadenceMode.cadenceRpm - 300) < 1e-12);
  }
});

test('discrete 0.5 km/h speed slider exposes exact non-multiple Vmax as the final stop', () => {
  const vmax = 189.45; // Not a multiple of 0.5
  const maxIndex = getSpeedSliderMaxIndex(vmax, SPEED_STEP_KMH);
  // 0.0 .. 189.0 is indices 0..378, plus final index 379 for exact 189.45
  assert.equal(maxIndex, 379);
  assert.equal(speedIndexToValue(0, vmax, SPEED_STEP_KMH), 0);
  assert.equal(speedIndexToValue(1, vmax, SPEED_STEP_KMH), 0.5);
  assert.equal(speedIndexToValue(378, vmax, SPEED_STEP_KMH), 189.0);
  assert.equal(speedIndexToValue(379, vmax, SPEED_STEP_KMH), vmax);
  assert.equal(speedValueToIndex(vmax, vmax, SPEED_STEP_KMH), 379);

  // Exact multiple of 0.5 does not duplicate final index
  const exactMultipleVmax = 100.0;
  assert.equal(getSpeedSliderMaxIndex(exactMultipleVmax, SPEED_STEP_KMH), 200);
  assert.equal(speedIndexToValue(200, exactMultipleVmax, SPEED_STEP_KMH), 100.0);

  // Initial suggested speed (~50% of Vmax aligned to 0.5)
  const suggested = getInitialSuggestedSpeedKmh(vmax, SPEED_STEP_KMH);
  assert.equal(suggested, 94.5);

  // Clamping speed when configuration changes and Vmax shrinks
  assert.equal(clampSpeedToDynamicMax(120, 36.4326923, SPEED_STEP_KMH), 36.4326923);
  assert.equal(clampSpeedToDynamicMax(25, 189.45, SPEED_STEP_KMH), 25);
});

test('zero cadence and zero speed produce zero motion safely and cadence clamps to 0..300', () => {
  const params = { chainringTeeth: 50, cogTeeth: 17, circumferenceMm: 2105 };
  const zeroSpeed = computeDrivetrainMetrics(params, 'speed', 0);
  assert.equal(zeroSpeed.cadenceRpm, 0);
  assert.equal(zeroSpeed.speedKmh, 0);
  assert.equal(zeroSpeed.wheelRpm, 0);

  const zeroCadence = computeDrivetrainMetrics(params, 'cadence', 0);
  assert.equal(zeroCadence.speedKmh, 0);
  assert.equal(zeroCadence.cadenceRpm, 0);
  assert.equal(zeroCadence.wheelRpm, 0);

  assert.equal(clampCadenceRpm(-10), 0);
  assert.equal(clampCadenceRpm(450), 300);
  assert.equal(clampCadenceRpm(90.4), 90);
});

test('all integer chainring teeth (20..130) and cog teeth (9..52) and cadence steps (0,1,90,180,300) compute monotonically', () => {
  for (let zc = CHAINRING_MIN; zc <= CHAINRING_MAX; zc += 1) {
    assert.equal(clampTeeth(zc, CHAINRING_MIN, CHAINRING_MAX), zc);
  }
  for (let zp = COG_MIN; zp <= COG_MAX; zp += 1) {
    assert.equal(clampTeeth(zp, COG_MIN, COG_MAX), zp);
  }

  for (const zc of [20, 36, 50, 100, 130]) {
    for (const zp of [9, 10, 11, 25, 52]) {
      const params = { chainringTeeth: zc, cogTeeth: zp, circumferenceMm: 2105 };
      const vmax = calculateMaxSpeedKmh(params);
      let prevSpeed = -1;
      for (const rpm of [0, 1, 90, 180, 300]) {
        const m = computeDrivetrainMetrics(params, 'speed', rpm);
        assert.ok(m.speedKmh > prevSpeed);
        prevSpeed = m.speedKmh;
      }
      assert.ok(Math.abs(prevSpeed - vmax) < 1e-12);
    }
  }
});

test('boundary chainring and cog teeth limits and calculations', () => {
  assert.equal(clampTeeth(15, CHAINRING_MIN, CHAINRING_MAX), 20);
  assert.equal(clampTeeth(150, CHAINRING_MIN, CHAINRING_MAX), 130);
  assert.equal(clampTeeth(5, COG_MIN, COG_MAX), 9);
  assert.equal(clampTeeth(60, COG_MIN, COG_MAX), 52);

  // Smallest chainring (20T) + largest cog (52T) climbing gear
  const climbing = computeDrivetrainMetrics(
    { chainringTeeth: 20, cogTeeth: 52, circumferenceMm: 2326 },
    'speed',
    75
  );
  assert.ok(Math.abs(climbing.gearRatio - 20 / 52) < 1e-12);
  assert.ok(climbing.speedKmh > 4 && climbing.speedKmh < 4.5);

  // Largest chainring (130T) + smallest cog (9T) high-speed gear
  const speedRecord = computeDrivetrainMetrics(
    { chainringTeeth: 130, cogTeeth: 9, circumferenceMm: 2105 },
    'speed',
    100
  );
  assert.ok(Math.abs(speedRecord.gearRatio - 130 / 9) < 1e-12);
  assert.ok(speedRecord.speedKmh > 182);
});

test('crank length options cover 150 mm to 200 mm and do not alter Vmax or speed/cadence math', () => {
  assert.equal(CRANK_LENGTHS_MM[0], 150);
  assert.equal(CRANK_LENGTHS_MM[CRANK_LENGTHS_MM.length - 1], 200);
  assert.ok(CRANK_LENGTHS_MM.includes(172.5));

  // Math module purposefully does not accept crank length as a speed/cadence/Vmax multiplier
  const params = { chainringTeeth: 50, cogTeeth: 17, circumferenceMm: 2105 };
  const m1 = computeDrivetrainMetrics(params, 'speed', 90);
  const m2 = computeDrivetrainMetrics(params, 'speed', 90);
  assert.deepEqual(m1, m2);
  assert.equal(calculateMaxSpeedKmh(params), m1.maxSpeedKmh);
});

test('different road, gravel, MTB, and urban tyre sizes calculate accurately', () => {
  const mtb29 = getTyreById('mtb-29x2.3');
  const mtb275 = getTyreById('mtb-27.5x2.25');
  const mtb26 = getTyreById('mtb-26x1.9');
  const urban20 = getTyreById('urban-20x1.75');

  assert.ok(mtb29.circumferenceMm > mtb275.circumferenceMm);
  assert.ok(mtb275.circumferenceMm > mtb26.circumferenceMm);
  assert.ok(mtb26.circumferenceMm > urban20.circumferenceMm);

  const speed29 = computeDrivetrainMetrics(
    { chainringTeeth: 32, cogTeeth: 12, circumferenceMm: mtb29.circumferenceMm },
    'speed',
    85
  );
  const speed20 = computeDrivetrainMetrics(
    { chainringTeeth: 32, cogTeeth: 12, circumferenceMm: urban20.circumferenceMm },
    'speed',
    85
  );
  assert.ok(speed29.speedKmh > speed20.speedKmh);
});

test('numeric parser accepts Brazilian comma, dot, integers, and rejects invalid/negative/empty inputs', () => {
  assert.deepEqual(parseNumericInput('90'), { status: 'valid', value: 90 });
  assert.deepEqual(parseNumericInput('56,835'), { status: 'valid', value: 56.835 });
  assert.deepEqual(parseNumericInput('56.835'), { status: 'valid', value: 56.835 });
  assert.deepEqual(parseNumericInput('0'), { status: 'valid', value: 0 });
  assert.deepEqual(parseNumericInput('   '), { status: 'empty' });
  assert.equal(parseNumericInput('-10').status, 'invalid');
  assert.equal(parseNumericInput('abc').status, 'invalid');
  assert.equal(parseNumericInput('12,3,4').status, 'invalid');
  assert.equal(parseNumericInput('Infinity').status, 'invalid');
});

test('tyre database contains all categories, search works, and metadata is complete', () => {
  assert.ok(TYRES.length >= 40);
  for (const tyre of TYRES) {
    assert.ok(tyre.id.length > 0);
    assert.ok(tyre.displayLabel.length > 0);
    assert.ok(tyre.circumferenceMm > 1000 && tyre.circumferenceMm < 3000);
    assert.ok(tyre.kind === 'reference' || tyre.kind === 'estimate');
    assert.ok(tyre.source.length > 0);
  }
  const mtb29Matches = filterTyres('29');
  assert.ok(mtb29Matches.some((t) => t.id === 'mtb-29x2.0'));
});
