export type MatchStatus = 'scheduled' | 'live' | 'finished';

export type Locality = 'Ermesinde' | 'Porto' | 'Trofa' | 'Maia' | 'Palmilheira' | 'Águas Santas' | 'Visitante';

export type PickupLocality = 'Palmilheira' | 'Ermesinde' | 'Águas Santas';

export type MerchSize = 'S' | 'M' | 'L' | 'XL' | 'Único';

export type ReservationStatus = 'pending' | 'confirmed' | 'picked_up';

export type AppMode = 'fan' | 'backoffice';

export type BackofficeTab = 'matches' | 'squad' | 'highlights' | 'shop' | 'admins';

export type FanTab = 'matches' | 'squad' | 'mvp' | 'chants' | 'shop' | 'gallery';

export type PlayerPosition = 'Guarda-Redes' | 'Defesa' | 'Ala' | 'Médio' | 'Avançado';

export type MatchAlbumId = 'all' | 'pintorrolas' | 'hop-and-roll';

export interface LeagueStandingRow {
  rank: number;
  teamName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  form: Array<'V' | 'E' | 'D'>;
  isClub?: boolean;
}

export interface TeamPhoto {
  id: string;
  src: string;
  alt: string;
  caption: string;
  albumId: Exclude<MatchAlbumId, 'all'>;
  matchLabel: string;
  dateLabel: string;
  photographer: string;
  aspect: 'landscape' | 'portrait';
  focusTop?: boolean;
  featured?: boolean;
  baseApplause: number;
}

export interface MatchItem {
  id: string;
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
  updatedAt: string;
}

export type HighlightAction = 'Goal' | 'Chance' | 'Special';

export interface HighlightClip {
  id: string;
  matchId?: string;
  action: HighlightAction;
  minute: number;
  scoreLabel: string;
  teamLabel: string;
  isClub: boolean;
  durationSec: number;
  playbackUrl: string;
  thumbnailUrl: string;
  isCustom?: boolean;
  createdAt?: string;
}

export interface MatchHighlightFeed {
  matchId: string;
  sportVideoGameId: string;
  sportVideoUrl: string;
  posterUrl: string;
  clips: HighlightClip[];
}

export interface RemoteHighlightFeed {
  matchId: string;
  sportVideoGameId: string;
  sportVideoUrl: string;
  posterUrl: string;
  updatedAt: string;
}

export interface RemoteHighlightClip extends HighlightClip {
  matchId: string;
  createdAt: string;
}

export interface Player {
  id: string;
  number: number;
  name: string;
  nickname?: string;
  position: PlayerPosition | string;
  neighborhood?: string;
  highlights: string;
  photoUrl?: string;
  gamesPlayed?: number;
  minutesPlayed?: number;
  goals?: number;
  assists?: number;
  mvpAwards?: number;
  active?: boolean;
  updatedAt?: string;
}

export interface MvpStanding {
  player: Player;
  votes: number;
  percentage: number;
  isLeader: boolean;
}

export interface ChantLine {
  timeSec: number;
  text: string;
}

export interface ChantTrack {
  id: string;
  title: string;
  origin: string;
  bpm: number;
  durationSec: number;
  audioUrl?: string;
  lyrics: ChantLine[];
  melodyNotes: number[];
}

export interface MerchItem {
  id: string;
  name: string;
  category: string;
  description: string;
  priceEur: number;
  sizes: MerchSize[];
  imageUrl: string;
  imagePositionClass?: string;
  stock: number;
}

export interface MerchReservation {
  id: string;
  itemId: string;
  itemName: string;
  size: MerchSize;
  quantity: number;
  totalEur: number;
  fanName: string;
  fanContact: string;
  pickupLocality: PickupLocality;
  status: ReservationStatus;
  ownerUid: string;
  createdAt: string;
}

export type AdminRole =
  | 'Dono do Clube'
  | 'Administrador Geral'
  | 'Treinador Principal'
  | 'Gestor de Plantel';

export interface AdminAccount {
  id: string;
  displayName: string;
  email: string;
  role: AdminRole;
  active: boolean;
  invitedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminActivationRecord {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  inviteId: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClubUserView {
  displayName: string | null;
  email: string | null;
  emailVerified?: boolean;
}
