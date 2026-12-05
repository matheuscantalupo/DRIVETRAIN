import React from 'react';
import { CRANK_OPTIONS } from '../data/cranks';

interface CrankSelectorProps {
  valueMm: number;
  onChange: (nextLengthMm: number) => void;
}

export const CrankSelector: React.FC<CrankSelectorProps> = ({ valueMm, onChange }) => {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="min-w-0">
        <label htmlFor="crank-length-select" className="block text-sm font-medium text-[var(--adw-fg)]">
          Pedivela
        </label>
        <span className="block text-xs text-[var(--adw-muted)]">
          Comprimento visual (150 a 200 mm)
        </span>
      </div>

      <select
        id="crank-length-select"
        value={valueMm}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-10 min-w-[132px] px-3 rounded-lg border border-[var(--adw-border)] bg-[var(--adw-surface-alt)] text-sm font-medium font-mono tabular-nums text-[var(--adw-fg)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
      >
        {CRANK_OPTIONS.map((option) => (
          <option key={option.lengthMm} value={option.lengthMm}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
};
