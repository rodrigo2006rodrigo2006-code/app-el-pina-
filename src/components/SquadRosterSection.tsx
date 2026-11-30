import { useMemo, useState } from 'react';
import { Award, BarChart3, Search, Trophy, UserRound } from 'lucide-react';
import { COACH_INFO, HERO_PITCH_URL } from '../data/seedData';
import { Player, PlayerPosition } from '../types';
import {
  SquadSortOption,
  VALID_PLAYER_POSITIONS,
  buildPlayerPerformanceChartData,
  calculatePlayerEfficiency,
  calculateSquadBenchmarks,
  calculateSquadSummary,
  filterAndSortSquadPlayers,
  normalizePlayerPosition,
} from '../utils/clubLogic';
import { PlayerAvatar } from './PlayerAvatar';
import {
  PlayerPerformanceChart,
  PlayerPerformanceModal,
} from './PlayerPerformanceChart';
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
  { value: 'minutes', label: 'Mais Minutos' },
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
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const summary = useMemo(() => calculateSquadSummary(players), [players]);
  const benchmarks = useMemo(() => calculateSquadBenchmarks(players), [players]);

  const visiblePlayers = useMemo(
    () =>
      filterAndSortSquadPlayers(players, {
        position: positionFilter,
        search: searchQuery,
        sortBy,
      }),
    [players, positionFilter, searchQuery, sortBy],
  );

  const selectedPlayer = useMemo(
    () => players.find((p) => p.id === selectedPlayerId) || null,
    [players, selectedPlayerId],
  );

  const selectedPlayerChartData = useMemo(
    () => (selectedPlayer ? buildPlayerPerformanceChartData(selectedPlayer, benchmarks) : []),
    [benchmarks, selectedPlayer],
  );

  return (
    <section aria-labelledby="squad-roster-heading" className="space-y-6">
      {/* Header Split: Squad Info + Official Team Photo */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-4">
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
              Retratos oficiais, equipamentos por dorsal e gráficos individuais de rendimento de todos os atletas do El Pina d&apos;Or FC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-[#14161B] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#0B0C0E] border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
                <UserRound className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] text-[#A3A6AE] leading-none">{COACH_INFO.role}</p>
                <p className="font-display text-base font-bold text-[#F4F2EC] mt-0.5">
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

        <div className="w-full lg:w-[400px] xl:w-[440px] shrink-0">
          <div className="relative h-44 sm:h-48 lg:h-[188px] rounded-2xl overflow-hidden bg-[#14161B] border border-white/10">
            <ResilientImage
              src={HERO_PITCH_URL}
              alt="Plantel oficial do El Pina d'Or FC alinhado em campo na época 2026"
              className="w-full h-full object-cover object-[50%_42%]"
              fallbackLabel="El Pina d'Or FC"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B0C0E]/90 via-[#0B0C0E]/45 to-transparent pointer-events-none"
            />
            <div className="absolute inset-x-4 bottom-3 flex items-center justify-between gap-2 text-[11px] text-[#F4F2EC]">
              <span className="font-medium">Foto oficial da equipa · Época 2026</span>
              <span className="text-[#A3A6AE] font-mono">Foto_Calhau</span>
            </div>
          </div>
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
          <p className="text-xs text-[#A3A6AE]">Minutos Jogados</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#D4AF37] tabular-nums">
            {summary.totalMinutesPlayed}&apos;
          </p>
        </div>
        <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A3A6AE]">Golos do Plantel</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#F4F2EC] tabular-nums">
            {summary.totalGoals}
          </p>
        </div>
        <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
          <p className="text-xs text-[#A3A6AE]">Assistências · MVP</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold text-[#D4AF37] tabular-nums flex items-baseline gap-2">
            <span>{summary.totalAssists}</span>
            <span className="text-lg font-semibold text-[#A3A6AE]">
              · {summary.totalMvpAwards}
            </span>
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
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
        >
          {visiblePlayers.map((player) => {
            const positionLabel = normalizePlayerPosition(player.position);
            const mvpCount = player.mvpAwards ?? 0;
            const efficiency = calculatePlayerEfficiency(player);
            const chartData = buildPlayerPerformanceChartData(player, benchmarks);
            const efficiencyNote =
              efficiency.gamesPlayed > 0
                ? `${efficiency.minutesPerGame}'/jogo · ${efficiency.goalContributions} G+A`
                : 'Sem jogos';

            return (
              <article
                key={player.id}
                data-testid={`squad-card-${player.id}`}
                className="bg-[#14161B] border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors hover:border-[#D4AF37]/45"
              >
                {/* Athlete Portrait / Kit + Identity */}
                <div className="flex items-start gap-3.5 sm:gap-4">
                  <PlayerAvatar player={player} size="lg" />

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#A3A6AE]">
                      <span className="font-medium text-[#D4AF37]">{positionLabel}</span>
                      {player.neighborhood ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{player.neighborhood}</span>
                        </>
                      ) : null}
                      {mvpCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#F4F2EC] tabular-nums">
                            <Award className="w-3 h-3 text-[#D4AF37]" aria-hidden="true" />
                            {mvpCount}x MVP
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-xl font-bold text-[#F4F2EC] leading-tight">
                      {player.name}
                    </h2>

                    {player.nickname ? (
                      <p className="text-xs text-[#A3A6AE]">
                        &ldquo;{player.nickname}&rdquo;
                      </p>
                    ) : null}

                    {player.highlights && (
                      <p className="text-xs text-[#A3A6AE] line-clamp-2 pt-0.5 leading-relaxed">
                        {player.highlights}
                      </p>
                    )}
                  </div>
                </div>

                {/* Individual Recharts Performance Chart + Drill-Down Trigger */}
                <PlayerPerformanceChart
                  playerId={player.id}
                  playerName={player.name}
                  data={chartData}
                  efficiencyNote={efficiencyNote}
                  headerAction={
                    <button
                      type="button"
                      onClick={() => setSelectedPlayerId(player.id)}
                      aria-label={`Ver análise detalhada de ${player.name}`}
                      className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[#0B0C0E] border border-white/10 hover:border-[#D4AF37] text-[11px] font-semibold text-[#D4AF37] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Análise</span>
                    </button>
                  }
                />
              </article>
            );
          })}
        </div>
      )}

      <PlayerPerformanceModal
        player={selectedPlayer}
        data={selectedPlayerChartData}
        onClose={() => setSelectedPlayerId(null)}
      />
    </section>
  );
}

