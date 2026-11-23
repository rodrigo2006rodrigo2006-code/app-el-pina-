import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCountdownParts,
  calculateMvpStandings,
  filterTeamPhotos,
  formatLocalDateTimePt,
  formatScoreLine,
  getDirectionsUrl,
  getNextScheduledMatch,
  getPhotoApplauseCount,
  isClubOwner,
  stepGalleryIndex,
  validateMatchScoreUpdate,
  validateMerchReservation,
} from './clubLogic';
import { MatchItem, MerchItem, Player, TeamPhoto } from '../types';

const samplePlayers: Player[] = [
  { id: 'p1', number: 10, name: 'Rodrigo Pina', position: 'Médio Ofensivo', neighborhood: 'Palmilheira', highlights: '2 assistências' },
  { id: 'p2', number: 9, name: 'Diogo Teixeira', position: 'Avançado', neighborhood: 'Ermesinde', highlights: '2 golos' },
];

const sampleMerch: MerchItem = {
  id: 'camisola-2026',
  name: 'Camisola Oficial 2026',
  category: 'Equipamento',
  description: 'Camisola principal preta e dourada',
  priceEur: 29.9,
  sizes: ['S', 'M', 'L', 'XL'],
  imageUrl: '/src/assets/images/merch_camisola_oficial_1794944009967.jpg',
  stock: 24,
};

test('calculateMvpStandings ranks leader and adds user vote cleanly', () => {
  const standings = calculateMvpStandings(samplePlayers, { p1: 10, p2: 10 }, 'p1');
  assert.equal(standings[0].player.id, 'p1');
  assert.equal(standings[0].votes, 11);
  assert.equal(standings[0].isLeader, true);
  assert.equal(standings[0].percentage, 52);
  assert.equal(standings[1].percentage, 48);
});

test('validateMerchReservation accepts valid reservation and computes totalEur', () => {
  const res = validateMerchReservation({
    item: sampleMerch,
    size: 'M',
    quantity: 2,
    fanName: 'Tiago Ferreira',
    fanContact: '912345678',
    pickupLocality: 'Ermesinde',
  });
  assert.equal(res.valid, true);
  assert.equal(res.data?.totalEur, 59.8);
});

test('validateMerchReservation rejects empty fan name and invalid size', () => {
  const badName = validateMerchReservation({
    item: sampleMerch,
    size: 'M',
    quantity: 1,
    fanName: ' ',
    fanContact: '912345678',
    pickupLocality: 'Palmilheira',
  });
  assert.equal(badName.valid, false);

  const badSize = validateMerchReservation({
    item: sampleMerch,
    size: 'Único',
    quantity: 1,
    fanName: 'Ana Silva',
    fanContact: 'ana@exemplo.pt',
    pickupLocality: 'Águas Santas',
  });
  assert.equal(badSize.valid, false);
});

test('validateMatchScoreUpdate rejects negative or out-of-range scores', () => {
  assert.equal(validateMatchScoreUpdate(-1, 2, 'live').valid, false);
  assert.equal(validateMatchScoreUpdate(3, 1, 'finished').valid, true);
});

test('formatScoreLine orders home and away teams and builds Google Maps URL', () => {
  const home = formatScoreLine({
    isHome: true,
    opponent: 'GD Águas Santas',
    homeScore: 3,
    awayScore: 1,
    status: 'finished',
  });
  assert.equal(home.homeTeam, "El Pina d'Or FC");
  assert.equal(home.scoreLabel, '3 - 1');

  const away = formatScoreLine({
    isHome: false,
    opponent: 'UD Valonguense',
    homeScore: 0,
    awayScore: 0,
    status: 'scheduled',
  });
  assert.equal(away.homeTeam, 'UD Valonguense');
  assert.equal(away.scoreLabel, 'vs');

  const mapsUrl = getDirectionsUrl('Rua da Palmilheira 210, 4445-545 Ermesinde');
  assert.ok(mapsUrl.includes('Rua%20da%20Palmilheira%20210'));
});

test('gallery helpers filter albums, wrap lightbox indices, and count applause', () => {
  const samplePhotos: TeamPhoto[] = [
    {
      id: 'a1',
      src: '/assets/team/pintorrolas-equipa.jpg',
      alt: 'Equipa',
      caption: 'Plantel completo',
      albumId: 'pintorrolas',
      matchLabel: 'Pintorrolas',
      dateLabel: '21 jun 2026',
      photographer: 'Foto_Calhau',
      aspect: 'landscape',
      baseApplause: 10,
    },
    {
      id: 'b1',
      src: '/assets/team/hopandroll-palestra.jpg',
      alt: 'Palestra',
      caption: 'Palestra inicial',
      albumId: 'hop-and-roll',
      matchLabel: 'Hop & Roll',
      dateLabel: '7 jun 2026',
      photographer: 'Foto_Calhau',
      aspect: 'landscape',
      baseApplause: 7,
    },
  ];

  assert.equal(filterTeamPhotos(samplePhotos, 'all').length, 2);
  assert.equal(filterTeamPhotos(samplePhotos, 'pintorrolas').length, 1);
  assert.equal(filterTeamPhotos(samplePhotos, 'hop-and-roll')[0].id, 'b1');

  assert.equal(stepGalleryIndex(0, 'prev', 6), 5);
  assert.equal(stepGalleryIndex(5, 'next', 6), 0);
  assert.equal(stepGalleryIndex(2, 'next', 0), 0);

  assert.equal(getPhotoApplauseCount(samplePhotos[0], {}), 10);
  assert.equal(getPhotoApplauseCount(samplePhotos[0], { a1: true }), 11);
});

