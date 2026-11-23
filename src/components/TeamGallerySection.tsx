import { useMemo, useState } from 'react';
import { Camera, Expand, Heart } from 'lucide-react';
import { TEAM_PHOTOS } from '../data/seedData';
import { MatchAlbumId, TeamPhoto } from '../types';
import {
  filterTeamPhotos,
  getPhotoApplauseCount,
  stepGalleryIndex,
} from '../utils/clubLogic';
import { PhotoLightbox } from './PhotoLightbox';
import { ResilientImage } from './ResilientImage';

interface TeamGallerySectionProps {
  id?: string;
  headingAs?: 'h1' | 'h2';
  kicker?: string;
  title?: string;
  subtitle?: string;
  applaudedIds: Record<string, boolean>;
  onToggleApplause: (photoId: string) => void;
}

const ALBUM_FILTERS: Array<{ id: MatchAlbumId; label: string }> = [
  { id: 'all', label: 'Todos (12)' },
  { id: 'pintorrolas', label: 'vs Pintorrolas (6)' },
  { id: 'hop-and-roll', label: 'vs Hop & Roll (6)' },
];

function getGridSpanClass(index: number, total: number): string {
  if (index < 2) {
    return 'sm:col-span-1 lg:col-span-6 aspect-[16/10]';
  }
  if (total <= 6) {
    return 'sm:col-span-1 lg:col-span-3 aspect-[4/3]';
  }
  if (index < 8) {
    return 'sm:col-span-1 lg:col-span-4 aspect-[4/3]';
  }
  return 'sm:col-span-1 lg:col-span-3 aspect-[4/3]';
}

export function TeamGallerySection({
  id = 'galeria',
  headingAs = 'h2',
  kicker = 'Fotografia Oficial de Jogo · Foto_Calhau',
  title = 'Galeria Oficial do Plantel',
  subtitle = 'Registos reais dentro das quatro linhas com as cores ouro e negro do El Pina d’Or FC.',
  applaudedIds,
  onToggleApplause,
}: TeamGallerySectionProps) {
  const [activeAlbum, setActiveAlbum] = useState<MatchAlbumId>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const visiblePhotos = useMemo(
    () => filterTeamPhotos(TEAM_PHOTOS, activeAlbum),
    [activeAlbum],
  );

  const handleAlbumChange = (album: MatchAlbumId) => {
    setActiveAlbum(album);
    setLightboxIndex(null);
  };

  const handleStep = (direction: 'prev' | 'next') => {
    setLightboxIndex((curr) => {
      if (curr === null) return 0;
      return stepGalleryIndex(curr, direction, visiblePhotos.length);
    });
  };

  const HeadingTag = headingAs;

  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#D4AF37] flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{kicker}</span>
          </p>
          <HeadingTag
            id={`${id}-heading`}
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F2EC] text-balance"
          >
            {title}
          </HeadingTag>
          <p className="text-sm text-[#A3A6AE] max-w-2xl">{subtitle}</p>
        </div>

        <div
          role="group"
          aria-label="Filtrar fotografias por jogo"
          className="flex flex-wrap items-center gap-1 p-1 bg-[#14161B] rounded-lg border border-white/10"
        >
          {ALBUM_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => handleAlbumChange(filter.id)}
              aria-pressed={activeAlbum === filter.id}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeAlbum === filter.id
                  ? 'bg-[#D4AF37] text-[#0B0C0E]'
                  : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {/* Media-First Balanced 12-Column Editorial Grid */}
      <div
        data-testid="team-gallery-grid"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4"
      >
        {visiblePhotos.map((photo: TeamPhoto, index: number) => {
          const isApplauded = Boolean(applaudedIds[photo.id]);
          const applauseCount = getPhotoApplauseCount(photo, applaudedIds);
          const spanClass = getGridSpanClass(index, visiblePhotos.length);

          return (
            <article
              key={photo.id}
              data-testid={`gallery-card-${photo.id}`}
              className={`group bg-[#14161B] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between ${
                index < 2
                  ? 'sm:col-span-1 lg:col-span-6'
                  : visiblePhotos.length <= 6
                    ? 'sm:col-span-1 lg:col-span-3'
                    : index < 8
                      ? 'sm:col-span-1 lg:col-span-4'
                      : 'sm:col-span-1 lg:col-span-3'
              }`}
            >
              <button
                type="button"
                onClick={() => setLightboxIndex(index)}
                aria-label={`Ampliar fotografia: ${photo.caption}`}
                className={`relative w-full overflow-hidden bg-[#0B0C0E] text-left focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                  spanClass.includes('aspect-[16/10]')
                    ? 'aspect-[16/10]'
                    : 'aspect-[4/3]'
                }`}
              >
                <ResilientImage
                  src={photo.src}
                  alt={photo.alt}
                  className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                    photo.focusTop ? 'object-top' : 'object-center'
                  }`}
                  fallbackLabel={photo.matchLabel}
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#050507]/90 via-black/30 to-transparent opacity-90 group-hover:opacity-100 transition-opacity"
                />
                <span className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-[#0B0C0E]/75 border border-white/15 text-[#F4F2EC] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Expand className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="absolute bottom-3 left-3.5 right-3.5 text-left">
                  <span className="block text-[11px] text-[#D4AF37] font-medium">
                    {photo.matchLabel} · {photo.dateLabel}
                  </span>
                </span>
              </button>

              <div className="p-4 flex items-start justify-between gap-3">
                <p className="text-xs sm:text-sm text-[#F4F2EC]/90 leading-snug line-clamp-2">
                  {photo.caption}
                </p>
                <button
                  type="button"
                  onClick={() => onToggleApplause(photo.id)}
                  aria-label={`Aplaudir fotografia: ${photo.caption}`}
                  aria-pressed={isApplauded}
                  data-testid={`applaud-btn-${photo.id}`}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums inline-flex items-center gap-1.5 border transition-colors shrink-0 ${
                    isApplauded
                      ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37] font-semibold'
                      : 'bg-[#0B0C0E] text-[#A3A6AE] border-white/10 hover:border-[#D4AF37]/60 hover:text-[#F4F2EC]'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${isApplauded ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{applauseCount}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <PhotoLightbox
        photos={visiblePhotos}
        activeIndex={lightboxIndex}
        applaudedIds={applaudedIds}
        onClose={() => setLightboxIndex(null)}
        onStep={handleStep}
        onToggleApplause={onToggleApplause}
      />
    </section>
  );
}
