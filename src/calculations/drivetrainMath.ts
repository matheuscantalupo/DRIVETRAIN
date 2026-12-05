export const CHAINRING_MIN = 20;
export const CHAINRING_MAX = 130;
export const CHAINRING_DEFAULT = 50;

export const COG_MIN = 9;
export const COG_MAX = 52;
export const COG_DEFAULT = 11;

export const MIN_CADENCE_RPM = 0;
export const MAX_CADENCE_RPM = 300;
export const DEFAULT_CADENCE_RPM = 90;
export const CADENCE_STEP_RPM = 1;

export const MIN_SPEED_KMH = 0;
export const SPEED_STEP_KMH = 0.5;

export const CHAIN_PITCH_MM = 12.7;

export type CalculationMode = 'speed' | 'cadence';

export interface DrivetrainParameters {
  chainringTeeth: number;
  cogTeeth: number;
  circumferenceMm: number;
}

export interface DrivetrainMetrics {
  gearRatio: number;
  developmentMeters: number;
  maxSpeedKmh: number;
  speedKmh: number;
  cadenceRpm: number;
  wheelRpm: number;
  chainLinearSpeedMmPerSec: number;
}

export type NumericParseResult =
  | { status: 'empty' }
  | { status: 'invalid'; reason: 'format' | 'negative' | 'nonFinite' }
  | { status: 'valid'; value: number };

/**
 * Parses a numeric input accepting integer/decimal numbers with either ',' or '.' separator.
 */
export function parseNumericInput(raw: string): NumericParseResult {
  const trimmed = raw.trim();
  if (trimmed === '') {
    return { status: 'empty' };
  }

  const normalized = trimmed.replace(/\s+/g, '');

  // Reject characters outside digits, single sign, and decimal separator
  if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(normalized)) {
    return { status: 'invalid', reason: 'format' };
  }

  const dotNormalized = normalized.replace(',', '.');
  const parsed = Number(dotNormalized);

  if (!Number.isFinite(parsed)) {
    return { status: 'invalid', reason: 'nonFinite' };
  }

  if (parsed < 0) {
    return { status: 'invalid', reason: 'negative' };
  }

  return { status: 'valid', value: parsed };
}

