import { CHAIN_PITCH_MM } from '../calculations/drivetrainMath';

export interface Point2D {
  x: number;
  y: number;
}

export interface ChainSamplePoint {
  x: number;
  y: number;
  angleDeg: number;
}

export interface DrivetrainSceneGeometry {
  chainPitchMm: number;
  chainringPitchRadiusMm: number;
  cogPitchRadiusMm: number;
  wheelOuterRadiusMm: number;
  tyreSectionMm: number;
  rimOuterRadiusMm: number;
  rimInnerRadiusMm: number;
  chainstayMm: number;
  crankLengthMm: number;
  rearAxle: Point2D;
  bottomBracket: Point2D;
  chainLoopLengthMm: number;
  chainLinkCount: number;
  effectivePitchMm: number;
  tangentAngleRad: number;
  tangentSpanLengthMm: number;
  upperCogTangent: Point2D;
  upperChainringTangent: Point2D;
  lowerChainringTangent: Point2D;
  lowerCogTangent: Point2D;
  viewBox: {
    minX: number;
    minY: number;
    width: number;
    height: number;
  };
}

/**
 * Computes pitch radius from chain pitch and tooth count:
 * r = p / (2 * sin(pi / N))
 */
export function calculatePitchRadiusMm(teeth: number, pitchMm: number = CHAIN_PITCH_MM): number {
  if (!Number.isFinite(teeth) || teeth < 3) {
    return pitchMm / 2;
  }
  return pitchMm / (2 * Math.sin(Math.PI / teeth));
}

/**
 * Computes wheel outer radius from tyre circumference:
 * R = C / (2 * pi)
 */
export function calculateWheelOuterRadiusMm(circumferenceMm: number): number {
  if (!Number.isFinite(circumferenceMm) || circumferenceMm <= 0) {
    return 335;
  }
  return circumferenceMm / (2 * Math.PI);
}

/**
 * Builds an SVG path string for a machined sprocket with exact tooth count N.
 */
export function buildSprocketPath(teeth: number, pitchMm: number = CHAIN_PITCH_MM): string {
  const n = Math.max(3, Math.round(teeth));
  const pitchR = calculatePitchRadiusMm(n, pitchMm);
  const tipR = pitchR + 3.2;
  const rootR = Math.max(6, pitchR - 3.9);
  const midR = pitchR + 0.4;
  const step = (2 * Math.PI) / n;

  const parts: string[] = [];

  for (let i = 0; i < n; i += 1) {
    const rootAngle = i * step;
    const flankUpAngle = rootAngle + step * 0.24;
    const tipStartAngle = rootAngle + step * 0.37;
    const tipEndAngle = rootAngle + step * 0.63;
    const flankDownAngle = rootAngle + step * 0.76;
    const nextRootAngle = (i + 1) * step;

    const pRootStart = polar(rootR, rootAngle + step * 0.1);
    const pMidUp = polar(midR, flankUpAngle);
    const pTipStart = polar(tipR, tipStartAngle);
    const pTipEnd = polar(tipR, tipEndAngle);
    const pMidDown = polar(midR, flankDownAngle);
    const pRootEnd = polar(rootR, nextRootAngle - step * 0.1);
    const pValleyCtrl = polar(rootR - 0.6, rootAngle);

    if (i === 0) {
      const pPrevRootEnd = polar(rootR, -step * 0.1);
      parts.push(`M ${pPrevRootEnd.x.toFixed(2)} ${pPrevRootEnd.y.toFixed(2)}`);
      parts.push(
        `Q ${pValleyCtrl.x.toFixed(2)} ${pValleyCtrl.y.toFixed(2)} ${pRootStart.x.toFixed(2)} ${pRootStart.y.toFixed(2)}`
      );
    } else {
      parts.push(
        `Q ${pValleyCtrl.x.toFixed(2)} ${pValleyCtrl.y.toFixed(2)} ${pRootStart.x.toFixed(2)} ${pRootStart.y.toFixed(2)}`
      );
    }

    parts.push(`Q ${pMidUp.x.toFixed(2)} ${pMidUp.y.toFixed(2)} ${pTipStart.x.toFixed(2)} ${pTipStart.y.toFixed(2)}`);
    parts.push(`L ${pTipEnd.x.toFixed(2)} ${pTipEnd.y.toFixed(2)}`);
    parts.push(`Q ${pMidDown.x.toFixed(2)} ${pMidDown.y.toFixed(2)} ${pRootEnd.x.toFixed(2)} ${pRootEnd.y.toFixed(2)}`);
  }

  parts.push('Z');
  return parts.join(' ');
}

