import {
  AdminAccount,
  AdminActivationRecord,
  AdminRole,
  HighlightAction,
  HighlightClip,
  Locality,
  MatchAlbumId,
  MatchHighlightFeed,
  MatchItem,
  MatchStatus,
  MerchItem,
  MerchSize,
  MvpStanding,
  PickupLocality,
  Player,
  PlayerPosition,
  RemoteHighlightClip,
  RemoteHighlightFeed,
  TeamPhoto,
} from '../types';

export function calculateMvpStandings(
  players: Player[],
  baseVotes: Record<string, number>,
  userVotedPlayerId?: string | null,
): MvpStanding[] {
  const counts = players.map((player) => {
    const base = Math.max(0, baseVotes[player.id] ?? 0);
    const extra = userVotedPlayerId === player.id ? 1 : 0;
    return {
      player,
      votes: base + extra,
    };
  });

  const totalVotes = counts.reduce((sum, item) => sum + item.votes, 0);
  const maxVotes = counts.reduce((max, item) => Math.max(max, item.votes), 0);

  return counts
    .map((item) => ({
      player: item.player,
      votes: item.votes,
      percentage: totalVotes > 0 ? Math.round((item.votes / totalVotes) * 100) : 0,
      isLeader: maxVotes > 0 && item.votes === maxVotes,
    }))
    .sort((a, b) => b.votes - a.votes || a.player.number - b.player.number);
}

export interface MerchReservationInput {
  item: MerchItem;
  size: MerchSize;
  quantity: number;
  fanName: string;
  fanContact: string;
  pickupLocality: PickupLocality;
}

export interface ValidationResult<T> {
  valid: boolean;
  error?: string;
  data?: T;
}

export function validateMerchReservation(
  input: MerchReservationInput,
): ValidationResult<{
  itemId: string;
  itemName: string;
  size: MerchSize;
  quantity: number;
  totalEur: number;
  fanName: string;
  fanContact: string;
  pickupLocality: PickupLocality;
}> {
  const fanName = input.fanName.trim();
  const fanContact = input.fanContact.trim();

  if (fanName.length < 2 || fanName.length > 80) {
    return { valid: false, error: 'Indica o teu nome completo (mínimo 2 caracteres).' };
  }
  if (fanContact.length < 5 || fanContact.length > 80) {
    return { valid: false, error: 'Indica um telemóvel ou email válido para confirmação.' };
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) {
    return { valid: false, error: 'A quantidade deve estar entre 1 e 20 unidades.' };
  }
  if (!input.item.sizes.includes(input.size)) {
    return { valid: false, error: 'Seleciona um tamanho disponível para este artigo.' };
  }

  const totalEur = Number((input.item.priceEur * input.quantity).toFixed(2));
  return {
    valid: true,
    data: {
      itemId: input.item.id,
      itemName: input.item.name,
      size: input.size,
      quantity: input.quantity,
      totalEur,
      fanName,
      fanContact,
      pickupLocality: input.pickupLocality,
    },
  };
}

export function validateMatchScoreUpdate(
  homeScore: number,
  awayScore: number,
  status: MatchStatus,
): ValidationResult<{ homeScore: number; awayScore: number; status: MatchStatus }> {
  if (!Number.isInteger(homeScore) || homeScore < 0 || homeScore > 99) {
    return { valid: false, error: 'Golos da casa devem ser um número inteiro entre 0 e 99.' };
  }
  if (!Number.isInteger(awayScore) || awayScore < 0 || awayScore > 99) {
    return { valid: false, error: 'Golos do visitante devem ser um número inteiro entre 0 e 99.' };
  }
  if (!['scheduled', 'live', 'finished'].includes(status)) {
    return { valid: false, error: 'Estado de jogo inválido.' };
  }
  return { valid: true, data: { homeScore, awayScore, status } };
}

