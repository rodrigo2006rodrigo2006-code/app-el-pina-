import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  Camera,
  Clock,
  ExternalLink,
  Film,
  MapPin,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Trophy,
  Users,
  Check,
} from 'lucide-react';
import {
  CHANT_TRACKS,
  COACH_INFO,
  HUDDLE_PHOTO_URL,
  MERCH_ITEMS,
  SOCCA_S2_STANDINGS,
  TEAM_PHOTOS,
} from '../data/seedData';
import {
  FanTab,
  Locality,
  MatchHighlightFeed,
  MatchItem,
  MerchItem,
  MerchReservation,
  MerchSize,
  PickupLocality,
  Player,
} from '../types';
import {
  calculateCountdownParts,
  calculateMvpStandings,
  formatLocalDateTimePt,
  formatMatchDatePt,
  formatScoreLine,
  getDirectionsUrl,
  getMatchStatusLabel,
  getNextScheduledMatch,
  stepGalleryIndex,
  validateMerchReservation,
} from '../utils/clubLogic';
import { StadiumChantSynth } from '../utils/chantSynth';
import { MatchHighlightsSection } from './MatchHighlightsSection';
import { PhotoLightbox } from './PhotoLightbox';
import { PWAInstallButton } from './PWAInstallButton';
import { ResilientImage } from './ResilientImage';
import { SquadRosterSection } from './SquadRosterSection';
import { TeamBadge } from './TeamBadge';
import { TeamGallerySection } from './TeamGallerySection';

interface FanAppViewProps {
  activeTab: FanTab;
  isAdmin: boolean;
  onTabChange: (tab: FanTab) => void;
  matches: MatchItem[];
  players: Player[];
  highlightsByMatch: Record<string, MatchHighlightFeed>;
  userVotes: Record<string, string>;
  baseMvpTallies: Record<string, Record<string, number>>;
  reservations: MerchReservation[];
  applaudedPhotos: Record<string, boolean>;
  onCastMvpVote: (matchId: string, playerId: string) => Promise<void>;
  onCreateReservation: (payload: {
    itemId: string;
    itemName: string;
    size: MerchSize;
    quantity: number;
    totalEur: number;
    fanName: string;
    fanContact: string;
    pickupLocality: PickupLocality;
  }) => Promise<MerchReservation>;
  onTogglePhotoApplause: (photoId: string) => void;
  onOpenBackoffice: (tab?: 'matches' | 'squad') => void;
}

const LOCALITY_FILTERS: Array<'Todos' | Locality> = [
  'Todos',
  'Ermesinde',
  'Porto',
  'Trofa',
];

const POSITION_FILTERS = [
  'Todos',
  'Guarda-Redes',
  'Defesa',
  'Ala',
  'Médio',
  'Avançado',
] as const;

