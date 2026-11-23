import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowLeft, Plus, Save } from 'lucide-react';
import {
  Locality,
  MatchItem,
  MatchStatus,
  MerchReservation,
  ReservationStatus,
} from '../types';
import {
  formatMatchDatePt,
  formatScoreLine,
  validateMatchScoreUpdate,
} from '../utils/clubLogic';

interface BackofficeViewProps {
  user: User | null;
  isAdmin: boolean;
  matches: MatchItem[];
  reservations: MerchReservation[];
  onUpdateMatch: (
    matchId: string,
    updates: {
      homeScore: number;
      awayScore: number;
      status: MatchStatus;
      mvpVotingOpen: boolean;
    },
  ) => Promise<void>;
  onAddMatch: (match: Omit<MatchItem, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateReservationStatus: (
    reservationId: string,
    status: ReservationStatus,
  ) => Promise<void>;
  onSwitchToFanApp: () => void;
}

export function BackofficeView({
  user,
  isAdmin,
  matches,
  reservations,
  onUpdateMatch,
  onAddMatch,
  onUpdateReservationStatus,
  onSwitchToFanApp,
}: BackofficeViewProps) {
  const [selectedMatchId, setSelectedMatchId] = useState<string>(matches[0]?.id || 'sq-final');
  const activeMatch = matches.find((m) => m.id === selectedMatchId) || matches[0];

  const [editHomeScore, setEditHomeScore] = useState<number>(activeMatch?.homeScore ?? 0);
  const [editAwayScore, setEditAwayScore] = useState<number>(activeMatch?.awayScore ?? 0);
  const [editStatus, setEditStatus] = useState<MatchStatus>(activeMatch?.status ?? 'scheduled');
  const [editMvpOpen, setEditMvpOpen] = useState<boolean>(activeMatch?.mvpVotingOpen ?? false);
  const [backofficeMsg, setBackofficeMsg] = useState<string | null>(null);
  const [backofficeErr, setBackofficeErr] = useState<string | null>(null);

  const [showNewMatchForm, setShowNewMatchForm] = useState(false);
  const [newOpponent, setNewOpponent] = useState('');
  const [newCompetition, setNewCompetition] = useState('Socca Qualifying Porto S2');
  const [newLocality, setNewLocality] = useState<Locality>('Ermesinde');
  const [newVenueName, setNewVenueName] = useState('Campo da Travagem');
  const [newVenueAddress, setNewVenueAddress] = useState('Rua da Travagem, 4445 Ermesinde');
  const [newDateIso, setNewDateIso] = useState('2026-12-06T18:00');

  useEffect(() => {
    if (activeMatch) {
      setEditHomeScore(activeMatch.homeScore);
      setEditAwayScore(activeMatch.awayScore);
      setEditStatus(activeMatch.status);
      setEditMvpOpen(activeMatch.mvpVotingOpen);
    }
  }, [activeMatch]);

  const handleSaveMatchUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatch) return;
    setBackofficeErr(null);
    setBackofficeMsg(null);

    const validation = validateMatchScoreUpdate(editHomeScore, editAwayScore, editStatus);
    if (!validation.valid) {
      setBackofficeErr(validation.error || 'Valores inválidos.');
      return;
    }

