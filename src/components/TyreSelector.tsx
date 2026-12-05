import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import {
  filterTyres,
  TYRE_CATEGORIES,
  TyreCategory,
  TyreRecord,
} from '../data/tyres';

interface TyreSelectorProps {
  selectedTyre: TyreRecord;
  onSelect: (tyreId: string) => void;
}

export const TyreSelector: React.FC<TyreSelectorProps> = ({ selectedTyre, onSelect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const filteredTyres = useMemo(() => filterTyres(query), [query]);

  const groupedTyres = useMemo(() => {
    const groups: Array<{
      category: TyreCategory;
      subGroups: Array<{ subCategory: string | null; items: TyreRecord[] }>;
    }> = [];

    for (const category of TYRE_CATEGORIES) {
      const inCategory = filteredTyres.filter((t) => t.category === category);
      if (inCategory.length === 0) continue;

      const subMap = new Map<string | null, TyreRecord[]>();
      for (const item of inCategory) {
        const key = item.subCategory ?? null;
        const list = subMap.get(key) ?? [];
        list.push(item);
        subMap.set(key, list);
      }

      groups.push({
        category,
        subGroups: Array.from(subMap.entries()).map(([subCategory, items]) => ({
          subCategory,
          items,
        })),
      });
    }

    return groups;
  }, [filteredTyres]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 20);

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative px-4 py-2.5">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="tyre-selector-trigger"
            className="text-sm font-medium text-[var(--adw-fg)]"
          >
            Pneu
          </label>
          <span className="text-xs text-[var(--adw-muted)] font-mono tabular-nums">
            {selectedTyre.circumferenceMm} mm ·{' '}
            {selectedTyre.kind === 'reference' ? 'Referência' : 'Estimativa'}
          </span>
        </div>

        <button
          id="tyre-selector-trigger"
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex items-center justify-between gap-2 w-full min-h-[42px] px-3 py-2 rounded-lg border border-[var(--adw-border)] bg-[var(--adw-surface-alt)] hover:bg-black/5 dark:hover:bg-white/10 text-left transition-colors"
        >
          <span className="truncate text-sm font-medium text-[var(--adw-fg)]">
            {selectedTyre.displayLabel}
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 text-[var(--adw-muted)] transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        <p className="text-xs text-[var(--adw-muted)] truncate" title={selectedTyre.source}>
          {selectedTyre.category}
          {selectedTyre.subCategory ? ` · ${selectedTyre.subCategory}` : ''} · {selectedTyre.source}
        </p>
      </div>

      {isOpen && (
        <div
          className="absolute left-2 right-2 top-[calc(100%-4px)] z-30 mt-1 rounded-xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] shadow-lg overflow-hidden"
          role="dialog"
          aria-label="Selecionar medida de pneu"
        >
          {/* Search bar */}
          <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--adw-border)] bg-[var(--adw-surface-alt)]">
            <Search className="w-4 h-4 text-[var(--adw-muted)] shrink-0" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar medida, ETRTO ou modalidade..."
              aria-label="Pesquisar pneu"
              className="w-full bg-transparent text-sm text-[var(--adw-fg)] placeholder:text-[var(--adw-muted)] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpar busca de pneu"
                className="p-1 rounded text-[var(--adw-muted)] hover:text-[var(--adw-fg)]"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Categorized tyre list */}
          <div
            className="max-h-72 overflow-y-auto divide-y divide-[var(--adw-border)]"
            role="listbox"
            aria-label="Lista de pneus disponíveis"
          >
            {groupedTyres.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-[var(--adw-muted)]">
                Nenhuma medida encontrada para &ldquo;{query}&rdquo;.
              </div>
            ) : (
              groupedTyres.map((group) => (
                <div key={group.category} className="py-1.5">
                  <div className="px-3 py-1 text-xs font-semibold text-[var(--adw-muted)]">
                    {group.category}
                  </div>
                  {group.subGroups.map((sub) => (
                    <div key={sub.subCategory ?? 'default'}>
                      {sub.subCategory && (
                        <div className="px-4 pt-1.5 pb-0.5 text-xs font-medium text-[var(--adw-muted)]">
                          {sub.subCategory}
                        </div>
                      )}
                      {sub.items.map((item) => {
                        const isSelected = item.id === selectedTyre.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              onSelect(item.id);
                              setIsOpen(false);
                              setQuery('');
                            }}
                            className={`flex items-center justify-between gap-2 w-full px-4 py-2 text-left text-sm transition-colors ${
                              isSelected
                                ? 'bg-[var(--adw-accent-soft)] text-[var(--adw-accent)] font-medium'
                                : 'text-[var(--adw-fg)] hover:bg-black/5 dark:hover:bg-white/5'
                            }`}
                          >
                            <span className="truncate">{item.displayLabel}</span>
                            <span className="shrink-0 text-xs font-mono tabular-nums text-[var(--adw-muted)]">
                              {item.circumferenceMm} mm ·{' '}
                              {item.kind === 'reference' ? 'Ref.' : 'Est.'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
