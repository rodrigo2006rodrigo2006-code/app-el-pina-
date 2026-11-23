import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Heart, X } from 'lucide-react';
import { TeamPhoto } from '../types';
import { getPhotoApplauseCount } from '../utils/clubLogic';
import { ResilientImage } from './ResilientImage';

interface PhotoLightboxProps {
  photos: TeamPhoto[];
  activeIndex: number | null;
  applaudedIds: Record<string, boolean>;
  onClose: () => void;
  onStep: (direction: 'prev' | 'next') => void;
  onToggleApplause: (photoId: string) => void;
}

export function PhotoLightbox({
  photos,
  activeIndex,
  applaudedIds,
  onClose,
  onStep,
  onToggleApplause,
}: PhotoLightboxProps) {
  const isOpen = activeIndex !== null && photos[activeIndex] !== undefined;
  const activePhoto = isOpen ? photos[activeIndex] : null;

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onStep('prev');
      if (e.key === 'ArrowRight') onStep('next');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onStep]);

  if (!isOpen || !activePhoto || activeIndex === null) {
    return null;
  }

  const isApplauded = Boolean(applaudedIds[activePhoto.id]);
  const applauseCount = getPhotoApplauseCount(activePhoto, applaudedIds);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Fotografia de jogo: ${activePhoto.caption}`}
      className="fixed inset-0 z-50 bg-[#050507]/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6"
    >
      {/* Top Bar */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#A3A6AE] min-w-0">
          <span className="font-mono text-[#D4AF37] tabular-nums shrink-0">
            {activeIndex + 1} / {photos.length}
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-[#F4F2EC] font-medium truncate">
            {activePhoto.matchLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{activePhoto.dateLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">Foto: {activePhoto.photographer}</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar fotografia"
          className="min-h-[44px] min-w-[44px] px-3.5 rounded-xl bg-[#14161B] text-[#F4F2EC] border border-white/15 hover:border-[#D4AF37] inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Fechar</span>
        </button>
      </div>

      {/* Main Photo Stage */}
      <div className="max-w-6xl w-full mx-auto my-4 flex-1 min-h-0 flex items-center justify-center gap-3 sm:gap-5">
        <button
          type="button"
          onClick={() => onStep('prev')}
          aria-label="Fotografia anterior"
          className="min-h-[48px] min-w-[48px] rounded-full bg-[#14161B] text-[#F4F2EC] border border-white/15 hover:border-[#D4AF37] flex items-center justify-center transition-colors shrink-0"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="relative max-h-[70vh] w-fit max-w-full flex items-center justify-center overflow-hidden rounded-2xl bg-[#0B0C0E] border border-white/10">
          <ResilientImage
            src={activePhoto.src}
            alt={activePhoto.alt}
            className="max-h-[70vh] w-auto max-w-full object-contain"
            fallbackLabel={activePhoto.matchLabel}
          />
        </div>

        <button
          type="button"
          onClick={() => onStep('next')}
          aria-label="Fotografia seguinte"
          className="min-h-[48px] min-w-[48px] rounded-full bg-[#14161B] text-[#F4F2EC] border border-white/15 hover:border-[#D4AF37] flex items-center justify-center transition-colors shrink-0"
        >
          <ChevronRight className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Caption & Applause Footer */}
      <div className="max-w-6xl w-full mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/10 pt-4">
        <p className="text-sm sm:text-base text-[#F4F2EC] leading-relaxed">
          {activePhoto.caption}
        </p>

        <button
          type="button"
          onClick={() => onToggleApplause(activePhoto.id)}
          aria-pressed={isApplauded}
          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            isApplauded
              ? 'bg-[#D4AF37] text-[#0B0C0E]'
              : 'bg-[#14161B] text-[#F4F2EC] border border-white/15 hover:border-[#D4AF37]'
          }`}
        >
          <Heart
            className={`w-4 h-4 ${isApplauded ? 'fill-current' : ''}`}
            aria-hidden="true"
          />
          <span>{isApplauded ? 'Aplaudida' : 'Aplaudir'}</span>
          <span className="font-mono tabular-nums">({applauseCount})</span>
        </button>
      </div>
    </div>
  );
}