export function formatMatchDatePt(dateIso: string): string {
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) {
    return dateIso;
  }
  return new Intl.DateTimeFormat('pt-PT', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getDirectionsUrl(venueAddress: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venueAddress)}`;
}

export function formatScoreLine(match: Pick<MatchItem, 'isHome' | 'opponent' | 'homeScore' | 'awayScore' | 'status'>): {
  homeTeam: string;
  awayTeam: string;
  scoreLabel: string;
} {
  const homeTeam = match.isHome ? "El Pina d'Or FC" : match.opponent;
  const awayTeam = match.isHome ? match.opponent : "El Pina d'Or FC";
  const scoreLabel = match.status === 'scheduled' ? 'vs' : `${match.homeScore} - ${match.awayScore}`;
  return { homeTeam, awayTeam, scoreLabel };
}

export function getMatchStatusLabel(status: MatchStatus): string {
  switch (status) {
    case 'live':
      return 'Em Curso';
    case 'finished':
      return 'Terminado';
    default:
      return 'Agendado';
  }
}

export function filterTeamPhotos(
  photos: TeamPhoto[],
  album: MatchAlbumId,
): TeamPhoto[] {
  if (album === 'all') return photos;
  return photos.filter((photo) => photo.albumId === album);
}

export function stepGalleryIndex(
  currentIndex: number,
  direction: 'prev' | 'next',
  total: number,
): number {
  if (total <= 0) return 0;
  const safeCurrent = ((currentIndex % total) + total) % total;
  return direction === 'next'
    ? (safeCurrent + 1) % total
    : (safeCurrent - 1 + total) % total;
}

export function getPhotoApplauseCount(
  photo: Pick<TeamPhoto, 'id' | 'baseApplause'>,
  applaudedIds: Record<string, boolean>,
): number {
  return photo.baseApplause + (applaudedIds[photo.id] ? 1 : 0);
}

export function isClubOwner(
  user: { email?: string | null; emailVerified?: boolean } | null | undefined,
  ownerEmail: string,
): boolean {
  if (!user?.email || !user.emailVerified) return false;
  return user.email.trim().toLowerCase() === ownerEmail.trim().toLowerCase();
}

export function getNextScheduledMatch(
  matches: MatchItem[],
  nowMs: number = Date.now(),
): MatchItem | null {
  const scheduled = matches
    .filter((m) => m.status === 'scheduled' && !Number.isNaN(new Date(m.dateIso).getTime()))
    .sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());

  if (scheduled.length === 0) return null;
  const upcoming = scheduled.find((m) => new Date(m.dateIso).getTime() > nowMs);
  return upcoming || scheduled[0];
}

export interface CountdownParts {
  valid: boolean;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

export function calculateCountdownParts(
  targetDateIso: string,
  nowMs: number = Date.now(),
): CountdownParts {
  const targetMs = new Date(targetDateIso).getTime();
  if (Number.isNaN(targetMs)) {
    return {
      valid: false,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isExpired: true,
    };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return {
      valid: true,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isExpired: true,
    };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    valid: true,
    totalMs: diffMs,
    days,
    hours,
    minutes,
    seconds,
    isExpired: false,
  };
}

export function formatLocalDateTimePt(dateIso: string): {
  weekdayLabel: string;
  dateLabel: string;
  timeLabel: string;
  timeZoneLabel: string;
} {
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) {
    return {
      weekdayLabel: '',
      dateLabel: dateIso,
      timeLabel: '--:--',
      timeZoneLabel: 'Hora local',
    };
  }

  const weekdayRaw = new Intl.DateTimeFormat('pt-PT', { weekday: 'long' }).format(date);
  const weekdayLabel = weekdayRaw ? weekdayRaw.charAt(0).toUpperCase() + weekdayRaw.slice(1) : '';
  const dateLabel = new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const timeLabel = new Intl.DateTimeFormat('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  const tzParts = new Intl.DateTimeFormat('pt-PT', {
    timeZoneName: 'short',
  }).formatToParts(date);
  const tzPart = tzParts.find((p) => p.type === 'timeZoneName')?.value;

  return {
    weekdayLabel,
    dateLabel,
    timeLabel,
    timeZoneLabel: tzPart ? `Hora local · ${tzPart}` : 'Hora local',
  };
}

export function normalizeTeamNameKey(teamName: string): string {
  return teamName
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function isClubTeamName(teamName: string): boolean {
  return normalizeTeamNameKey(teamName).includes("el pina d'or");
}

export function resolveTeamCrestUrl(
  teamName: string,
  crests: Record<string, string>,
): string | null {
  if (!teamName.trim()) return null;
  if (crests[teamName]) return crests[teamName];

  const targetKey = normalizeTeamNameKey(teamName);
  for (const [key, url] of Object.entries(crests)) {
    if (normalizeTeamNameKey(key) === targetKey) {
      return url;
    }
  }
  return null;
}

export function getTeamInitials(teamName: string): string {
  const words = teamName
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['fc', 'gadb', 'da', 'de', 'do'].includes(w.toLowerCase()));
  if (words.length === 0) return teamName.trim().slice(0, 2).toUpperCase() || 'FC';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function filterHighlightClips(
  clips: HighlightClip[],
  filter: 'all' | HighlightAction,
): HighlightClip[] {
  if (filter === 'all') return clips;
  return clips.filter((clip) => clip.action === filter);
}

export function getHighlightActionLabel(action: HighlightAction): string {
  switch (action) {
    case 'Goal':
      return 'Golo';
    case 'Chance':
      return 'Ocasião';
    default:
      return 'Momento';
  }
}

export const VALID_LOCALITIES: readonly Locality[] = [
  'Ermesinde',
  'Porto',
  'Trofa',
  'Maia',
  'Palmilheira',
  'Águas Santas',
  'Visitante',
];

export const VALID_PLAYER_POSITIONS: readonly PlayerPosition[] = [
  'Guarda-Redes',
  'Defesa',
  'Ala',
  'Médio',
  'Avançado',
];

const FIRESTORE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function isValidFirestoreId(id: string): boolean {
  return FIRESTORE_ID_REGEX.test(id);
}

export function slugifyPlayerId(name: string, number: number): string {
  const base = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const safeBase = base || 'jogador';
  return number > 0 ? `${safeBase}-${number}` : `${safeBase}-${Date.now().toString().slice(-4)}`;
}

export function buildPlayerHighlightsSummary(stats: {
  gamesPlayed: number;
  goals: number;
  assists: number;
  mvpAwards: number;
}): string {
  const parts: string[] = [];
  parts.push(`${stats.gamesPlayed} ${stats.gamesPlayed === 1 ? 'jogo' : 'jogos'}`);
  if (stats.goals > 0) {
    parts.push(`${stats.goals} ${stats.goals === 1 ? 'golo' : 'golos'}`);
  }
  if (stats.assists > 0) {
    parts.push(`${stats.assists} ${stats.assists === 1 ? 'assistência' : 'assistências'}`);
  }
  if (stats.mvpAwards > 0) {
    parts.push(`${stats.mvpAwards}x MVP`);
  }
  return parts.join(' · ');
}

export interface NewMatchInput {
  opponent: string;
  competition: string;
  isHome: boolean;
  dateIso: string;
  venueName: string;
  venueAddress: string;
  locality: Locality;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  mvpVotingOpen: boolean;
}

export function validateNewMatchInput(input: NewMatchInput): ValidationResult<NewMatchInput> {
  const opponent = input.opponent.trim();
  const competition = input.competition.trim();
  const dateIso = input.dateIso.trim();
  const venueName = input.venueName.trim();
  const venueAddress = input.venueAddress.trim();

  if (opponent.length < 2 || opponent.length > 80) {
    return { valid: false, error: 'O nome do adversário deve ter entre 2 e 80 caracteres.' };
  }
  if (competition.length < 2 || competition.length > 80) {
    return { valid: false, error: 'A competição deve ter entre 2 e 80 caracteres.' };
  }
  if (dateIso.length < 10 || dateIso.length > 40 || Number.isNaN(new Date(dateIso).getTime())) {
    return { valid: false, error: 'Indica uma data e hora válidas para o jogo.' };
  }
  if (venueName.length < 2 || venueName.length > 100) {
    return { valid: false, error: 'O nome do campo deve ter entre 2 e 100 caracteres.' };
  }
  if (venueAddress.length < 4 || venueAddress.length > 160) {
    return { valid: false, error: 'A morada do campo deve ter entre 4 e 160 caracteres.' };
  }
  if (!VALID_LOCALITIES.includes(input.locality)) {
    return { valid: false, error: 'Seleciona uma localidade válida.' };
  }
  const scoreCheck = validateMatchScoreUpdate(input.homeScore, input.awayScore, input.status);
  if (!scoreCheck.valid) {
    return { valid: false, error: scoreCheck.error };
  }

  return {
    valid: true,
    data: {
      opponent,
      competition,
      isHome: Boolean(input.isHome),
      dateIso,
      venueName,
      venueAddress,
      locality: input.locality,
      homeScore: input.homeScore,
      awayScore: input.awayScore,
      status: input.status,
      mvpVotingOpen: Boolean(input.mvpVotingOpen),
    },
  };
}

export const MAX_PLAYER_PHOTO_URL_LENGTH = 60000;

export function isValidPlayerPhotoUrl(value: string): boolean {
  if (value === '') return true;
  if (value.length > MAX_PLAYER_PHOTO_URL_LENGTH) return false;
  if (value.startsWith('https://') || value.startsWith('http://') || value.startsWith('/assets/')) {
    return true;
  }
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value);
}

export function getPlayerPhotoPositionClass(photoUrl?: string): string {
  if (!photoUrl) return 'object-top';
  if (photoUrl.includes('pintorrolas-capitao-fairplay')) return 'object-[42%_22%]';
  if (photoUrl.includes('pintorrolas-remate-17')) return 'object-[46%_20%]';
  if (photoUrl.includes('hopandroll-guardaredes')) return 'object-[50%_16%]';
  if (photoUrl.includes('hopandroll-remate-7')) return 'object-[45%_20%]';
  return 'object-top';
}

export interface SquareCropMetrics {
  sx: number;
  sy: number;
  sSize: number;
  targetSize: number;
}

export function computeSquareCropMetrics(
  srcWidth: number,
  srcHeight: number,
  targetSize = 256,
): SquareCropMetrics {
  const safeW = Math.max(1, Math.floor(srcWidth));
  const safeH = Math.max(1, Math.floor(srcHeight));
  const safeTarget = Math.max(32, Math.min(512, Math.floor(targetSize)));
  const sSize = Math.min(safeW, safeH);
  const sx = Math.floor((safeW - sSize) / 2);
  // Top-weighted portrait crop keeps heads and faces framed properly
  const sy = safeH > safeW ? Math.floor((safeH - sSize) * 0.15) : 0;
  return { sx, sy, sSize, targetSize: safeTarget };
}

export interface SquadPlayerInput {
  name: string;
  nickname?: string;
  number: number;
  position: PlayerPosition;
  neighborhood?: string;
  gamesPlayed: number;
  minutesPlayed?: number;
  goals: number;
  assists: number;
  mvpAwards: number;
  highlights?: string;
  photoUrl?: string;
}

export interface ValidatedSquadPlayer {
  name: string;
  nickname: string;
  number: number;
  position: PlayerPosition;
  neighborhood: string;
  gamesPlayed: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  mvpAwards: number;
  highlights: string;
  photoUrl: string;
}

export function validateSquadPlayerInput(
  input: SquadPlayerInput,
): ValidationResult<ValidatedSquadPlayer> {
  const name = input.name.trim();
  const nickname = (input.nickname ?? '').trim();
  const neighborhood = (input.neighborhood ?? '').trim();
  const photoUrl = (input.photoUrl ?? '').trim();

  if (name.length < 2 || name.length > 60) {
    return { valid: false, error: 'O nome do jogador deve ter entre 2 e 60 caracteres.' };
  }
  if (nickname.length > 40) {
    return { valid: false, error: 'A alcunha não pode ultrapassar 40 caracteres.' };
  }
  if (neighborhood.length > 60) {
    return { valid: false, error: 'A zona/bairro não pode ultrapassar 60 caracteres.' };
  }
  if (!Number.isInteger(input.number) || input.number < 0 || input.number > 99) {
    return { valid: false, error: 'O dorsal deve ser um número inteiro entre 0 e 99.' };
  }
  if (!VALID_PLAYER_POSITIONS.includes(input.position)) {
    return { valid: false, error: 'Seleciona uma posição válida do plantel.' };
  }
  if (photoUrl.length > MAX_PLAYER_PHOTO_URL_LENGTH) {
    return {
      valid: false,
      error: 'A foto do jogador é demasiado pesada. Carrega uma imagem mais pequena ou usa um link.',
    };
  }
  if (!isValidPlayerPhotoUrl(photoUrl)) {
    return {
      valid: false,
      error: 'A foto do jogador deve ser uma imagem carregada ou um URL válido (https:// ou /assets/).',
    };
  }

  const statChecks: Array<[string, number]> = [
    ['Jogos', input.gamesPlayed],
    ['Golos', input.goals],
    ['Assistências', input.assists],
    ['Prémios MVP', input.mvpAwards],
  ];
  for (const [label, val] of statChecks) {
    if (!Number.isInteger(val) || val < 0 || val > 999) {
      return { valid: false, error: `${label} deve ser um número inteiro entre 0 e 999.` };
    }
  }

  const minutesPlayed =
    input.minutesPlayed !== undefined ? input.minutesPlayed : input.gamesPlayed * 40;
  if (!Number.isInteger(minutesPlayed) || minutesPlayed < 0 || minutesPlayed > 99999) {
    return {
      valid: false,
      error: 'Minutos jogados deve ser um número inteiro entre 0 e 99999.',
    };
  }

  const rawHighlights = (input.highlights ?? '').trim();
  const highlights = (
    rawHighlights.length >= 2
      ? rawHighlights
      : buildPlayerHighlightsSummary({
          gamesPlayed: input.gamesPlayed,
          goals: input.goals,
          assists: input.assists,
          mvpAwards: input.mvpAwards,
        })
  ).slice(0, 140);

  return {
    valid: true,
    data: {
      name,
      nickname,
      number: input.number,
      position: input.position,
      neighborhood,
      gamesPlayed: input.gamesPlayed,
      minutesPlayed,
      goals: input.goals,
      assists: input.assists,
      mvpAwards: input.mvpAwards,
      highlights,
      photoUrl,
    },
  };
}

export function parseSportVideoGameId(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^\d{4,12}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/-(\d{4,12})(?:[/?#]|$)/) || trimmed.match(/\/games\/(\d{4,12})(?:[/?#]|$)/);
  return match ? match[1] : '';
}

export function validateHighlightFeedInput(input: {
  matchId: string;
  sportVideoUrl: string;
  posterUrl?: string;
}): ValidationResult<{
  matchId: string;
  sportVideoGameId: string;
  sportVideoUrl: string;
  posterUrl: string;
}> {
  const matchId = input.matchId.trim();
  const sportVideoUrl = input.sportVideoUrl.trim();
  const posterUrl = (input.posterUrl ?? '').trim();

  if (!isValidFirestoreId(matchId)) {
    return { valid: false, error: 'Jogo selecionado inválido.' };
  }
  if (
    sportVideoUrl.length < 8 ||
    sportVideoUrl.length > 500 ||
    (!sportVideoUrl.startsWith('https://') && !sportVideoUrl.startsWith('http://'))
  ) {
    return { valid: false, error: 'Indica um link SPORT.VIDEO válido (https://...).' };
  }
  if (
    posterUrl.length > 500 ||
    (posterUrl.length > 0 &&
      !posterUrl.startsWith('https://') &&
      !posterUrl.startsWith('http://') &&
      !posterUrl.startsWith('/assets/'))
  ) {
    return { valid: false, error: 'O URL da imagem de capa deve começar por https:// ou /assets/.' };
  }

  return {
    valid: true,
    data: {
      matchId,
      sportVideoGameId: parseSportVideoGameId(sportVideoUrl).slice(0, 32),
      sportVideoUrl,
      posterUrl,
    },
  };
}

export interface HighlightClipInput {
  matchId: string;
  action: HighlightAction;
  minute: number;
  scoreLabel: string;
  teamLabel: string;
  isClub: boolean;
  durationSec: number;
  playbackUrl: string;
  thumbnailUrl?: string;
}

export function validateHighlightClipInput(
  input: HighlightClipInput,
): ValidationResult<Required<HighlightClipInput>> {
  const matchId = input.matchId.trim();
  const scoreLabel = input.scoreLabel.trim();
  const teamLabel = input.teamLabel.trim();
  const playbackUrl = input.playbackUrl.trim();
  const thumbnailUrl = (input.thumbnailUrl ?? '').trim();

  if (!isValidFirestoreId(matchId)) {
    return { valid: false, error: 'Jogo selecionado inválido.' };
  }
  if (!['Goal', 'Chance', 'Special'].includes(input.action)) {
    return { valid: false, error: 'Tipo de lance inválido.' };
  }
  if (!Number.isInteger(input.minute) || input.minute < 0 || input.minute > 180) {
    return { valid: false, error: 'O minuto do lance deve estar entre 0 e 180.' };
  }
  if (scoreLabel.length < 1 || scoreLabel.length > 20) {
    return { valid: false, error: 'Indica o resultado no momento do lance (ex: 2 - 1).' };
  }
  if (teamLabel.length < 2 || teamLabel.length > 80) {
    return { valid: false, error: 'Indica a equipa do lance (2 a 80 caracteres).' };
  }
  if (!Number.isInteger(input.durationSec) || input.durationSec < 3 || input.durationSec > 600) {
    return { valid: false, error: 'A duração do vídeo deve estar entre 3 e 600 segundos.' };
  }
  if (
    playbackUrl.length < 5 ||
    playbackUrl.length > 500 ||
    (!playbackUrl.startsWith('https://') &&
      !playbackUrl.startsWith('http://') &&
      !playbackUrl.startsWith('/assets/'))
  ) {
    return { valid: false, error: 'O URL do vídeo deve começar por https:// ou /assets/.' };
  }
  if (
    thumbnailUrl.length > 500 ||
    (thumbnailUrl.length > 0 &&
      !thumbnailUrl.startsWith('https://') &&
      !thumbnailUrl.startsWith('http://') &&
      !thumbnailUrl.startsWith('/assets/'))
  ) {
    return { valid: false, error: 'O URL da miniatura deve começar por https:// ou /assets/.' };
  }

  return {
    valid: true,
    data: {
      matchId,
      action: input.action,
      minute: input.minute,
      scoreLabel,
      teamLabel,
      isClub: Boolean(input.isClub),
      durationSec: input.durationSec,
      playbackUrl,
      thumbnailUrl,
    },
  };
}

export function mergeMatchesWithRemote(
  seedMatches: MatchItem[],
  remoteMatches: MatchItem[],
  deletedIds: string[] = [],
): MatchItem[] {
  const deletedSet = new Set(deletedIds);
  const byId = new Map<string, MatchItem>();

  for (const m of seedMatches) {
    if (!deletedSet.has(m.id)) {
      byId.set(m.id, m);
    }
  }
  for (const m of remoteMatches) {
    if (!deletedSet.has(m.id)) {
      byId.set(m.id, m);
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

export function mergePlayersWithRemote(
  seedPlayers: Player[],
  remotePlayers: Player[],
): Player[] {
  const byId = new Map<string, Player>();

  for (const p of seedPlayers) {
    byId.set(p.id, { ...p, active: p.active ?? true });
  }
  for (const p of remotePlayers) {
    const existing = byId.get(p.id);
    const mergedMinutes =
      p.minutesPlayed === undefined &&
      existing?.minutesPlayed !== undefined &&
      (p.gamesPlayed ?? existing.gamesPlayed) === existing.gamesPlayed
        ? existing.minutesPlayed
        : p.minutesPlayed;
    const mergedPhoto =
      p.photoUrl === undefined && existing?.photoUrl !== undefined
        ? existing.photoUrl
        : p.photoUrl;

    byId.set(p.id, {
      ...p,
      ...(mergedMinutes !== undefined ? { minutesPlayed: mergedMinutes } : {}),
      ...(mergedPhoto !== undefined ? { photoUrl: mergedPhoto } : {}),
    });
  }

  return Array.from(byId.values()).filter((p) => p.active !== false);
}

export function mergeHighlightsWithRemote(
  baseHighlights: Record<string, MatchHighlightFeed>,
  remoteFeeds: RemoteHighlightFeed[],
  remoteClips: RemoteHighlightClip[],
  deletedClipIds: string[] = [],
): Record<string, MatchHighlightFeed> {
  const deletedSet = new Set(deletedClipIds);
  const merged: Record<string, MatchHighlightFeed> = {};

  for (const [matchId, feed] of Object.entries(baseHighlights)) {
    merged[matchId] = {
      ...feed,
      clips: feed.clips.filter((c) => !deletedSet.has(c.id)).map((c) => ({ ...c, matchId })),
    };
  }

  for (const feed of remoteFeeds) {
    const existing = merged[feed.matchId];
    merged[feed.matchId] = {
      matchId: feed.matchId,
      sportVideoGameId: feed.sportVideoGameId,
      sportVideoUrl: feed.sportVideoUrl,
      posterUrl: feed.posterUrl || existing?.posterUrl || '',
      clips: existing ? [...existing.clips] : [],
    };
  }

  for (const clip of remoteClips) {
    if (deletedSet.has(clip.id)) continue;
    const existing = merged[clip.matchId];
    if (!existing) {
      merged[clip.matchId] = {
        matchId: clip.matchId,
        sportVideoGameId: '',
        sportVideoUrl: '',
        posterUrl: clip.thumbnailUrl || '',
        clips: [{ ...clip, isCustom: true }],
      };
      continue;
    }

    const idx = existing.clips.findIndex((c) => c.id === clip.id);
    if (idx >= 0) {
      existing.clips[idx] = { ...clip, isCustom: true };
    } else {
      existing.clips.push({ ...clip, isCustom: true });
    }
  }

  for (const feed of Object.values(merged)) {
    feed.clips.sort((a, b) => a.minute - b.minute || a.id.localeCompare(b.id));
  }

  return merged;
}

export interface ClubRecordSummary {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
}

export function calculateClubRecord(matches: MatchItem[]): ClubRecordSummary {
  let played = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;

  for (const m of matches) {
    if (m.status !== 'finished') continue;
    played += 1;
    const clubGoals = m.isHome ? m.homeScore : m.awayScore;
    const oppGoals = m.isHome ? m.awayScore : m.homeScore;
    goalsFor += clubGoals;
    goalsAgainst += oppGoals;
    if (clubGoals > oppGoals) wins += 1;
    else if (clubGoals === oppGoals) draws += 1;
    else losses += 1;
  }

  return { played, wins, draws, losses, goalsFor, goalsAgainst };
}

export type SquadSortOption = 'number' | 'goals' | 'games' | 'minutes' | 'mvp';

export const SOCCA_MATCH_MINUTES = 50;

export function getPlayerMinutesPlayed(
  player: Pick<Player, 'gamesPlayed' | 'minutesPlayed'>,
): number {
  if (
    typeof player.minutesPlayed === 'number' &&
    Number.isFinite(player.minutesPlayed) &&
    player.minutesPlayed >= 0
  ) {
    return Math.round(player.minutesPlayed);
  }
  return Math.max(0, Math.round(player.gamesPlayed ?? 0)) * 40;
}

export function normalizePlayerPosition(position: string): PlayerPosition {
  if ((VALID_PLAYER_POSITIONS as readonly string[]).includes(position)) {
    return position as PlayerPosition;
  }
  const lower = position.toLowerCase();
  if (lower.includes('guarda')) return 'Guarda-Redes';
  if (lower.includes('defesa')) return 'Defesa';
  if (lower.includes('ala')) return 'Ala';
  if (lower.includes('avanç') || lower.includes('avanc')) return 'Avançado';
  return 'Médio';
}

export interface SquadSummary {
  totalPlayers: number;
  totalMinutesPlayed: number;
  totalGoals: number;
  totalAssists: number;
  totalMvpAwards: number;
  withPhotosCount: number;
  positionCounts: Record<PlayerPosition, number>;
}

export function calculateSquadSummary(players: Player[]): SquadSummary {
  const positionCounts: Record<PlayerPosition, number> = {
    'Guarda-Redes': 0,
    Defesa: 0,
    Ala: 0,
    Médio: 0,
    Avançado: 0,
  };

  let totalMinutesPlayed = 0;
  let totalGoals = 0;
  let totalAssists = 0;
  let totalMvpAwards = 0;
  let withPhotosCount = 0;

  for (const player of players) {
    const pos = normalizePlayerPosition(player.position);
    positionCounts[pos] += 1;
    totalMinutesPlayed += getPlayerMinutesPlayed(player);
    totalGoals += player.goals ?? 0;
    totalAssists += player.assists ?? 0;
    totalMvpAwards += player.mvpAwards ?? 0;
    if (player.photoUrl && isValidPlayerPhotoUrl(player.photoUrl.trim())) {
      withPhotosCount += 1;
    }
  }

  return {
    totalPlayers: players.length,
    totalMinutesPlayed,
    totalGoals,
    totalAssists,
    totalMvpAwards,
    withPhotosCount,
    positionCounts,
  };
}

export function filterAndSortSquadPlayers(
  players: Player[],
  options: {
    position: 'Todos' | PlayerPosition;
    search: string;
    sortBy: SquadSortOption;
  },
): Player[] {
  const query = options.search.trim().toLowerCase();

  const filtered = players.filter((player) => {
    if (options.position !== 'Todos' && normalizePlayerPosition(player.position) !== options.position) {
      return false;
    }
    if (!query) return true;
    const dorsalStr = player.number > 0 ? `#${player.number} ${player.number}` : '';
    return (
      player.name.toLowerCase().includes(query) ||
      (player.nickname || '').toLowerCase().includes(query) ||
      (player.neighborhood || '').toLowerCase().includes(query) ||
      dorsalStr.includes(query)
    );
  });

  return [...filtered].sort((a, b) => {
    if (options.sortBy === 'goals') {
      const diff = (b.goals ?? 0) - (a.goals ?? 0);
      if (diff !== 0) return diff;
      const assistDiff = (b.assists ?? 0) - (a.assists ?? 0);
      if (assistDiff !== 0) return assistDiff;
      return a.name.localeCompare(b.name, 'pt');
    }
    if (options.sortBy === 'games') {
      const diff = (b.gamesPlayed ?? 0) - (a.gamesPlayed ?? 0);
      if (diff !== 0) return diff;
      const minDiff = getPlayerMinutesPlayed(b) - getPlayerMinutesPlayed(a);
      if (minDiff !== 0) return minDiff;
      return a.name.localeCompare(b.name, 'pt');
    }
    if (options.sortBy === 'minutes') {
      const diff = getPlayerMinutesPlayed(b) - getPlayerMinutesPlayed(a);
      if (diff !== 0) return diff;
      const gamesDiff = (b.gamesPlayed ?? 0) - (a.gamesPlayed ?? 0);
      if (gamesDiff !== 0) return gamesDiff;
      return a.name.localeCompare(b.name, 'pt');
    }
    if (options.sortBy === 'mvp') {
      const diff = (b.mvpAwards ?? 0) - (a.mvpAwards ?? 0);
      if (diff !== 0) return diff;
      const goalDiff = (b.goals ?? 0) - (a.goals ?? 0);
      if (goalDiff !== 0) return goalDiff;
      return a.name.localeCompare(b.name, 'pt');
    }

    const aHasNum = a.number > 0;
    const bHasNum = b.number > 0;
    if (aHasNum && bHasNum) {
      if (a.number !== b.number) return a.number - b.number;
      return a.name.localeCompare(b.name, 'pt');
    }
    if (aHasNum !== bHasNum) {
      return aHasNum ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'pt');
  });
}

