import React, { useEffect } from 'react';
import { Heart, X } from 'lucide-react';
import { APP_INFO } from '../config/appInfo';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDonation: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  onOpenDonation,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--adw-border)] bg-[var(--adw-header-bg)]">
          <h2 id="about-modal-title" className="text-base font-bold text-[var(--adw-fg)]">
            Sobre o Drivetrain
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela sobre"
            className="flex items-center justify-center w-9 h-9 rounded-lg hover:bg-[var(--adw-surface-alt)] text-[var(--adw-muted)] hover:text-[var(--adw-fg)] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--adw-accent-soft)] flex items-center justify-center text-[var(--adw-accent)]">
            <svg width="34" height="34" viewBox="0 0 26 26" fill="none" aria-hidden="true">
              <circle cx="13" cy="13" r="9.5" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3.2 2.1" />
              <circle cx="13" cy="13" r="5.5" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="13" cy="13" r="2" fill="currentColor" />
            </svg>
          </div>

          <div className="space-y-1">
            <h3 className="text-xl font-bold tracking-tight text-[var(--adw-fg)]">
              {APP_INFO.name}
            </h3>
            <p className="text-xs font-medium text-[var(--adw-muted)]">
              Bicycle Speed &amp; Cadence
            </p>
            <p className="text-xs text-[var(--adw-muted)] font-mono">
              Versão {APP_INFO.version}
            </p>
          </div>

          <p className="text-sm leading-relaxed text-[var(--adw-fg)]">
            {APP_INFO.description}
          </p>

          <p className="text-xs text-[var(--adw-muted)]">
            Desenvolvido por {APP_INFO.developer}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDonation();
              }}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[var(--adw-accent)] hover:bg-[var(--adw-accent-hover)] text-sm font-medium text-[var(--adw-accent-fg)] transition-colors"
            >
              <Heart className="w-4 h-4" aria-hidden="true" />
              <span>Apoiar o desenvolvimento</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