export function FanAppView({
  activeTab,
  isAdmin,
  onTabChange,
  matches,
  players,
  highlightsByMatch,
  userVotes,
  baseMvpTallies,
  reservations,
  applaudedPhotos,
  onCastMvpVote,
  onCreateReservation,
  onTogglePhotoApplause,
  onOpenBackoffice,
}: FanAppViewProps) {
  // Match Center state
  const [localityFilter, setLocalityFilter] = useState<'Todos' | Locality>('Todos');
  const [previewLightboxIndex, setPreviewLightboxIndex] = useState<number | null>(null);
  const [selectedHighlightMatchId, setSelectedHighlightMatchId] = useState<string>('sq-j9');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const previewPhotos = useMemo(() => TEAM_PHOTOS.slice(0, 4), []);

  const handleOpenMatchHighlights = (matchId: string) => {
    setSelectedHighlightMatchId(matchId);
    window.setTimeout(() => {
      document.getElementById('match-highlights')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  // MVP Voting state
  const votableMatches = useMemo(
    () => matches.filter((m) => m.mvpVotingOpen || m.status !== 'scheduled'),
    [matches],
  );
  const [selectedMvpMatchId, setSelectedMvpMatchId] = useState<string>(
    votableMatches[0]?.id || matches[0]?.id || 'sq-final',
  );
  const [positionFilter, setPositionFilter] = useState<(typeof POSITION_FILTERS)[number]>('Todos');
  const [voteFeedback, setVoteFeedback] = useState<string | null>(null);

  // Zona de Cânticos state
  const synthRef = useRef<StadiumChantSynth | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [audioDuration, setAudioDuration] = useState<number | null>(null);

  // Loja do Clube state
  const [selectedItem, setSelectedItem] = useState<MerchItem>(MERCH_ITEMS[0]);
  const [selectedSize, setSelectedSize] = useState<MerchSize>(MERCH_ITEMS[0].sizes[1] || 'Único');
  const [quantity, setQuantity] = useState(1);
  const [pickupLocality, setPickupLocality] = useState<PickupLocality>('Palmilheira');
  const [fanName, setFanName] = useState('');
  const [fanContact, setFanContact] = useState('');
  const [shopError, setShopError] = useState<string | null>(null);
  const [shopSuccess, setShopSuccess] = useState<string | null>(null);

  const selectedTrack = CHANT_TRACKS[0];
  const effectiveDuration = selectedTrack.audioUrl && audioDuration ? audioDuration : selectedTrack.durationSec;

  useEffect(() => {
    synthRef.current = new StadiumChantSynth();
    return () => {
      synthRef.current?.stop();
      audioRef.current?.pause();
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'chants') {
      synthRef.current?.stop();
      audioRef.current?.pause();
      setIsPlaying(false);
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'matches') return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeTab]);

  useEffect(() => {
    if (!votableMatches.some((m) => m.id === selectedMvpMatchId) && votableMatches[0]) {
      setSelectedMvpMatchId(votableMatches[0].id);
    }
  }, [selectedMvpMatchId, votableMatches]);

  const nextScheduledMatch = useMemo(
    () => getNextScheduledMatch(matches, nowMs),
    [matches, nowMs],
  );

  const countdown = useMemo(
    () => (nextScheduledMatch ? calculateCountdownParts(nextScheduledMatch.dateIso, nowMs) : null),
    [nextScheduledMatch, nowMs],
  );

  const nextMatchLocal = useMemo(
    () => (nextScheduledMatch ? formatLocalDateTimePt(nextScheduledMatch.dateIso) : null),
    [nextScheduledMatch],
  );

  const featuredMatch = useMemo(() => {
    return (
      matches.find((m) => m.status === 'live') ||
      matches.find((m) => m.status === 'finished') ||
      matches[0]
    );
  }, [matches]);

  const filteredMatches = useMemo(() => {
    if (localityFilter === 'Todos') return matches;
    return matches.filter((m) => m.locality === localityFilter);
  }, [localityFilter, matches]);

  const mvpStandings = useMemo(() => {
    const baseTallies = baseMvpTallies[selectedMvpMatchId] || {
      'alexandre-ferreira': 18,
      'duarte-sousa': 14,
      'afonso-souto': 11,
      'rodrigo-novais': 9,
      'nuno-pinheiro': 7,
    };
    return calculateMvpStandings(
      players,
      baseTallies,
      userVotes[selectedMvpMatchId],
    );
  }, [baseMvpTallies, players, selectedMvpMatchId, userVotes]);

  const filteredMvpStandings = useMemo(() => {
    if (positionFilter === 'Todos') return mvpStandings;
    return mvpStandings.filter((entry) => entry.player.position === positionFilter);
  }, [mvpStandings, positionFilter]);

  const activeMvpMatch = useMemo(
    () => matches.find((m) => m.id === selectedMvpMatchId) || matches[0],
    [matches, selectedMvpMatchId],
  );

  const totalVotesCount = useMemo(
    () => mvpStandings.reduce((sum, s) => sum + s.votes, 0),
    [mvpStandings],
  );

  const handleTogglePlay = async () => {
    if (selectedTrack.audioUrl && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
        return;
      }
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
      return;
    }

    if (!synthRef.current) return;
    if (isPlaying) {
      synthRef.current.stop();
      setIsPlaying(false);
      return;
    }
    setIsPlaying(true);
    synthRef.current.start(
      selectedTrack.melodyNotes,
      selectedTrack.bpm,
      selectedTrack.durationSec,
      currentSec,
      (sec) => setCurrentSec(sec),
      () => {
        setIsPlaying(false);
        setCurrentSec(0);
      },
    );
  };

  const handleSeek = (sec: number) => {
    const clamped = Math.max(0, Math.min(sec, effectiveDuration));
    setCurrentSec(clamped);
    if (selectedTrack.audioUrl && audioRef.current) {
      audioRef.current.currentTime = clamped;
    }
  };

  const handleRestartTrack = async () => {
    setCurrentSec(0);
    if (selectedTrack.audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      if (isPlaying) {
        try {
          await audioRef.current.play();
        } catch {
          setIsPlaying(false);
        }
      }
      return;
    }

    synthRef.current?.stop();
    if (isPlaying && synthRef.current) {
      synthRef.current.start(
        selectedTrack.melodyNotes,
        selectedTrack.bpm,
        selectedTrack.durationSec,
        0,
        (sec) => setCurrentSec(sec),
        () => {
          setIsPlaying(false);
          setCurrentSec(0);
        },
      );
    }
  };

  const handleVote = async (playerId: string, playerName: string) => {
    if (!activeMvpMatch?.mvpVotingOpen) return;
    await onCastMvpVote(activeMvpMatch.id, playerId);
    setVoteFeedback(`Voto registado em ${playerName} para ${activeMvpMatch.opponent}.`);
  };

  const handleSelectMerchItem = (item: MerchItem) => {
    setSelectedItem(item);
    setSelectedSize(item.sizes.includes('M') ? 'M' : item.sizes[0]);
    setShopError(null);
    setShopSuccess(null);
  };

  const handleReserveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setShopError(null);
    setShopSuccess(null);

    const check = validateMerchReservation({
      item: selectedItem,
      size: selectedSize,
      quantity,
      fanName,
      fanContact,
      pickupLocality,
    });

    if (!check.valid || !check.data) {
      setShopError(check.error || 'Verifica os dados da reserva.');
      return;
    }

    await onCreateReservation(check.data);
    setShopSuccess(
      `Reserva confirmada: ${check.data.quantity}x ${check.data.itemName} (${check.data.size}) · Levantamento em ${check.data.pickupLocality}.`,
    );
    setFanName('');
    setFanContact('');
    setQuantity(1);
  };

  const formatTimer = (sec: number) => {
    const whole = Math.floor(sec);
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const activeLyricIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < selectedTrack.lyrics.length; i += 1) {
      if (currentSec >= selectedTrack.lyrics[i].timeSec) {
        idx = i;
      }
    }
    return idx;
  }, [currentSec, selectedTrack.lyrics]);

  return (
    <div className="pb-20 md:pb-12">
      {/* Desktop App Sub-Navigation */}
      <div className="hidden md:block border-b border-white/10 bg-[#111318]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Secções da App de Adeptos"
            className="hidden md:flex items-center gap-1 p-1 bg-[#0B0C0E] rounded-lg border border-white/10"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'matches'}
              onClick={() => onTabChange('matches')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'matches'
                  ? 'bg-[#D4AF37] text-[#0B0C0E]'
                  : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Match Center
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'squad'}
              onClick={() => onTabChange('squad')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'squad'
                  ? 'bg-[#D4AF37] text-[#0B0C0E]'
                  : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              Plantel
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'mvp'}
              onClick={() => onTabChange('mvp')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'mvp'
                  ? 'bg-[#D4AF37] text-[#0B0C0E]'
                  : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              Homem do Jogo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'chants'}
              onClick={() => onTabChange('chants')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'chants'
                  ? 'bg-[#D4AF37] text-[#0B0C0E]'
                  : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
              }`}
            >
              <Music className="w-3.5 h-3.5" aria-hidden="true" />
              Zona de Cânticos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'shop'}
              onClick={() => onTabChange('shop')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'shop'
                  ? 'bg-[#D4AF37] text-[#0B0C0E]'
                  : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              Loja do Clube
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'gallery'}
              onClick={() => onTabChange('gallery')}
              className={`px-4 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'gallery'
                  ? 'bg-[#D4AF37] text-[#0B0C0E]'
                  : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
              }`}
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              Galeria
            </button>
          </div>

          <div className="flex items-center gap-4 text-xs text-[#A3A6AE]">
            <span>Comunidade Palmilheira · Ermesinde · Águas Santas</span>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onOpenBackoffice(activeTab === 'squad' ? 'squad' : 'matches')}
                className="hidden sm:inline-flex items-center gap-1.5 text-[#D4AF37] hover:text-[#E5C158] font-medium whitespace-nowrap shrink-0"
              >
                Atualizar no Backoffice
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
        {/* TAB 1: MATCH CENTER */}
        {activeTab === 'matches' && (
          <section aria-labelledby="match-center-heading" className="space-y-8">
            <PWAInstallButton variant="banner" />
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#D4AF37]">
                  Centro de Jogo Oficial
                </p>
                <h1
                  id="match-center-heading"
                  className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F2EC] text-balance"
                >
                  Calendário, Campos e Resultados
                </h1>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#14161B] rounded-lg border border-white/10 overflow-x-auto">
                {LOCALITY_FILTERS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocalityFilter(loc)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      localityFilter === loc
                        ? 'bg-[#D4AF37] text-[#0B0C0E]'
                        : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            {/* Next Match Countdown */}
            {nextScheduledMatch && countdown && nextMatchLocal && (
              <div
                data-testid="next-match-countdown"
                className="bg-[#14161B] border border-[#D4AF37]/40 rounded-2xl p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
              >
                <div className="lg:col-span-6 space-y-3">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-[#D4AF37] font-semibold">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Contagem Decrescente · Próximo Jogo</span>
                    </span>
                    <span className="hidden sm:inline text-[#A3A6AE]" aria-hidden="true">·</span>
                    <span className="text-[#A3A6AE] font-normal">{nextScheduledMatch.competition}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <span className="inline-flex items-center gap-2.5">
                      <TeamBadge teamName={formatScoreLine(nextScheduledMatch).homeTeam} size="md" />
                      <span className="font-display text-2xl sm:text-3xl font-bold text-[#F4F2EC]">
                        {formatScoreLine(nextScheduledMatch).homeTeam}
                      </span>
                    </span>
                    <span className="font-display text-xl sm:text-2xl font-bold text-[#D4AF37]">vs</span>
                    <span className="inline-flex items-center gap-2.5">
                      <TeamBadge teamName={formatScoreLine(nextScheduledMatch).awayTeam} size="md" />
                      <span className="font-display text-2xl sm:text-3xl font-bold text-[#F4F2EC]">
                        {formatScoreLine(nextScheduledMatch).awayTeam}
                      </span>
                    </span>
                  </div>

                  <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 rounded-xl bg-[#0B0C0E] border border-[#D4AF37]/30 text-xs sm:text-sm">
                    <span className="inline-flex items-center gap-2 font-semibold text-[#F4F2EC]">
                      <Calendar className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                      <span>
                        {nextMatchLocal.weekdayLabel}, {nextMatchLocal.dateLabel}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#D4AF37]/15 border border-[#D4AF37]/30">
                      <span className="font-mono font-bold text-[#D4AF37] tabular-nums">
                        {nextMatchLocal.timeLabel}
                      </span>
                      <span className="text-[#A3A6AE] text-[11px] font-medium">
                        {nextMatchLocal.timeZoneLabel}
                      </span>
                    </span>
                  </div>

                  <p className="text-xs text-[#A3A6AE] flex items-start sm:items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                    <span>
                      {nextScheduledMatch.venueName} · {nextScheduledMatch.venueAddress}
                    </span>
                  </p>
                </div>

                <div className="lg:col-span-6 flex flex-col sm:items-end gap-3">
                  {countdown.isExpired ? (
                    <div className="px-4 py-3 rounded-xl bg-[#0B0C0E] border border-[#D4AF37]/50 text-sm font-semibold text-[#D4AF37]">
                      Dia de Jogo — Pontapé de saída iminente!
                    </div>
                  ) : (
                    <div
                      aria-label="Tempo restante para o próximo encontro"
                      className="grid grid-cols-4 gap-2.5 sm:gap-3 w-full sm:w-auto"
                    >
                      {[
                        { key: 'days', label: 'Dias', value: String(countdown.days).padStart(2, '0') },
                        { key: 'hours', label: 'Horas', value: String(countdown.hours).padStart(2, '0') },
                        { key: 'minutes', label: 'Min', value: String(countdown.minutes).padStart(2, '0') },
                        { key: 'seconds', label: 'Seg', value: String(countdown.seconds).padStart(2, '0') },
                      ].map((unit) => (
                        <div
                          key={unit.label}
                          className="bg-[#0B0C0E] border border-white/10 rounded-xl px-3 py-3 sm:min-w-[78px] text-center"
                        >
                          <p
                            data-testid={`countdown-${unit.key}`}
                            className="font-mono text-2xl sm:text-3xl font-bold text-[#D4AF37] tabular-nums leading-none"
                          >
                            {unit.value}
                          </p>
                          <p className="text-[11px] uppercase tracking-wider text-[#A3A6AE] mt-1.5">
                            {unit.label}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Featured Match Hero */}
            {featuredMatch && (
              <div className="bg-[#14161B] border border-white/10 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#A3A6AE]">
                    <span className="font-semibold text-[#D4AF37]">
                      {getMatchStatusLabel(featuredMatch.status)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{featuredMatch.competition}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatMatchDatePt(featuredMatch.dateIso)}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3.5 sm:gap-5">
                    <div className="flex items-center gap-3">
                      <TeamBadge teamName={formatScoreLine(featuredMatch).homeTeam} size="lg" />
                      <span className="font-display text-2xl sm:text-3xl font-bold text-[#F4F2EC]">
                        {formatScoreLine(featuredMatch).homeTeam}
                      </span>
                    </div>

                    <span
                      data-testid="featured-score"
                      className="font-mono text-3xl sm:text-4xl font-semibold text-[#D4AF37] tabular-nums px-3 py-1 bg-[#0B0C0E] rounded-lg border border-white/10"
                    >
                      {formatScoreLine(featuredMatch).scoreLabel}
                    </span>

                    <div className="flex items-center gap-3">
                      <TeamBadge teamName={formatScoreLine(featuredMatch).awayTeam} size="lg" />
                      <span className="font-display text-2xl sm:text-3xl font-bold text-[#F4F2EC]">
                        {formatScoreLine(featuredMatch).awayTeam}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    {featuredMatch.mvpVotingOpen && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMvpMatchId(featuredMatch.id);
                          onTabChange('mvp');
                        }}
                        className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0"
                      >
                        Votar no Homem do Jogo
                      </button>
                    )}
                    {(highlightsByMatch[featuredMatch.id]?.clips.length ||
                      highlightsByMatch[featuredMatch.id]?.sportVideoUrl) && (
                      <button
                        type="button"
                        onClick={() => handleOpenMatchHighlights(featuredMatch.id)}
                        className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#1C1F26] text-[#F4F2EC] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Film className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                        Melhores Momentos
                      </button>
                    )}
                    <a
                      href={getDirectionsUrl(featuredMatch.venueAddress)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[#1C1F26] text-[#F4F2EC] border border-white/10 hover:border-[#D4AF37]/60 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                    >
                      <MapPin className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                      Direções para o Campo
                      <ExternalLink className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-5 pt-5 border-t border-white/10 lg:pt-0 lg:border-t-0 lg:border-l lg:border-white/10 lg:pl-8 space-y-2.5">
                  <p className="text-xs font-medium text-[#D4AF37]">
                    Morada do Campo · {featuredMatch.locality}
                  </p>
                  <p className="font-display text-xl font-bold text-[#F4F2EC]">
                    {featuredMatch.venueName}
                  </p>
                  <p className="text-sm text-[#A3A6AE] leading-relaxed">
                    {featuredMatch.venueAddress}
                  </p>
                  <p className="text-xs text-[#A3A6AE] pt-1">
                    Chega 20 minutos antes para aquecer a bancada com os cânticos oficiais.
                  </p>
                </div>
              </div>
            )}

            {/* Full Schedule Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMatches.map((match) => {
                const line = formatScoreLine(match);
                return (
                  <article
                    key={match.id}
                    data-testid={`match-card-${match.id}`}
                    className="bg-[#14161B] border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-3 text-xs text-[#A3A6AE]">
                        <span>
                          {match.locality} · {formatMatchDatePt(match.dateIso)}
                        </span>
                        <span
                          className={`font-semibold ${
                            match.status === 'live'
                              ? 'text-[#D4AF37]'
                              : match.status === 'finished'
                                ? 'text-[#F4F2EC]'
                                : 'text-[#A3A6AE]'
                          }`}
                        >
                          {getMatchStatusLabel(match.status)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="space-y-2 min-w-0">
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamBadge teamName={line.homeTeam} size="sm" />
                              <span className="font-display text-lg sm:text-xl font-bold text-[#F4F2EC] truncate">
                                {line.homeTeam}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 min-w-0">
                              <TeamBadge teamName={line.awayTeam} size="sm" />
                              <span className="font-display text-lg sm:text-xl font-bold text-[#F4F2EC] truncate">
                                {line.awayTeam}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs text-[#A3A6AE] truncate">
                            {match.competition}
                          </p>
                        </div>
                        <span
                          data-testid={`match-score-${match.id}`}
                          className="font-mono text-2xl font-semibold text-[#D4AF37] tabular-nums shrink-0"
                        >
                          {line.scoreLabel}
                        </span>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-1.5 text-[#A3A6AE] min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" aria-hidden="true" />
                        <span className="truncate">{match.venueAddress}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {(highlightsByMatch[match.id]?.clips.length ||
                          highlightsByMatch[match.id]?.sportVideoUrl) && (
                          <button
                            type="button"
                            onClick={() => handleOpenMatchHighlights(match.id)}
                            className="text-[#D4AF37] hover:text-[#E5C158] font-semibold inline-flex items-center gap-1"
                          >
                            <Film className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              Momentos ({highlightsByMatch[match.id]?.clips.length ?? 0})
                            </span>
                          </button>
                        )}
                        <a
                          href={getDirectionsUrl(match.venueAddress)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#F4F2EC] hover:text-[#D4AF37] font-medium underline underline-offset-4"
                        >
                          Mapa
                        </a>
                        {match.mvpVotingOpen && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMvpMatchId(match.id);
                              onTabChange('mvp');
                            }}
                            className="text-[#D4AF37] hover:text-[#E5C158] font-semibold"
                          >
                            Votar MVP
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Official Match Highlights (Sport.Video) */}
            <MatchHighlightsSection
              matches={matches}
              highlightsByMatch={highlightsByMatch}
              selectedMatchId={selectedHighlightMatchId}
              onSelectMatchId={setSelectedHighlightMatchId}
            />

            {/* League Classification Table (Socca Qualifying Porto S2) */}
            <div className="pt-6 border-t border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-[#D4AF37]">
                    Socca Portugal · Fase Regular
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#F4F2EC]">
                    Classificação — Socca Qualifying Porto S2
                  </h2>
                </div>
                <p className="text-xs text-[#A3A6AE] font-mono tabular-nums">
                  10 equipas · 9 jornadas · Fase Final: Campeão da Manutenção
                </p>
              </div>

              <div className="bg-[#14161B] border border-white/10 rounded-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#A3A6AE]">
                      <th className="py-3 px-3 sm:px-4 font-medium w-10">#</th>
                      <th className="py-3 px-3 sm:px-4 font-medium">Equipa</th>
                      <th className="py-3 px-2.5 text-center font-medium">J</th>
                      <th className="py-3 px-2.5 text-center font-medium">V</th>
                      <th className="py-3 px-2.5 text-center font-medium">E</th>
                      <th className="py-3 px-2.5 text-center font-medium">D</th>
                      <th className="py-3 px-2.5 text-center font-medium hidden sm:table-cell">GM:GS</th>
                      <th className="py-3 px-2.5 text-center font-medium hidden sm:table-cell">DG</th>
                      <th className="py-3 px-3 sm:px-4 text-right font-medium">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8">
                    {SOCCA_S2_STANDINGS.map((row) => {
                      const diff = row.goalsFor - row.goalsAgainst;
                      return (
                        <tr
                          key={row.teamName}
                          data-testid={row.isClub ? 'standings-club-row' : undefined}
                          className={
                            row.isClub
                              ? 'bg-[#D4AF37]/12 text-[#F4F2EC]'
                              : 'text-[#A3A6AE] hover:bg-white/[0.02]'
                          }
                        >
                          <td className="py-2.5 px-3 sm:px-4 font-mono tabular-nums font-semibold text-[#D4AF37]">
                            {row.rank}
                          </td>
                          <td
                            className={`py-2.5 px-3 sm:px-4 font-medium ${
                              row.isClub ? 'text-[#F4F2EC] font-semibold' : 'text-[#F4F2EC]/90'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-[160px]">
                              <TeamBadge teamName={row.teamName} size="xs" />
                              <span>{row.teamName}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                            {row.played}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                            {row.wins}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                            {row.draws}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono tabular-nums">
                            {row.losses}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono tabular-nums hidden sm:table-cell">
                            {row.goalsFor}:{row.goalsAgainst}
                          </td>
                          <td className="py-2.5 px-2.5 text-center font-mono tabular-nums hidden sm:table-cell">
                            {diff > 0 ? `+${diff}` : diff}
                          </td>
                          <td
                            className={`py-2.5 px-3 sm:px-4 text-right font-mono tabular-nums font-semibold ${
                              row.isClub ? 'text-[#D4AF37]' : 'text-[#F4F2EC]'
                            }`}
                          >
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Real Matchday Photography Preview Strip */}
            <div className="pt-6 border-t border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-medium text-[#D4AF37]">
                    Registos Reais em Campo · Foto_Calhau
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#F4F2EC]">
                    Momentos da Equipa em Jogo
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onTabChange('gallery')}
                  className="text-xs font-semibold text-[#D4AF37] hover:text-[#E5C158] underline underline-offset-4 self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  Ver Galeria Completa (12 fotos)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {previewPhotos.map((photo, index) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setPreviewLightboxIndex(index)}
                    aria-label={`Ampliar foto: ${photo.caption}`}
                    className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-white/10 bg-[#14161B] text-left focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                  >
                    <ResilientImage
                      src={photo.src}
                      alt={photo.alt}
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
                        photo.focusTop ? 'object-top' : 'object-center'
                      }`}
                      fallbackLabel={photo.matchLabel}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent"
                    />
                    <span className="absolute bottom-3 left-3 right-3 space-y-0.5">
                      <span className="block text-[11px] font-medium text-[#D4AF37]">
                        {photo.matchLabel}
                      </span>
                      <span className="block text-xs text-[#F4F2EC] line-clamp-1">
                        {photo.caption}
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              <PhotoLightbox
                photos={previewPhotos}
                activeIndex={previewLightboxIndex}
                applaudedIds={applaudedPhotos}
                onClose={() => setPreviewLightboxIndex(null)}
                onStep={(dir) =>
                  setPreviewLightboxIndex((curr) =>
                    curr === null ? 0 : stepGalleryIndex(curr, dir, previewPhotos.length),
                  )
                }
                onToggleApplause={onTogglePhotoApplause}
              />
            </div>
          </section>
        )}

        {/* TAB 2: HOMEM DO JOGO (MVP) */}
        {activeTab === 'mvp' && (
          <section aria-labelledby="mvp-heading" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#D4AF37]">
                  Votação Oficial do Plantel · Socca Qualifying Porto S2
                </p>
                <h1
                  id="mvp-heading"
                  className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F2EC] text-balance"
                >
                  Homem do Jogo &amp; Plantel
                </h1>
                <p className="text-sm text-[#A3A6AE]">
                  Vota no jogador mais decisivo entre os {players.length} atletas do plantel · {COACH_INFO.role}: {COACH_INFO.name}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {votableMatches.slice(0, 4).map((m) => {
                  const roundMatch = m.competition.match(/Jornada\s+(\d+)/i);
                  const stageTag = m.competition.includes('Meia-Final')
                    ? 'Meia-Final'
                    : m.competition.includes('Final')
                      ? 'Final'
                      : roundMatch
                        ? `J${roundMatch[1]}`
                        : 'Jogo';
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedMvpMatchId(m.id);
                        setVoteFeedback(null);
                      }}
                      className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                        selectedMvpMatchId === m.id
                          ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37]'
                          : 'bg-[#14161B] text-[#A3A6AE] border-white/10 hover:text-[#F4F2EC]'
                      }`}
                    >
                      <TeamBadge teamName={m.opponent} size="xs" />
                      <span>
                        {stageTag} · {m.opponent}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeMvpMatch && (
              <div className="bg-[#14161B] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-xs text-[#A3A6AE]">
                    {activeMvpMatch.competition} · {formatMatchDatePt(activeMvpMatch.dateIso)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                    <span className="inline-flex items-center gap-2">
                      <TeamBadge teamName={formatScoreLine(activeMvpMatch).homeTeam} size="md" />
                      <span className="font-display text-2xl font-bold text-[#F4F2EC]">
                        {formatScoreLine(activeMvpMatch).homeTeam}
                      </span>
                    </span>
                    <span className="font-mono text-2xl font-bold text-[#D4AF37] tabular-nums">
                      {formatScoreLine(activeMvpMatch).scoreLabel}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <TeamBadge teamName={formatScoreLine(activeMvpMatch).awayTeam} size="md" />
                      <span className="font-display text-2xl font-bold text-[#F4F2EC]">
                        {formatScoreLine(activeMvpMatch).awayTeam}
                      </span>
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg font-semibold text-[#F4F2EC] tabular-nums">
                    {totalVotesCount === 1
                      ? '1 voto registado'
                      : `${totalVotesCount} votos registados`}
                  </p>
                  <p className="text-xs text-[#D4AF37]">
                    {activeMvpMatch.mvpVotingOpen ? 'Votação Aberta' : 'Votação Encerrada'}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center gap-1 p-1 bg-[#14161B] rounded-lg border border-white/10 overflow-x-auto w-fit max-w-full">
              {POSITION_FILTERS.map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPositionFilter(pos)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    positionFilter === pos
                      ? 'bg-[#D4AF37] text-[#0B0C0E]'
                      : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            {voteFeedback && (
              <div
                role="status"
                className="bg-[#14161B] border border-[#D4AF37]/50 rounded-xl px-4 py-3 text-sm text-[#F4F2EC] flex items-center gap-2"
              >
                <Check className="w-4 h-4 text-[#D4AF37] shrink-0" aria-hidden="true" />
                <span>{voteFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredMvpStandings.map((entry) => {
                const isUserChoice = userVotes[selectedMvpMatchId] === entry.player.id;
                return (
                  <div
                    key={entry.player.id}
                    data-testid={`mvp-card-${entry.player.id}`}
                    className={`bg-[#14161B] border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isUserChoice
                        ? 'border-[#D4AF37]'
                        : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="relative w-14 h-14 rounded-xl bg-[#0B0C0E] border border-white/10 flex items-center justify-center font-display text-2xl font-bold text-[#D4AF37] tabular-nums shrink-0 overflow-hidden">
                          {entry.player.photoUrl ? (
                            <>
                              <img
                                src={entry.player.photoUrl}
                                alt={entry.player.name}
                                className="w-full h-full object-cover object-top"
                              />
                              {entry.player.number > 0 && (
                                <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-[#0B0C0E]/85 text-[10px] font-mono font-bold text-[#D4AF37] leading-tight">
                                  #{entry.player.number}
                                </span>
                              )}
                            </>
                          ) : (
                            <span>{entry.player.number > 0 ? entry.player.number : '—'}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="font-display text-xl font-bold text-[#F4F2EC] truncate">
                              {entry.player.name}
                            </h2>
                            {entry.isLeader && (
                              <Award className="w-4 h-4 text-[#D4AF37] shrink-0" aria-label="Líder atual" />
                            )}
                          </div>
                          <p className="text-xs text-[#A3A6AE]">
                            {entry.player.position}
                            {entry.player.number > 0 ? ` · Dorsal #${entry.player.number}` : ''}
                            {entry.player.nickname ? ` · "${entry.player.nickname}"` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          data-testid={`mvp-pct-${entry.player.id}`}
                          className="font-mono text-xl font-semibold text-[#F4F2EC] tabular-nums"
                        >
                          {entry.percentage}%
                        </span>
                        <p
                          data-testid={`mvp-votes-${entry.player.id}`}
                          className="text-xs text-[#A3A6AE] tabular-nums"
                        >
                          {entry.votes === 1 ? '1 voto' : `${entry.votes} votos`}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#A3A6AE]">{entry.player.highlights}</p>

                    <div className="space-y-3">
                      <div className="h-2 w-full bg-[#0B0C0E] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#D4AF37] transition-all duration-200"
                          style={{ width: `${entry.percentage}%` }}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={!activeMvpMatch?.mvpVotingOpen}
                        onClick={() => handleVote(entry.player.id, entry.player.name)}
                        className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                          isUserChoice
                            ? 'bg-[#D4AF37] text-[#0B0C0E]'
                            : 'bg-[#1C1F26] text-[#F4F2EC] border border-white/10 hover:border-[#D4AF37] disabled:opacity-40'
                        }`}
                      >
                        {isUserChoice
                          ? 'Voto Registado neste Jogador'
                          : activeMvpMatch?.mvpVotingOpen
                            ? `Votar em ${entry.player.name}`
                            : 'Votação Encerrada'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 3: ZONA DE CÂNTICOS */}
        {activeTab === 'chants' && (
          <section aria-labelledby="chants-heading" className="space-y-6">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#D4AF37]">
                Identidade de Bancada
              </p>
              <h1
                id="chants-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F2EC] text-balance"
              >
                Hino Oficial do Clube
              </h1>
              <p className="text-sm text-[#A3A6AE]">
                Ouve o hino oficial do El Pina d&apos;Or FC e acompanha a letra sincronizada antes de entrares em campo.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Official Anthem Player */}
              <div className="lg:col-span-6 bg-[#14161B] border border-white/10 rounded-2xl overflow-hidden">
                <div className="relative h-48 sm:h-56 w-full overflow-hidden bg-[#0B0C0E]">
                  <ResilientImage
                    src={HUDDLE_PHOTO_URL}
                    alt="Equipa do El Pina d'Or FC reunida em roda antes da partida"
                    className="w-full h-full object-cover object-top"
                    fallbackLabel="Hino Oficial"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#14161B] via-[#14161B]/45 to-transparent"
                  />
                  <p className="absolute bottom-3 left-6 right-6 text-xs text-[#F4F2EC]/85">
                    Palestra e concentração antes do apito inicial · Foto: Foto_Calhau
                  </p>
                </div>

                <div className="p-6 space-y-6">
                  {selectedTrack.audioUrl && (
                    <audio
                      ref={audioRef}
                      data-testid="chant-audio"
                      src={selectedTrack.audioUrl}
                      preload="metadata"
                      onLoadedMetadata={(e) => {
                        const dur = e.currentTarget.duration;
                        if (Number.isFinite(dur) && dur > 0) {
                          setAudioDuration(dur);
                        }
                      }}
                      onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      onEnded={() => {
                        setIsPlaying(false);
                        setCurrentSec(0);
                      }}
                    />
                  )}

                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-[#D4AF37]">{selectedTrack.origin}</p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F2EC]">
                        {selectedTrack.title}
                      </h2>
                      <p className="text-xs text-[#A3A6AE] font-mono tabular-nums">
                        {selectedTrack.audioUrl ? 'Áudio Oficial' : `${selectedTrack.bpm} BPM`} · Duração {formatTimer(effectiveDuration)}
                      </p>
                    </div>

                    {/* Animated equalizer bars (compositor transform only) */}
                    <div
                      aria-hidden="true"
                      className="flex items-end gap-1 h-8 px-2"
                    >
                      {[0.6, 1, 0.75, 0.9, 0.5].map((scale, i) => (
                        <span
                          key={i}
                          className="w-1 bg-[#D4AF37] rounded-full origin-bottom transition-transform duration-150"
                          style={{
                            height: '28px',
                            transform: isPlaying
                              ? `scaleY(${0.35 + ((Math.sin(currentSec * 6 + i) + 1) / 2) * scale * 0.65})`
                              : 'scaleY(0.25)',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Controls + Progress */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        className="min-h-[48px] min-w-[48px] px-5 rounded-xl bg-[#D4AF37] text-[#0B0C0E] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#E5C158] transition-colors shrink-0"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-4 h-4" aria-hidden="true" />
                            Pausar
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" aria-hidden="true" />
                            {selectedTrack.audioUrl ? 'Ouvir Hino' : 'Ouvir Cântico'}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleRestartTrack}
                        aria-label="Reiniciar faixa"
                        className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1C1F26] text-[#F4F2EC] border border-white/10 hover:border-[#D4AF37] flex items-center justify-center transition-colors shrink-0"
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      </button>

                      <div className="flex-1 space-y-1">
                        <input
                          type="range"
                          aria-label="Progresso da faixa"
                          min={0}
                          max={effectiveDuration}
                          step={0.5}
                          value={Math.min(currentSec, effectiveDuration)}
                          onChange={(e) => handleSeek(Number(e.target.value))}
                          className="w-full accent-[#D4AF37] cursor-pointer"
                        />
                        <div className="flex justify-between text-xs font-mono text-[#A3A6AE] tabular-nums">
                          <span>{formatTimer(currentSec)}</span>
                          <span>{formatTimer(effectiveDuration)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Synchronized Lyrics */}
              <div className="lg:col-span-6 bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <p className="text-sm font-semibold text-[#F4F2EC]">
                    Letra Sincronizada para a Bancada
                  </p>
                  <p className="text-xs text-[#A3A6AE]">
                    Toca num verso para saltar no áudio
                  </p>
                </div>
                <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-2">
                  {selectedTrack.lyrics.map((line, index) => {
                    const active = index === activeLyricIndex && (isPlaying || currentSec > 0);
                    return (
                      <button
                        key={`${line.timeSec}-${index}`}
                        type="button"
                        onClick={() => handleSeek(line.timeSec)}
                        className={`w-full text-left py-2 px-3 rounded-lg text-base sm:text-lg leading-snug transition-colors flex items-baseline gap-3 ${
                          active
                            ? 'bg-[#D4AF37]/10 text-[#D4AF37] font-semibold'
                            : 'text-[#F4F2EC]/80 hover:text-[#F4F2EC] hover:bg-white/5'
                        }`}
                      >
                        <span className="font-mono text-xs text-[#A3A6AE] tabular-nums shrink-0">
                          {formatTimer(line.timeSec)}
                        </span>
                        <span>{line.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: LOJA DO CLUBE */}
        {activeTab === 'shop' && (
          <section aria-labelledby="shop-heading" className="space-y-8">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#D4AF37]">
                Autofinanciamento Comunitário
              </p>
              <h1
                id="shop-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F2EC] text-balance"
              >
                Loja Oficial do Clube
              </h1>
              <p className="text-sm text-[#A3A6AE]">
                Reserva o teu equipamento oficial sem pagamento online e levanta no próximo jogo em casa.
              </p>
            </div>

            {/* 3-Column Balanced Product Catalog */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {MERCH_ITEMS.map((item) => {
                const isSelected = selectedItem.id === item.id;
                return (
                  <article
                    key={item.id}
                    data-testid={`merch-card-${item.id}`}
                    className={`bg-[#14161B] border rounded-xl overflow-hidden flex flex-col justify-between transition-colors ${
                      isSelected ? 'border-[#D4AF37]' : 'border-white/10'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#0B0C0E]">
                      <ResilientImage
                        src={item.imageUrl}
                        alt={item.name}
                        className={`w-full h-full object-cover ${item.imagePositionClass || 'object-top'}`}
                        fallbackLabel={item.name}
                      />
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#A3A6AE]">
                          <span>{item.category}</span>
                          <span className="font-mono text-[#D4AF37] font-semibold tabular-nums">
                            €{item.priceEur.toFixed(2)}
                          </span>
                        </div>
                        <h2 className="font-display text-xl font-bold text-[#F4F2EC]">
                          {item.name}
                        </h2>
                        <p className="text-xs text-[#A3A6AE] leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectMerchItem(item)}
                        className={`w-full min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-[#D4AF37] text-[#0B0C0E]'
                            : 'bg-[#1C1F26] text-[#F4F2EC] border border-white/10 hover:border-[#D4AF37]'
                        }`}
                      >
                        {isSelected ? 'Artigo Selecionado' : 'Reservar este Artigo'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Reservation Form */}
              <div className="lg:col-span-7">
                <form
                  onSubmit={handleReserveSubmit}
                  className="bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#0B0C0E] border border-white/10 shrink-0">
                      <ResilientImage
                        src={selectedItem.imageUrl}
                        alt={selectedItem.name}
                        className={`w-full h-full object-cover ${selectedItem.imagePositionClass || 'object-top'}`}
                        fallbackLabel={selectedItem.name}
                      />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs text-[#D4AF37]">Formulário de Reserva</p>
                      <h2 className="font-display text-2xl font-bold text-[#F4F2EC] truncate">
                        {selectedItem.name}
                      </h2>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label htmlFor="merch-size" className="block text-xs font-medium text-[#A3A6AE]">
                        Tamanho
                      </label>
                      <select
                        id="merch-size"
                        value={selectedSize}
                        onChange={(e) => setSelectedSize(e.target.value as MerchSize)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] focus:outline-none focus:border-[#D4AF37]"
                      >
                        {selectedItem.sizes.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="merch-qty" className="block text-xs font-medium text-[#A3A6AE]">
                        Quantidade
                      </label>
                      <input
                        id="merch-qty"
                        type="number"
                        min={1}
                        max={20}
                        value={quantity}
                        onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] font-mono tabular-nums focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="merch-pickup" className="block text-xs font-medium text-[#A3A6AE]">
                      Ponto de Levantamento
                    </label>
                    <select
                      id="merch-pickup"
                      value={pickupLocality}
                      onChange={(e) => setPickupLocality(e.target.value as PickupLocality)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="Palmilheira">Complexo da Palmilheira</option>
                      <option value="Ermesinde">Campo Municipal de Ermesinde</option>
                      <option value="Águas Santas">Parque de Águas Santas</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="fan-name" className="block text-xs font-medium text-[#A3A6AE]">
                      O Teu Nome
                    </label>
                    <input
                      id="fan-name"
                      type="text"
                      placeholder="Ex: Miguel Andrade"
                      value={fanName}
                      onChange={(e) => setFanName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] placeholder:text-[#6B707B] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="fan-contact" className="block text-xs font-medium text-[#A3A6AE]">
                      Telemóvel ou Email
                    </label>
                    <input
                      id="fan-contact"
                      type="text"
                      placeholder="Ex: 912 345 678"
                      value={fanContact}
                      onChange={(e) => setFanContact(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] placeholder:text-[#6B707B] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {shopError && (
                    <p role="alert" className="text-xs text-red-400">
                      {shopError}
                    </p>
                  )}

                  {shopSuccess && (
                    <p role="status" className="text-xs text-[#D4AF37]">
                      {shopSuccess}
                    </p>
                  )}

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                    <span className="text-xs text-[#A3A6AE]">Total a pagar no campo</span>
                    <span className="font-mono text-xl font-semibold text-[#D4AF37] tabular-nums">
                      €{(selectedItem.priceEur * quantity).toFixed(2)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C158] transition-colors"
                  >
                    Confirmar Reserva
                  </button>
                </form>
              </div>

              {/* Reservations List */}
              <div className="lg:col-span-5 bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold text-[#F4F2EC]">
                      Reservas Registadas
                    </h3>
                    <span className="font-mono text-xs text-[#A3A6AE] tabular-nums">
                      {reservations.length}
                    </span>
                  </div>
                  <div className="divide-y divide-white/8">
                    {reservations.slice(0, 6).map((res) => (
                      <div key={res.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <p className="font-medium text-[#F4F2EC] truncate">
                            {res.quantity}x {res.itemName} ({res.size})
                          </p>
                          <p className="text-[#A3A6AE] truncate">
                            {res.fanName} · {res.pickupLocality}
                          </p>
                        </div>
                        <span className="font-mono text-[#D4AF37] shrink-0 tabular-nums">
                          €{res.totalEur.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: GALERIA OFICIAL DO PLANTEL */}
        {activeTab === 'gallery' && (
          <TeamGallerySection
            id="fan-galeria"
            headingAs="h1"
            applaudedIds={applaudedPhotos}
            onToggleApplause={onTogglePhotoApplause}
          />
        )}

        {/* TAB 6: ZONA DEDICADA AO PLANTEL */}
        {activeTab === 'squad' && (
          <SquadRosterSection
            players={players}
            isAdmin={isAdmin}
            onNavigateMvp={() => onTabChange('mvp')}
            onOpenBackofficeSquad={() => onOpenBackoffice('squad')}
          />
        )}
      </div>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (height 56px + top 56px = 112px <= 15% of 844px) */}
      <nav
        aria-label="Navegação rápida da app"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#0B0C0E]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-6 items-center"
      >
        <button
          type="button"
          onClick={() => onTabChange('matches')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'matches' ? 'text-[#D4AF37]' : 'text-[#A3A6AE]'
          }`}
        >
          <Calendar className="w-4 h-4" aria-hidden="true" />
          <span>Jogos</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('squad')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'squad' ? 'text-[#D4AF37]' : 'text-[#A3A6AE]'
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>Plantel</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('mvp')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'mvp' ? 'text-[#D4AF37]' : 'text-[#A3A6AE]'
          }`}
        >
          <Trophy className="w-4 h-4" aria-hidden="true" />
          <span>MVP</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('chants')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'chants' ? 'text-[#D4AF37]' : 'text-[#A3A6AE]'
          }`}
        >
          <Music className="w-4 h-4" aria-hidden="true" />
          <span>Cânticos</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('shop')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'shop' ? 'text-[#D4AF37]' : 'text-[#A3A6AE]'
          }`}
        >
          <ShoppingBag className="w-4 h-4" aria-hidden="true" />
          <span>Loja</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('gallery')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'gallery' ? 'text-[#D4AF37]' : 'text-[#A3A6AE]'
          }`}
        >
          <Camera className="w-4 h-4" aria-hidden="true" />
          <span>Galeria</span>
        </button>
      </nav>
    </div>
  );
}