export interface SquadBenchmarks {
  maxGames: number;
  maxMinutes: number;
  maxGoals: number;
  maxAssists: number;
  avgGames: number;
  avgMinutes: number;
  avgGoals: number;
  avgAssists: number;
}

export function calculateSquadBenchmarks(players: Player[]): SquadBenchmarks {
  if (players.length === 0) {
    return {
      maxGames: 1,
      maxMinutes: 1,
      maxGoals: 1,
      maxAssists: 1,
      avgGames: 0,
      avgMinutes: 0,
      avgGoals: 0,
      avgAssists: 0,
    };
  }

  let maxGames = 0;
  let maxMinutes = 0;
  let maxGoals = 0;
  let maxAssists = 0;
  let sumGames = 0;
  let sumMinutes = 0;
  let sumGoals = 0;
  let sumAssists = 0;

  for (const player of players) {
    const games = Math.max(0, player.gamesPlayed ?? 0);
    const mins = getPlayerMinutesPlayed(player);
    const goals = Math.max(0, player.goals ?? 0);
    const assists = Math.max(0, player.assists ?? 0);

    maxGames = Math.max(maxGames, games);
    maxMinutes = Math.max(maxMinutes, mins);
    maxGoals = Math.max(maxGoals, goals);
    maxAssists = Math.max(maxAssists, assists);

    sumGames += games;
    sumMinutes += mins;
    sumGoals += goals;
    sumAssists += assists;
  }

  const count = players.length;
  return {
    maxGames: Math.max(1, maxGames),
    maxMinutes: Math.max(1, maxMinutes),
    maxGoals: Math.max(1, maxGoals),
    maxAssists: Math.max(1, maxAssists),
    avgGames: Number((sumGames / count).toFixed(1)),
    avgMinutes: Math.round(sumMinutes / count),
    avgGoals: Number((sumGoals / count).toFixed(1)),
    avgAssists: Number((sumAssists / count).toFixed(1)),
  };
}

