import { useMemo, useState } from 'react';
import { Award, Search, Trophy, UserRound } from 'lucide-react';
import { CLUB_CREST_URL, COACH_INFO } from '../data/seedData';
import { Player, PlayerPosition } from '../types';
import {
  SquadSortOption,
  VALID_PLAYER_POSITIONS,
  calculateSquadSummary,
  filterAndSortSquadPlayers,
  isValidPlayerPhotoUrl,
  normalizePlayerPosition,
} from '../utils/clubLogic';
import { ResilientImage } from './ResilientImage';

interface SquadRosterSectionProps {
  players: Player[];
  isAdmin: boolean;
  onNavigateMvp: () => void;
  onOpenBackofficeSquad: () => void;
}

const POSITION_TABS: Array<'Todos' | PlayerPosition> = [
  'Todos',
  ...VALID_PLAYER_POSITIONS,
];

const SORT_OPTIONS: Array<{ value: SquadSortOption; label: string }> = [
  { value: 'number', label: 'Dorsal' },
  { value: 'goals', label: 'Mais Golos' },
  { value: 'games', label: 'Mais Jogos' },
  { value: 'mvp', label: 'Mais MVP' },
];

export function SquadRosterSection({
  players,
  isAdmin,
  onNavigateMvp,
  onOpenBackofficeSquad,
}: SquadRosterSectionProps) {
  const [positionFilter, setPositionFilter] = useState<'Todos' | PlayerPosition>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SquadSortOption>('number');

  const summary = useMemo(() => calculateSquadSummary(players), [players]);

  const visiblePlayers = useMemo(
    () =>
      filterAndSortSquadPlayers(players, {
        position: positionFilter,
        search: searchQuery,
        sortBy,
      }),
    [players, positionFilter, searchQuery, sortBy],
  );

  return (
    <section aria-labelledby="squad-roster-heading" className="space-y-8">
      {/* Header & Club Technical Command */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#D4AF37]">
            Época 2026 · Socca Qualifying Porto S2
          </p>
          <h1
            id="squad-roster-heading"
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F2EC] text-balance"
          >
            Plantel Oficial do Clube
          </h1>
          <p className="text-sm text-[#A3A6AE] leading-relaxed">
            Todos os atletas inscritos no El Pina d&apos;Or FC, dorsais oficiais, posições em campo e registo individual da época.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="bg-[#14161B] border border-white/10 rounded-xl px-4 py-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#0B0C0E] border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <UserRound className="w-5 h-5 text-[#D4AF37]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-[11px] text-[#A3A6AE]">{COACH_INFO.role}</p>
              <p className="font-display text-base font-bold text-[#F4F2EC]">
                {COACH_INFO.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateMvp}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <Trophy className="w-4 h-4" aria-hidden="true" />
            <span>Votar no Homem do Jogo</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenBackofficeSquad}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#14161B] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] transition-colors whitespace-nowrap shrink-0"
            >
              Editar Plantel e Fotos
            </button>
          )}
        </div>
      </div>

      {/* 4-Column Season Totals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A3A6AE]">Atletas Ativos</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F4F2EC] tabular-nums">
            {summary.totalPlayers}
          </p>
        </div>
        <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A3A6AE]">Golos do Plantel</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#D4AF37] tabular-nums">
            {summary.totalGoals}
          </p>
        </div>
        <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A3A6AE]">Assistências</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F4F2EC] tabular-nums">
            {summary.totalAssists}
          </p>
        </div>
        <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A3A6AE]">Prémios MVP</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#D4AF37] tabular-nums">
            {summary.totalMvpAwards}
          </p>
        </div>
      </div>

      {/* Filter Toolbar: Position Tabs + Search + Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filtrar plantel por posição"
          className="flex items-center gap-1 p-1 bg-[#14161B] rounded-lg border border-white/10 overflow-x-auto"
        >
          {POSITION_TABS.map((pos) => {
            const count =
              pos === 'Todos' ? summary.totalPlayers : summary.positionCounts[pos];
            const isActive = positionFilter === pos;
            return (
              <button
                key={pos}
                type="button"
                onClick={() => setPositionFilter(pos)}
                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#D4AF37] text-[#0B0C0E]'
                    : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                }`}
              >
                <span>{pos}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-[#0B0C0E]/80' : 'text-[#6B707B]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-[#A3A6AE] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="squad-search-input" className="sr-only">
              Procurar jogador por nome, alcunha ou dorsal
            </label>
            <input
              id="squad-search-input"
              type="search"
              placeholder="Pesquisar jogador ou #dorsal..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[#14161B] border border-white/10 text-sm text-[#F4F2EC] placeholder:text-[#6B707B] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="squad-sort-select" className="text-xs text-[#A3A6AE] whitespace-nowrap">
              Ordenar:
            </label>
            <select
              id="squad-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SquadSortOption)}
              className="min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/10 text-xs font-medium text-[#F4F2EC] focus:outline-none focus:border-[#D4AF37]"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Empty Search State */}
      {visiblePlayers.length === 0 ? (
        <div className="bg-[#14161B] border border-white/10 rounded-2xl p-8 text-center space-y-3">
          <p className="font-display text-xl font-bold text-[#F4F2EC]">
            Nenhum atleta encontrado
          </p>
          <p className="text-sm text-[#A3A6AE]">
            Não há jogadores que correspondam ao filtro ou pesquisa atual.
          </p>
          <button
            type="button"
            onClick={() => {
              setPositionFilter('Todos');
              setSearchQuery('');
            }}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C158] transition-colors"
          >
            Mostrar Todo o Plantel
          </button>
        </div>
      ) : (
        <div
          data-testid="squad-roster-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
        >
          {visiblePlayers.map((player) => {
            const positionLabel = normalizePlayerPosition(player.position);
            const hasPhoto = Boolean(player.photoUrl && isValidPlayerPhotoUrl(player.photoUrl));
            const mvpCount = player.mvpAwards ?? 0;

            return (
              <article
                key={player.id}
                data-testid={`squad-card-${player.id}`}
                className="bg-[#14161B] border border-white/10 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#D4AF37]/45"
              >
                {/* Portrait / Crest Banner */}
                <div className="relative h-52 bg-[#0B0C0E] border-b border-white/10 overflow-hidden flex items-center justify-center">
                  {hasPhoto ? (
                    <>
                      <ResilientImage
                        src={player.photoUrl!}
                        alt={`${player.name} — El Pina d'Or FC`}
                        className="w-full h-full object-cover object-top"
                        fallbackLabel={player.number > 0 ? `#${player.number}` : 'EP'}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#14161B] via-[#14161B]/40 to-transparent"
                      />
                    </>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-[#161920] to-[#0B0C0E] px-4">
                      <div className="w-12 h-12 rounded-full bg-white/95 p-1 border border-[#D4AF37]/60 flex items-center justify-center overflow-hidden">
                        <ResilientImage
                          src={CLUB_CREST_URL}
                          alt="Emblema El Pina d'Or FC"
                          className="w-full h-full object-contain"
                          fallbackLabel="EP"
                        />
                      </div>
                      <span className="font-display text-4xl font-bold text-[#D4AF37] tabular-nums tracking-tight">
                        {player.number > 0 ? `#${player.number}` : 'EP'}
                      </span>
                    </div>
                  )}

                  {/* Dorsal Number Corner Indicator (shown on portrait photo cards to avoid duplicating placeholder dorsal) */}
                  {hasPhoto && player.number > 0 && (
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-[#0B0C0E]/85 border border-[#D4AF37]/40 backdrop-blur-sm">
                      <span className="font-mono text-sm font-bold text-[#D4AF37] tabular-nums">
                        #{player.number}
                      </span>
                    </div>
                  )}

                  {mvpCount > 0 && (
                    <div className="absolute top-3 left-3 px-2 py-1 rounded-lg bg-[#0B0C0E]/85 border border-white/15 backdrop-blur-sm inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                      <span className="font-mono text-[11px] font-semibold text-[#F4F2EC] tabular-nums">
                        {mvpCount}x MVP
                      </span>
                    </div>
                  )}
                </div>

                {/* Athlete Info & Tabular Stats */}
                <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#A3A6AE]">
                      <span className="font-medium text-[#D4AF37]">{positionLabel}</span>
                      {player.neighborhood ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{player.neighborhood}</span>
                        </>
                      ) : null}
                    </div>

                    <h2 className="font-display text-xl font-bold text-[#F4F2EC] leading-tight">
                      {player.name}
                    </h2>

                    {player.nickname ? (
                      <p className="text-xs text-[#A3A6AE]">
                        &ldquo;{player.nickname}&rdquo;
                      </p>
                    ) : null}
                  </div>

                  <div className="space-y-3">
                    {player.highlights && (
                      <p className="text-xs text-[#A3A6AE] line-clamp-2">
                        {player.highlights}
                      </p>
                    )}

                    <div className="pt-3 border-t border-white/10 grid grid-cols-4 gap-2 text-center">
                      <div>
                        <p className="text-[11px] text-[#A3A6AE]">Jogos</p>
                        <p className="font-mono text-sm font-semibold text-[#F4F2EC] tabular-nums">
                          {player.gamesPlayed ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#A3A6AE]">Golos</p>
                        <p className="font-mono text-sm font-semibold text-[#D4AF37] tabular-nums">
                          {player.goals ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#A3A6AE]">Assist.</p>
                        <p className="font-mono text-sm font-semibold text-[#F4F2EC] tabular-nums">
                          {player.assists ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#A3A6AE]">MVP</p>
                        <p className="font-mono text-sm font-semibold text-[#D4AF37] tabular-nums">
                          {mvpCount}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
