import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, X } from 'lucide-react';
import { PIX_DONATION_CONFIG } from '../config/pix';
import { buildStaticPixPayload } from '../utils/pixPayload';

interface DonationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DonationModal: React.FC<DonationModalProps> = ({ isOpen, onClose }) => {
  const [qrSvgDataUri, setQrSvgDataUri] = useState<string>('');
  const [copiedField, setCopiedField] = useState<'key' | 'payload' | null>(null);

  const pixPayload = useMemo(() => buildStaticPixPayload(), []);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    QRCode.toString(pixPayload, {
      type: 'svg',
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 220,
      color: {
        dark: '#111115',
        light: '#ffffff',
      },
    })
      .then((svgMarkup) => {
        if (!cancelled) {
          setQrSvgDataUri(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrSvgDataUri('');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, pixPayload]);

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

  const copyText = async (text: string, field: 'key' | 'payload') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2200);
    } catch {
      // Clipboard fallback for constrained contexts
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopiedField(field);
        window.setTimeout(() => {
          setCopiedField((prev) => (prev === field ? null : prev));
        }, 2200);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="donation-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--adw-border)] bg-[var(--adw-card-bg)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--adw-border)] bg-[var(--adw-header-bg)]">
          <h2 id="donation-modal-title" className="text-base font-bold text-[var(--adw-fg)]">
            {PIX_DONATION_CONFIG.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de apoio"
            className="flex items-center justify-center w-9 h-9 rounded-lg hover:bg-[var(--adw-surface-alt)] text-[var(--adw-muted)] hover:text-[var(--adw-fg)] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="space-y-2 text-sm leading-relaxed text-[var(--adw-fg)]">
            {PIX_DONATION_CONFIG.introParagraphs.map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border border-[var(--adw-border)] bg-[var(--adw-surface-alt)]">
            <div className="shrink-0 p-2 rounded-lg bg-white border border-black/10">
              {qrSvgDataUri ? (
                <img
                  src={qrSvgDataUri}
                  alt="QR Code Pix estático para apoio ao Drivetrain"
                  width={184}
                  height={184}
                  className="block w-[184px] h-[184px]"
                  data-testid="pix-qrcode-image"
                />
              ) : (
                <div className="w-[184px] h-[184px] flex items-center justify-center text-xs text-slate-600">
                  Gerando QR Code...
                </div>
              )}
            </div>

            <div className="w-full min-w-0 space-y-2.5 text-xs">
              <div>
                <div className="text-[var(--adw-muted)]">Recebedor</div>
                <div className="font-semibold text-[var(--adw-fg)] break-words">
                  {PIX_DONATION_CONFIG.receiverFullName}
                </div>
              </div>

              <div>
                <div className="text-[var(--adw-muted)]">Chave Pix</div>
                <div
                  data-testid="pix-key-text"
                  className="font-mono text-[var(--adw-fg)] break-all select-all"
                >
                  {PIX_DONATION_CONFIG.pixKey}
                </div>
              </div>

              <div>
                <div className="text-[var(--adw-muted)]">Cidade</div>
                <div className="font-medium text-[var(--adw-fg)]">
                  {PIX_DONATION_CONFIG.city}
                </div>
              </div>
            </div>
          </div>

          {/* Copy actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => copyText(PIX_DONATION_CONFIG.pixKey, 'key')}
              className="flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-[var(--adw-border)] bg-[var(--adw-surface-alt)] hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold text-[var(--adw-fg)] transition-colors"
            >
              {copiedField === 'key' ? (
                <>
                  <Check className="w-4 h-4 text-[var(--adw-success)]" aria-hidden="true" />
                  <span>CHAVE COPIADA</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>COPIAR CHAVE PIX</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => copyText(pixPayload, 'payload')}
              className="flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[var(--adw-accent)] hover:bg-[var(--adw-accent-hover)] text-xs font-semibold text-[var(--adw-accent-fg)] transition-colors"
            >
              {copiedField === 'payload' ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>COPIA E COLA COPIADO</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>COPIAR PIX COPIA E COLA</span>
                </>
              )}
            </button>
          </div>

          <p className="text-xs text-center text-[var(--adw-muted)] pt-1">
            {PIX_DONATION_CONFIG.thankYouMessage}
          </p>
        </div>
      </div>
    </div>
  );
};