function polar(radius: number, angleRad: number): Point2D {
  return {
    x: radius * Math.cos(angleRad),
    y: radius * Math.sin(angleRad),
  };
}

/**
 * Computes complete geometric layout in millimeter coordinates:
 * Rear axle at (0, 0), bottom bracket at (+chainstayMm, 0).
 */
export function computeDrivetrainSceneGeometry(params: {
  chainringTeeth: number;
  cogTeeth: number;
  circumferenceMm: number;
  tyreWidthMm: number;
  crankLengthMm: number;
}): DrivetrainSceneGeometry {
  const chainringPitchRadiusMm = calculatePitchRadiusMm(params.chainringTeeth, CHAIN_PITCH_MM);
  const cogPitchRadiusMm = calculatePitchRadiusMm(params.cogTeeth, CHAIN_PITCH_MM);
  const wheelOuterRadiusMm = calculateWheelOuterRadiusMm(params.circumferenceMm);
  const tyreSectionMm = Math.max(18, Math.min(62, params.tyreWidthMm * 0.88));
  const rimOuterRadiusMm = Math.max(40, wheelOuterRadiusMm - tyreSectionMm);
  const rimInnerRadiusMm = Math.max(30, rimOuterRadiusMm - 14);

  // Reference drawing center-to-center distance (never enters speed/cadence math)
  const chainstayMm = Math.max(430, chainringPitchRadiusMm + cogPitchRadiusMm + 70);

  const rearAxle: Point2D = { x: 0, y: 0 };
  const bottomBracket: Point2D = { x: chainstayMm, y: 0 };

  const cosAlpha = Math.max(-0.98, Math.min(0.98, (cogPitchRadiusMm - chainringPitchRadiusMm) / chainstayMm));
  const tangentAngleRad = Math.acos(cosAlpha);
  const sinAlpha = Math.sin(tangentAngleRad);

  const upperCogTangent: Point2D = {
    x: rearAxle.x + cogPitchRadiusMm * cosAlpha,
    y: rearAxle.y - cogPitchRadiusMm * sinAlpha,
  };
  const upperChainringTangent: Point2D = {
    x: bottomBracket.x + chainringPitchRadiusMm * cosAlpha,
    y: bottomBracket.y - chainringPitchRadiusMm * sinAlpha,
  };
  const lowerChainringTangent: Point2D = {
    x: bottomBracket.x + chainringPitchRadiusMm * cosAlpha,
    y: bottomBracket.y + chainringPitchRadiusMm * sinAlpha,
  };
  const lowerCogTangent: Point2D = {
    x: rearAxle.x + cogPitchRadiusMm * cosAlpha,
    y: rearAxle.y + cogPitchRadiusMm * sinAlpha,
  };

  const dx = upperChainringTangent.x - upperCogTangent.x;
  const dy = upperChainringTangent.y - upperCogTangent.y;
  const tangentSpanLengthMm = Math.hypot(dx, dy);

  const chainringArcLength = 2 * tangentAngleRad * chainringPitchRadiusMm;
  const cogArcLength = 2 * (Math.PI - tangentAngleRad) * cogPitchRadiusMm;
  const chainLoopLengthMm = 2 * tangentSpanLengthMm + chainringArcLength + cogArcLength;

  // Even integer count of links so inner/outer plates alternate seamlessly with zero gap
  const chainLinkCount = Math.max(24, 2 * Math.round(chainLoopLengthMm / (2 * CHAIN_PITCH_MM)));
  const effectivePitchMm = chainLoopLengthMm / chainLinkCount;

  // Frame bounding box around rear wheel + chainring + crank arm sweep
  const rightExtent = Math.max(
    bottomBracket.x + chainringPitchRadiusMm + 48,
    bottomBracket.x + params.crankLengthMm + 52
  );
  const leftExtent = -wheelOuterRadiusMm - 28;
  const topExtent = Math.min(-wheelOuterRadiusMm - 24, -chainringPitchRadiusMm - 36, -params.crankLengthMm - 42);
  const bottomExtent = Math.max(wheelOuterRadiusMm + 24, chainringPitchRadiusMm + 36, params.crankLengthMm + 42);

  return {
    chainPitchMm: CHAIN_PITCH_MM,
    chainringPitchRadiusMm,
    cogPitchRadiusMm,
    wheelOuterRadiusMm,
    tyreSectionMm,
    rimOuterRadiusMm,
    rimInnerRadiusMm,
    chainstayMm,
    crankLengthMm: params.crankLengthMm,
    rearAxle,
    bottomBracket,
    chainLoopLengthMm,
    chainLinkCount,
    effectivePitchMm,
    tangentAngleRad,
    tangentSpanLengthMm,
    upperCogTangent,
    upperChainringTangent,
    lowerChainringTangent,
    lowerCogTangent,
    viewBox: {
      minX: leftExtent,
      minY: topExtent,
      width: rightExtent - leftExtent,
      height: bottomExtent - topExtent,
    },
  };
}

