import React from 'react';
import { clampTeeth } from '../calculations/drivetrainMath';
import { AdwaitaSlider } from './AdwaitaSlider';

interface ToothSliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  testIdPrefix: string;
  onChange: (nextValue: number) => void;
}

export const ToothSlider: React.FC<ToothSliderProps> = ({
  id,
  label,
  value,
  min,
  max,
  unit = 'dentes',
  testIdPrefix,
  onChange,
}) => {
  const span = max - min;
  const fillPercent = span > 0 ? ((value - min) / span) * 100 : 0;

  return (
    <div className="px-4 py-1.5">
      <div className="flex items-baseline justify-between gap-2 mb-0.5">
        <label
          htmlFor={id}
          className="text-sm font-medium text-[var(--adw-fg)]"
        >
          {label}
        </label>

        <div className="flex items-baseline gap-1.5">
          <span
            data-testid={`${testIdPrefix}-selected-value`}
            className="text-lg font-bold font-mono tabular-nums text-[var(--adw-fg)]"
          >
            {value}
          </span>
          <span className="text-xs font-medium font-mono text-[var(--adw-muted)]">
            {unit}
          </span>
        </div>
      </div>

      <AdwaitaSlider
        id={id}
        min={min}
        max={max}
        step={1}
        value={value}
        fillPercent={fillPercent}
        ariaLabel={`${label} (${unit})`}
        ariaValueText={`${value} ${unit}`}
        onChange={(next) => onChange(clampTeeth(next, min, max))}
      />

      <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--adw-muted)]">
        <span data-testid={`${testIdPrefix}-scale-min`}>
          {min} {unit}
        </span>
        <span data-testid={`${testIdPrefix}-scale-max`}>
          {max} {unit}
        </span>
      </div>
    </div>
  );
};