    await onUpdateMatch(activeMatch.id, {
      homeScore: editHomeScore,
      awayScore: editAwayScore,
      status: editStatus,
      mvpVotingOpen: editMvpOpen,
    });
    const updatedLine = formatScoreLine({
      ...activeMatch,
      homeScore: editHomeScore,
      awayScore: editAwayScore,
      status: editStatus,
    });
    setBackofficeMsg(
      `Resultado publicado na App de Adeptos: ${updatedLine.homeTeam} ${editHomeScore} - ${editAwayScore} ${updatedLine.awayTeam}.`,
    );
  };

  const handleCreateFixture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newOpponent.trim().length < 2) {
      setBackofficeErr('Indica o nome do clube adversário.');
      return;
    }
    await onAddMatch({
      opponent: newOpponent.trim(),
      competition: newCompetition.trim() || 'Liga Popular Grande Porto',
      isHome: newLocality !== 'Visitante',
      dateIso: newDateIso,
      venueName: newVenueName.trim(),
      venueAddress: newVenueAddress.trim(),
      locality: newLocality,
      homeScore: 0,
      awayScore: 0,
      status: 'scheduled',
      mvpVotingOpen: false,
    });
    setNewOpponent('');
    setShowNewMatchForm(false);
    setBackofficeMsg('Novo jogo adicionado ao calendário da App de Adeptos.');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <section id="backoffice" aria-labelledby="backoffice-heading" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onSwitchToFanApp}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D4AF37] hover:text-[#E5C158] mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Voltar à App de Adeptos
            </button>
            <h1
              id="backoffice-heading"
              className="font-display text-3xl sm:text-4xl font-bold text-[#F4F2EC]"
            >
              Backoffice de Resultados e Gestão
            </h1>
            <p className="text-sm text-[#A3A6AE]">
              {isAdmin
                ? `Sessão de Direção ativa (${user?.email}) — alterações sincronizadas na nuvem Firebase e na App.`
                : 'Modo de demonstração imediata ativo — as alterações atualizam o Match Center da App em direto.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowNewMatchForm((v) => !v)}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1C1F26] text-[#F4F2EC] border border-white/15 hover:border-[#D4AF37] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
            {showNewMatchForm ? 'Fechar Formulário' : 'Novo Jogo no Calendário'}
          </button>
        </div>

        {showNewMatchForm && (
          <form
            onSubmit={handleCreateFixture}
            className="bg-[#14161B] border border-[#D4AF37]/40 rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            <div className="space-y-1">
              <label htmlFor="new-opponent" className="block text-xs text-[#A3A6AE]">
                Adversário
              </label>
              <input
                id="new-opponent"
                type="text"
                placeholder="Ex: Leça do Balio FC"
                value={newOpponent}
                onChange={(e) => setNewOpponent(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="new-comp" className="block text-xs text-[#A3A6AE]">
                Competição
              </label>
              <input
                id="new-comp"
                type="text"
                value={newCompetition}
                onChange={(e) => setNewCompetition(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="new-date" className="block text-xs text-[#A3A6AE]">
                Data e Hora
              </label>
              <input
                id="new-date"
                type="datetime-local"
                value={newDateIso}
                onChange={(e) => setNewDateIso(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="new-locality" className="block text-xs text-[#A3A6AE]">
                Localidade
              </label>
              <select
                id="new-locality"
                value={newLocality}
                onChange={(e) => setNewLocality(e.target.value as Locality)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
              >
                <option value="Ermesinde">Ermesinde</option>
                <option value="Porto">Porto</option>
                <option value="Trofa">Trofa</option>
                <option value="Maia">Maia</option>
                <option value="Visitante">Visitante</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="new-venue" className="block text-xs text-[#A3A6AE]">
                Nome do Campo
              </label>
              <input
                id="new-venue"
                type="text"
                value={newVenueName}
                onChange={(e) => setNewVenueName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="new-addr" className="block text-xs text-[#A3A6AE]">
                Morada do Campo
              </label>
              <input
                id="new-addr"
                type="text"
                value={newVenueAddress}
                onChange={(e) => setNewVenueAddress(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C158] transition-colors"
              >
                Publicar Jogo na App
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Score Editor */}
          <form
            onSubmit={handleSaveMatchUpdate}
            className="lg:col-span-7 bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-5"
          >
            <div className="space-y-1.5">
              <label htmlFor="bo-match-select" className="block text-xs font-medium text-[#A3A6AE]">
                Selecionar Jogo para Atualizar
              </label>
              <select
                id="bo-match-select"
                value={selectedMatchId}
                onChange={(e) => {
                  setSelectedMatchId(e.target.value);
                  setBackofficeMsg(null);
                  setBackofficeErr(null);
                }}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] focus:outline-none focus:border-[#D4AF37]"
              >
                {matches.map((m) => {
                  const line = formatScoreLine(m);
                  return (
                    <option key={m.id} value={m.id}>
                      {line.homeTeam} vs {line.awayTeam} ({formatMatchDatePt(m.dateIso)})
                    </option>
                  );
                })}
              </select>
            </div>

            {activeMatch && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 items-end">
                <div className="space-y-1.5">
                  <label htmlFor="bo-home-score" className="block text-xs font-medium text-[#A3A6AE] truncate">
                    Golos {formatScoreLine(activeMatch).homeTeam}
                  </label>
                  <input
                    id="bo-home-score"
                    type="number"
                    min={0}
                    max={99}
                    value={editHomeScore}
                    onChange={(e) => setEditHomeScore(Number(e.target.value))}
                    className="w-full min-h-[48px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-xl font-mono font-semibold text-[#F4F2EC] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bo-away-score" className="block text-xs font-medium text-[#A3A6AE] truncate">
                    Golos {formatScoreLine(activeMatch).awayTeam}
                  </label>
                  <input
                    id="bo-away-score"
                    type="number"
                    min={0}
                    max={99}
                    value={editAwayScore}
                    onChange={(e) => setEditAwayScore(Number(e.target.value))}
                    className="w-full min-h-[48px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-xl font-mono font-semibold text-[#F4F2EC] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="col-span-2 sm:col-span-1 space-y-1.5">
                  <label htmlFor="bo-status" className="block text-xs font-medium text-[#A3A6AE]">
                    Estado do Jogo
                  </label>
                  <select
                    id="bo-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as MatchStatus)}
                    className="w-full min-h-[48px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="scheduled">Agendado</option>
                    <option value="live">Em Curso</option>
                    <option value="finished">Terminado</option>
                  </select>
                </div>
              </div>
            )}

            <label className="flex items-center gap-3 text-sm text-[#F4F2EC] cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={editMvpOpen}
                onChange={(e) => setEditMvpOpen(e.target.checked)}
                className="w-4 h-4 accent-[#D4AF37]"
              />
              <span>Votação &ldquo;Homem do Jogo&rdquo; aberta na App de Adeptos</span>
            </label>

            {backofficeErr && (
              <p role="alert" className="text-xs text-red-400">
                {backofficeErr}
              </p>
            )}
            {backofficeMsg && (
              <p role="status" className="text-xs text-[#D4AF37]">
                {backofficeMsg}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C158] transition-colors inline-flex items-center gap-2"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                Guardar e Publicar na App
              </button>
              <button
                type="button"
                onClick={onSwitchToFanApp}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1C1F26] text-[#F4F2EC] border border-white/10 hover:border-[#D4AF37] text-sm font-medium transition-colors"
              >
                Ver na App de Adeptos
              </button>
            </div>
          </form>

          {/* Backoffice Operations Summary: Merch Reservations */}
          <div className="lg:col-span-5 bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-[#F4F2EC]">
                Reservas da Loja ({reservations.length})
              </h2>
              <span className="text-xs text-[#A3A6AE]">Gestão de Levantamento</span>
            </div>
            <div className="divide-y divide-white/8 max-h-80 overflow-y-auto">
              {reservations.map((res) => (
                <div key={res.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#F4F2EC] truncate">
                      {res.fanName} · {res.quantity}x {res.itemName} ({res.size})
                    </p>
                    <p className="text-[#A3A6AE] truncate">
                      {res.fanContact} · {res.pickupLocality}
                    </p>
                  </div>
                  <select
                    aria-label={`Estado da reserva de ${res.fanName}`}
                    value={res.status}
                    onChange={(e) =>
                      onUpdateReservationStatus(res.id, e.target.value as ReservationStatus)
                    }
                    className="px-2 py-1.5 rounded-md bg-[#0B0C0E] border border-white/15 text-xs text-[#D4AF37] shrink-0"
                  >
                    <option value="pending">Pendente</option>
                    <option value="confirmed">Confirmada</option>
                    <option value="picked_up">Entregue</option>
                  </select>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