export interface PlayerChartMetricItem {
  key: 'games' | 'minutes' | 'goals' | 'assists';
  label: string;
  fullLabel: string;
  value: number;
  displayValue: string;
  unitLabel: string;
  squadMax: number;
  squadAvg: number;
  normalizedValue: number;
  avgNormalizedValue: number;
  color: string;
}

function normalizeMetricToPercent(value: number, max: number): number {
  if (value <= 0) return 0;
  const raw = Math.round((value / Math.max(1, max)) * 100);
  return Math.max(6, Math.min(100, raw));
}

export function buildPlayerPerformanceChartData(
  player: Player,
  benchmarks: SquadBenchmarks,
): PlayerChartMetricItem[] {
  const games = Math.max(0, player.gamesPlayed ?? 0);
  const minutes = getPlayerMinutesPlayed(player);
  const goals = Math.max(0, player.goals ?? 0);
  const assists = Math.max(0, player.assists ?? 0);

  return [
    {
      key: 'games',
      label: 'Jogos',
      fullLabel: 'Jogos realizados',
      value: games,
      displayValue: `${games}`,
      unitLabel: games === 1 ? 'jogo' : 'jogos',
      squadMax: benchmarks.maxGames,
      squadAvg: benchmarks.avgGames,
      normalizedValue: normalizeMetricToPercent(games, benchmarks.maxGames),
      avgNormalizedValue: normalizeMetricToPercent(benchmarks.avgGames, benchmarks.maxGames),
      color: '#94A3B8',
    },
    {
      key: 'minutes',
      label: 'Minutos',
      fullLabel: 'Minutos jogados',
      value: minutes,
      displayValue: `${minutes}'`,
      unitLabel: 'min',
      squadMax: benchmarks.maxMinutes,
      squadAvg: benchmarks.avgMinutes,
      normalizedValue: normalizeMetricToPercent(minutes, benchmarks.maxMinutes),
      avgNormalizedValue: normalizeMetricToPercent(benchmarks.avgMinutes, benchmarks.maxMinutes),
      color: '#E5C158',
    },
    {
      key: 'goals',
      label: 'Golos',
      fullLabel: 'Golos marcados',
      value: goals,
      displayValue: `${goals}`,
      unitLabel: goals === 1 ? 'golo' : 'golos',
      squadMax: benchmarks.maxGoals,
      squadAvg: benchmarks.avgGoals,
      normalizedValue: normalizeMetricToPercent(goals, benchmarks.maxGoals),
      avgNormalizedValue: normalizeMetricToPercent(benchmarks.avgGoals, benchmarks.maxGoals),
      color: '#D4AF37',
    },
    {
      key: 'assists',
      label: 'Assist.',
      fullLabel: 'Assistências',
      value: assists,
      displayValue: `${assists}`,
      unitLabel: assists === 1 ? 'assistência' : 'assistências',
      squadMax: benchmarks.maxAssists,
      squadAvg: benchmarks.avgAssists,
      normalizedValue: normalizeMetricToPercent(assists, benchmarks.maxAssists),
      avgNormalizedValue: normalizeMetricToPercent(benchmarks.avgAssists, benchmarks.maxAssists),
      color: '#F4F2EC',
    },
  ];
}

