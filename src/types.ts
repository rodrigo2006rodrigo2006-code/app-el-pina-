export type MatchStatus = 'scheduled' | 'live' | 'finished';

export type Locality = 'Ermesinde' | 'Porto' | 'Trofa' | 'Maia' | 'Palmilheira' | 'Águas Santas' | 'Visitante';

export type PickupLocality = 'Palmilheira' | 'Ermesinde' | 'Águas Santas';

export type MerchSize = 'S' | 'M' | 'L' | 'XL' | 'Único';

export type ReservationStatus = 'pending' | 'confirmed' | 'picked_up';

export type AppMode = 'fan' | 'backoffice';

export type FanTab = 'matches' | 'mvp' | 'chants' | 'shop' | 'gallery';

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

export interface Player {
  id: string;
  number: number;
  name: string;
  nickname?: string;
  position: string;
  neighborhood?: string;
  highlights: string;
  gamesPlayed?: number;
  goals?: number;
  assists?: number;
  mvpAwards?: number;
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
