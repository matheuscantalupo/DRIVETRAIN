import React, { useEffect, useRef, useState } from 'react';
import { Heart, Info, Menu, Monitor, Moon, Sun } from 'lucide-react';
import { APP_INFO } from '../config/appInfo';
import { ThemePreference } from '../storage/settingsStorage';

interface HeaderBarProps {
  theme: ThemePreference;
  onThemeChange: (nextTheme: ThemePreference) => void;
  onOpenDonation: () => void;
  onOpenAbout: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  theme,
  onThemeChange,
  onOpenDonation,
  onOpenAbout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const themeOptions: Array<{ value: ThemePreference; label: string; icon: React.ReactNode }> = [
    { value: 'system', label: 'Sistema', icon: <Monitor className="w-3.5 h-3.5" aria-hidden="true" /> },
    { value: 'light', label: 'Claro', icon: <Sun className="w-3.5 h-3.5" aria-hidden="true" /> },
    { value: 'dark', label: 'Escuro', icon: <Moon className="w-3.5 h-3.5" aria-hidden="true" /> },
  ];

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-[var(--adw-border)] bg-[var(--adw-header-bg)]">
      {/* Brand identity */}
      <div className="flex items-center gap-2.5 min-w-0">
        <svg
          width="26"
          height="26"
          viewBox="0 0 26 26"
          fill="none"
          aria-hidden="true"
          className="shrink-0 text-[var(--adw-accent)]"
        >
          <circle cx="13" cy="13" r="9.5" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3.2 2.1" />
          <circle cx="13" cy="13" r="5.5" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="13" cy="13" r="2" fill="currentColor" />
        </svg>
        <div className="flex items-baseline gap-2 min-w-0">
          <h1 className="text-base font-bold tracking-tight text-[var(--adw-fg)] whitespace-nowrap">
            {APP_INFO.name}
          </h1>
          <span className="hidden sm:inline text-xs text-[var(--adw-muted)] whitespace-nowrap truncate">
            {APP_INFO.subtitle}
          </span>
        </div>
      </div>

      {/* App Menu */}
      <div ref={menuContainerRef} className="relative shrink-0">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="Menu do aplicativo"
          className="flex items-center justify-center w-10 h-10 rounded-lg border border-transparent hover:border-[var(--adw-border)] hover:bg-[var(--adw-surface-alt)] text-[var(--adw-fg)] transition-colors"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Opções do aplicativo"
            className="absolute right-0 mt-2 w-64 rounded-xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] shadow-lg p-2 z-40"
          >
            {/* Theme Switcher inside Adwaita Popover Menu */}
            <div className="px-2 py-1.5">
              <div className="text-xs font-medium text-[var(--adw-muted)] mb-1.5">
                Aparência
              </div>
              <div
                role="group"
                aria-label="Selecionar tema"
                className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--adw-surface-alt)]"
              >
                {themeOptions.map((opt) => {
                  const active = theme === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onThemeChange(opt.value)}
                      className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--adw-card-bg)] text-[var(--adw-fg)] shadow-xs border border-[var(--adw-border)]'
                          : 'text-[var(--adw-muted)] hover:text-[var(--adw-fg)]'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="my-1.5 border-t border-[var(--adw-border)]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenDonation();
              }}
              className="flex items-center gap-2.5 w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium text-[var(--adw-fg)] hover:bg-[var(--adw-surface-alt)] text-left transition-colors"
            >
              <Heart className="w-4 h-4 text-[var(--adw-accent)] shrink-0" aria-hidden="true" />
              <span>Apoiar o desenvolvimento</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onOpenAbout();
              }}
              className="flex items-center gap-2.5 w-full min-h-[40px] px-3 py-2 rounded-lg text-sm font-medium text-[var(--adw-fg)] hover:bg-[var(--adw-surface-alt)] text-left transition-colors"
            >
              <Info className="w-4 h-4 text-[var(--adw-muted)] shrink-0" aria-hidden="true" />
              <span>Sobre o Drivetrain</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