export interface PlayerEfficiencyStats {
  gamesPlayed: number;
  minutesPlayed: number;
  goals: number;
  assists: number;
  mvpAwards: number;
  minutesPerGame: number;
  goalContributions: number;
  goalsPerMatch: number;
  minutesPerGoalContribution: number | null;
}

export function calculatePlayerEfficiency(player: Player): PlayerEfficiencyStats {
  const gamesPlayed = Math.max(0, player.gamesPlayed ?? 0);
  const minutesPlayed = getPlayerMinutesPlayed(player);
  const goals = Math.max(0, player.goals ?? 0);
  const assists = Math.max(0, player.assists ?? 0);
  const mvpAwards = Math.max(0, player.mvpAwards ?? 0);
  const goalContributions = goals + assists;

  return {
    gamesPlayed,
    minutesPlayed,
    goals,
    assists,
    mvpAwards,
    minutesPerGame: gamesPlayed > 0 ? Math.round(minutesPlayed / gamesPlayed) : 0,
    goalContributions,
    goalsPerMatch: gamesPlayed > 0 ? Number((goals / gamesPlayed).toFixed(2)) : 0,
    minutesPerGoalContribution:
      goalContributions > 0 && minutesPlayed > 0
        ? Math.round(minutesPlayed / goalContributions)
        : null,
  };
}

