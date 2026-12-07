import React from 'react';

export interface AdwaitaSliderProps {
  id: string;
  min: number;
  max: number;
  step: number;
  value: number;
  fillPercent: number;
  ariaLabel: string;
  ariaValueMin?: number;
  ariaValueMax?: number;
  ariaValueNow?: number;
  ariaValueText: string;
  dataAttributes?: Record<string, string | number>;
  onChange: (nextValue: number) => void;
}

export const AdwaitaSlider: React.FC<AdwaitaSliderProps> = ({
  id,
  min,
  max,
  step,
  value,
  fillPercent,
  ariaLabel,
  ariaValueMin,
  ariaValueMax,
  ariaValueNow,
  ariaValueText,
  dataAttributes,
  onChange,
}) => {
  const clampedFill = Number.isFinite(fillPercent)
    ? Math.min(100, Math.max(0, fillPercent))
    : 0;

  return (
    <div className="py-0.5">
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel}
        aria-valuemin={ariaValueMin ?? min}
        aria-valuemax={ariaValueMax ?? max}
        aria-valuenow={ariaValueNow ?? value}
        aria-valuetext={ariaValueText}
        onChange={(e) => onChange(Number(e.target.value))}
        className="adw-slider"
        style={{
          background: `linear-gradient(to right, var(--adw-accent) 0%, var(--adw-accent) ${clampedFill.toFixed(2)}%, var(--adw-surface-alt) ${clampedFill.toFixed(2)}%, var(--adw-surface-alt) 100%)`,
        }}
        {...dataAttributes}
      />
    </div>
  );
};
