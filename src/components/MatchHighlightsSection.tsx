import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Play,
} from 'lucide-react';
import { HighlightAction, MatchHighlightFeed, MatchItem } from '../types';
import {
  filterHighlightClips,
  formatScoreLine,
  getHighlightActionLabel,
  stepGalleryIndex,
} from '../utils/clubLogic';
import { TeamBadge } from './TeamBadge';

interface MatchHighlightsSectionProps {
  matches: MatchItem[];
  highlightsByMatch: Record<string, MatchHighlightFeed>;
  selectedMatchId: string;
  onSelectMatchId: (matchId: string) => void;
}

const FILTER_OPTIONS: Array<{ id: 'all' | HighlightAction; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'Goal', label: 'Golos' },
  { id: 'Chance', label: 'Ocasiões' },
  { id: 'Special', label: 'Momentos' },
];

export function MatchHighlightsSection({
  matches,
  highlightsByMatch,
  selectedMatchId,
  onSelectMatchId,
}: MatchHighlightsSectionProps) {
  const recordedMatches = useMemo(
    () =>
      matches.filter((m) => {
        const feed = highlightsByMatch[m.id];
        return Boolean(feed && (feed.clips.length > 0 || feed.sportVideoUrl));
      }),
    [highlightsByMatch, matches],
  );

  const activeMatch =
    recordedMatches.find((m) => m.id === selectedMatchId) ||
    recordedMatches[0] ||
    null;

  const activeFeed = activeMatch ? highlightsByMatch[activeMatch.id] : null;

  const [actionFilter, setActionFilter] = useState<'all' | HighlightAction>('all');
  const [selectedClipId, setSelectedClipId] = useState<string>('');
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const filteredClips = useMemo(() => {
    if (!activeFeed) return [];
    return filterHighlightClips(activeFeed.clips, actionFilter);
  }, [activeFeed, actionFilter]);

  useEffect(() => {
    setActionFilter('all');
    setSelectedClipId('');
  }, [selectedMatchId]);

  useEffect(() => {
    if (!activeFeed) return;
    const initialClip =
      filteredClips.find((c) => c.action === 'Goal') || filteredClips[0];
    if (initialClip && !filteredClips.some((c) => c.id === selectedClipId)) {
      setSelectedClipId(initialClip.id);
    }
  }, [activeFeed, filteredClips, selectedClipId]);

  const activeClipIndex = useMemo(() => {
    const idx = filteredClips.findIndex((c) => c.id === selectedClipId);
    return idx >= 0 ? idx : 0;
  }, [filteredClips, selectedClipId]);

  const activeClip = filteredClips[activeClipIndex] || null;

  const handleSelectMatch = (matchId: string) => {
    setActionFilter('all');
    setSelectedClipId('');
    onSelectMatchId(matchId);
  };

  const handleStepClip = (dir: 'prev' | 'next', autoplay = false) => {
    if (filteredClips.length === 0) return;
    const nextIdx = stepGalleryIndex(activeClipIndex, dir, filteredClips.length);
    const nextClip = filteredClips[nextIdx];
    if (nextClip) {
      setSelectedClipId(nextClip.id);
      if (autoplay) {
        window.setTimeout(() => {
          videoRef.current?.play().catch(() => {});
        }, 80);
      }
    }
  };

  const handlePickClip = (clipId: string) => {
    setSelectedClipId(clipId);
    window.setTimeout(() => {
      videoRef.current?.play().catch(() => {});
    }, 80);
  };

  if (!activeMatch || !activeFeed) return null;

  const scoreLine = formatScoreLine(activeMatch);
  const goalsTotal = activeFeed.clips.filter((c) => c.action === 'Goal').length;

  return (
    <section
      id="match-highlights"
      data-testid="match-highlights-section"
      aria-labelledby="highlights-heading"
      className="scroll-mt-24 pt-6 border-t border-white/10 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-[#D4AF37]">
            Melhores Momentos · SPORT.VIDEO
          </p>
          <h2
            id="highlights-heading"
            className="font-display text-2xl sm:text-3xl font-bold text-[#F4F2EC]"
          >
            Golos e Lances dos Jogos
          </h2>
        </div>

        {activeFeed.sportVideoUrl && (
          <a
            href={activeFeed.sportVideoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-[#D4AF37] hover:text-[#E5C158] inline-flex items-center gap-1.5 underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            <span>Abrir jogo no SPORT.VIDEO</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      {/* Match Switcher Strip */}
      <div
        role="tablist"
        aria-label="Selecionar jogo com vídeo"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {recordedMatches.map((m) => {
          const feed = highlightsByMatch[m.id];
          const line = formatScoreLine(m);
          const isSelected = m.id === activeMatch.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectMatch(m.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                isSelected
                  ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37]'
                  : 'bg-[#14161B] text-[#F4F2EC] border-white/10 hover:border-[#D4AF37]/50'
              }`}
            >
              <TeamBadge teamName={m.opponent} size="xs" />
              <span>{m.opponent}</span>
              <span
                className={`font-mono tabular-nums px-1.5 py-0.5 rounded ${
                  isSelected
                    ? 'bg-[#0B0C0E]/15 text-[#0B0C0E]'
                    : 'bg-[#0B0C0E] text-[#D4AF37]'
                }`}
              >
                {line.scoreLabel}
              </span>
              <span className={isSelected ? 'text-[#0B0C0E]/75' : 'text-[#A3A6AE]'}>
                ({feed?.clips.length ?? 0})
              </span>
            </button>
          );
        })}
      </div>

      {/* Video Player + Clip Timeline */}
      <div className="bg-[#14161B] border border-white/10 rounded-2xl p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Video Player */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <TeamBadge teamName={scoreLine.homeTeam} size="xs" />
              <span className="font-display text-lg font-bold text-[#F4F2EC] truncate">
                {scoreLine.homeTeam}
              </span>
              <span className="font-mono text-base font-bold text-[#D4AF37] tabular-nums px-2 py-0.5 rounded bg-[#0B0C0E] border border-white/10">
                {scoreLine.scoreLabel}
              </span>
              <TeamBadge teamName={scoreLine.awayTeam} size="xs" />
              <span className="font-display text-lg font-bold text-[#F4F2EC] truncate">
                {scoreLine.awayTeam}
              </span>
            </div>
            <span className="text-xs text-[#A3A6AE] font-mono tabular-nums">
              {activeFeed.clips.length} lances · {goalsTotal} golos
            </span>
          </div>

          <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#0B0C0E] border border-white/10">
            {activeClip ? (
              <video
                ref={videoRef}
                key={activeClip.id}
                data-testid="highlight-video-player"
                src={activeClip.playbackUrl}
                poster={activeClip.thumbnailUrl || activeFeed.posterUrl || undefined}
                controls
                playsInline
                preload="metadata"
                onEnded={() => {
                  if (autoAdvance && filteredClips.length > 1) {
                    handleStepClip('next', true);
                  }
                }}
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-center px-6 text-[#A3A6AE] gap-3">
                <Film className="w-8 h-8 text-[#D4AF37]" aria-hidden="true" />
                {activeFeed.clips.length === 0 && activeFeed.sportVideoUrl ? (
                  <>
                    <p className="text-sm text-[#F4F2EC]">
                      Resumo oficial disponível no SPORT.VIDEO para este encontro.
                    </p>
                    <a
                      href={activeFeed.sportVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <span>Ver no SPORT.VIDEO</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </>
                ) : (
                  <p className="text-sm">Sem lances neste filtro.</p>
                )}
              </div>
            )}
          </div>

          {activeClip && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] font-mono font-bold tabular-nums">
                  {activeClip.minute}&apos;
                </span>
                <span className="font-semibold text-[#F4F2EC]">
                  {getHighlightActionLabel(activeClip.action)}
                </span>
                <span className="text-[#A3A6AE]">·</span>
                <span className="text-[#A3A6AE]">{activeClip.teamLabel}</span>
                <span className="font-mono text-[#D4AF37] tabular-nums">
                  ({activeClip.scoreLabel})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-[#A3A6AE] cursor-pointer select-none mr-2">
                  <input
                    type="checkbox"
                    checked={autoAdvance}
                    onChange={(e) => setAutoAdvance(e.target.checked)}
                    className="accent-[#D4AF37] rounded"
                  />
                  <span>Auto-seguinte</span>
                </label>

                <button
                  type="button"
                  onClick={() => handleStepClip('prev', true)}
                  aria-label="Lance anterior"
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg bg-[#0B0C0E] border border-white/10 hover:border-[#D4AF37] text-[#F4F2EC] inline-flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepClip('next', true)}
                  aria-label="Próximo lance"
                  className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg bg-[#0B0C0E] border border-white/10 hover:border-[#D4AF37] text-[#F4F2EC] inline-flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Filter Pills + Scrollable Highlights List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_OPTIONS.map((opt) => {
              const count =
                opt.id === 'all'
                  ? activeFeed.clips.length
                  : activeFeed.clips.filter((c) => c.action === opt.id).length;
              const active = actionFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setActionFilter(opt.id);
                    const nextList = filterHighlightClips(activeFeed.clips, opt.id);
                    if (nextList[0]) {
                      setSelectedClipId(nextList[0].id);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#D4AF37] text-[#0B0C0E]'
                      : 'bg-[#0B0C0E] text-[#A3A6AE] border border-white/10 hover:text-[#F4F2EC]'
                  }`}
                >
                  {opt.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="space-y-2 max-h-[370px] overflow-y-auto pr-1">
            {filteredClips.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#0B0C0E]/60 border border-white/8 text-xs text-[#A3A6AE]">
                Ainda não existem lances individuais registados para este jogo.
              </div>
            ) : (
              filteredClips.map((clip) => {
                const isSelected = clip.id === activeClip?.id;
                const isGoal = clip.action === 'Goal';
                const thumb = clip.thumbnailUrl || activeFeed.posterUrl;
                return (
                  <button
                    key={clip.id}
                    type="button"
                    onClick={() => handlePickClip(clip.id)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center gap-3 ${
                      isSelected
                        ? 'bg-[#0B0C0E] border-[#D4AF37]'
                        : 'bg-[#0B0C0E]/60 border-white/8 hover:border-white/25'
                    }`}
                  >
                    <div className="relative w-20 h-12 rounded-lg overflow-hidden bg-black shrink-0 border border-white/10 flex items-center justify-center">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={`${getHighlightActionLabel(clip.action)} aos ${clip.minute} minutos`}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Film className="w-4 h-4 text-[#D4AF37]/70" aria-hidden="true" />
                      )}
                      <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                        <Play className="w-3.5 h-3.5 text-white fill-white" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#D4AF37] tabular-nums">
                          {clip.minute}&apos;
                        </span>
                        <span
                          className={`font-semibold ${
                            isGoal ? 'text-[#D4AF37]' : 'text-[#F4F2EC]'
                          }`}
                        >
                          {getHighlightActionLabel(clip.action)}
                        </span>
                        <span className="font-mono text-[11px] text-[#A3A6AE] tabular-nums">
                          {clip.scoreLabel}
                        </span>
                      </div>
                      <p className="text-xs text-[#A3A6AE] truncate">
                        {clip.teamLabel}
                      </p>
                    </div>

                    <span className="font-mono text-[11px] text-[#A3A6AE] tabular-nums shrink-0">
                      {Math.floor(clip.durationSec / 60)}:{String(clip.durationSec % 60).padStart(2, '0')}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