export function clampTeeth(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function isValidTeeth(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function clampCadenceRpm(cadenceRpm: number): number {
  if (!Number.isFinite(cadenceRpm)) return DEFAULT_CADENCE_RPM;
  return Math.min(MAX_CADENCE_RPM, Math.max(MIN_CADENCE_RPM, Math.round(cadenceRpm)));
}

/**
 * Gear ratio: i = Zc / Zp
 */
export function calculateGearRatio(chainringTeeth: number, cogTeeth: number): number {
  if (!Number.isFinite(chainringTeeth) || !Number.isFinite(cogTeeth) || cogTeeth <= 0 || chainringTeeth <= 0) {
    return 0;
  }
  return chainringTeeth / cogTeeth;
}

/**
 * Development (rollout) in meters per crank revolution: D = C_meters * i
 */
export function calculateDevelopmentMeters(
  circumferenceMm: number,
  chainringTeeth: number,
  cogTeeth: number
): number {
  if (!Number.isFinite(circumferenceMm) || circumferenceMm <= 0) {
    return 0;
  }
  const circumferenceMeters = circumferenceMm / 1000;
  const ratio = calculateGearRatio(chainringTeeth, cogTeeth);
  return circumferenceMeters * ratio;
}

/**
 * Speed in km/h: V = (RPM * D * 60) / 1000
 */
export function calculateSpeedKmh(cadenceRpm: number, developmentMeters: number): number {
  if (!Number.isFinite(cadenceRpm) || !Number.isFinite(developmentMeters) || cadenceRpm < 0 || developmentMeters <= 0) {
    return 0;
  }
  return (cadenceRpm * developmentMeters * 60) / 1000;
}

/**
 * Maximum physically reachable speed at MAX_CADENCE_RPM (300 RPM) without intermediate rounding.
 */
export function calculateMaxSpeedKmh(
  params: DrivetrainParameters,
  maxCadenceRpm: number = MAX_CADENCE_RPM
): number {
  const developmentMeters = calculateDevelopmentMeters(
    params.circumferenceMm,
    params.chainringTeeth,
    params.cogTeeth
  );
  return calculateSpeedKmh(maxCadenceRpm, developmentMeters);
}

/**
 * Cadence in RPM: RPM = (V * 1000) / (D * 60)
 */
export function calculateCadenceRpm(speedKmh: number, developmentMeters: number): number {
  if (!Number.isFinite(speedKmh) || !Number.isFinite(developmentMeters) || speedKmh < 0 || developmentMeters <= 0) {
    return 0;
  }
  return (speedKmh * 1000) / (developmentMeters * 60);
}

/**
 * Returns the maximum discrete slider index for speed values from 0 to maxSpeedKmh
 * using 0.5 km/h increments, always including exact maxSpeedKmh as the final reachable stop.
 */
export function getSpeedSliderMaxIndex(
  maxSpeedKmh: number,
  stepKmh: number = SPEED_STEP_KMH
): number {
  if (!Number.isFinite(maxSpeedKmh) || maxSpeedKmh <= 0 || stepKmh <= 0) {
    return 0;
  }
  const fullSteps = Math.floor((maxSpeedKmh + 1e-9) / stepKmh);
  const remainder = maxSpeedKmh - fullSteps * stepKmh;
  return remainder > 1e-6 ? fullSteps + 1 : fullSteps;
}

/**
 * Converts a discrete slider index [0..maxIndex] into the speed in km/h.
 */
export function speedIndexToValue(
  index: number,
  maxSpeedKmh: number,
  stepKmh: number = SPEED_STEP_KMH
): number {
  const maxIndex = getSpeedSliderMaxIndex(maxSpeedKmh, stepKmh);
  const clampedIdx = Math.min(maxIndex, Math.max(0, Math.round(index)));
  if (clampedIdx === maxIndex) {
    return maxSpeedKmh;
  }
  return Math.min(maxSpeedKmh, clampedIdx * stepKmh);
}

/**
 * Maps an arbitrary speed value to the nearest valid discrete slider index [0..maxIndex].
 */
export function speedValueToIndex(
  speedKmh: number,
  maxSpeedKmh: number,
  stepKmh: number = SPEED_STEP_KMH
): number {
  const maxIndex = getSpeedSliderMaxIndex(maxSpeedKmh, stepKmh);
  if (!Number.isFinite(speedKmh) || speedKmh <= 0) {
    return 0;
  }
  if (speedKmh >= maxSpeedKmh - 1e-6) {
    return maxIndex;
  }
  const snappedStepIdx = Math.round(speedKmh / stepKmh);
  if (snappedStepIdx >= maxIndex) {
    return maxIndex;
  }
  return Math.max(0, snappedStepIdx);
}

/**
 * Clamps speed into [0, maxSpeedKmh] and snaps to 0.5 km/h steps while preserving exact maxSpeedKmh.
 */
export function clampSpeedToDynamicMax(
  speedKmh: number,
  maxSpeedKmh: number,
  stepKmh: number = SPEED_STEP_KMH
): number {
  if (!Number.isFinite(maxSpeedKmh) || maxSpeedKmh <= 0) {
    return 0;
  }
  if (!Number.isFinite(speedKmh) || speedKmh <= 0) {
    return 0;
  }
  if (speedKmh >= maxSpeedKmh - 1e-9) {
    return maxSpeedKmh;
  }
  const idx = speedValueToIndex(speedKmh, maxSpeedKmh, stepKmh);
  return speedIndexToValue(idx, maxSpeedKmh, stepKmh);
}

/**
 * Suggested initial speed (~50% of Vmax) aligned to the 0.5 km/h step.
 */
export function getInitialSuggestedSpeedKmh(
  maxSpeedKmh: number,
  stepKmh: number = SPEED_STEP_KMH
): number {
  if (!Number.isFinite(maxSpeedKmh) || maxSpeedKmh <= 0) {
    return 0;
  }
  return clampSpeedToDynamicMax(maxSpeedKmh * 0.5, maxSpeedKmh, stepKmh);
}

/**
 * Full precision calculation without intermediate rounding.
 */
export function computeDrivetrainMetrics(
  params: DrivetrainParameters,
  mode: CalculationMode,
  inputValue: number
): DrivetrainMetrics {
  const gearRatio = calculateGearRatio(params.chainringTeeth, params.cogTeeth);
  const developmentMeters = calculateDevelopmentMeters(
    params.circumferenceMm,
    params.chainringTeeth,
    params.cogTeeth
  );
  const maxSpeedKmh = calculateSpeedKmh(MAX_CADENCE_RPM, developmentMeters);

  let speedKmh = 0;
  let cadenceRpm = 0;

  if (mode === 'speed') {
    cadenceRpm = Math.max(0, inputValue);
    speedKmh = calculateSpeedKmh(cadenceRpm, developmentMeters);
  } else {
    speedKmh = Math.min(maxSpeedKmh, Math.max(0, inputValue));
    cadenceRpm = calculateCadenceRpm(speedKmh, developmentMeters);
  }

  const wheelRpm = cadenceRpm * gearRatio;
  const chainLinearSpeedMmPerSec = (cadenceRpm * params.chainringTeeth * CHAIN_PITCH_MM) / 60;

  return {
    gearRatio,
    developmentMeters,
    maxSpeedKmh,
    speedKmh,
    cadenceRpm,
    wheelRpm,
    chainLinearSpeedMmPerSec,
  };
}

export function formatPtBrNumber(value: number, decimals: number): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  }).format(value);
}