test('validateMerchReservation supports official scarf at 7.50€ with Único size', () => {
  const scarfItem: MerchItem = {
    id: 'cachecol-ouro',
    name: 'Cachecol Oficial Ouro & Negro',
    category: 'Bancada',
    description: 'Cachecol oficial preto em malha jacquard.',
    priceEur: 7.5,
    sizes: ['Único'],
    imageUrl: '/assets/team/cachecol-oficial-real.jpg',
    imagePositionClass: 'object-bottom',
    stock: 45,
  };
  const res = validateMerchReservation({
    item: scarfItem,
    size: 'Único',
    quantity: 3,
    fanName: 'Beatriz Costa',
    fanContact: '918 776 543',
    pickupLocality: 'Palmilheira',
  });
  assert.equal(res.valid, true);
  assert.equal(res.data?.totalEur, 22.5);
});

test('calculateMvpStandings handles real squad players including unassigned dorsal 0', () => {
  const squad: Player[] = [
    { id: 'alexandre-ferreira', number: 9, name: 'Alexandre Ferreira', position: 'Avançado', highlights: '10 golos' },
    { id: 'rafael-sousa', number: 0, name: 'Rafael Sousa', position: 'Ala', highlights: '4 golos' },
  ];
  const standings = calculateMvpStandings(squad, { 'alexandre-ferreira': 10, 'rafael-sousa': 10 }, 'rafael-sousa');
  assert.equal(standings[0].player.id, 'rafael-sousa');
  assert.equal(standings[0].votes, 11);
  assert.equal(standings[0].isLeader, true);
});

test('isClubOwner only authorizes verified club owner email regardless of casing', () => {
  const owner = 'rodrigo2006RODRIGO2006@gmail.com';
  assert.equal(isClubOwner(null, owner), false);
  assert.equal(isClubOwner({ email: 'adepto@gmail.com', emailVerified: true }, owner), false);
  assert.equal(isClubOwner({ email: 'rodrigo2006rodrigo2006@gmail.com', emailVerified: false }, owner), false);
  assert.equal(isClubOwner({ email: 'rodrigo2006rodrigo2006@gmail.com', emailVerified: true }, owner), true);
  assert.equal(isClubOwner({ email: 'rodrigo2006RODRIGO2006@gmail.com', emailVerified: true }, owner), true);
});

test('getNextScheduledMatch and calculateCountdownParts compute upcoming match countdown', () => {
  const now = new Date('2026-11-23T12:00:00').getTime();
  const sampleMatches: MatchItem[] = [
    {
      id: 'past',
      opponent: 'Galáticos FC',
      competition: 'Liga',
      isHome: true,
      dateIso: '2026-07-26T18:00:00',
      venueName: 'Campo da Travagem',
      venueAddress: 'Rua da Travagem',
      locality: 'Ermesinde',
      homeScore: 3,
      awayScore: 1,
      status: 'finished',
      mvpVotingOpen: false,
      updatedAt: '2026-07-26T19:00:00',
    },
    {
      id: 'later',
      opponent: 'H-Raki FC',
      competition: 'Taça',
      isHome: false,
      dateIso: '2026-12-13T18:00:00',
      venueName: 'Academia da Bola',
      venueAddress: 'Porto',
      locality: 'Porto',
      homeScore: 0,
      awayScore: 0,
      status: 'scheduled',
      mvpVotingOpen: false,
      updatedAt: '2026-11-20T10:00:00',
    },
    {
      id: 'next',
      opponent: 'Milheirós',
      competition: 'Taça',
      isHome: true,
      dateIso: '2026-11-25T14:30:15',
      venueName: 'Estádio Campo de Sonhos',
      venueAddress: 'Ermesinde',
      locality: 'Ermesinde',
      homeScore: 0,
      awayScore: 0,
      status: 'scheduled',
      mvpVotingOpen: false,
      updatedAt: '2026-11-20T10:00:00',
    },
  ];

  const next = getNextScheduledMatch(sampleMatches, now);
  assert.equal(next?.id, 'next');

  const parts = calculateCountdownParts(next!.dateIso, now);
  assert.equal(parts.valid, true);
  assert.equal(parts.isExpired, false);
  assert.equal(parts.days, 2);
  assert.equal(parts.hours, 2);
  assert.equal(parts.minutes, 30);
  assert.equal(parts.seconds, 15);

  const expired = calculateCountdownParts('2026-11-22T10:00:00', now);
  assert.equal(expired.isExpired, true);
  assert.equal(expired.days, 0);

  const formatted = formatLocalDateTimePt(next!.dateIso);
  assert.ok(formatted.timeLabel.includes('14:30'));
  assert.ok(formatted.dateLabel.includes('2026'));
});

