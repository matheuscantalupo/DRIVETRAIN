import React from 'react';
import {
  CADENCE_STEP_RPM,
  CalculationMode,
  DrivetrainMetrics,
  formatPtBrNumber,
  getSpeedSliderMaxIndex,
  MAX_CADENCE_RPM,
  MIN_CADENCE_RPM,
  SPEED_STEP_KMH,
  speedIndexToValue,
  speedValueToIndex,
} from '../calculations/drivetrainMath';
import { AdwaitaSlider } from './AdwaitaSlider';

interface CalculatorPanelProps {
  mode: CalculationMode;
  cadenceRpm: number;
  speedKmh: number;
  maxSpeedKmh: number;
  metrics: DrivetrainMetrics;
  onModeChange: (nextMode: CalculationMode) => void;
  onCadenceChange: (nextCadenceRpm: number) => void;
  onSpeedChange: (nextSpeedKmh: number) => void;
}

export const CalculatorPanel: React.FC<CalculatorPanelProps> = ({
  mode,
  cadenceRpm,
  speedKmh,
  maxSpeedKmh,
  metrics,
  onModeChange,
  onCadenceChange,
  onSpeedChange,
}) => {
  const isSpeedMode = mode === 'speed';
  const inputLabel = isSpeedMode ? 'Cadência de pedalada' : 'Velocidade desejada';
  const inputUnit = isSpeedMode ? 'RPM' : 'km/h';

  const resultLabel = isSpeedMode ? 'Velocidade calculada' : 'Cadência necessária';
  const resultUnit = isSpeedMode ? 'km/h' : 'RPM';

  const displayResult = formatPtBrNumber(
    isSpeedMode ? metrics.speedKmh : metrics.cadenceRpm,
    1
  );

  // Speed mode: 0..300 RPM (step 1). Cadence mode: 0..maxSpeedKmh (0.5 km/h steps + exact Vmax endpoint)
  const speedSliderMaxIndex = getSpeedSliderMaxIndex(maxSpeedKmh, SPEED_STEP_KMH);
  const speedSliderIndex = speedValueToIndex(speedKmh, maxSpeedKmh, SPEED_STEP_KMH);

  const sliderPercent = isSpeedMode
    ? (cadenceRpm / MAX_CADENCE_RPM) * 100
    : maxSpeedKmh > 0
      ? Math.min(100, Math.max(0, (speedKmh / maxSpeedKmh) * 100))
      : 0;

  const formattedSelectedValue = isSpeedMode
    ? formatPtBrNumber(cadenceRpm, 0)
    : formatPtBrNumber(speedKmh, 1);

  const formattedMaxSpeed = formatPtBrNumber(maxSpeedKmh, 1);

  return (
    <section
      aria-label="Calculadora de velocidade e cadência"
      className="flex flex-col gap-3"
    >
      {/* 2. Mode selector */}
      <div className="rounded-xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] p-2.5">
        <div className="mb-1.5 text-xs font-medium text-[var(--adw-muted)]">
          Modo de cálculo
        </div>
        <div
          role="group"
          aria-label="Modo de cálculo"
          className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--adw-surface-alt)]"
        >
          <button
            type="button"
            aria-pressed={isSpeedMode}
            onClick={() => onModeChange('speed')}
            className={`min-h-[40px] px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
              isSpeedMode
                ? 'bg-[var(--adw-card-bg)] text-[var(--adw-fg)] shadow-xs border border-[var(--adw-border)]'
                : 'text-[var(--adw-muted)] hover:text-[var(--adw-fg)]'
            }`}
          >
            Velocidade
          </button>
          <button
            type="button"
            aria-pressed={!isSpeedMode}
            onClick={() => onModeChange('cadence')}
            className={`min-h-[40px] px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
              !isSpeedMode
                ? 'bg-[var(--adw-card-bg)] text-[var(--adw-fg)] shadow-xs border border-[var(--adw-border)]'
                : 'text-[var(--adw-muted)] hover:text-[var(--adw-fg)]'
            }`}
          >
            Cadência
          </button>
        </div>
      </div>

      {/* 3. Horizontal Slider + 4. Result */}
      <div className="rounded-xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] divide-y divide-[var(--adw-border)]">
        {/* Slider area */}
        <div className="px-4 py-3">
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <label
              htmlFor="calculator-primary-slider"
              className="text-sm font-medium text-[var(--adw-fg)]"
            >
              {inputLabel}
            </label>
            <span className="text-xs font-mono text-[var(--adw-muted)]">
              {isSpeedMode ? 'Modo: RPM → km/h' : 'Modo: km/h → RPM'}
            </span>
          </div>

          <div className="flex items-baseline gap-1.5 mb-1.5">
            <span
              data-testid="slider-selected-value"
              className="text-2xl font-bold font-mono tabular-nums text-[var(--adw-fg)]"
            >
              {formattedSelectedValue}
            </span>
            <span
              data-testid="slider-selected-unit"
              className="text-sm font-medium font-mono text-[var(--adw-muted)]"
            >
              {inputUnit}
            </span>
          </div>

          {isSpeedMode ? (
            <AdwaitaSlider
              id="calculator-primary-slider"
              min={MIN_CADENCE_RPM}
              max={MAX_CADENCE_RPM}
              step={CADENCE_STEP_RPM}
              value={cadenceRpm}
              fillPercent={sliderPercent}
              ariaLabel={inputLabel}
              ariaValueText={`${formattedSelectedValue} RPM`}
              onChange={onCadenceChange}
            />
          ) : (
            <AdwaitaSlider
              id="calculator-primary-slider"
              min={0}
              max={speedSliderMaxIndex}
              step={1}
              value={speedSliderIndex}
              fillPercent={sliderPercent}
              ariaLabel={inputLabel}
              ariaValueMin={0}
              ariaValueMax={Number(maxSpeedKmh.toFixed(4))}
              ariaValueNow={Number(speedKmh.toFixed(4))}
              ariaValueText={`${formattedSelectedValue} km/h`}
              dataAttributes={{
                'data-min-kmh': '0',
                'data-max-kmh': maxSpeedKmh,
                'data-value-kmh': speedKmh,
              }}
              onChange={(idx) =>
                onSpeedChange(speedIndexToValue(idx, maxSpeedKmh, SPEED_STEP_KMH))
              }
            />
          )}

          <div className="mt-1.5 flex items-center justify-between text-xs font-mono tabular-nums text-[var(--adw-muted)]">
            <span>{isSpeedMode ? '0 RPM' : '0,0 km/h'}</span>
            <span data-testid="slider-scale-max">
              {isSpeedMode ? '300 RPM' : `${formattedMaxSpeed} km/h`}
            </span>
          </div>

          {!isSpeedMode && (
            <p
              data-testid="config-max-speed"
              className="mt-2 text-xs text-[var(--adw-muted)] font-mono tabular-nums"
            >
              Máximo nesta configuração: {formattedMaxSpeed} km/h (300 RPM)
            </p>
          )}
        </div>

        {/* Highlighted result */}
        <div className="px-4 py-3 bg-[var(--adw-surface-alt)]/45" aria-live="polite">
          <div className="text-xs font-medium text-[var(--adw-muted)] mb-0.5">
            {resultLabel}
          </div>
          <div className="flex items-baseline gap-2">
            <span
              data-testid="calculator-result-value"
              className="text-3xl sm:text-[34px] font-bold tracking-tight font-mono tabular-nums text-[var(--adw-accent)]"
            >
              {displayResult}
            </span>
            <span
              data-testid="calculator-result-unit"
              className="text-base font-semibold font-mono text-[var(--adw-muted)]"
            >
              {resultUnit}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--adw-muted)] font-mono tabular-nums">
            <span data-testid="gear-ratio-value">
              Relação {formatPtBrNumber(metrics.gearRatio, 3)}
            </span>
            <span aria-hidden="true">·</span>
            <span data-testid="development-value">
              Desenvolvimento {formatPtBrNumber(metrics.developmentMeters, 3)} m
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