/**
 * Samples position and forward tangent angle (degrees) at arc-length s along the closed chain loop
 * in clockwise direction (forward pedaling).
 */
export function sampleChainPathAtDistance(
  geometry: DrivetrainSceneGeometry,
  distanceMm: number
): ChainSamplePoint {
  const {
    chainLoopLengthMm,
    tangentSpanLengthMm,
    tangentAngleRad,
    chainringPitchRadiusMm,
    cogPitchRadiusMm,
    rearAxle,
    bottomBracket,
    upperCogTangent,
    upperChainringTangent,
    lowerChainringTangent,
    lowerCogTangent,
  } = geometry;

  const s = ((distanceMm % chainLoopLengthMm) + chainLoopLengthMm) % chainLoopLengthMm;
  const chainringArcLen = 2 * tangentAngleRad * chainringPitchRadiusMm;
  const cogArcLen = 2 * (Math.PI - tangentAngleRad) * cogPitchRadiusMm;

  // Segment 1: Upper tangent (cog top -> chainring top)
  if (s < tangentSpanLengthMm) {
    const t = tangentSpanLengthMm > 0 ? s / tangentSpanLengthMm : 0;
    const x = upperCogTangent.x + (upperChainringTangent.x - upperCogTangent.x) * t;
    const y = upperCogTangent.y + (upperChainringTangent.y - upperCogTangent.y) * t;
    const angleDeg =
      (Math.atan2(
        upperChainringTangent.y - upperCogTangent.y,
        upperChainringTangent.x - upperCogTangent.x
      ) *
        180) /
      Math.PI;
    return { x, y, angleDeg };
  }

  // Segment 2: Chainring arc (clockwise from -alpha to +alpha)
  const s2 = s - tangentSpanLengthMm;
  if (s2 < chainringArcLen) {
    const theta = -tangentAngleRad + (chainringPitchRadiusMm > 0 ? s2 / chainringPitchRadiusMm : 0);
    const x = bottomBracket.x + chainringPitchRadiusMm * Math.cos(theta);
    const y = bottomBracket.y + chainringPitchRadiusMm * Math.sin(theta);
    // Clockwise tangent direction in SVG (y-down) is theta + pi/2
    const angleDeg = ((theta + Math.PI / 2) * 180) / Math.PI;
    return { x, y, angleDeg };
  }

  // Segment 3: Lower tangent (chainring bottom -> cog bottom)
  const s3 = s2 - chainringArcLen;
  if (s3 < tangentSpanLengthMm) {
    const t = tangentSpanLengthMm > 0 ? s3 / tangentSpanLengthMm : 0;
    const x = lowerChainringTangent.x + (lowerCogTangent.x - lowerChainringTangent.x) * t;
    const y = lowerChainringTangent.y + (lowerCogTangent.y - lowerChainringTangent.y) * t;
    const angleDeg =
      (Math.atan2(
        lowerCogTangent.y - lowerChainringTangent.y,
        lowerCogTangent.x - lowerChainringTangent.x
      ) *
        180) /
      Math.PI;
    return { x, y, angleDeg };
  }

  // Segment 4: Rear cog arc (clockwise from +alpha through pi to 2*pi - alpha)
  const s4 = s3 - tangentSpanLengthMm;
  const clampedS4 = Math.min(cogArcLen, Math.max(0, s4));
  const theta = tangentAngleRad + (cogPitchRadiusMm > 0 ? clampedS4 / cogPitchRadiusMm : 0);
  const x = rearAxle.x + cogPitchRadiusMm * Math.cos(theta);
  const y = rearAxle.y + cogPitchRadiusMm * Math.sin(theta);
  const angleDeg = ((theta + Math.PI / 2) * 180) / Math.PI;
  return { x, y, angleDeg };
}
