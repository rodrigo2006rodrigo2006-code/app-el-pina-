import {
  MatchAlbumId,
  MatchItem,
  MatchStatus,
  MerchItem,
  MerchSize,
  MvpStanding,
  PickupLocality,
  Player,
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

