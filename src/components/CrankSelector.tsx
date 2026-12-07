import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { CRANK_OPTIONS, formatCrankLabel } from '../data/cranks';

interface CrankSelectorProps {
  valueMm: number;
  onChange: (nextLengthMm: number) => void;
}

export const CrankSelector: React.FC<CrankSelectorProps> = ({ valueMm, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const selectedOptionRef = useRef<HTMLButtonElement | null>(null);

  const selectedLabel = useMemo(() => {
    const found = CRANK_OPTIONS.find((opt) => opt.lengthMm === valueMm);
    return found ? found.label : formatCrankLabel(valueMm);
  }, [valueMm]);

  const toggleOpen = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next && triggerRef.current && typeof window !== 'undefined') {
        const rect = triggerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        setOpenUpward(spaceBelow < 260 && spaceAbove > spaceBelow);
      }
      return next;
    });
  };

  useEffect(() => {
    if (!isOpen) return;

    const scrollTimer = window.setTimeout(() => {
      selectedOptionRef.current?.scrollIntoView({ block: 'nearest' });
    }, 10);

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const currentIndex = CRANK_OPTIONS.findIndex((opt) => opt.lengthMm === valueMm);
        const baseIndex = currentIndex === -1 ? 0 : currentIndex;
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        const nextIndex = Math.min(
          CRANK_OPTIONS.length - 1,
          Math.max(0, baseIndex + delta)
        );
        onChange(CRANK_OPTIONS[nextIndex].lengthMm);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.clearTimeout(scrollTimer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onChange, valueMm]);

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const currentIndex = CRANK_OPTIONS.findIndex((opt) => opt.lengthMm === valueMm);
      const baseIndex = currentIndex === -1 ? 0 : currentIndex;
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = Math.min(
        CRANK_OPTIONS.length - 1,
        Math.max(0, baseIndex + delta)
      );
      onChange(CRANK_OPTIONS[nextIndex].lengthMm);
    }
  };

  return (
    <div ref={containerRef} className="relative flex items-center justify-between gap-3 px-4 py-2">
      <div className="min-w-0">
        <label
          htmlFor="crank-length-select"
          className="block text-sm font-medium text-[var(--adw-fg)]"
        >
          Pedivela
        </label>
        <span className="block text-xs text-[var(--adw-muted)]">
          Comprimento visual (150 a 200 mm)
        </span>
      </div>

      <div className="relative shrink-0">
        <button
          ref={triggerRef}
          id="crank-length-select"
          data-testid="crank-selector-trigger"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-label={`Pedivela: ${selectedLabel}`}
          onClick={toggleOpen}
          onKeyDown={handleTriggerKeyDown}
          className="flex items-center justify-between gap-2 h-10 min-w-[136px] px-3 rounded-lg border border-[var(--adw-border)] bg-[var(--adw-surface-alt)] text-sm font-medium font-mono tabular-nums text-[var(--adw-fg)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <span>{selectedLabel}</span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-[var(--adw-muted)] transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {isOpen && (
          <div
            role="listbox"
            aria-label="Lista de comprimentos do pedivela"
            data-testid="crank-selector-listbox"
            className={`absolute right-0 z-30 w-44 max-h-72 overflow-y-auto rounded-xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] shadow-lg py-1.5 ${
              openUpward ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'
            }`}
          >
            {CRANK_OPTIONS.map((option) => {
              const isSelected = option.lengthMm === valueMm;
              return (
                <button
                  key={option.lengthMm}
                  ref={isSelected ? selectedOptionRef : undefined}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(option.lengthMm);
                    setIsOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex items-center justify-between gap-2 w-full px-3 py-1.5 text-left text-sm font-mono tabular-nums transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--adw-accent-soft)] text-[var(--adw-accent)] font-semibold'
                      : 'text-[var(--adw-fg)] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  <span>{option.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
