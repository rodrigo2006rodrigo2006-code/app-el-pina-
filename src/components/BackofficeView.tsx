import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Minus,
  Play,
  Plus,
  Save,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ADMIN_EMAIL } from '../firebase';
import { SOCCA_S2_STANDINGS } from '../data/seedData';
import {
  AdminAccount,
  AdminActivationRecord,
  AdminRole,
  BackofficeTab,
  ClubUserView,
  HighlightAction,
  HighlightClip,
  Locality,
  MatchHighlightFeed,
  MatchItem,
  MatchStatus,
  MerchReservation,
  Player,
  PlayerPosition,
  ReservationStatus,
} from '../types';
import {
  AdminAccountInput,
  HighlightClipInput,
  MAX_PLAYER_PHOTO_URL_LENGTH,
  VALID_ADMIN_ROLES,
  VALID_LOCALITIES,
  VALID_PLAYER_POSITIONS,
  ValidatedSquadPlayer,
  calculateClubRecord,
  computeSquareCropMetrics,
  formatMatchDatePt,
  formatScoreLine,
  getHighlightActionLabel,
  getMatchStatusLabel,
  isValidPlayerPhotoUrl,
  normalizeEmail,
  parseSportVideoGameId,
  validateAdminAccountInput,
  validateHighlightClipInput,
  validateHighlightFeedInput,
  validateNewMatchInput,
  validateSquadPlayerInput,
} from '../utils/clubLogic';
import { TeamBadge } from './TeamBadge';

const CLUB_PORTRAIT_PRESETS: ReadonlyArray<{ label: string; url: string }> = [
  { label: 'Retrato #28', url: '/assets/team/hopandroll-retrato-28.jpg' },
  { label: 'Retrato #14', url: '/assets/team/hopandroll-retrato-14.jpg' },
  { label: 'Guarda-Redes', url: '/assets/team/hopandroll-guardaredes.jpg' },
  { label: 'Festejo #28', url: '/assets/team/pintorrolas-festejo-28.jpg' },
  { label: 'Remate #17', url: '/assets/team/pintorrolas-remate-17.jpg' },
  { label: 'Remate #7', url: '/assets/team/hopandroll-remate-7.jpg' },
  { label: 'Defesa', url: '/assets/team/hopandroll-defesa.jpg' },
  { label: 'Capitão', url: '/assets/team/pintorrolas-capitao-fairplay.jpg' },
];