export const VALID_ADMIN_ROLES: readonly AdminRole[] = [
  'Administrador Geral',
  'Treinador Principal',
  'Gestor de Plantel',
  'Dono do Clube',
] as const;

export interface AdminAccountInput {
  displayName: string;
  email: string;
  role: AdminRole;
  active?: boolean;
  password?: string;
}

export interface ValidatedAdminAccount {
  displayName: string;
  email: string;
  role: AdminRole;
  active: boolean;
  password?: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateAdminAccountInput(
  input: AdminAccountInput,
  existingEmails: string[],
  ownerEmail: string,
): { valid: boolean; error?: string; data?: ValidatedAdminAccount } {
  const displayName = input.displayName.trim();
  const email = normalizeEmail(input.email);
  const password = input.password ?? '';

  if (displayName.length < 2 || displayName.length > 60) {
    return {
      valid: false,
      error: 'Indica o nome do administrador (entre 2 e 60 caracteres).',
    };
  }

  if (
    email.length < 5 ||
    email.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return {
      valid: false,
      error: 'Indica um endereço de email válido de qualquer fornecedor (ex: nome@exemplo.pt).',
    };
  }

  if (email === normalizeEmail(ownerEmail)) {
    return {
      valid: false,
      error: 'Este email já pertence à conta principal do Dono do Clube.',
    };
  }

  if (existingEmails.some((e) => normalizeEmail(e) === email)) {
    return {
      valid: false,
      error: 'Já existe uma conta de administração registada com este email.',
    };
  }

  if (!VALID_ADMIN_ROLES.includes(input.role)) {
    return { valid: false, error: 'Seleciona um cargo válido para a conta.' };
  }

  if (password.length > 0) {
    if (password.length < 6) {
      return {
        valid: false,
        error: 'A palavra-passe deve ter pelo menos 6 caracteres (ou deixa em branco para entrar com Google).',
      };
    }
    if (password.length > 128) {
      return {
        valid: false,
        error: 'A palavra-passe é demasiado longa (máximo 128 caracteres).',
      };
    }
  }

  return {
    valid: true,
    data: {
      displayName,
      email,
      role: input.role,
      active: input.active ?? true,
      ...(password.length > 0 ? { password } : {}),
    },
  };
}

export interface ResolvedAdminSession {
  isOwner: boolean;
  isAdmin: boolean;
  role: AdminRole | null;
  activeInvite: AdminAccount | null;
}

export function resolveAdminSessionStatus(
  user: { email?: string | null; emailVerified?: boolean; uid?: string } | null | undefined,
  ownerEmail: string,
  invites: AdminAccount[],
  activationDoc?: AdminActivationRecord | null,
): ResolvedAdminSession {
  if (!user?.email) {
    return { isOwner: false, isAdmin: false, role: null, activeInvite: null };
  }

  if (isClubOwner(user, ownerEmail)) {
    return {
      isOwner: true,
      isAdmin: true,
      role: 'Dono do Clube',
      activeInvite: null,
    };
  }

  const normalized = normalizeEmail(user.email);
  const activeInvite =
    invites.find((inv) => normalizeEmail(inv.email) === normalized && inv.active) || null;

  if (!activeInvite) {
    return { isOwner: false, isAdmin: false, role: null, activeInvite: null };
  }

  const isActivated =
    activationDoc != null &&
    activationDoc.active &&
    activationDoc.inviteId === activeInvite.id &&
    normalizeEmail(activationDoc.email) === normalized &&
    (!user.uid || activationDoc.uid === user.uid);

  return {
    isOwner: false,
    isAdmin: isActivated,
    role: isActivated ? activeInvite.role : null,
    activeInvite,
  };
}

export type EmailAuthMode = 'login' | 'register' | 'reset';

export interface EmailAuthInput {
  mode: EmailAuthMode;
  displayName?: string;
  email: string;
  password?: string;
  confirmPassword?: string;
}

export interface ValidatedEmailAuth {
  mode: EmailAuthMode;
  displayName: string;
  email: string;
  password: string;
}

export function validateEmailAuthInput(
  input: EmailAuthInput,
): ValidationResult<ValidatedEmailAuth> {
  const email = normalizeEmail(input.email);
  const displayName = (input.displayName ?? '').trim();
  const password = input.password ?? '';
  const confirmPassword = input.confirmPassword ?? '';

  if (input.mode === 'register') {
    if (displayName.length < 2 || displayName.length > 60) {
      return {
        valid: false,
        error: 'Indica o teu nome (entre 2 e 60 caracteres).',
      };
    }
  }

  if (
    email.length < 5 ||
    email.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return {
      valid: false,
      error: 'Indica um endereço de email válido.',
    };
  }

  if (input.mode !== 'reset') {
    if (password.length < 6) {
      return {
        valid: false,
        error: 'A palavra-passe deve ter pelo menos 6 caracteres.',
      };
    }
    if (password.length > 128) {
      return {
        valid: false,
        error: 'A palavra-passe é demasiado longa (máximo 128 caracteres).',
      };
    }
  }

  if (input.mode === 'register' && password !== confirmPassword) {
    return {
      valid: false,
      error: 'As palavras-passe não coincidem.',
    };
  }

  return {
    valid: true,
    data: {
      mode: input.mode,
      displayName,
      email,
      password,
    },
  };
}

export function mapFirebaseAuthErrorPt(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const rawMessage = error instanceof Error ? error.message : String(error || '');

  if (code === 'auth/email-already-in-use' || rawMessage.includes('email-already-in-use')) {
    return 'Já existe uma conta registada com este email. Inicia sessão ou recupera a palavra-passe.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    rawMessage.includes('invalid-credential') ||
    rawMessage.includes('wrong-password') ||
    rawMessage.includes('user-not-found')
  ) {
    return 'Email ou palavra-passe incorretos.';
  }
  if (code === 'auth/weak-password' || rawMessage.includes('weak-password')) {
    return 'A palavra-passe é demasiado fraca. Usa pelo menos 6 caracteres.';
  }
  if (code === 'auth/invalid-email' || rawMessage.includes('invalid-email')) {
    return 'O endereço de email indicado não é válido.';
  }
  if (code === 'auth/operation-not-allowed' || rawMessage.includes('operation-not-allowed')) {
    return 'O início de sessão por email e palavra-passe ainda não está ativo na Consola Firebase (Authentication → Sign-in method → Email/Password).';
  }
  if (code === 'auth/too-many-requests' || rawMessage.includes('too-many-requests')) {
    return 'Demasiadas tentativas seguidas. Aguarda alguns instantes antes de tentar novamente.';
  }
  if (code === 'auth/popup-closed-by-user' || rawMessage.includes('popup-closed-by-user')) {
    return 'A janela de início de sessão Google foi fechada antes de concluir.';
  }
  if (code === 'auth/network-request-failed' || rawMessage.includes('network-request-failed')) {
    return 'Sem ligação à internet. Verifica a rede e tenta novamente.';
  }

  return rawMessage || 'Não foi possível concluir a autenticação.';
}

