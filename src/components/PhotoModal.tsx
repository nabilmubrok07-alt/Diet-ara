import { useEffect } from 'react';
import { Clock, X } from 'lucide-react';

interface PhotoModalProps {
  imageUrl: string | null;
  title: string;
  subtitle?: string;
  uploadedAtLabel?: string;
  onClose: () => void;
}

export function PhotoModal({
  imageUrl,
  title,
  subtitle,
  uploadedAtLabel,
  onClose,
}: PhotoModalProps) {
  useEffect(() => {
    if (!imageUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [imageUrl, onClose]);

  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Foto ${title}`}
    >
      <div
        className="relative max-w-lg w-full bg-[var(--color-surface)] rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-line)]">
          <div className="min-w-0 pr-3">
            <p className="text-sm font-semibold text-[var(--color-ink)] truncate">{title}</p>
            {subtitle && (
              <p className="text-xs text-[var(--color-muted)] truncate tabular-nums">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup foto"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="bg-[var(--color-surface-soft)] flex items-center justify-center">
          <img
            src={imageUrl}
            alt={title}
            referrerPolicy="no-referrer"
            className="w-full max-h-[68vh] object-contain"
          />
        </div>
        {uploadedAtLabel && (
          <div className="px-4 py-2.5 border-t border-[var(--color-line)] flex items-center gap-1.5 text-xs text-[var(--color-muted)] tabular-nums">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Diunggah {uploadedAtLabel}</span>
          </div>
        )}
      </div>
    </div>
  );
}