async function compressPlayerPortraitFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler o ficheiro de imagem.'));
      el.src = objectUrl;
    });

    const attempts: Array<{ size: number; quality: number }> = [
      { size: 256, quality: 0.76 },
      { size: 224, quality: 0.68 },
      { size: 192, quality: 0.58 },
      { size: 160, quality: 0.5 },
    ];

    for (const attempt of attempts) {
      const metrics = computeSquareCropMetrics(img.naturalWidth, img.naturalHeight, attempt.size);
      const canvas = document.createElement('canvas');
      canvas.width = metrics.targetSize;
      canvas.height = metrics.targetSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('O navegador não suporta processamento de imagem.');
      }
      ctx.drawImage(
        img,
        metrics.sx,
        metrics.sy,
        metrics.sSize,
        metrics.sSize,
        0,
        0,
        metrics.targetSize,
        metrics.targetSize,
      );
      const dataUrl = canvas.toDataURL('image/jpeg', attempt.quality);
      if (dataUrl.length <= MAX_PLAYER_PHOTO_URL_LENGTH) {
        return dataUrl;
      }
    }

    throw new Error('A imagem continua demasiado pesada após compressão. Tenta outra foto.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

interface BackofficeViewProps {
  user: ClubUserView | null;
  isOwner: boolean;
  isAdmin: boolean;
  adminRole: AdminRole | null;
  initialTab?: BackofficeTab;
  matches: MatchItem[];
  players: Player[];
  highlightsByMatch: Record<string, MatchHighlightFeed>;
  reservations: MerchReservation[];
  adminAccounts: AdminAccount[];
  adminActivations: AdminActivationRecord[];
  onUpdateMatch: (
    matchId: string,
    updates: {
      homeScore: number;
      awayScore: number;
      status: MatchStatus;
      mvpVotingOpen: boolean;
      opponent?: string;
      competition?: string;
      isHome?: boolean;
      dateIso?: string;
      venueName?: string;
      venueAddress?: string;
      locality?: Locality;
    },
  ) => Promise<void>;
  onAddMatch: (match: Omit<MatchItem, 'id' | 'updatedAt'>) => Promise<MatchItem>;
  onDeleteMatch: (matchId: string) => Promise<void>;
  onUpsertPlayer: (player: ValidatedSquadPlayer & { id?: string }) => Promise<Player>;
  onRemovePlayer: (playerId: string) => Promise<void>;
  onSaveHighlightFeed: (input: {
    matchId: string;
    sportVideoUrl: string;
    posterUrl?: string;
  }) => Promise<unknown>;
  onAddHighlightClip: (input: HighlightClipInput) => Promise<HighlightClip>;
  onDeleteHighlightClip: (clipId: string) => Promise<void>;
  onImportSportVideoClips: (
    matchId: string,
    sportVideoUrl: string,
    fallbackOpponent: string,
  ) => Promise<{ importedCount: number }>;
  onUpdateReservationStatus: (
    reservationId: string,
    status: ReservationStatus,
  ) => Promise<void>;
  onCreateAdminAccount: (
    input: AdminAccountInput,
  ) => Promise<{ account: AdminAccount; authProvisioned: boolean }>;
  onUpdateAdminAccount: (
    inviteId: string,
    updates: { displayName?: string; role?: AdminRole; active?: boolean },
  ) => Promise<void>;
  onDeleteAdminAccount: (inviteId: string) => Promise<void>;
  onSwitchToFanApp: () => void;
}

const LEAGUE_OPPONENTS = SOCCA_S2_STANDINGS.filter((r) => !r.isClub).map((r) => r.teamName);

function toDatetimeLocalValue(iso: string): string {
  if (!iso) return '2026-12-06T18:00';
  return iso.slice(0, 16);
}

export function BackofficeView({
  user,
  isOwner,
  isAdmin,
  adminRole,
  initialTab = 'matches',
  matches,
  players,
  highlightsByMatch,
  reservations,
  adminAccounts,
  adminActivations,
  onUpdateMatch,
  onAddMatch,
  onDeleteMatch,
  onUpsertPlayer,
  onRemovePlayer,
  onSaveHighlightFeed,
  onAddHighlightClip,
  onDeleteHighlightClip,
  onImportSportVideoClips,
  onUpdateReservationStatus,
  onCreateAdminAccount,
  onUpdateAdminAccount,
  onDeleteAdminAccount,
  onSwitchToFanApp,
}: BackofficeViewProps) {
  const [activeTab, setActiveTab] = useState<BackofficeTab>(initialTab);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [showNewAdminPassword, setShowNewAdminPassword] = useState(false);
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('Administrador Geral');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [confirmDeleteAdminId, setConfirmDeleteAdminId] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // --- MATCHES STATE ---
  const [matchStatusFilter, setMatchStatusFilter] = useState<'all' | MatchStatus>('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string>(matches[0]?.id || 'sq-next');
  const activeMatch = useMemo(
    () => matches.find((m) => m.id === selectedMatchId) || matches[0] || null,
    [matches, selectedMatchId],
  );

  const [editOpponent, setEditOpponent] = useState('');
  const [editCompetition, setEditCompetition] = useState('');
  const [editIsHome, setEditIsHome] = useState(true);
  const [editDateIso, setEditDateIso] = useState('');
  const [editLocality, setEditLocality] = useState<Locality>('Ermesinde');
  const [editVenueName, setEditVenueName] = useState('');
  const [editVenueAddress, setEditVenueAddress] = useState('');
  const [editHomeScore, setEditHomeScore] = useState<number>(0);
  const [editAwayScore, setEditAwayScore] = useState<number>(0);
  const [editStatus, setEditStatus] = useState<MatchStatus>('scheduled');
  const [editMvpOpen, setEditMvpOpen] = useState<boolean>(false);
  const [confirmDeleteMatchId, setConfirmDeleteMatchId] = useState<string | null>(null);

  const [showNewMatchForm, setShowNewMatchForm] = useState(false);
  const [newOpponent, setNewOpponent] = useState('');
  const [newCompetition, setNewCompetition] = useState('Socca Qualifying Porto S2');
  const [newIsHome, setNewIsHome] = useState(true);
  const [newLocality, setNewLocality] = useState<Locality>('Ermesinde');
  const [newVenueName, setNewVenueName] = useState('Campo da Travagem');
  const [newVenueAddress, setNewVenueAddress] = useState('Rua da Travagem, 4445 Ermesinde');
  const [newDateIso, setNewDateIso] = useState('2026-12-06T18:00');
  const [newStatus, setNewStatus] = useState<MatchStatus>('finished');
  const [newHomeScore, setNewHomeScore] = useState<number>(0);
  const [newAwayScore, setNewAwayScore] = useState<number>(0);
  const [newMvpOpen, setNewMvpOpen] = useState<boolean>(true);

  useEffect(() => {
    if (!activeMatch) return;
    setEditOpponent(activeMatch.opponent);
    setEditCompetition(activeMatch.competition);
    setEditIsHome(activeMatch.isHome);
    setEditDateIso(toDatetimeLocalValue(activeMatch.dateIso));
    setEditLocality(activeMatch.locality);
    setEditVenueName(activeMatch.venueName);
    setEditVenueAddress(activeMatch.venueAddress);
    setEditHomeScore(activeMatch.homeScore);
    setEditAwayScore(activeMatch.awayScore);
    setEditStatus(activeMatch.status);
    setEditMvpOpen(activeMatch.mvpVotingOpen);
    setConfirmDeleteMatchId(null);
  }, [activeMatch]);

  // --- SQUAD STATE ---
  const [squadSearch, setSquadSearch] = useState('');
  const [squadPosFilter, setSquadPosFilter] = useState<'Todos' | PlayerPosition>('Todos');
  const [showPlayerForm, setShowPlayerForm] = useState(false);
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState('');
  const [playerNickname, setPlayerNickname] = useState('');
  const [playerNumber, setPlayerNumber] = useState<number>(10);
  const [playerPosition, setPlayerPosition] = useState<PlayerPosition>('Médio');
  const [playerNeighborhood, setPlayerNeighborhood] = useState('Palmilheira');
  const [playerGames, setPlayerGames] = useState<number>(0);
  const [playerMinutes, setPlayerMinutes] = useState<number>(0);
  const [playerGoals, setPlayerGoals] = useState<number>(0);
  const [playerAssists, setPlayerAssists] = useState<number>(0);
  const [playerMvpAwards, setPlayerMvpAwards] = useState<number>(0);
  const [playerHighlights, setPlayerHighlights] = useState('');
  const [playerPhotoUrl, setPlayerPhotoUrl] = useState('');
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmRemovePlayerId, setConfirmRemovePlayerId] = useState<string | null>(null);

  // --- HIGHLIGHTS STATE ---
  const [highlightMatchId, setHighlightMatchId] = useState<string>(matches[0]?.id || 'sq-j9');
  const highlightTargetMatch = useMemo(
    () => matches.find((m) => m.id === highlightMatchId) || matches[0] || null,
    [highlightMatchId, matches],
  );
  const currentHighlightFeed = highlightTargetMatch
    ? highlightsByMatch[highlightTargetMatch.id]
    : undefined;

  const [feedUrl, setFeedUrl] = useState('');
  const [feedPosterUrl, setFeedPosterUrl] = useState('');
  const [importingFeed, setImportingFeed] = useState(false);

  const [clipAction, setClipAction] = useState<HighlightAction>('Goal');
  const [clipMinute, setClipMinute] = useState<number>(15);
  const [clipScoreLabel, setClipScoreLabel] = useState('1 - 0');
  const [clipIsClub, setClipIsClub] = useState<boolean>(true);
  const [clipTeamLabel, setClipTeamLabel] = useState("El Pina d'Or FC");
  const [clipDurationSec, setClipDurationSec] = useState<number>(20);
  const [clipPlaybackUrl, setClipPlaybackUrl] = useState('');
  const [clipThumbnailUrl, setClipThumbnailUrl] = useState('');
  const [confirmDeleteClipId, setConfirmDeleteClipId] = useState<string | null>(null);

  useEffect(() => {
    setFeedUrl(currentHighlightFeed?.sportVideoUrl || '');
    setFeedPosterUrl(currentHighlightFeed?.posterUrl || '');
    if (highlightTargetMatch) {
      setClipTeamLabel(clipIsClub ? "El Pina d'Or FC" : highlightTargetMatch.opponent);
    }
    setConfirmDeleteClipId(null);
  }, [currentHighlightFeed, highlightTargetMatch, clipIsClub]);

  // --- SHOP RESERVATIONS STATE ---
  const [resFilter, setResFilter] = useState<'all' | ReservationStatus>('all');
  const [resSearch, setResSearch] = useState('');

  const clearAlerts = () => {
    setFeedbackMsg(null);
    setErrorMsg(null);
  };

  // Computed KPIs
  const clubRecord = useMemo(() => calculateClubRecord(matches), [matches]);
  const totalHighlightClips = useMemo(
    () =>
      Object.values(highlightsByMatch).reduce((sum, feed) => sum + feed.clips.length, 0),
    [highlightsByMatch],
  );
  const pendingReservationsCount = useMemo(
    () => reservations.filter((r) => r.status === 'pending').length,
    [reservations],
  );
  const totalReservationsEur = useMemo(
    () => reservations.reduce((sum, r) => sum + r.totalEur, 0),
    [reservations],
  );

  const filteredMatches = useMemo(() => {
    if (matchStatusFilter === 'all') return matches;
    return matches.filter((m) => m.status === matchStatusFilter);
  }, [matchStatusFilter, matches]);

  const filteredPlayers = useMemo(() => {
    const q = squadSearch.trim().toLowerCase();
    return players.filter((p) => {
      if (squadPosFilter !== 'Todos' && p.position !== squadPosFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.nickname || '').toLowerCase().includes(q) ||
        String(p.number).includes(q)
      );
    });
  }, [players, squadPosFilter, squadSearch]);

  const filteredReservations = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return reservations.filter((r) => {
      if (resFilter !== 'all' && r.status !== resFilter) return false;
      if (!q) return true;
      return (
        r.fanName.toLowerCase().includes(q) ||
        r.itemName.toLowerCase().includes(q) ||
        r.fanContact.toLowerCase().includes(q)
      );
    });
  }, [resFilter, resSearch, reservations]);

  // --- HANDLERS: MATCHES ---
  const handleSaveMatchUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMatch) return;
    clearAlerts();

    const validation = validateNewMatchInput({
      opponent: editOpponent,
      competition: editCompetition,
      isHome: editIsHome,
      dateIso: editDateIso,
      venueName: editVenueName,
      venueAddress: editVenueAddress,
      locality: editLocality,
      homeScore: editHomeScore,
      awayScore: editAwayScore,
      status: editStatus,
      mvpVotingOpen: editMvpOpen,
    });

    if (!validation.valid || !validation.data) {
      setErrorMsg(validation.error || 'Valores do jogo inválidos.');
      return;
    }

    await onUpdateMatch(activeMatch.id, validation.data);
    const updatedLine = formatScoreLine({
      isHome: validation.data.isHome,
      opponent: validation.data.opponent,
      homeScore: validation.data.homeScore,
      awayScore: validation.data.awayScore,
      status: validation.data.status,
    });
    setFeedbackMsg(
      `Jogo atualizado e publicado: ${updatedLine.homeTeam} ${updatedLine.scoreLabel} ${updatedLine.awayTeam}.`,
    );
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    const validation = validateNewMatchInput({
      opponent: newOpponent,
      competition: newCompetition,
      isHome: newIsHome,
      dateIso: newDateIso,
      venueName: newVenueName,
      venueAddress: newVenueAddress,
      locality: newLocality,
      homeScore: newHomeScore,
      awayScore: newAwayScore,
      status: newStatus,
      mvpVotingOpen: newMvpOpen,
    });

    if (!validation.valid || !validation.data) {
      setErrorMsg(validation.error || 'Verifica os dados do novo jogo.');
      return;
    }

    const created = await onAddMatch(validation.data);
    setSelectedMatchId(created.id);
    setHighlightMatchId(created.id);
    setNewOpponent('');
    setNewHomeScore(0);
    setNewAwayScore(0);
    setShowNewMatchForm(false);
    const line = formatScoreLine(created);
    setFeedbackMsg(
      `Novo jogo publicado: ${line.homeTeam} ${line.scoreLabel} ${line.awayTeam}.`,
    );
  };

  const handleConfirmDeleteMatch = async (matchId: string) => {
    clearAlerts();
    await onDeleteMatch(matchId);
    setConfirmDeleteMatchId(null);
    const fallback = matches.find((m) => m.id !== matchId);
    if (fallback) setSelectedMatchId(fallback.id);
    setFeedbackMsg('Jogo removido do calendário do clube.');
  };

  // --- HANDLERS: SQUAD ---
  const resetPlayerForm = () => {
    setEditingPlayerId(null);
    setPlayerName('');
    setPlayerNickname('');
    setPlayerNumber(0);
    setPlayerPosition('Médio');
    setPlayerNeighborhood('Palmilheira');
    setPlayerGames(0);
    setPlayerMinutes(0);
    setPlayerGoals(0);
    setPlayerAssists(0);
    setPlayerMvpAwards(0);
    setPlayerHighlights('');
    setPlayerPhotoUrl('');
    setPhotoProcessing(false);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  };

  const handleStartEditPlayer = (player: Player) => {
    clearAlerts();
    setEditingPlayerId(player.id);
    setPlayerName(player.name);
    setPlayerNickname(player.nickname || '');
    setPlayerNumber(player.number);
    setPlayerPosition(
      (VALID_PLAYER_POSITIONS as readonly string[]).includes(player.position)
        ? (player.position as PlayerPosition)
        : 'Médio',
    );
    setPlayerNeighborhood(player.neighborhood || '');
    setPlayerGames(player.gamesPlayed ?? 0);
    setPlayerMinutes(player.minutesPlayed ?? (player.gamesPlayed ?? 0) * 40);
    setPlayerGoals(player.goals ?? 0);
    setPlayerAssists(player.assists ?? 0);
    setPlayerMvpAwards(player.mvpAwards ?? 0);
    setPlayerHighlights(player.highlights || '');
    setPlayerPhotoUrl(player.photoUrl || '');
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
    setShowPlayerForm(true);
  };

  const handlePlayerPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearAlerts();

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Seleciona um ficheiro de imagem válido (JPG, PNG ou WebP).');
      return;
    }

    setPhotoProcessing(true);
    try {
      const compressedDataUrl = await compressPlayerPortraitFile(file);
      setPlayerPhotoUrl(compressedDataUrl);
      setFeedbackMsg('Foto preparada e otimizada para guardar no plantel.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao processar a foto.');
    } finally {
      setPhotoProcessing(false);
      if (photoInputRef.current) {
        photoInputRef.current.value = '';
      }
    }
  };

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    const check = validateSquadPlayerInput({
      name: playerName,
      nickname: playerNickname,
      number: playerNumber,
      position: playerPosition,
      neighborhood: playerNeighborhood,
      gamesPlayed: playerGames,
      minutesPlayed: playerMinutes,
      goals: playerGoals,
      assists: playerAssists,
      mvpAwards: playerMvpAwards,
      highlights: playerHighlights,
      photoUrl: playerPhotoUrl,
    });

    if (!check.valid || !check.data) {
      setErrorMsg(check.error || 'Verifica os dados do atleta.');
      return;
    }

    const saved = await onUpsertPlayer({
      ...check.data,
      id: editingPlayerId ?? undefined,
    });
    setShowPlayerForm(false);
    resetPlayerForm();
    setFeedbackMsg(
      editingPlayerId
        ? `Atleta "${saved.name}" atualizado no plantel oficial.`
        : `"${saved.name}" (#${saved.number}) adicionado ao plantel oficial e disponível na votação MVP.`,
    );
  };

  const handleConfirmRemovePlayer = async (player: Player) => {
    clearAlerts();
    await onRemovePlayer(player.id);
    setConfirmRemovePlayerId(null);
    setFeedbackMsg(`"${player.name}" removido do plantel ativo.`);
  };

  // --- HANDLERS: HIGHLIGHTS ---
  const handleSaveFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!highlightTargetMatch) return;
    clearAlerts();

    const check = validateHighlightFeedInput({
      matchId: highlightTargetMatch.id,
      sportVideoUrl: feedUrl,
      posterUrl: feedPosterUrl,
    });
    if (!check.valid) {
      setErrorMsg(check.error || 'Link SPORT.VIDEO inválido.');
      return;
    }

    try {
      await onSaveHighlightFeed({
        matchId: highlightTargetMatch.id,
        sportVideoUrl: feedUrl,
        posterUrl: feedPosterUrl,
      });
      setFeedbackMsg(
        `Link SPORT.VIDEO guardado para ${formatScoreLine(highlightTargetMatch).homeTeam} vs ${formatScoreLine(highlightTargetMatch).awayTeam}.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao guardar link SPORT.VIDEO.');
    }
  };

  const handleImportSportVideo = async () => {
    if (!highlightTargetMatch) return;
    clearAlerts();
    setImportingFeed(true);
    try {
      const res = await onImportSportVideoClips(
        highlightTargetMatch.id,
        feedUrl,
        highlightTargetMatch.opponent,
      );
      setFeedbackMsg(
        res.importedCount > 0
          ? `Importados ${res.importedCount} lances oficiais do SPORT.VIDEO para este jogo.`
          : 'Ligação SPORT.VIDEO guardada, mas não devolveu clips individuais.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} Podes guardar o link SPORT.VIDEO e adicionar os lances em vídeo manualmente abaixo.`
          : 'Não foi possível importar automaticamente os clips. Adiciona os lances manualmente abaixo.',
      );
    } finally {
      setImportingFeed(false);
    }
  };

  const handleAddClip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!highlightTargetMatch) return;
    clearAlerts();

    const check = validateHighlightClipInput({
      matchId: highlightTargetMatch.id,
      action: clipAction,
      minute: clipMinute,
      scoreLabel: clipScoreLabel,
      teamLabel: clipTeamLabel,
      isClub: clipIsClub,
      durationSec: clipDurationSec,
      playbackUrl: clipPlaybackUrl,
      thumbnailUrl: clipThumbnailUrl,
    });

    if (!check.valid) {
      setErrorMsg(check.error || 'Verifica os dados do lance.');
      return;
    }

    try {
      await onAddHighlightClip(check.data!);
      setClipPlaybackUrl('');
      setClipThumbnailUrl('');
      setFeedbackMsg(
        `Lance (${getHighlightActionLabel(clipAction)} aos ${clipMinute}') adicionado aos Melhores Momentos.`,
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao guardar lance.');
    }
  };

  const handleConfirmDeleteClip = async (clipId: string) => {
    clearAlerts();
    await onDeleteHighlightClip(clipId);
    setConfirmDeleteClipId(null);
    setFeedbackMsg('Lance removido dos Melhores Momentos.');
  };

  const handleCreateAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    const check = validateAdminAccountInput(
      {
        displayName: newAdminName,
        email: newAdminEmail,
        role: newAdminRole,
        active: true,
        password: newAdminPassword,
      },
      adminAccounts.map((a) => a.email),
      ADMIN_EMAIL,
    );
    if (!check.valid || !check.data) {
      setErrorMsg(check.error || 'Verifica os dados da conta de administração.');
      return;
    }

    setSavingAdmin(true);
    try {
      const result = await onCreateAdminAccount(check.data);
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      setShowNewAdminPassword(false);
      setNewAdminRole('Administrador Geral');
      if (result.authProvisioned) {
        setFeedbackMsg(
          `Conta criada e ativada para ${result.account.email}! Já pode entrar na app com esse email e palavra-passe para aceder ao Backoffice.`,
        );
      } else {
        setFeedbackMsg(
          `Email ${result.account.email} autorizado! Assim que a pessoa iniciar sessão com Google, terá acesso ao Backoffice.`,
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível criar a conta de administração.',
      );
    } finally {
      setSavingAdmin(false);
    }
  };

  if (!isAdmin || !user) {
    return null;
  }

  const detectedGameId = parseSportVideoGameId(feedUrl);
  const currentClips = currentHighlightFeed?.clips || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <section id="backoffice" aria-labelledby="backoffice-heading" className="space-y-6">
        {/* Header */}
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
              Backoffice do Clube
            </h1>
            <p className="text-sm text-[#A3A6AE]">
              Sessão de {adminRole || 'Administração'} ativa ({user.email}) — gere resultados, plantel, melhores momentos em vídeo, loja e contas de administração.
            </p>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-[#A3A6AE]">
              Registo (Jogos Terminados)
            </p>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#F4F2EC] tabular-nums">
              {clubRecord.wins}V · {clubRecord.draws}E · {clubRecord.losses}D
            </p>
            <p className="text-xs text-[#A3A6AE] font-mono tabular-nums">
              {clubRecord.played} jogos · {matches.length} no calendário
            </p>
          </div>

          <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-[#A3A6AE]">
              Golos (GM : GS)
            </p>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#D4AF37] tabular-nums">
              {clubRecord.goalsFor}:{clubRecord.goalsAgainst}
            </p>
            <p className="text-xs text-[#A3A6AE] font-mono tabular-nums">
              Diferença {clubRecord.goalsFor - clubRecord.goalsAgainst >= 0 ? '+' : ''}
              {clubRecord.goalsFor - clubRecord.goalsAgainst}
            </p>
          </div>

          <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-[#A3A6AE]">
              Plantel Oficial
            </p>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#F4F2EC] tabular-nums">
              {players.length} atletas
            </p>
            <p className="text-xs text-[#A3A6AE]">
              Sincronizado com votação MVP
            </p>
          </div>

          <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 space-y-1">
            <p className="text-[11px] uppercase tracking-wider text-[#A3A6AE]">
              Momentos &amp; Loja
            </p>
            <p className="font-mono text-xl sm:text-2xl font-bold text-[#F4F2EC] tabular-nums">
              {totalHighlightClips} lances
            </p>
            <p className="text-xs text-[#D4AF37] font-mono tabular-nums">
              {pendingReservationsCount} reservas pendentes
            </p>
          </div>
        </div>

        {/* Backoffice Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Módulos do Backoffice"
          className="flex items-center gap-1.5 p-1 bg-[#14161B] rounded-xl border border-white/10 overflow-x-auto"
        >
          {[
            { id: 'matches' as const, label: 'Resultados & Jogos', icon: Calendar, count: matches.length },
            { id: 'squad' as const, label: 'Plantel', icon: Users, count: players.length },
            { id: 'highlights' as const, label: 'Melhores Momentos', icon: Film, count: totalHighlightClips },
            { id: 'shop' as const, label: 'Loja & Reservas', icon: ShoppingBag, count: reservations.length },
            {
              id: 'admins' as const,
              label: 'Contas Admin',
              icon: ShieldCheck,
              count: 1 + adminAccounts.filter((a) => a.active).length,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  clearAlerts();
                }}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                  active
                    ? 'bg-[#D4AF37] text-[#0B0C0E]'
                    : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded ${
                    active ? 'bg-[#0B0C0E]/15 text-[#0B0C0E]' : 'bg-[#0B0C0E] text-[#A3A6AE]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Global Status Feedback */}
        {errorMsg && (
          <div
            role="alert"
            className="bg-[#14161B] border border-red-500/40 rounded-xl px-4 py-3 text-xs text-red-400"
          >
            {errorMsg}
          </div>
        )}
        {feedbackMsg && (
          <div
            role="status"
            className="bg-[#14161B] border border-[#D4AF37]/40 rounded-xl px-4 py-3 text-xs text-[#D4AF37]"
          >
            {feedbackMsg}
          </div>
        )}

        {/* ================= TAB 1: RESULTADOS & JOGOS ================= */}
        {activeTab === 'matches' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-[#14161B] rounded-lg border border-white/10 overflow-x-auto">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'scheduled', label: 'Agendados' },
                    { id: 'live', label: 'Em Curso' },
                    { id: 'finished', label: 'Terminados' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMatchStatusFilter(f.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      matchStatusFilter === f.id
                        ? 'bg-[#D4AF37] text-[#0B0C0E]'
                        : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  clearAlerts();
                  setShowNewMatchForm((v) => !v);
                }}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {showNewMatchForm ? 'Fechar Formulário' : 'Adicionar Jogo ou Resultado'}
              </button>
            </div>

            {showNewMatchForm && (
              <form
                onSubmit={handleCreateMatch}
                className="bg-[#14161B] border border-[#D4AF37]/40 rounded-2xl p-6 space-y-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[#F4F2EC]">
                    Publicar Novo Jogo ou Resultado
                  </h2>
                  <span className="text-xs text-[#A3A6AE]">
                    Podes registar um próximo jogo ou lançar já o resultado final
                  </span>
                </div>

                {/* Quick Opponent Picker */}
                <div className="space-y-1.5">
                  <p className="text-xs text-[#A3A6AE]">Atalho — Equipas da Liga:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {LEAGUE_OPPONENTS.map((team) => (
                      <button
                        key={team}
                        type="button"
                        onClick={() => setNewOpponent(team)}
                        className={`px-2.5 py-1 rounded-md border text-xs transition-colors inline-flex items-center gap-1.5 ${
                          newOpponent === team
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#D4AF37]'
                            : 'bg-[#0B0C0E] border-white/10 text-[#A3A6AE] hover:text-[#F4F2EC]'
                        }`}
                      >
                        <TeamBadge teamName={team} size="xs" />
                        <span>{team}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label htmlFor="new-opponent" className="block text-xs text-[#A3A6AE]">
                      Adversário
                    </label>
                    <input
                      id="new-opponent"
                      type="text"
                      placeholder="Ex: Milheirós"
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
                    <label htmlFor="new-home-away" className="block text-xs text-[#A3A6AE]">
                      Condição (Casa / Fora)
                    </label>
                    <select
                      id="new-home-away"
                      value={newIsHome ? 'home' : 'away'}
                      onChange={(e) => setNewIsHome(e.target.value === 'home')}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    >
                      <option value="home">Casa (El Pina d&apos;Or FC primeiro)</option>
                      <option value="away">Visitante (Adversário primeiro)</option>
                    </select>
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
                      {VALID_LOCALITIES.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="new-status" className="block text-xs text-[#A3A6AE]">
                      Estado do Encontro
                    </label>
                    <select
                      id="new-status"
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value as MatchStatus)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    >
                      <option value="scheduled">Agendado</option>
                      <option value="live">Em Curso</option>
                      <option value="finished">Terminado</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="new-home-score" className="block text-xs text-[#A3A6AE]">
                      Golos {newIsHome ? "El Pina d'Or FC" : newOpponent || 'Casa'}
                    </label>
                    <input
                      id="new-home-score"
                      type="number"
                      min={0}
                      max={99}
                      value={newHomeScore}
                      onChange={(e) => setNewHomeScore(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="new-away-score" className="block text-xs text-[#A3A6AE]">
                      Golos {newIsHome ? newOpponent || 'Visitante' : "El Pina d'Or FC"}
                    </label>
                    <input
                      id="new-away-score"
                      type="number"
                      min={0}
                      max={99}
                      value={newAwayScore}
                      onChange={(e) => setNewAwayScore(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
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

                  <div className="sm:col-span-2 space-y-1">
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

                  <label className="flex items-center gap-3 text-sm text-[#F4F2EC] cursor-pointer min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={newMvpOpen}
                      onChange={(e) => setNewMvpOpen(e.target.checked)}
                      className="w-4 h-4 accent-[#D4AF37]"
                    />
                    <span>Abrir votação MVP</span>
                  </label>
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowNewMatchForm(false)}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1C1F26] text-[#A3A6AE] hover:text-[#F4F2EC] text-xs font-medium"
                  >
                    Cancelar
                  </button>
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
              {/* Match Picker List */}
              <div className="lg:col-span-5 bg-[#14161B] border border-white/10 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="font-display text-lg font-bold text-[#F4F2EC]">
                    Jogos no Calendário ({filteredMatches.length})
                  </h2>
                  <span className="text-[11px] text-[#A3A6AE]">Seleciona para editar</span>
                </div>

                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {filteredMatches.map((m) => {
                    const line = formatScoreLine(m);
                    const isSelected = m.id === activeMatch?.id;
                    const clipCount = highlightsByMatch[m.id]?.clips.length ?? 0;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMatchId(m.id);
                          clearAlerts();
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-colors space-y-1.5 ${
                          isSelected
                            ? 'bg-[#0B0C0E] border-[#D4AF37]'
                            : 'bg-[#0B0C0E]/50 border-white/8 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#A3A6AE]">
                          <span className="truncate">{m.competition}</span>
                          <span
                            className={`font-semibold shrink-0 ${
                              m.status === 'live'
                                ? 'text-[#D4AF37]'
                                : m.status === 'finished'
                                  ? 'text-[#F4F2EC]'
                                  : 'text-[#A3A6AE]'
                            }`}
                          >
                            {getMatchStatusLabel(m.status)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <TeamBadge teamName={m.opponent} size="xs" />
                            <span className="text-sm font-semibold text-[#F4F2EC] truncate">
                              {line.homeTeam} vs {line.awayTeam}
                            </span>
                          </div>
                          <span className="font-mono text-base font-bold text-[#D4AF37] tabular-nums shrink-0">
                            {line.scoreLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#A3A6AE]">
                          <span>{formatMatchDatePt(m.dateIso)}</span>
                          {clipCount > 0 && (
                            <span className="text-[#D4AF37] font-mono tabular-nums">
                              {clipCount} lances
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Full Match & Score Editor */}
              {activeMatch && (
                <form
                  onSubmit={handleSaveMatchUpdate}
                  className="lg:col-span-7 bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                    <div className="space-y-0.5">
                      <p className="text-xs text-[#D4AF37]">Editor de Resultado e Ficha</p>
                      <h2 className="font-display text-2xl font-bold text-[#F4F2EC]">
                        {formatScoreLine({
                          isHome: editIsHome,
                          opponent: editOpponent || activeMatch.opponent,
                          homeScore: editHomeScore,
                          awayScore: editAwayScore,
                          status: editStatus,
                        }).homeTeam}{' '}
                        vs{' '}
                        {formatScoreLine({
                          isHome: editIsHome,
                          opponent: editOpponent || activeMatch.opponent,
                          homeScore: editHomeScore,
                          awayScore: editAwayScore,
                          status: editStatus,
                        }).awayTeam}
                      </h2>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setHighlightMatchId(activeMatch.id);
                        setActiveTab('highlights');
                        clearAlerts();
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B0C0E] border border-[#D4AF37]/40 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5"
                    >
                      <Film className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Melhores Momentos ({highlightsByMatch[activeMatch.id]?.clips.length ?? 0})</span>
                    </button>
                  </div>

                  {/* Quick Live Score Stepper Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#0B0C0E] border border-white/10 rounded-xl p-4">
                    <div className="space-y-2">
                      <label htmlFor="bo-home-score" className="block text-xs font-medium text-[#A3A6AE] truncate">
                        Golos {editIsHome ? "El Pina d'Or FC" : editOpponent}
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Subtrair golo da casa"
                          onClick={() => setEditHomeScore((v) => Math.max(0, v - 1))}
                          className="min-h-[44px] min-w-[44px] rounded-lg bg-[#14161B] border border-white/15 hover:border-[#D4AF37] text-[#F4F2EC] flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <input
                          id="bo-home-score"
                          type="number"
                          min={0}
                          max={99}
                          value={editHomeScore}
                          onChange={(e) => setEditHomeScore(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/15 text-center text-2xl font-mono font-bold text-[#D4AF37] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                        />
                        <button
                          type="button"
                          aria-label="Adicionar golo da casa"
                          onClick={() => setEditHomeScore((v) => Math.min(99, v + 1))}
                          className="min-h-[44px] min-w-[44px] rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#0B0C0E] text-[#D4AF37] flex items-center justify-center font-bold"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="bo-away-score" className="block text-xs font-medium text-[#A3A6AE] truncate">
                        Golos {editIsHome ? editOpponent : "El Pina d'Or FC"}
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Subtrair golo do visitante"
                          onClick={() => setEditAwayScore((v) => Math.max(0, v - 1))}
                          className="min-h-[44px] min-w-[44px] rounded-lg bg-[#14161B] border border-white/15 hover:border-[#D4AF37] text-[#F4F2EC] flex items-center justify-center"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <input
                          id="bo-away-score"
                          type="number"
                          min={0}
                          max={99}
                          value={editAwayScore}
                          onChange={(e) => setEditAwayScore(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full min-h-[44px] px-3 rounded-lg bg-[#14161B] border border-white/15 text-center text-2xl font-mono font-bold text-[#D4AF37] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                        />
                        <button
                          type="button"
                          aria-label="Adicionar golo do visitante"
                          onClick={() => setEditAwayScore((v) => Math.min(99, v + 1))}
                          className="min-h-[44px] min-w-[44px] rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#0B0C0E] text-[#D4AF37] flex items-center justify-center font-bold"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Metadata Fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label htmlFor="bo-status" className="block text-xs text-[#A3A6AE]">
                        Estado do Jogo
                      </label>
                      <select
                        id="bo-status"
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as MatchStatus)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      >
                        <option value="scheduled">Agendado</option>
                        <option value="live">Em Curso</option>
                        <option value="finished">Terminado</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="bo-date" className="block text-xs text-[#A3A6AE]">
                        Data e Hora Local
                      </label>
                      <input
                        id="bo-date"
                        type="datetime-local"
                        value={editDateIso}
                        onChange={(e) => setEditDateIso(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="bo-opponent" className="block text-xs text-[#A3A6AE]">
                        Adversário
                      </label>
                      <input
                        id="bo-opponent"
                        type="text"
                        value={editOpponent}
                        onChange={(e) => setEditOpponent(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="bo-competition" className="block text-xs text-[#A3A6AE]">
                        Competição
                      </label>
                      <input
                        id="bo-competition"
                        type="text"
                        value={editCompetition}
                        onChange={(e) => setEditCompetition(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="bo-home-away" className="block text-xs text-[#A3A6AE]">
                        Casa / Visitante
                      </label>
                      <select
                        id="bo-home-away"
                        value={editIsHome ? 'home' : 'away'}
                        onChange={(e) => setEditIsHome(e.target.value === 'home')}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      >
                        <option value="home">Em Casa (El Pina d&apos;Or FC)</option>
                        <option value="away">Fora (Visitante)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="bo-locality" className="block text-xs text-[#A3A6AE]">
                        Localidade
                      </label>
                      <select
                        id="bo-locality"
                        value={editLocality}
                        onChange={(e) => setEditLocality(e.target.value as Locality)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      >
                        {VALID_LOCALITIES.map((loc) => (
                          <option key={loc} value={loc}>
                            {loc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="bo-venue" className="block text-xs text-[#A3A6AE]">
                        Nome do Campo
                      </label>
                      <input
                        id="bo-venue"
                        type="text"
                        value={editVenueName}
                        onChange={(e) => setEditVenueName(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="bo-addr" className="block text-xs text-[#A3A6AE]">
                        Morada
                      </label>
                      <input
                        id="bo-addr"
                        type="text"
                        value={editVenueAddress}
                        onChange={(e) => setEditVenueAddress(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-3 text-sm text-[#F4F2EC] cursor-pointer min-h-[44px]">
                    <input
                      type="checkbox"
                      checked={editMvpOpen}
                      onChange={(e) => setEditMvpOpen(e.target.checked)}
                      className="w-4 h-4 accent-[#D4AF37]"
                    />
                    <span>Votação &ldquo;Homem do Jogo&rdquo; aberta na App de Adeptos</span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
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

                    {confirmDeleteMatchId === activeMatch.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleConfirmDeleteMatch(activeMatch.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-500/20 border border-red-500/50 text-xs font-semibold text-red-300"
                        >
                          Confirmar Eliminação
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMatchId(null)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B0C0E] text-xs text-[#A3A6AE]"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMatchId(activeMatch.id)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs text-[#A3A6AE] hover:text-red-400 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Eliminar Jogo
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: PLANTEL (JOGADORES) ================= */}
        {activeTab === 'squad' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search
                    className="w-4 h-4 text-[#A3A6AE] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    placeholder="Procurar jogador ou dorsal..."
                    value={squadSearch}
                    onChange={(e) => setSquadSearch(e.target.value)}
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[#14161B] border border-white/10 text-sm text-[#F4F2EC] placeholder:text-[#6B707B] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#14161B] rounded-lg border border-white/10 overflow-x-auto">
                  {(['Todos', ...VALID_PLAYER_POSITIONS] as const).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setSquadPosFilter(pos)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        squadPosFilter === pos
                          ? 'bg-[#D4AF37] text-[#0B0C0E]'
                          : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  clearAlerts();
                  if (showPlayerForm && !editingPlayerId) {
                    setShowPlayerForm(false);
                  } else {
                    resetPlayerForm();
                    setShowPlayerForm(true);
                  }
                }}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {showPlayerForm && !editingPlayerId ? 'Fechar Formulário' : 'Adicionar Jogador ao Plantel'}
              </button>
            </div>

            {showPlayerForm && (
              <form
                onSubmit={handleSavePlayer}
                className="bg-[#14161B] border border-[#D4AF37]/40 rounded-2xl p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-[#F4F2EC]">
                    {editingPlayerId ? `Editar Jogador: ${playerName}` : 'Novo Jogador no Plantel'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPlayerForm(false);
                      resetPlayerForm();
                    }}
                    className="text-xs text-[#A3A6AE] hover:text-[#F4F2EC]"
                  >
                    Fechar
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="pl-name" className="block text-xs text-[#A3A6AE]">
                      Nome Completo
                    </label>
                    <input
                      id="pl-name"
                      type="text"
                      placeholder="Ex: Diogo Tavares"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-nick" className="block text-xs text-[#A3A6AE]">
                      Alcunha (opcional)
                    </label>
                    <input
                      id="pl-nick"
                      type="text"
                      placeholder="Ex: Tavas"
                      value={playerNickname}
                      onChange={(e) => setPlayerNickname(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-num" className="block text-xs text-[#A3A6AE]">
                      Dorsal (0 se livre)
                    </label>
                    <input
                      id="pl-num"
                      type="number"
                      min={0}
                      max={99}
                      value={playerNumber}
                      onChange={(e) => setPlayerNumber(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-pos" className="block text-xs text-[#A3A6AE]">
                      Posição
                    </label>
                    <select
                      id="pl-pos"
                      value={playerPosition}
                      onChange={(e) => setPlayerPosition(e.target.value as PlayerPosition)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    >
                      {VALID_PLAYER_POSITIONS.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-zone" className="block text-xs text-[#A3A6AE]">
                      Zona / Bairro (opcional)
                    </label>
                    <input
                      id="pl-zone"
                      type="text"
                      placeholder="Palmilheira / Ermesinde"
                      value={playerNeighborhood}
                      onChange={(e) => setPlayerNeighborhood(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-games" className="block text-xs text-[#A3A6AE]">
                      Jogos
                    </label>
                    <input
                      id="pl-games"
                      type="number"
                      min={0}
                      max={999}
                      value={playerGames}
                      onChange={(e) => setPlayerGames(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-minutes" className="block text-xs text-[#A3A6AE]">
                      Minutos Jogados
                    </label>
                    <input
                      id="pl-minutes"
                      type="number"
                      min={0}
                      max={99999}
                      value={playerMinutes}
                      onChange={(e) => setPlayerMinutes(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-goals" className="block text-xs text-[#A3A6AE]">
                      Golos
                    </label>
                    <input
                      id="pl-goals"
                      type="number"
                      min={0}
                      max={999}
                      value={playerGoals}
                      onChange={(e) => setPlayerGoals(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-assists" className="block text-xs text-[#A3A6AE]">
                      Assistências
                    </label>
                    <input
                      id="pl-assists"
                      type="number"
                      min={0}
                      max={999}
                      value={playerAssists}
                      onChange={(e) => setPlayerAssists(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-mvps" className="block text-xs text-[#A3A6AE]">
                      Prémios MVP
                    </label>
                    <input
                      id="pl-mvps"
                      type="number"
                      min={0}
                      max={999}
                      value={playerMvpAwards}
                      onChange={(e) => setPlayerMvpAwards(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label htmlFor="pl-highlights" className="block text-xs text-[#A3A6AE]">
                      Resumo / Destaque (se vazio, gera automaticamente pelos números)
                    </label>
                    <input
                      id="pl-highlights"
                      type="text"
                      placeholder="Ex: Capitão · 5 jogos · 3 golos"
                      value={playerHighlights}
                      onChange={(e) => setPlayerHighlights(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>
                </div>

                {/* Foto do Jogador (Carregar foto, URL ou atalho das fotos do clube) */}
                <div className="bg-[#0B0C0E] border border-white/10 rounded-xl p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-16 h-16 rounded-xl bg-[#14161B] border border-[#D4AF37]/40 overflow-hidden flex items-center justify-center shrink-0">
                        {playerPhotoUrl && isValidPlayerPhotoUrl(playerPhotoUrl.trim()) ? (
                          <img
                            src={playerPhotoUrl}
                            alt={playerName || 'Pré-visualização do jogador'}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <Camera className="w-6 h-6 text-[#A3A6AE]" aria-hidden="true" />
                        )}
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-[#F4F2EC]">Foto do Jogador</p>
                        <p className="text-xs text-[#A3A6AE]">
                          Carrega do telemóvel/PC (ajustada automaticamente) ou cola um link.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={photoInputRef}
                        id="pl-photo-file"
                        type="file"
                        accept="image/*"
                        onChange={handlePlayerPhotoUpload}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        disabled={photoProcessing}
                        onClick={() => photoInputRef.current?.click()}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 hover:bg-[#D4AF37] hover:text-[#0B0C0E] text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{photoProcessing ? 'A preparar...' : 'Carregar Foto'}</span>
                      </button>

                      {playerPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setPlayerPhotoUrl('')}
                          className="min-h-[40px] px-3 py-2 rounded-lg bg-[#14161B] border border-white/10 hover:border-red-500/40 text-xs text-[#A3A6AE] hover:text-red-400 inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Remover</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="pl-photo-url" className="block text-xs text-[#A3A6AE]">
                      Ou cola o URL da foto (https://... ou foto do clube)
                    </label>
                    <input
                      id="pl-photo-url"
                      type="text"
                      placeholder="https://... ou /assets/team/hopandroll-retrato-28.jpg"
                      value={playerPhotoUrl.startsWith('data:image/') ? '' : playerPhotoUrl}
                      onChange={(e) => setPlayerPhotoUrl(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-lg bg-[#14161B] border border-white/15 text-xs text-[#F4F2EC] placeholder:text-[#6B707B]"
                    />
                    {playerPhotoUrl.startsWith('data:image/') && (
                      <p className="text-[11px] text-[#D4AF37]">
                        Foto carregada do dispositivo pronta a guardar no plantel.
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] text-[#A3A6AE]">
                      Atalho rápido — Fotos reais da galeria do clube:
                    </p>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {CLUB_PORTRAIT_PRESETS.map((preset) => {
                        const isSelected = playerPhotoUrl === preset.url;
                        return (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() => {
                              clearAlerts();
                              setPlayerPhotoUrl(preset.url);
                            }}
                            aria-label={`Selecionar foto ${preset.label}`}
                            className={`shrink-0 rounded-lg p-1 border transition-colors text-left flex items-center gap-2 ${
                              isSelected
                                ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                                : 'bg-[#14161B] border-white/10 hover:border-white/30'
                            }`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.label}
                              className="w-9 h-9 rounded-md object-cover object-top"
                            />
                            <span className="text-[11px] text-[#F4F2EC] pr-1.5 whitespace-nowrap">
                              {preset.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPlayerForm(false);
                      resetPlayerForm();
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-lg bg-[#1C1F26] text-[#A3A6AE] hover:text-[#F4F2EC] text-xs font-medium"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={photoProcessing}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C158] transition-colors inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" aria-hidden="true" />
                    {editingPlayerId ? 'Guardar Alterações' : 'Adicionar ao Plantel'}
                  </button>
                </div>
              </form>
            )}

            <div className="bg-[#14161B] border border-white/10 rounded-2xl overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#A3A6AE]">
                    <th className="py-3 px-4 font-medium w-16">#</th>
                    <th className="py-3 px-4 font-medium">Atleta</th>
                    <th className="py-3 px-3 font-medium">Posição</th>
                    <th className="py-3 px-2.5 text-center font-medium">J</th>
                    <th className="py-3 px-2.5 text-center font-medium hidden md:table-cell">Min</th>
                    <th className="py-3 px-2.5 text-center font-medium">G</th>
                    <th className="py-3 px-2.5 text-center font-medium">A</th>
                    <th className="py-3 px-2.5 text-center font-medium hidden sm:table-cell">MVP</th>
                    <th className="py-3 px-4 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {filteredPlayers.map((player) => (
                    <tr key={player.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-4 font-mono font-bold text-[#D4AF37] tabular-nums">
                        {player.number > 0 ? `#${player.number}` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {player.photoUrl && isValidPlayerPhotoUrl(player.photoUrl) ? (
                            <img
                              src={player.photoUrl}
                              alt={player.name}
                              className="w-10 h-10 rounded-lg object-cover object-top border border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-[#0B0C0E] border border-white/10 flex items-center justify-center text-xs font-mono font-bold text-[#A3A6AE] shrink-0">
                              {player.number > 0 ? player.number : '—'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-[#F4F2EC]">
                              {player.name}
                              {player.nickname ? (
                                <span className="text-xs font-normal text-[#A3A6AE] ml-1.5">
                                  &ldquo;{player.nickname}&rdquo;
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-[#A3A6AE] line-clamp-1">{player.highlights}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-[#F4F2EC]">{player.position}</td>
                      <td className="py-3 px-2.5 text-center font-mono tabular-nums text-[#A3A6AE]">
                        {player.gamesPlayed ?? 0}
                      </td>
                      <td className="py-3 px-2.5 text-center font-mono tabular-nums text-[#A3A6AE] hidden md:table-cell">
                        {player.minutesPlayed ?? (player.gamesPlayed ?? 0) * 40}&apos;
                      </td>
                      <td className="py-3 px-2.5 text-center font-mono tabular-nums font-semibold text-[#F4F2EC]">
                        {player.goals ?? 0}
                      </td>
                      <td className="py-3 px-2.5 text-center font-mono tabular-nums text-[#A3A6AE]">
                        {player.assists ?? 0}
                      </td>
                      <td className="py-3 px-2.5 text-center font-mono tabular-nums text-[#D4AF37] hidden sm:table-cell">
                        {player.mvpAwards ?? 0}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleStartEditPlayer(player)}
                            aria-label={`Editar ${player.name}`}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0C0E] border border-white/10 hover:border-[#D4AF37] text-xs text-[#F4F2EC] inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                            <span>Editar</span>
                          </button>

                          {confirmRemovePlayerId === player.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleConfirmRemovePlayer(player)}
                                className="min-h-[36px] px-2.5 rounded-lg bg-red-500/20 border border-red-500/50 text-xs font-semibold text-red-300"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRemovePlayerId(null)}
                                className="min-h-[36px] px-2 rounded-lg bg-[#0B0C0E] text-xs text-[#A3A6AE]"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRemovePlayerId(player.id)}
                              aria-label={`Remover ${player.name}`}
                              className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0C0E] border border-white/10 hover:border-red-500/50 text-xs text-[#A3A6AE] hover:text-red-400 inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span className="hidden md:inline">Remover</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 3: MELHORES MOMENTOS ================= */}
        {activeTab === 'highlights' && (
          <div className="space-y-6">
            {/* Match Selector */}
            <div className="bg-[#14161B] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5 flex-1">
                <label htmlFor="hl-match-select" className="block text-xs font-medium text-[#D4AF37]">
                  Selecionar Jogo para Associar Vídeo / Lances
                </label>
                <select
                  id="hl-match-select"
                  value={highlightTargetMatch?.id || ''}
                  onChange={(e) => {
                    setHighlightMatchId(e.target.value);
                    clearAlerts();
                  }}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] focus:outline-none focus:border-[#D4AF37]"
                >
                  {matches.map((m) => {
                    const line = formatScoreLine(m);
                    const count = highlightsByMatch[m.id]?.clips.length ?? 0;
                    return (
                      <option key={m.id} value={m.id}>
                        {line.homeTeam} {line.scoreLabel} {line.awayTeam} ({formatMatchDatePt(m.dateIso)}) — {count} lances
                      </option>
                    );
                  })}
                </select>
              </div>

              {currentHighlightFeed?.sportVideoUrl && (
                <a
                  href={currentHighlightFeed.sportVideoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0B0C0E] border border-white/15 hover:border-[#D4AF37] text-xs font-semibold text-[#D4AF37] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                >
                  <span>Abrir no SPORT.VIDEO</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Feed Link + Add New Clip Form */}
              <div className="lg:col-span-7 space-y-6">
                {/* SPORT.VIDEO Match Feed Link */}
                <form
                  onSubmit={handleSaveFeed}
                  className="bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-[#F4F2EC]">
                      Ligação Oficial SPORT.VIDEO do Jogo
                    </h2>
                    {detectedGameId && (
                      <span className="font-mono text-xs text-[#D4AF37] bg-[#0B0C0E] px-2.5 py-1 rounded border border-[#D4AF37]/30 tabular-nums">
                        ID Jogo: {detectedGameId}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="hl-feed-url" className="block text-xs text-[#A3A6AE]">
                      Link da Página do Jogo no SPORT.VIDEO
                    </label>
                    <input
                      id="hl-feed-url"
                      type="url"
                      placeholder="https://watch.sport.video/socca-portugal/..."
                      value={feedUrl}
                      onChange={(e) => setFeedUrl(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="hl-poster-url" className="block text-xs text-[#A3A6AE]">
                      URL da Imagem de Capa (opcional)
                    </label>
                    <input
                      id="hl-poster-url"
                      type="text"
                      placeholder="https://videoimage.sportvideos365.com/pfl/..."
                      value={feedPosterUrl}
                      onChange={(e) => setFeedPosterUrl(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C158] transition-colors inline-flex items-center gap-2"
                    >
                      <Save className="w-4 h-4" aria-hidden="true" />
                      Guardar Link SPORT.VIDEO
                    </button>

                    <button
                      type="button"
                      disabled={!detectedGameId || importingFeed}
                      onClick={handleImportSportVideo}
                      className="min-h-[44px] px-4 py-2 rounded-lg bg-[#0B0C0E] border border-white/15 hover:border-[#D4AF37] disabled:opacity-40 text-xs font-semibold text-[#F4F2EC] inline-flex items-center gap-2"
                    >
                      <Download className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                      {importingFeed ? 'A importar lances...' : 'Importar Lances do SPORT.VIDEO'}
                    </button>
                  </div>
                </form>

                {/* Add Individual Video Clip Form */}
                <form
                  onSubmit={handleAddClip}
                  className="bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-4"
                >
                  <div className="space-y-0.5">
                    <h2 className="font-display text-xl font-bold text-[#F4F2EC]">
                      Adicionar Lance ou Golo em Vídeo
                    </h2>
                    <p className="text-xs text-[#A3A6AE]">
                      Publica um clipe individual (MP4) que aparece logo no player de Melhores Momentos da App de Adeptos.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label htmlFor="clip-action" className="block text-xs text-[#A3A6AE]">
                        Tipo de Lance
                      </label>
                      <select
                        id="clip-action"
                        value={clipAction}
                        onChange={(e) => setClipAction(e.target.value as HighlightAction)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      >
                        <option value="Goal">Golo</option>
                        <option value="Chance">Ocasião</option>
                        <option value="Special">Momento</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="clip-minute" className="block text-xs text-[#A3A6AE]">
                        Minuto (0–180)
                      </label>
                      <input
                        id="clip-minute"
                        type="number"
                        min={0}
                        max={180}
                        value={clipMinute}
                        onChange={(e) => setClipMinute(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="clip-score" className="block text-xs text-[#A3A6AE]">
                        Resultado no Lance
                      </label>
                      <input
                        id="clip-score"
                        type="text"
                        placeholder="Ex: 2 - 1"
                        value={clipScoreLabel}
                        onChange={(e) => setClipScoreLabel(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div className="space-y-1">
                      <label htmlFor="clip-is-club" className="block text-xs text-[#A3A6AE]">
                        Autor do Lance
                      </label>
                      <select
                        id="clip-is-club"
                        value={clipIsClub ? 'club' : 'opp'}
                        onChange={(e) => {
                          const club = e.target.value === 'club';
                          setClipIsClub(club);
                          setClipTeamLabel(
                            club
                              ? "El Pina d'Or FC"
                              : highlightTargetMatch?.opponent || 'Adversário',
                          );
                        }}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      >
                        <option value="club">El Pina d&apos;Or FC</option>
                        <option value="opp">{highlightTargetMatch?.opponent || 'Adversário'}</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="clip-team" className="block text-xs text-[#A3A6AE]">
                        Etiqueta da Equipa
                      </label>
                      <input
                        id="clip-team"
                        type="text"
                        value={clipTeamLabel}
                        onChange={(e) => setClipTeamLabel(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="clip-duration" className="block text-xs text-[#A3A6AE]">
                        Duração (seg)
                      </label>
                      <input
                        id="clip-duration"
                        type="number"
                        min={3}
                        max={600}
                        value={clipDurationSec}
                        onChange={(e) => setClipDurationSec(Math.max(3, Number(e.target.value) || 20))}
                        className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm font-mono tabular-nums text-[#F4F2EC]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="clip-video-url" className="block text-xs text-[#A3A6AE]">
                      URL do Vídeo (.mp4)
                    </label>
                    <input
                      id="clip-video-url"
                      type="text"
                      placeholder="https://v.sportvideos365.com/pfl/..."
                      value={clipPlaybackUrl}
                      onChange={(e) => setClipPlaybackUrl(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="clip-thumb-url" className="block text-xs text-[#A3A6AE]">
                      URL da Miniatura (opcional)
                    </label>
                    <input
                      id="clip-thumb-url"
                      type="text"
                      placeholder="https://videoimage.sportvideos365.com/pfl/..."
                      value={clipThumbnailUrl}
                      onChange={(e) => setClipThumbnailUrl(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    />
                  </div>

                  {clipPlaybackUrl.trim().startsWith('http') && (
                    <div className="aspect-video w-full max-w-md rounded-xl overflow-hidden bg-black border border-white/10">
                      <video
                        src={clipPlaybackUrl.trim()}
                        poster={clipThumbnailUrl.trim() || undefined}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C158] transition-colors inline-flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Adicionar Lance aos Melhores Momentos
                  </button>
                </form>
              </div>

              {/* Right Column: Existing Clips Timeline */}
              <div className="lg:col-span-5 bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-bold text-[#F4F2EC]">
                    Lances do Jogo ({currentClips.length})
                  </h2>
                  <span className="text-xs text-[#A3A6AE]">Ordem cronológica</span>
                </div>

                {currentClips.length === 0 ? (
                  <div className="p-5 rounded-xl bg-[#0B0C0E] border border-white/8 text-xs text-[#A3A6AE] space-y-2">
                    <p>Este jogo ainda não tem lances publicados.</p>
                    <p>Cola o link do SPORT.VIDEO ou adiciona um vídeo MP4 no formulário ao lado.</p>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
                    {currentClips.map((clip) => (
                      <div
                        key={clip.id}
                        className="p-2.5 rounded-xl bg-[#0B0C0E] border border-white/8 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-16 h-10 rounded-lg overflow-hidden bg-black border border-white/10 shrink-0 flex items-center justify-center">
                            {clip.thumbnailUrl ? (
                              <img
                                src={clip.thumbnailUrl}
                                alt={`${getHighlightActionLabel(clip.action)} ${clip.minute}'`}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Play className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#F4F2EC] flex items-center gap-1.5">
                              <span className="font-mono text-[#D4AF37] tabular-nums">
                                {clip.minute}&apos;
                              </span>
                              <span>{getHighlightActionLabel(clip.action)}</span>
                              <span className="font-mono text-[#A3A6AE] tabular-nums">
                                ({clip.scoreLabel})
                              </span>
                            </p>
                            <p className="text-[11px] text-[#A3A6AE] truncate">{clip.teamLabel}</p>
                          </div>
                        </div>

                        {confirmDeleteClipId === clip.id ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleConfirmDeleteClip(clip.id)}
                              className="px-2 py-1 rounded bg-red-500/20 border border-red-500/50 text-[11px] font-semibold text-red-300"
                            >
                              Apagar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteClipId(null)}
                              className="px-2 py-1 rounded bg-[#14161B] text-[11px] text-[#A3A6AE]"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteClipId(clip.id)}
                            aria-label={`Apagar lance ${clip.minute} minutos`}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#14161B] border border-white/10 hover:border-red-500/50 text-[#A3A6AE] hover:text-red-400 flex items-center justify-center shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 4: LOJA & RESERVAS ================= */}
        {activeTab === 'shop' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[220px]">
                  <Search
                    className="w-4 h-4 text-[#A3A6AE] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    placeholder="Procurar adepto ou artigo..."
                    value={resSearch}
                    onChange={(e) => setResSearch(e.target.value)}
                    className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[#14161B] border border-white/10 text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#14161B] rounded-lg border border-white/10">
                  {(
                    [
                      { id: 'all', label: 'Todas' },
                      { id: 'pending', label: 'Pendentes' },
                      { id: 'confirmed', label: 'Confirmadas' },
                      { id: 'picked_up', label: 'Entregues' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setResFilter(f.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        resFilter === f.id
                          ? 'bg-[#D4AF37] text-[#0B0C0E]'
                          : 'text-[#A3A6AE] hover:text-[#F4F2EC]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="text-xs text-[#A3A6AE] font-mono tabular-nums">
                Volume total: <span className="text-[#D4AF37] font-bold">€{totalReservationsEur.toFixed(2)}</span>
              </div>
            </div>

            <div className="bg-[#14161B] border border-white/10 rounded-2xl divide-y divide-white/8">
              {filteredReservations.length === 0 ? (
                <p className="p-6 text-sm text-[#A3A6AE]">Nenhuma reserva encontrada neste filtro.</p>
              ) : (
                filteredReservations.map((res) => (
                  <div
                    key={res.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-semibold text-[#F4F2EC] truncate">
                        {res.fanName} · {res.quantity}x {res.itemName} ({res.size})
                      </p>
                      <p className="text-xs text-[#A3A6AE] truncate">
                        {res.fanContact} · Levantamento em {res.pickupLocality}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <span className="font-mono font-semibold text-[#D4AF37] tabular-nums">
                        €{res.totalEur.toFixed(2)}
                      </span>
                      <select
                        aria-label={`Estado da reserva de ${res.fanName}`}
                        value={res.status}
                        onChange={(e) =>
                          onUpdateReservationStatus(res.id, e.target.value as ReservationStatus)
                        }
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#0B0C0E] border border-white/15 text-xs text-[#D4AF37]"
                      >
                        <option value="pending">Pendente</option>
                        <option value="confirmed">Confirmada</option>
                        <option value="picked_up">Entregue</option>
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 5: CONTAS DE ADMINISTRAÇÃO ================= */}
        {activeTab === 'admins' && (
          <div className="space-y-6">
            {/* Primary Owner Account Card */}
            <div className="bg-[#14161B] border border-[#D4AF37]/40 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg sm:text-xl font-bold text-[#F4F2EC]">
                      Conta Principal de Administração
                    </h2>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                      · Ativa · Acesso Permanente
                    </span>
                  </div>
                  <p className="text-sm font-mono text-[#D4AF37] break-all">{ADMIN_EMAIL}</p>
                  <p className="text-xs text-[#A3A6AE]">
                    Dono do Clube — controlo total sobre jogos, plantel, melhores momentos, reservas e autorização de administradores adicionais.
                  </p>
                </div>
              </div>
            </div>

            {isOwner ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Create Admin Form */}
                <form
                  onSubmit={handleCreateAdminSubmit}
                  noValidate
                  className="lg:col-span-5 bg-[#14161B] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                    <h3 className="font-display text-xl font-bold text-[#F4F2EC]">
                      Criar Conta de Administração
                    </h3>
                  </div>
                  <p className="text-xs text-[#A3A6AE] leading-relaxed">
                    Cria uma conta com email e palavra-passe (qualquer fornecedor) para acesso imediato, ou deixa a palavra-passe vazia para autorizar apenas entrada com Google.
                  </p>

                  <label className="block space-y-1.5 text-xs">
                    <span className="text-[#A3A6AE]">Nome completo</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={60}
                      placeholder="Ex: Rodrigo Coutinho"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                    />
                  </label>

                  <label className="block space-y-1.5 text-xs">
                    <span className="text-[#A3A6AE]">Email da conta (qualquer fornecedor)</span>
                    <input
                      type="email"
                      required
                      maxLength={120}
                      placeholder="Ex: treinador@outlook.pt ou nome@sapo.pt"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                    />
                  </label>

                  <div className="space-y-1.5 text-xs">
                    <label htmlFor="admin-create-password" className="block text-[#A3A6AE]">
                      Palavra-passe inicial (opcional)
                    </label>
                    <div className="relative">
                      <input
                        id="admin-create-password"
                        type={showNewAdminPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={6}
                        maxLength={128}
                        placeholder="Mínimo 6 caracteres (ou deixa vazio para Google)"
                        value={newAdminPassword}
                        onChange={(e) => setNewAdminPassword(e.target.value)}
                        className="w-full min-h-[44px] pl-3 pr-11 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC] placeholder:text-[#6B707B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewAdminPassword((v) => !v)}
                        aria-label={
                          showNewAdminPassword
                            ? 'Ocultar palavra-passe'
                            : 'Mostrar palavra-passe'
                        }
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[38px] min-h-[38px] flex items-center justify-center rounded-md text-[#A3A6AE] hover:text-[#F4F2EC]"
                      >
                        {showNewAdminPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p className="text-[11px] text-[#A3A6AE] leading-relaxed">
                      Se definires palavra-passe, a conta é criada e ativada de imediato para entrar sem confirmação por email.
                    </p>
                  </div>

                  <label className="block space-y-1.5 text-xs">
                    <span className="text-[#A3A6AE]">Cargo no clube</span>
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as AdminRole)}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[#0B0C0E] border border-white/15 text-sm text-[#F4F2EC]"
                    >
                      {VALID_ADMIN_ROLES.filter((r) => r !== 'Dono do Clube').map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="submit"
                    disabled={savingAdmin}
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#0B0C0E] hover:bg-[#E5C158] disabled:opacity-50 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    {savingAdmin ? 'A criar conta...' : 'Autorizar Administrador'}
                  </button>
                </form>

                {/* Admin Accounts List */}
                <div className="lg:col-span-7 bg-[#14161B] border border-white/10 rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-xl font-bold text-[#F4F2EC]">
                      Contas Autorizadas ({adminAccounts.length})
                    </h3>
                    <span className="text-xs text-[#A3A6AE] font-mono tabular-nums">
                      {adminAccounts.filter((a) => a.active).length} ativas
                    </span>
                  </div>

                  {adminAccounts.length === 0 ? (
                    <div className="rounded-xl bg-[#0B0C0E] border border-white/8 p-5 text-xs text-[#A3A6AE] space-y-1.5">
                      <p className="font-medium text-[#F4F2EC]">
                        Ainda não foi adicionada nenhuma conta secundária de administração.
                      </p>
                      <p>
                        Usa o formulário ao lado para criar uma conta com palavra-passe ou autorizar um email Google a gerir o Backoffice.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {adminAccounts.map((acc) => {
                        const isActivated = adminActivations.some(
                          (act) =>
                            act.inviteId === acc.id ||
                            normalizeEmail(act.email) === normalizeEmail(acc.email),
                        );

                        return (
                          <div
                            key={acc.id}
                            className="rounded-xl bg-[#0B0C0E] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-[#F4F2EC]">
                                  {acc.displayName}
                                </p>
                                <span
                                  className={`text-[11px] font-medium ${
                                    !acc.active
                                      ? 'text-red-400'
                                      : isActivated
                                        ? 'text-emerald-400'
                                        : 'text-[#D4AF37]'
                                  }`}
                                >
                                  ·{' '}
                                  {!acc.active
                                    ? 'Suspensa'
                                    : isActivated
                                      ? 'Ativa · Sessão Confirmada'
                                      : 'Ativa · Aguarda 1.º Acesso'}
                                </span>
                              </div>
                              <p className="text-xs font-mono text-[#A3A6AE] break-all">
                                {acc.email}
                              </p>
                              <p className="text-[11px] text-[#A3A6AE]">
                                {acc.role}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <select
                                aria-label={`Cargo de ${acc.displayName}`}
                                value={acc.role}
                                onChange={async (e) => {
                                  clearAlerts();
                                  await onUpdateAdminAccount(acc.id, {
                                    role: e.target.value as AdminRole,
                                  });
                                  setFeedbackMsg(`Cargo atualizado para ${acc.displayName}.`);
                                }}
                                className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#14161B] border border-white/15 text-xs text-[#F4F2EC]"
                              >
                                {VALID_ADMIN_ROLES.filter((r) => r !== 'Dono do Clube').map(
                                  (role) => (
                                    <option key={role} value={role}>
                                      {role}
                                    </option>
                                  ),
                                )}
                              </select>

                              <button
                                type="button"
                                onClick={async () => {
                                  clearAlerts();
                                  await onUpdateAdminAccount(acc.id, {
                                    active: !acc.active,
                                  });
                                  setFeedbackMsg(
                                    acc.active
                                      ? `Acesso suspenso para ${acc.email}.`
                                      : `Acesso reativado para ${acc.email}.`,
                                  );
                                }}
                                className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                                  acc.active
                                    ? 'border-white/15 bg-[#14161B] text-[#A3A6AE] hover:text-[#F4F2EC]'
                                    : 'border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37]'
                                }`}
                              >
                                {acc.active ? 'Suspender' : 'Reativar'}
                              </button>

                              {confirmDeleteAdminId === acc.id ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      clearAlerts();
                                      await onDeleteAdminAccount(acc.id);
                                      setConfirmDeleteAdminId(null);
                                      setFeedbackMsg(
                                        `Conta de administração removida (${acc.email}).`,
                                      );
                                    }}
                                    className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-red-500/20 border border-red-500/50 text-xs font-semibold text-red-300"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAdminId(null)}
                                    className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#14161B] text-xs text-[#A3A6AE]"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAdminId(acc.id)}
                                  aria-label={`Remover conta ${acc.email}`}
                                  className="min-h-[40px] min-w-[40px] rounded-lg bg-[#14161B] border border-white/10 hover:border-red-500/50 text-[#A3A6AE] hover:text-red-400 flex items-center justify-center"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-[#14161B] border border-white/10 rounded-2xl p-6 text-sm text-[#A3A6AE]">
                Apenas a conta principal do Dono do Clube ({ADMIN_EMAIL}) pode criar, suspender ou remover outras contas de administração.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
