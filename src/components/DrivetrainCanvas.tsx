import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildSprocketPath,
  computeDrivetrainSceneGeometry,
  DrivetrainSceneGeometry,
  sampleChainPathAtDistance,
} from '../animation/drivetrainGeometry';
import { formatPtBrNumber } from '../calculations/drivetrainMath';

interface DrivetrainCanvasProps {
  chainringTeeth: number;
  cogTeeth: number;
  gearRatio: number;
  circumferenceMm: number;
  tyreWidthMm: number;
  crankLengthMm: number;
  cadenceRpm: number;
  wheelRpm: number;
  isValidMotion: boolean;
  isModalOpen?: boolean;
  tyreLabel: string;
}

const SPOKE_COUNT = 24;

export const DrivetrainCanvas: React.FC<DrivetrainCanvasProps> = ({
  chainringTeeth,
  cogTeeth,
  gearRatio,
  circumferenceMm,
  tyreWidthMm,
  crankLengthMm,
  cadenceRpm,
  wheelRpm,
  isValidMotion,
  isModalOpen = false,
  tyreLabel,
}) => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setPrefersReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const geometry = useMemo(
    () =>
      computeDrivetrainSceneGeometry({
        chainringTeeth,
        cogTeeth,
        circumferenceMm,
        tyreWidthMm,
        crankLengthMm,
      }),
    [chainringTeeth, cogTeeth, circumferenceMm, tyreWidthMm, crankLengthMm]
  );

  const chainringPath = useMemo(() => buildSprocketPath(chainringTeeth), [chainringTeeth]);
  const cogPath = useMemo(() => buildSprocketPath(cogTeeth), [cogTeeth]);

  // Decorative background cassette rings for realistic mechanical depth
  const cassetteRings = useMemo(() => {
    const largestTeeth = Math.max(cogTeeth + 10, 34);
    const steps = [largestTeeth, Math.round((largestTeeth + cogTeeth) / 2)];
    return steps
      .filter((t) => t > cogTeeth + 2)
      .map((t) => ({
        teeth: t,
        path: buildSprocketPath(t),
      }));
  }, [cogTeeth]);

  // 2-cross wheel spokes
  const spokes = useMemo(() => {
    const hubFlangeR = 26;
    const nippleR = geometry.rimInnerRadiusMm + 2;
    const result: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (let i = 0; i < SPOKE_COUNT; i += 1) {
      const baseAngle = (i * 2 * Math.PI) / SPOKE_COUNT;
      const crossDir = i % 2 === 0 ? 1 : -1;
      const hubAngle = baseAngle + crossDir * 0.48;
      result.push({
        x1: hubFlangeR * Math.cos(hubAngle),
        y1: hubFlangeR * Math.sin(hubAngle),
        x2: nippleR * Math.cos(baseAngle),
        y2: nippleR * Math.sin(baseAngle),
      });
    }
    return result;
  }, [geometry.rimInnerRadiusMm]);

  // 5-arm crankset spider cutouts
  const spiderArms = useMemo(() => {
    const arms: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      arms.push(i * 72);
    }
    return arms;
  }, []);

  // Direct DOM refs for 60 FPS animation without React re-renders
  const wheelGroupRef = useRef<SVGGElement | null>(null);
  const cassetteBgGroupRef = useRef<SVGGElement | null>(null);
  const cogGroupRef = useRef<SVGGElement | null>(null);
  const chainringGroupRef = useRef<SVGGElement | null>(null);
  const crankArmGroupRef = useRef<SVGGElement | null>(null);
  const pedalGroupRef = useRef<SVGGElement | null>(null);
  const linkRefs = useRef<Array<SVGUseElement | null>>([]);

  // Mutable animation state across frames
  const animStateRef = useRef({
    crankAngleDeg: -35,
    wheelAngleDeg: 0,
    chainOffsetMm: 0,
  });

  // Live rates held in ref so rAF loop stays mounted smoothly
  const motionParamsRef = useRef({
    cadenceRpm,
    wheelRpm,
    chainringTeeth,
    effectivePitchMm: geometry.effectivePitchMm,
    isActive: isValidMotion && cadenceRpm > 0 && !prefersReducedMotion && !isModalOpen,
    geometry,
  });

  motionParamsRef.current = {
    cadenceRpm,
    wheelRpm,
    chainringTeeth,
    effectivePitchMm: geometry.effectivePitchMm,
    isActive: isValidMotion && cadenceRpm > 0 && !prefersReducedMotion && !isModalOpen,
    geometry,
  };

  // Apply transforms cleanly on initial render & parameter changes
  const applySceneTransforms = (geo: DrivetrainSceneGeometry) => {
    const state = animStateRef.current;

    if (wheelGroupRef.current) {
      wheelGroupRef.current.setAttribute('transform', `rotate(${state.wheelAngleDeg.toFixed(2)})`);
    }
    if (cassetteBgGroupRef.current) {
      cassetteBgGroupRef.current.setAttribute('transform', `rotate(${state.wheelAngleDeg.toFixed(2)})`);
    }
    if (cogGroupRef.current) {
      cogGroupRef.current.setAttribute('transform', `rotate(${state.wheelAngleDeg.toFixed(2)})`);
    }
    if (chainringGroupRef.current) {
      chainringGroupRef.current.setAttribute('transform', `rotate(${state.crankAngleDeg.toFixed(2)})`);
    }
    if (crankArmGroupRef.current) {
      crankArmGroupRef.current.setAttribute('transform', `rotate(${state.crankAngleDeg.toFixed(2)})`);
    }
    if (pedalGroupRef.current) {
      // Counter-rotate pedal so platform remains horizontal
      pedalGroupRef.current.setAttribute(
        'transform',
        `translate(${geo.crankLengthMm}, 0) rotate(${(-state.crankAngleDeg).toFixed(2)})`
      );
    }

    for (let i = 0; i < geo.chainLinkCount; i += 1) {
      const node = linkRefs.current[i];
      if (!node) continue;
      const dist = (i + 0.5) * geo.effectivePitchMm + state.chainOffsetMm;
      const sample = sampleChainPathAtDistance(geo, dist);
      node.setAttribute(
        'transform',
        `translate(${sample.x.toFixed(2)}, ${sample.y.toFixed(2)}) rotate(${sample.angleDeg.toFixed(2)})`
      );
    }
  };

  // Sync link positions whenever geometry changes
  useEffect(() => {
    linkRefs.current.length = geometry.chainLinkCount;
    applySceneTransforms(geometry);
  }, [geometry]);

  // Single requestAnimationFrame loop paused on hidden tab or reduced motion or 0 RPM
  useEffect(() => {
    let rafId: number | null = null;
    let lastTimestamp: number | null = null;

    const tick = (timestamp: number) => {
      const {
        cadenceRpm: liveCadence,
        wheelRpm: liveWheelRpm,
        chainringTeeth: liveZc,
        effectivePitchMm: livePitch,
        isActive,
        geometry: liveGeo,
      } = motionParamsRef.current;

      if (!isActive || document.hidden) {
        lastTimestamp = null;
        return;
      }

      if (lastTimestamp === null) {
        lastTimestamp = timestamp;
      }

      const dtSec = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
      lastTimestamp = timestamp;

      // Angular velocity in deg/sec: RPM * 360 / 60 = RPM * 6
      const crankDegDelta = liveCadence * 6 * dtSec;
      const wheelDegDelta = liveWheelRpm * 6 * dtSec;
      // Chain linear advance synced to teeth per crank revolution: (RPM / 60) * Zc * effectivePitchMm
      const chainMmDelta = (liveCadence / 60) * liveZc * livePitch * dtSec;

      const state = animStateRef.current;
      state.crankAngleDeg = (state.crankAngleDeg + crankDegDelta) % 360;
      state.wheelAngleDeg = (state.wheelAngleDeg + wheelDegDelta) % 360;
      state.chainOffsetMm = (state.chainOffsetMm + chainMmDelta) % liveGeo.chainLoopLengthMm;

      applySceneTransforms(liveGeo);
      rafId = window.requestAnimationFrame(tick);
    };

    const startOrStop = () => {
      if (motionParamsRef.current.isActive && !document.hidden) {
        if (rafId === null) {
          lastTimestamp = null;
          rafId = window.requestAnimationFrame(tick);
        }
      } else if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
        lastTimestamp = null;
      }
    };

    startOrStop();
    document.addEventListener('visibilitychange', startOrStop);

    return () => {
      document.removeEventListener('visibilitychange', startOrStop);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [isValidMotion, cadenceRpm, wheelRpm, prefersReducedMotion, isModalOpen, geometry]);

  const { viewBox } = geometry;
  const tyreStrokeCenterR = geometry.wheelOuterRadiusMm - geometry.tyreSectionMm / 2;
  const seatClusterX = geometry.bottomBracket.x - 108;
  const seatClusterY = -285;
  const downTubeEndX = geometry.bottomBracket.x + 175;
  const downTubeEndY = -235;

  const isRunning = isValidMotion && cadenceRpm > 0 && !prefersReducedMotion;
  const pitchHalf = geometry.effectivePitchMm * 0.5;
  const outerLinkPath = `M ${-pitchHalf} -4.1 Q 0 -2.6 ${pitchHalf} -4.1 A 4.1 4.1 0 0 1 ${pitchHalf} 4.1 Q 0 2.6 ${-pitchHalf} 4.1 A 4.1 4.1 0 0 1 ${-pitchHalf} -4.1 Z`;
  const innerLinkPath = `M ${-pitchHalf} -3.2 Q 0 -2.3 ${pitchHalf} -3.2 A 3.2 3.2 0 0 1 ${pitchHalf} 3.2 Q 0 2.3 ${-pitchHalf} 3.2 A 3.2 3.2 0 0 1 ${-pitchHalf} -3.2 Z`;

  return (
    <div
      className="relative flex flex-col w-full h-full rounded-xl border border-[var(--adw-border)] bg-[var(--adw-stage-bg)] overflow-hidden"
      data-testid="drivetrain-stage"
      data-motion-state={
        prefersReducedMotion ? 'reduced-motion' : isRunning ? 'running' : 'paused'
      }
      data-chainring-teeth={chainringTeeth}
      data-cog-teeth={cogTeeth}
      data-crank-mm={crankLengthMm}
      data-wheel-circumference-mm={circumferenceMm}
    >
      {/* Top mechanical telemetry strip inside stage */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--adw-border)] bg-[var(--adw-card-bg)]/80 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-[var(--adw-fg)]">
            Relação de transmissão mecânica:
          </span>
          <span
            data-testid="gear-ratio-value"
            className="font-mono tabular-nums font-semibold text-[var(--adw-fg)]"
          >
            {formatPtBrNumber(gearRatio, 3)} : 1 ({chainringTeeth}/{cogTeeth})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--adw-muted)] font-mono tabular-nums">
          <span>
            Coroa {chainringTeeth}D ({formatPtBrNumber(cadenceRpm, 1)} RPM)
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Pinhão {cogTeeth}D ({formatPtBrNumber(wheelRpm, 1)} RPM)
          </span>
        </div>
      </div>

      {/* Main SVG viewport */}
      <div className="relative flex-1 min-h-[290px] sm:min-h-[340px] flex items-center justify-center p-2 sm:p-4">
        <svg
          viewBox={`${viewBox.minX.toFixed(1)} ${viewBox.minY.toFixed(1)} ${viewBox.width.toFixed(1)} ${viewBox.height.toFixed(1)}`}
          className="w-full h-full max-h-[440px] select-none"
          role="img"
          aria-label={`Animação da transmissão com coroa de ${chainringTeeth} dentes, pinhão de ${cogTeeth} dentes, pneu ${tyreLabel} e pedivela de ${crankLengthMm} mm`}
          data-testid="drivetrain-svg"
        >
          <defs>
            {/* Brushed alloy metallic gradient */}
            <linearGradient id="dt-alloy-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--dt-metal-light)" />
              <stop offset="50%" stopColor="var(--dt-metal-mid)" />
              <stop offset="100%" stopColor="var(--dt-metal-dark)" />
            </linearGradient>

            {/* Dark machined crank & outer ring alloy */}
            <linearGradient id="dt-crank-grad" x1="0%" y1="0%" x2="100%" y2="30%">
              <stop offset="0%" stopColor="var(--dt-crank-light)" />
              <stop offset="55%" stopColor="var(--dt-crank-mid)" />
              <stop offset="100%" stopColor="var(--dt-crank-dark)" />
            </linearGradient>

            {/* Steel sprocket gradient */}
            <linearGradient id="dt-steel-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--dt-steel-light)" />
              <stop offset="50%" stopColor="var(--dt-steel-mid)" />
              <stop offset="100%" stopColor="var(--dt-steel-dark)" />
            </linearGradient>

            {/* Subtle frame tube gradient */}
            <linearGradient id="dt-frame-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--dt-frame-light)" />
              <stop offset="100%" stopColor="var(--dt-frame-dark)" />
            </linearGradient>

            {/* Ground shadow */}
            <radialGradient id="dt-ground-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(0,0,0,0.18)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0)" />
            </radialGradient>

            {/* Reusable articulated chain link definitions */}
            <g id="dt-link-inner">
              <path
                d={innerLinkPath}
                fill="var(--dt-chain-inner)"
                stroke="var(--dt-chain-stroke)"
                strokeWidth="0.85"
              />
              <circle cx={0} cy={0} r={2.2} fill="var(--dt-chain-roller)" opacity="0.5" />
            </g>
            <g id="dt-link-outer">
              <path
                d={outerLinkPath}
                fill="var(--dt-chain-outer)"
                stroke="var(--dt-chain-stroke)"
                strokeWidth="0.85"
              />
              <circle cx={-pitchHalf} cy={0} r={1.8} fill="var(--dt-chain-pin)" />
              <circle cx={pitchHalf} cy={0} r={1.8} fill="var(--dt-chain-pin)" />
            </g>
          </defs>

          {/* Subtle technical reference baseline (ground contact plane) */}
          <line
            x1={viewBox.minX + 16}
            y1={geometry.wheelOuterRadiusMm + 2}
            x2={viewBox.minX + viewBox.width - 16}
            y2={geometry.wheelOuterRadiusMm + 2}
            stroke="var(--adw-border)"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />

          {/* Subtle tyre contact shadow */}
          <ellipse
            cx={geometry.rearAxle.x}
            cy={geometry.wheelOuterRadiusMm + 3}
            rx={geometry.wheelOuterRadiusMm * 0.45}
            ry={7}
            fill="url(#dt-ground-shadow)"
          />

          {/* LAYER 1: Rear Wheel (Tyre, Rim, Spokes, Hub) */}
          <g transform={`translate(${geometry.rearAxle.x}, ${geometry.rearAxle.y})`}>
            <g ref={wheelGroupRef} data-testid="svg-rear-wheel">
              {/* Spokes */}
              <g stroke="var(--dt-spoke)" strokeWidth="1.6" strokeLinecap="round" opacity="0.88">
                {spokes.map((sp, idx) => (
                  <line key={idx} x1={sp.x1} y1={sp.y1} x2={sp.x2} y2={sp.y2} />
                ))}
              </g>

              {/* Outer tyre carcass */}
              <circle
                cx={0}
                cy={0}
                r={tyreStrokeCenterR}
                fill="none"
                stroke="var(--dt-tyre-rubber)"
                strokeWidth={geometry.tyreSectionMm}
              />

              {/* Subtle sidewall line for realistic tread/sidewall definition */}
              <circle
                cx={0}
                cy={0}
                r={geometry.wheelOuterRadiusMm - geometry.tyreSectionMm * 0.34}
                fill="none"
                stroke="var(--dt-tyre-sidewall)"
                strokeWidth="1.8"
                strokeDasharray="18 6"
                opacity="0.55"
              />

              {/* Tyre outer edge highlight */}
              <circle
                cx={0}
                cy={0}
                r={geometry.wheelOuterRadiusMm - 0.8}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="1.2"
              />

              {/* Alloy rim */}
              <circle
                cx={0}
                cy={0}
                r={(geometry.rimOuterRadiusMm + geometry.rimInnerRadiusMm) / 2}
                fill="none"
                stroke="url(#dt-alloy-grad)"
                strokeWidth={geometry.rimOuterRadiusMm - geometry.rimInnerRadiusMm}
              />
              <circle
                cx={0}
                cy={0}
                r={geometry.rimInnerRadiusMm}
                fill="none"
                stroke="var(--dt-metal-dark)"
                strokeWidth="1.6"
              />

              {/* Valve stem (makes wheel angular speed immediately legible) */}
              <rect
                x={-2.2}
                y={-geometry.rimInnerRadiusMm + 1}
                width={4.4}
                height={14}
                rx={1.5}
                fill="var(--adw-accent)"
              />

              {/* Hub flange & spokes ring */}
              <circle cx={0} cy={0} r={29} fill="var(--dt-metal-dark)" />
              <circle cx={0} cy={0} r={24} fill="url(#dt-alloy-grad)" />
            </g>

            {/* Recessed cassette cogs behind active cog */}
            <g ref={cassetteBgGroupRef} opacity="0.38">
              {cassetteRings.map((ring) => (
                <path
                  key={ring.teeth}
                  d={ring.path}
                  fill="var(--dt-steel-dark)"
                  stroke="var(--dt-metal-dark)"
                  strokeWidth="1"
                />
              ))}
            </g>
          </g>

          {/* LAYER 2: Discreet Bicycle Rear Frame (Seatstay, Chainstay, Seat Tube, Down Tube stub) */}
          <g strokeLinecap="round" strokeLinejoin="round">
            {/* Chainstay behind chainring */}
            <line
              x1={geometry.rearAxle.x + 8}
              y1={geometry.rearAxle.y + 4}
              x2={geometry.bottomBracket.x}
              y2={geometry.bottomBracket.y + 4}
              stroke="url(#dt-frame-grad)"
              strokeWidth="16"
              opacity="0.82"
            />
            {/* Seatstay */}
            <line
              x1={geometry.rearAxle.x + 6}
              y1={geometry.rearAxle.y - 6}
              x2={seatClusterX}
              y2={seatClusterY}
              stroke="url(#dt-frame-grad)"
              strokeWidth="12"
              opacity="0.78"
            />
            {/* Seat tube */}
            <line
              x1={geometry.bottomBracket.x}
              y1={geometry.bottomBracket.y}
              x2={seatClusterX - 16}
              y2={seatClusterY - 45}
              stroke="url(#dt-frame-grad)"
              strokeWidth="22"
              opacity="0.82"
            />
            {/* Down tube stub */}
            <line
              x1={geometry.bottomBracket.x}
              y1={geometry.bottomBracket.y}
              x2={downTubeEndX}
              y2={downTubeEndY}
              stroke="url(#dt-frame-grad)"
              strokeWidth="26"
              opacity="0.72"
            />
            {/* Rear dropout plate */}
            <circle cx={geometry.rearAxle.x} cy={geometry.rearAxle.y} r={14} fill="var(--dt-frame-dark)" />
            {/* Bottom bracket shell */}
            <circle
              cx={geometry.bottomBracket.x}
              cy={geometry.bottomBracket.y}
              r={26}
              fill="var(--dt-frame-dark)"
            />
          </g>

          {/* LAYER 3: Rear Active Cog */}
          <g transform={`translate(${geometry.rearAxle.x}, ${geometry.rearAxle.y})`}>
            <g ref={cogGroupRef} data-testid="svg-rear-cog" data-teeth={cogTeeth}>
              <circle
                cx={0}
                cy={0}
                r={geometry.cogPitchRadiusMm + 5}
                fill="none"
                stroke="rgba(0,0,0,0.18)"
                strokeWidth="2"
              />
              <path
                d={cogPath}
                fill="url(#dt-steel-grad)"
                stroke="var(--dt-metal-dark)"
                strokeWidth="1.3"
              />
              {/* Cog lightening holes */}
              {geometry.cogPitchRadiusMm > 28 &&
                [0, 60, 120, 180, 240, 300].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  const holeR = geometry.cogPitchRadiusMm * 0.56;
                  return (
                    <circle
                      key={deg}
                      cx={holeR * Math.cos(rad)}
                      cy={holeR * Math.sin(rad)}
                      r={Math.max(3, geometry.cogPitchRadiusMm * 0.14)}
                      fill="var(--adw-stage-bg)"
                      stroke="var(--dt-metal-dark)"
                      strokeWidth="1"
                    />
                  );
                })}
              {/* Lockring */}
              <circle cx={0} cy={0} r={12.5} fill="var(--dt-crank-dark)" stroke="var(--dt-metal-light)" strokeWidth="1.2" />
              <circle cx={0} cy={0} r={5.5} fill="var(--dt-steel-light)" />
            </g>
          </g>

          {/* LAYER 4: Front Chainring */}
          <g transform={`translate(${geometry.bottomBracket.x}, ${geometry.bottomBracket.y})`}>
            <g ref={chainringGroupRef} data-testid="svg-chainring" data-teeth={chainringTeeth}>
              {/* Outer toothed ring */}
              <path
                d={chainringPath}
                fill="url(#dt-steel-grad)"
                stroke="var(--dt-metal-dark)"
                strokeWidth="1.3"
              />
              {/* Inner ring cutout */}
              <circle
                cx={0}
                cy={0}
                r={Math.max(18, geometry.chainringPitchRadiusMm - 14)}
                fill="var(--adw-stage-bg)"
                stroke="var(--dt-metal-dark)"
                strokeWidth="1.5"
              />
              {/* 5-arm spider */}
              {spiderArms.map((deg) => {
                const rad = (deg * Math.PI) / 180;
                const outerR = Math.max(20, geometry.chainringPitchRadiusMm - 10);
                return (
                  <g key={deg}>
                    <line
                      x1={16 * Math.cos(rad)}
                      y1={16 * Math.sin(rad)}
                      x2={outerR * Math.cos(rad)}
                      y2={outerR * Math.sin(rad)}
                      stroke="url(#dt-crank-grad)"
                      strokeWidth={Math.max(8, Math.min(18, geometry.chainringPitchRadiusMm * 0.16))}
                      strokeLinecap="round"
                    />
                    {/* Chainring bolt */}
                    <circle
                      cx={(outerR - 2) * Math.cos(rad)}
                      cy={(outerR - 2) * Math.sin(rad)}
                      r={3.8}
                      fill="var(--dt-metal-light)"
                      stroke="var(--dt-crank-dark)"
                      strokeWidth="1.2"
                    />
                  </g>
                );
              })}
            </g>
          </g>

          {/* LAYER 5: Individual Articulated Roller Chain Links via lightweight <use> */}
          <g data-testid="svg-chain-links">
            {[1, 0].map((parity) =>
              Array.from({ length: geometry.chainLinkCount }, (_, index) => {
                if (index % 2 !== parity) return null;
                return (
                  <use
                    key={index}
                    href={parity === 0 ? '#dt-link-outer' : '#dt-link-inner'}
                    ref={(el) => {
                      linkRefs.current[index] = el;
                    }}
                  />
                );
              })
            )}
          </g>

          {/* LAYER 6: Crank Arm & Self-Leveling Pedal (Topmost Drive-Side Layer) */}
          <g transform={`translate(${geometry.bottomBracket.x}, ${geometry.bottomBracket.y})`}>
            <g ref={crankArmGroupRef} data-testid="svg-crank-arm">
              {/* Tapered alloy crank arm */}
              <path
                d={`M -16 -14 L ${geometry.crankLengthMm} -9 A 10 10 0 0 1 ${geometry.crankLengthMm} 9 L -16 14 A 15 15 0 0 1 -16 -14 Z`}
                fill="url(#dt-crank-grad)"
                stroke="var(--dt-metal-dark)"
                strokeWidth="1.5"
              />
              {/* Machined flute channel */}
              <line
                x1={18}
                y1={0}
                x2={Math.max(24, geometry.crankLengthMm - 18)}
                y2={0}
                stroke="var(--dt-crank-flute)"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              {/* Bottom bracket spindle bolt */}
              <circle cx={0} cy={0} r={11} fill="var(--dt-metal-dark)" stroke="var(--dt-metal-light)" strokeWidth="1.2" />
              <circle cx={0} cy={0} r={5} fill="var(--dt-crank-dark)" />

              {/* Pedal assembly kept level */}
              <g ref={pedalGroupRef}>
                <circle cx={0} cy={0} r={5.5} fill="var(--dt-metal-light)" stroke="var(--dt-crank-dark)" strokeWidth="1.2" />
                <rect
                  x={-28}
                  y={-6.5}
                  width={56}
                  height={13}
                  rx={3.5}
                  fill="var(--dt-crank-dark)"
                  stroke="var(--dt-metal-mid)"
                  strokeWidth="1.2"
                />
                {/* Pedal traction pins */}
                <line x1={-20} y1={-6.5} x2={-20} y2={-9} stroke="var(--dt-metal-light)" strokeWidth="2" />
                <line x1={0} y1={-6.5} x2={0} y2={-9} stroke="var(--dt-metal-light)" strokeWidth="2" />
                <line x1={20} y1={-6.5} x2={20} y2={-9} stroke="var(--dt-metal-light)" strokeWidth="2" />
              </g>
            </g>
          </g>
        </svg>

        {/* Static / Paused overlay cue when cadence is 0 or reduced motion */}
        {!isRunning && (
          <div className="pointer-events-none absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-[var(--adw-card-bg)]/90 border border-[var(--adw-border)] text-xs text-[var(--adw-muted)]">
            {prefersReducedMotion
              ? 'Movimento reduzido ativo (visualização estática)'
              : 'Transmissão em repouso'}
          </div>
        )}
      </div>
    </div>
  );
};
