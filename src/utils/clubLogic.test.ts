import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PLAYER_PHOTO_URL_LENGTH,
  buildPlayerPerformanceChartData,
  calculateClubRecord,
  calculateCountdownParts,
  calculateMvpStandings,
  calculatePlayerEfficiency,
  calculateSquadBenchmarks,
  calculateSquadSummary,
  computeSquareCropMetrics,
  filterAndSortSquadPlayers,
  filterHighlightClips,
  filterTeamPhotos,
  formatLocalDateTimePt,
  formatScoreLine,
  getDirectionsUrl,
  getHighlightActionLabel,
  getNextScheduledMatch,
  getPhotoApplauseCount,
  getPlayerMinutesPlayed,
  getPlayerPhotoPositionClass,
  getTeamInitials,
  isClubOwner,
  isClubTeamName,
  mapFirebaseAuthErrorPt,
  mergeHighlightsWithRemote,
  mergeMatchesWithRemote,
  mergePlayersWithRemote,
  normalizeEmail,
  parseSportVideoGameId,
  resolveAdminSessionStatus,
  resolveTeamCrestUrl,
  slugifyPlayerId,
  stepGalleryIndex,
  validateAdminAccountInput,
  validateEmailAuthInput,
  validateHighlightClipInput,
  validateHighlightFeedInput,
  validateMatchScoreUpdate,
  validateMerchReservation,
  validateNewMatchInput,
  validateSquadPlayerInput,
} from './clubLogic';
import { AdminAccount, AdminActivationRecord, MatchHighlightFeed, MatchItem, MerchItem, Player, TeamPhoto } from '../types';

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

test('resolveTeamCrestUrl matches all league clubs including accent and apostrophe variants', () => {
  const crests = {
    "El Pina d'Or FC": '/assets/aistudio/image_73373604.png',
    'Milheirós': '/assets/crests/milheiros.png',
    'Academia Futebol da Louseira': '/assets/crests/louseira.png',
    'Pintorrolas GADB': '/assets/crests/pintorrolas.png',
  };

  assert.equal(
    resolveTeamCrestUrl("El Pina d'Or FC", crests),
    '/assets/aistudio/image_73373604.png',
  );
  assert.equal(
    resolveTeamCrestUrl('El Pina D’or Fc', crests),
    '/assets/aistudio/image_73373604.png',
  );
  assert.equal(resolveTeamCrestUrl('Milheiros', crests), '/assets/crests/milheiros.png');
  assert.equal(
    resolveTeamCrestUrl('Academia Futebol da Louseira', crests),
    '/assets/crests/louseira.png',
  );
  assert.equal(resolveTeamCrestUrl('Equipa Desconhecida', crests), null);
  assert.equal(isClubTeamName("El Pina d'Or FC"), true);
  assert.equal(isClubTeamName('Milheirós'), false);
  assert.equal(getTeamInitials('Hop & Roll FC'), 'H&');
  assert.equal(getTeamInitials('Real Matrecos FC'), 'RM');
  assert.equal(getTeamInitials('Milheirós'), 'MI');
});

test('filterHighlightClips filters by Goal/Chance/Special and translates labels', () => {
  const sampleClips = [
    {
      id: 'h1',
      action: 'Special' as const,
      minute: 0,
      scoreLabel: '0 - 0',
      teamLabel: "El Pina d'Or FC",
      isClub: true,
      durationSec: 20,
      playbackUrl: 'https://v.sportvideos365.com/pfl/a.mp4',
      thumbnailUrl: 'https://videoimage.sportvideos365.com/pfl/a.jpg',
    },
    {
      id: 'h2',
      action: 'Goal' as const,
      minute: 12,
      scoreLabel: '1 - 0',
      teamLabel: "El Pina d'Or FC",
      isClub: true,
      durationSec: 20,
      playbackUrl: 'https://v.sportvideos365.com/pfl/b.mp4',
      thumbnailUrl: 'https://videoimage.sportvideos365.com/pfl/b.jpg',
    },
    {
      id: 'h3',
      action: 'Chance' as const,
      minute: 18,
      scoreLabel: '1 - 0',
      teamLabel: 'H-Raki FC',
      isClub: false,
      durationSec: 20,
      playbackUrl: 'https://v.sportvideos365.com/pfl/c.mp4',
      thumbnailUrl: 'https://videoimage.sportvideos365.com/pfl/c.jpg',
    },
  ];

  assert.equal(filterHighlightClips(sampleClips, 'all').length, 3);
  assert.equal(filterHighlightClips(sampleClips, 'Goal').length, 1);
  assert.equal(filterHighlightClips(sampleClips, 'Chance')[0].id, 'h3');
  assert.equal(getHighlightActionLabel('Goal'), 'Golo');
  assert.equal(getHighlightActionLabel('Chance'), 'Ocasião');
  assert.equal(getHighlightActionLabel('Special'), 'Momento');
});

test('mergeMatchesWithRemote preserves seed matches when remote contains partial edits and sorts newest first', () => {
  const seed: MatchItem[] = [
    {
      id: 'm1',
      opponent: 'Galáticos FC',
      competition: 'J1',
      isHome: true,
      dateIso: '2026-05-03T18:00:00',
      venueName: 'Campo A',
      venueAddress: 'Rua A, Porto',
      locality: 'Ermesinde',
      homeScore: 3,
      awayScore: 7,
      status: 'finished',
      mvpVotingOpen: false,
      updatedAt: '2026-05-03T19:00:00',
    },
    {
      id: 'm2',
      opponent: 'Milheirós',
      competition: 'Taça',
      isHome: true,
      dateIso: '2026-12-06T18:00:00',
      venueName: 'Campo B',
      venueAddress: 'Rua B, Porto',
      locality: 'Ermesinde',
      homeScore: 0,
      awayScore: 0,
      status: 'scheduled',
      mvpVotingOpen: false,
      updatedAt: '2026-11-20T10:00:00',
    },
  ];
  const remote: MatchItem[] = [
    { ...seed[1], homeScore: 4, awayScore: 2, status: 'finished', mvpVotingOpen: true },
    {
      id: 'm3',
      opponent: 'Finadas FC',
      competition: 'Amigável',
      isHome: false,
      dateIso: '2026-12-13T20:00:00',
      venueName: 'Campo C',
      venueAddress: 'Rua C, Porto',
      locality: 'Porto',
      homeScore: 1,
      awayScore: 3,
      status: 'finished',
      mvpVotingOpen: true,
      updatedAt: '2026-12-13T21:15:00',
    },
  ];

  const merged = mergeMatchesWithRemote(seed, remote);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].id, 'm3');
  assert.equal(merged[1].homeScore, 4);
  assert.equal(merged[1].status, 'finished');
  assert.equal(merged[2].id, 'm1');
});

test('mergePlayersWithRemote adds new players, updates stats, preserves seed minutesPlayed/photoUrl when omitted, and filters deactivated players', () => {
  const seed: Player[] = [
    { id: 'p1', number: 9, name: 'Alexandre Ferreira', position: 'Avançado', highlights: '10 golos', gamesPlayed: 11, minutesPlayed: 486, active: true },
    { id: 'p2', number: 6, name: 'Duarte Sousa', position: 'Médio', highlights: '6 golos', gamesPlayed: 10, minutesPlayed: 432, active: true },
    { id: 'p3', number: 14, name: 'Alexandre Magno', position: 'Defesa', highlights: '8 jogos', gamesPlayed: 8, minutesPlayed: 324, photoUrl: '/assets/team/hopandroll-retrato-14.jpg', active: true },
  ];
  const remote: Player[] = [
    { id: 'p2', number: 6, name: 'Duarte Sousa', position: 'Médio', highlights: '8 golos', gamesPlayed: 11, minutesPlayed: 470, goals: 8, active: true },
    { id: 'p3', number: 14, name: 'Alexandre Magno', position: 'Defesa', highlights: '8 jogos', gamesPlayed: 8, active: true },
    { id: 'p1', number: 9, name: 'Alexandre Ferreira', position: 'Avançado', highlights: '10 golos', active: false },
    { id: 'joao-silva-11', number: 11, name: 'João Silva', position: 'Ala', highlights: 'Estreia', active: true },
  ];

  const merged = mergePlayersWithRemote(seed, remote);
  assert.equal(merged.length, 3);
  assert.equal(merged.some((p) => p.id === 'p1'), false);
  assert.equal(merged.find((p) => p.id === 'p2')?.goals, 8);
  assert.equal(merged.find((p) => p.id === 'p2')?.minutesPlayed, 470);
  assert.equal(merged.find((p) => p.id === 'p3')?.minutesPlayed, 324);
  assert.equal(merged.find((p) => p.id === 'p3')?.photoUrl, '/assets/team/hopandroll-retrato-14.jpg');
  assert.equal(merged.find((p) => p.id === 'joao-silva-11')?.number, 11);

  assert.equal(getPlayerPhotoPositionClass('/assets/team/pintorrolas-capitao-fairplay.jpg'), 'object-[42%_22%]');
  assert.equal(getPlayerPhotoPositionClass('/assets/team/hopandroll-retrato-28.jpg'), 'object-top');
});

test('mergeHighlightsWithRemote attaches SPORT.VIDEO feeds and custom clips to both existing and new matches', () => {
  const base: Record<string, MatchHighlightFeed> = {
    'sq-j9': {
      matchId: 'sq-j9',
      sportVideoGameId: '200329',
      sportVideoUrl: 'https://watch.sport.video/socca-portugal/liga/el-pina-200329',
      posterUrl: 'https://videoimage.sportvideos365.com/pfl/cover.jpg',
      clips: [
        {
          id: 'c1',
          action: 'Goal',
          minute: 12,
          scoreLabel: '1 - 1',
          teamLabel: "El Pina d'Or FC",
          isClub: true,
          durationSec: 20,
          playbackUrl: 'https://v.sportvideos365.com/pfl/1.mp4',
          thumbnailUrl: 'https://videoimage.sportvideos365.com/pfl/1.jpg',
        },
      ],
    },
  };

  const merged = mergeHighlightsWithRemote(
    base,
    [
      {
        matchId: 'm_new',
        sportVideoGameId: '205555',
        sportVideoUrl: 'https://watch.sport.video/socca-portugal/liga/novo-jogo-205555',
        posterUrl: 'https://videoimage.sportvideos365.com/pfl/new.jpg',
        updatedAt: '2026-12-06T20:00:00',
      },
    ],
    [
      {
        id: 'clip-early',
        matchId: 'sq-j9',
        action: 'Special',
        minute: 4,
        scoreLabel: '0 - 0',
        teamLabel: "El Pina d'Or FC",
        isClub: true,
        durationSec: 18,
        playbackUrl: 'https://v.sportvideos365.com/pfl/early.mp4',
        thumbnailUrl: '',
        createdAt: '2026-12-06T20:05:00',
      },
      {
        id: 'clip-new-goal',
        matchId: 'm_new',
        action: 'Goal',
        minute: 27,
        scoreLabel: '2 - 0',
        teamLabel: "El Pina d'Or FC",
        isClub: true,
        durationSec: 22,
        playbackUrl: 'https://v.sportvideos365.com/pfl/goal.mp4',
        thumbnailUrl: 'https://videoimage.sportvideos365.com/pfl/goal.jpg',
        createdAt: '2026-12-06T20:10:00',
      },
    ],
  );

  assert.equal(merged['sq-j9'].clips.length, 2);
  assert.equal(merged['sq-j9'].clips[0].id, 'clip-early');
  assert.equal(merged['sq-j9'].clips[1].id, 'c1');
  assert.equal(merged['m_new'].sportVideoGameId, '205555');
  assert.equal(merged['m_new'].clips[0].id, 'clip-new-goal');
});

test('Backoffice validators enforce schema constraints and parse Sport.Video IDs', () => {
  assert.equal(
    parseSportVideoGameId(
      'https://watch.sport.video/socca-portugal/liga-a-porto-liga-de-acesso/el-pina-dor-fc-vs-h-raki-fc-200329',
    ),
    '200329',
  );
  assert.equal(parseSportVideoGameId('201218'), '201218');
  assert.equal(slugifyPlayerId('João Tomás', 11), 'joao-tomas-11');

  const validMatch = validateNewMatchInput({
    opponent: 'Milheirós',
    competition: 'Taça Socca Porto',
    isHome: true,
    dateIso: '2026-12-06T18:00',
    venueName: 'Campo da Travagem',
    venueAddress: 'Rua da Travagem, 4445 Ermesinde',
    locality: 'Ermesinde',
    homeScore: 4,
    awayScore: 2,
    status: 'finished',
    mvpVotingOpen: true,
  });
  assert.equal(validMatch.valid, true);

  const badMatch = validateNewMatchInput({
    opponent: 'A',
    competition: 'Liga',
    isHome: true,
    dateIso: '2026-12-06T18:00',
    venueName: 'Campo',
    venueAddress: 'Rua',
    locality: 'Ermesinde',
    homeScore: 0,
    awayScore: 0,
    status: 'scheduled',
    mvpVotingOpen: false,
  });
  assert.equal(badMatch.valid, false);

  const playerOk = validateSquadPlayerInput({
    name: 'Diogo Tavares',
    number: 19,
    position: 'Ala',
    gamesPlayed: 4,
    goals: 3,
    assists: 2,
    mvpAwards: 1,
  });
  assert.equal(playerOk.valid, true);
  assert.equal(playerOk.data?.highlights, '4 jogos · 3 golos · 2 assistências · 1x MVP');

  const feedOk = validateHighlightFeedInput({
    matchId: 'sq-j9',
    sportVideoUrl: 'https://watch.sport.video/socca-portugal/liga/el-pina-dor-fc-vs-h-raki-fc-200329',
  });
  assert.equal(feedOk.valid, true);
  assert.equal(feedOk.data?.sportVideoGameId, '200329');

  const clipBad = validateHighlightClipInput({
    matchId: 'sq-j9',
    action: 'Goal',
    minute: 250,
    scoreLabel: '1 - 0',
    teamLabel: "El Pina d'Or FC",
    isClub: true,
    durationSec: 20,
    playbackUrl: 'https://v.sportvideos365.com/pfl/x.mp4',
  });
  assert.equal(clipBad.valid, false);
});

test('calculateClubRecord summarizes wins, draws, losses and goal tally for finished matches', () => {
  const sample: MatchItem[] = [
    {
      id: 'a',
      opponent: 'X',
      competition: 'Liga',
      isHome: true,
      dateIso: '2026-07-01T18:00:00',
      venueName: 'Campo',
      venueAddress: 'Rua X, Porto',
      locality: 'Ermesinde',
      homeScore: 5,
      awayScore: 2,
      status: 'finished',
      mvpVotingOpen: true,
      updatedAt: '2026-07-01T19:00:00',
    },
    {
      id: 'b',
      opponent: 'Y',
      competition: 'Liga',
      isHome: false,
      dateIso: '2026-07-08T18:00:00',
      venueName: 'Campo Y',
      venueAddress: 'Rua Y, Porto',
      locality: 'Porto',
      homeScore: 1,
      awayScore: 3,
      status: 'finished',
      mvpVotingOpen: false,
      updatedAt: '2026-07-08T19:00:00',
    },
    {
      id: 'c',
      opponent: 'Z',
      competition: 'Taça',
      isHome: true,
      dateIso: '2026-12-06T18:00:00',
      venueName: 'Campo Z',
      venueAddress: 'Rua Z, Porto',
      locality: 'Ermesinde',
      homeScore: 0,
      awayScore: 0,
      status: 'scheduled',
      mvpVotingOpen: false,
      updatedAt: '2026-11-20T10:00:00',
    },
  ];
  const record = calculateClubRecord(sample);
  assert.deepEqual(record, {
    played: 2,
    wins: 2,
    draws: 0,
    losses: 0,
    goalsFor: 8,
    goalsAgainst: 3,
  });
});

test('validateSquadPlayerInput validates photoUrl formats/limits and computeSquareCropMetrics crops portraits', () => {
  const withClubPhoto = validateSquadPlayerInput({
    name: 'João Moreira',
    number: 28,
    position: 'Guarda-Redes',
    gamesPlayed: 8,
    goals: 0,
    assists: 1,
    mvpAwards: 2,
    photoUrl: '/assets/team/hopandroll-retrato-28.jpg',
  });
  assert.equal(withClubPhoto.valid, true);
  assert.equal(withClubPhoto.data?.photoUrl, '/assets/team/hopandroll-retrato-28.jpg');

  const withDataUri = validateSquadPlayerInput({
    name: 'Diogo Tavares',
    number: 19,
    position: 'Ala',
    gamesPlayed: 2,
    goals: 1,
    assists: 0,
    mvpAwards: 0,
    photoUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/',
  });
  assert.equal(withDataUri.valid, true);

  const badScheme = validateSquadPlayerInput({
    name: 'Diogo Tavares',
    number: 19,
    position: 'Ala',
    gamesPlayed: 2,
    goals: 1,
    assists: 0,
    mvpAwards: 0,
    photoUrl: 'javascript:alert(1)',
  });
  assert.equal(badScheme.valid, false);

  const badDataHtml = validateSquadPlayerInput({
    name: 'Diogo Tavares',
    number: 19,
    position: 'Ala',
    gamesPlayed: 2,
    goals: 1,
    assists: 0,
    mvpAwards: 0,
    photoUrl: 'data:text/html;base64,PGgxPkhlbGxvPC9oMT4=',
  });
  assert.equal(badDataHtml.valid, false);

  const oversized = validateSquadPlayerInput({
    name: 'Diogo Tavares',
    number: 19,
    position: 'Ala',
    gamesPlayed: 2,
    goals: 1,
    assists: 0,
    mvpAwards: 0,
    photoUrl: `https://example.com/${'a'.repeat(MAX_PLAYER_PHOTO_URL_LENGTH)}`,
  });
  assert.equal(oversized.valid, false);

  const landscapeCrop = computeSquareCropMetrics(1200, 800, 256);
  assert.deepEqual(landscapeCrop, { sx: 200, sy: 0, sSize: 800, targetSize: 256 });

  const portraitCrop = computeSquareCropMetrics(600, 1000, 256);
  assert.deepEqual(portraitCrop, { sx: 0, sy: 60, sSize: 600, targetSize: 256 });
});

test('filterAndSortSquadPlayers and calculateSquadSummary filter, sort, and summarize squad roster', () => {
  const roster: Player[] = [
    {
      id: 'p-free',
      number: 0,
      name: 'Rafael Sousa',
      position: 'Ala',
      neighborhood: 'Ermesinde',
      highlights: '4 golos',
      gamesPlayed: 5,
      goals: 4,
      assists: 1,
      mvpAwards: 2,
    },
    {
      id: 'p-9',
      number: 9,
      name: 'Alexandre Ferreira',
      nickname: 'Alex',
      position: 'Avançado',
      highlights: '10 golos',
      photoUrl: '/assets/team/hopandroll-retrato-14.jpg',
      gamesPlayed: 11,
      goals: 10,
      assists: 4,
      mvpAwards: 2,
    },
    {
      id: 'p-1',
      number: 1,
      name: 'Nuno Pinheiro',
      position: 'Guarda-Redes',
      highlights: '8 jogos',
      gamesPlayed: 8,
      goals: 0,
      assists: 1,
      mvpAwards: 0,
    },
  ];

  const summary = calculateSquadSummary(roster);
  assert.equal(summary.totalPlayers, 3);
  assert.equal(summary.totalGoals, 14);
  assert.equal(summary.totalAssists, 6);
  assert.equal(summary.totalMvpAwards, 4);
  assert.equal(summary.withPhotosCount, 1);
  assert.equal(summary.positionCounts['Avançado'], 1);

  const byNumber = filterAndSortSquadPlayers(roster, {
    position: 'Todos',
    search: '',
    sortBy: 'number',
  });
  assert.deepEqual(
    byNumber.map((p) => p.id),
    ['p-1', 'p-9', 'p-free'],
  );

  const byGoals = filterAndSortSquadPlayers(roster, {
    position: 'Todos',
    search: '',
    sortBy: 'goals',
  });
  assert.deepEqual(
    byGoals.map((p) => p.id),
    ['p-9', 'p-free', 'p-1'],
  );

  const searchByNickname = filterAndSortSquadPlayers(roster, {
    position: 'Avançado',
    search: 'alex',
    sortBy: 'number',
  });
  assert.equal(searchByNickname.length, 1);
  assert.equal(searchByNickname[0].id, 'p-9');

  const searchByDorsal = filterAndSortSquadPlayers(roster, {
    position: 'Todos',
    search: '#9',
    sortBy: 'number',
  });
  assert.equal(searchByDorsal.length, 1);
  assert.equal(searchByDorsal[0].id, 'p-9');
});

test('squad performance chart helpers compute minutes, normalized bars, benchmarks, and efficiency', () => {
  const roster: Player[] = [
    {
      id: 'p-1',
      number: 9,
      name: 'Alexandre Ferreira',
      position: 'Avançado',
      highlights: '11 jogos · 10 golos',
      gamesPlayed: 11,
      minutesPlayed: 486,
      goals: 10,
      assists: 4,
      mvpAwards: 2,
    },
    {
      id: 'p-2',
      number: 1,
      name: 'Nuno Pinheiro',
      position: 'Guarda-Redes',
      highlights: '8 jogos',
      gamesPlayed: 8,
      goals: 0,
      assists: 1,
      mvpAwards: 0,
    },
    {
      id: 'p-3',
      number: 0,
      name: 'Gustavo Almeida',
      position: 'Médio',
      highlights: 'Plantel',
      gamesPlayed: 0,
      minutesPlayed: 0,
      goals: 0,
      assists: 0,
      mvpAwards: 0,
    },
  ];

  // Explicit vs fallback minutes calculation
  assert.equal(getPlayerMinutesPlayed(roster[0]), 486);
  assert.equal(getPlayerMinutesPlayed(roster[1]), 320); // 8 * 40 fallback
  assert.equal(getPlayerMinutesPlayed(roster[2]), 0);

  // Squad summary & sorting by minutes
  const summary = calculateSquadSummary(roster);
  assert.equal(summary.totalMinutesPlayed, 806);

  const byMinutes = filterAndSortSquadPlayers(roster, {
    position: 'Todos',
    search: '',
    sortBy: 'minutes',
  });
  assert.deepEqual(
    byMinutes.map((p) => p.id),
    ['p-1', 'p-2', 'p-3'],
  );

  // Benchmarks and normalized chart series
  const benchmarks = calculateSquadBenchmarks(roster);
  assert.equal(benchmarks.maxGames, 11);
  assert.equal(benchmarks.maxMinutes, 486);
  assert.equal(benchmarks.maxGoals, 10);
  assert.equal(benchmarks.maxAssists, 4);
  assert.equal(benchmarks.avgMinutes, 269);

  const chartLeader = buildPlayerPerformanceChartData(roster[0], benchmarks);
  assert.equal(chartLeader.length, 4);
  assert.deepEqual(
    chartLeader.map((m) => [m.key, m.value, m.normalizedValue]),
    [
      ['games', 11, 100],
      ['minutes', 486, 100],
      ['goals', 10, 100],
      ['assists', 4, 100],
    ],
  );

  const chartZero = buildPlayerPerformanceChartData(roster[2], benchmarks);
  assert.deepEqual(
    chartZero.map((m) => m.normalizedValue),
    [0, 0, 0, 0],
  );

  // Efficiency metrics
  const eff = calculatePlayerEfficiency(roster[0]);
  assert.equal(eff.minutesPerGame, 44);
  assert.equal(eff.goalContributions, 14);
  assert.equal(eff.goalsPerMatch, 0.91);
  assert.equal(eff.minutesPerGoalContribution, 35);

  const effZero = calculatePlayerEfficiency(roster[2]);
  assert.equal(effZero.minutesPerGoalContribution, null);

  // Validation for explicit and negative minutesPlayed
  const validMinutes = validateSquadPlayerInput({
    name: 'Diogo Tavares',
    number: 19,
    position: 'Ala',
    gamesPlayed: 5,
    minutesPlayed: 212,
    goals: 2,
    assists: 1,
    mvpAwards: 0,
  });
  assert.equal(validMinutes.valid, true);
  assert.equal(validMinutes.data?.minutesPlayed, 212);

  const invalidMinutes = validateSquadPlayerInput({
    name: 'Diogo Tavares',
    number: 19,
    position: 'Ala',
    gamesPlayed: 5,
    minutesPlayed: -10,
    goals: 2,
    assists: 1,
    mvpAwards: 0,
  });
  assert.equal(invalidMinutes.valid, false);
});

test('validateAdminAccountInput and resolveAdminSessionStatus enforce owner, invite, and revocation rules', () => {
  const ownerEmail = 'rodrigo2006RODRIGO2006@gmail.com';
  const existingEmails = ['treinador@gmail.com'];

  const valid = validateAdminAccountInput(
    {
      displayName: '  Tiago Direção  ',
      email: '  TIAGO.ADMIN@gmail.com ',
      role: 'Administrador Geral',
    },
    existingEmails,
    ownerEmail,
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.data?.displayName, 'Tiago Direção');
  assert.equal(valid.data?.email, 'tiago.admin@gmail.com');
  assert.equal(valid.data?.active, true);

  const dupOwner = validateAdminAccountInput(
    { displayName: 'Rodrigo', email: 'rodrigo2006rodrigo2006@gmail.com', role: 'Administrador Geral' },
    existingEmails,
    ownerEmail,
  );
  assert.equal(dupOwner.valid, false);

  const dupInvite = validateAdminAccountInput(
    { displayName: 'Treinador', email: 'TREINADOR@gmail.com', role: 'Treinador Principal' },
    existingEmails,
    ownerEmail,
  );
  assert.equal(dupInvite.valid, false);

  const badEmail = validateAdminAccountInput(
    { displayName: 'Fake', email: 'nao-e-email', role: 'Gestor de Plantel' },
    existingEmails,
    ownerEmail,
  );
  assert.equal(badEmail.valid, false);

  const invites: AdminAccount[] = [
    {
      id: 'adm_1',
      displayName: 'Rodrigo Coutinho',
      email: 'treinador@gmail.com',
      role: 'Treinador Principal',
      active: true,
      invitedByEmail: normalizeEmail(ownerEmail),
      createdAt: '2026-11-30T10:00:00Z',
      updatedAt: '2026-11-30T10:00:00Z',
    },
  ];
  const activation: AdminActivationRecord = {
    uid: 'uid_coach_1',
    email: 'treinador@gmail.com',
    displayName: 'Rodrigo Coutinho',
    role: 'Treinador Principal',
    inviteId: 'adm_1',
    active: true,
    createdAt: '2026-11-30T10:05:00Z',
    updatedAt: '2026-11-30T10:05:00Z',
  };

  // Owner always resolves as full owner admin
  const ownerSession = resolveAdminSessionStatus(
    { email: ownerEmail, emailVerified: true, uid: 'uid_owner' },
    ownerEmail,
    invites,
    null,
  );
  assert.equal(ownerSession.isOwner, true);
  assert.equal(ownerSession.isAdmin, true);
  assert.equal(ownerSession.role, 'Dono do Clube');

  // Invited admin with matching activation resolves as admin
  const invitedSession = resolveAdminSessionStatus(
    { email: 'TREINADOR@gmail.com', emailVerified: true, uid: 'uid_coach_1' },
    ownerEmail,
    invites,
    activation,
  );
  assert.equal(invitedSession.isOwner, false);
  assert.equal(invitedSession.isAdmin, true);
  assert.equal(invitedSession.role, 'Treinador Principal');

  // Suspended invite immediately revokes admin access even if activation doc exists
  const suspendedSession = resolveAdminSessionStatus(
    { email: 'treinador@gmail.com', emailVerified: true, uid: 'uid_coach_1' },
    ownerEmail,
    [{ ...invites[0], active: false }],
    activation,
  );
  assert.equal(suspendedSession.isAdmin, false);
  assert.equal(suspendedSession.role, null);

  // Unverified email never gets owner access (spoof guard)
  const unverifiedOwnerSession = resolveAdminSessionStatus(
    { email: ownerEmail, emailVerified: false, uid: 'uid_spoof' },
    ownerEmail,
    invites,
    activation,
  );
  assert.equal(unverifiedOwnerSession.isAdmin, false);
  assert.equal(unverifiedOwnerSession.isOwner, false);

  // Pre-provisioned UID-bound admin (created by owner with password, no email code required) unlocks Backoffice
  const preProvisionedAdminSession = resolveAdminSessionStatus(
    { email: 'treinador@gmail.com', emailVerified: false, uid: 'uid_coach_1' },
    ownerEmail,
    invites,
    activation,
  );
  assert.equal(preProvisionedAdminSession.isAdmin, true);
  assert.equal(preProvisionedAdminSession.role, 'Treinador Principal');

  // Mismatched UID cannot hijack another user's pre-provisioned admin record
  const hijackedUidSession = resolveAdminSessionStatus(
    { email: 'treinador@gmail.com', emailVerified: false, uid: 'uid_intruder' },
    ownerEmail,
    invites,
    activation,
  );
  assert.equal(hijackedUidSession.isAdmin, false);
});

test('resolveAdminSessionStatus denies Backoffice access to anonymous users, fans, and unactivated invites', () => {
  const ownerEmail = 'rodrigo2006rodrigo2006@gmail.com';
  const invites = [
    {
      id: 'inv_1',
      displayName: 'Direção',
      email: 'direcao@gmail.com',
      role: 'Administrador Geral' as const,
      active: true,
      invitedByEmail: ownerEmail,
      createdAt: '2026-07-01T10:00:00Z',
      updatedAt: '2026-07-01T10:00:00Z',
    },
  ];

  assert.equal(resolveAdminSessionStatus(null, ownerEmail, invites, null).isAdmin, false);
  assert.equal(
    resolveAdminSessionStatus(
      { email: 'adepto@gmail.com', emailVerified: true, uid: 'uid_fan' },
      ownerEmail,
      invites,
      null,
    ).isAdmin,
    false,
  );
  assert.equal(
    resolveAdminSessionStatus(
      { email: 'direcao@gmail.com', emailVerified: true, uid: 'uid_unactivated' },
      ownerEmail,
      invites,
      null,
    ).isAdmin,
    false,
  );
});

test('validateEmailAuthInput and mapFirebaseAuthErrorPt validate sign-in, registration, and password reset', () => {
  const okRegister = validateEmailAuthInput({
    mode: 'register',
    displayName: '  Tiago Ferreira  ',
    email: '  TIAGO@exemplo.pt ',
    password: 'Segredo2026',
    confirmPassword: 'Segredo2026',
  });
  assert.equal(okRegister.valid, true);
  assert.equal(okRegister.data?.displayName, 'Tiago Ferreira');
  assert.equal(okRegister.data?.email, 'tiago@exemplo.pt');

  const shortName = validateEmailAuthInput({
    mode: 'register',
    displayName: 'A',
    email: 'tiago@exemplo.pt',
    password: 'Segredo2026',
    confirmPassword: 'Segredo2026',
  });
  assert.equal(shortName.valid, false);

  const mismatch = validateEmailAuthInput({
    mode: 'register',
    displayName: 'Tiago Ferreira',
    email: 'tiago@exemplo.pt',
    password: 'Segredo2026',
    confirmPassword: 'OutraPassword',
  });
  assert.equal(mismatch.valid, false);

  const shortPass = validateEmailAuthInput({
    mode: 'login',
    email: 'tiago@exemplo.pt',
    password: '123',
  });
  assert.equal(shortPass.valid, false);

  const okLogin = validateEmailAuthInput({
    mode: 'login',
    email: 'tiago@exemplo.pt',
    password: 'Segredo2026',
  });
  assert.equal(okLogin.valid, true);

  const okReset = validateEmailAuthInput({
    mode: 'reset',
    email: 'tiago@exemplo.pt',
  });
  assert.equal(okReset.valid, true);

  const badReset = validateEmailAuthInput({
    mode: 'reset',
    email: 'invalido',
  });
  assert.equal(badReset.valid, false);

  assert.ok(
    mapFirebaseAuthErrorPt({ code: 'auth/email-already-in-use' }).includes('Já existe'),
  );
  assert.ok(
    mapFirebaseAuthErrorPt({ code: 'auth/invalid-credential' }).includes('incorretos'),
  );
  assert.ok(
    mapFirebaseAuthErrorPt({ code: 'auth/operation-not-allowed' }).includes('Email/Password'),
  );
});

test('supports any email provider (Outlook, Hotmail, Sapo, iCloud, custom domains) for users and admins', () => {
  const ownerEmail = 'rodrigo2006RODRIGO2006@gmail.com';
  const nonGmailAdmins = [
    'treinador@outlook.pt',
    'direcao@sapo.pt',
    'gestor@hotmail.com',
    'presidente@icloud.com',
    'equipa@elpinador.pt',
  ];

  for (const email of nonGmailAdmins) {
    const adminCheck = validateAdminAccountInput(
      { displayName: 'Equipa Clube', email, role: 'Administrador Geral' },
      [],
      ownerEmail,
    );
    assert.equal(adminCheck.valid, true, `Expected admin email ${email} to be accepted`);

    const regCheck = validateEmailAuthInput({
      mode: 'register',
      displayName: 'Equipa Clube',
      email,
      password: 'Password2026',
      confirmPassword: 'Password2026',
    });
    assert.equal(regCheck.valid, true, `Expected registration email ${email} to be accepted`);
  }

  const sapoInvite: AdminAccount = {
    id: 'adm_sapo',
    displayName: 'Direção Sapo',
    email: 'direcao@sapo.pt',
    role: 'Administrador Geral',
    active: true,
    invitedByEmail: normalizeEmail(ownerEmail),
    createdAt: '2026-12-06T10:00:00Z',
    updatedAt: '2026-12-06T10:00:00Z',
  };
  const sapoActivation: AdminActivationRecord = {
    uid: 'uid_sapo',
    email: 'direcao@sapo.pt',
    displayName: 'Direção Sapo',
    role: 'Administrador Geral',
    inviteId: 'adm_sapo',
    active: true,
    createdAt: '2026-12-06T10:05:00Z',
    updatedAt: '2026-12-06T10:05:00Z',
  };

  assert.equal(
    resolveAdminSessionStatus(
      { email: 'direcao@sapo.pt', emailVerified: false, uid: 'uid_sapo' },
      ownerEmail,
      [sapoInvite],
      null,
    ).isAdmin,
    false,
  );
  assert.equal(
    resolveAdminSessionStatus(
      { email: 'direcao@sapo.pt', emailVerified: false, uid: 'uid_sapo' },
      ownerEmail,
      [sapoInvite],
      sapoActivation,
    ).isAdmin,
    true,
  );
  assert.equal(
    resolveAdminSessionStatus(
      { email: 'direcao@sapo.pt', emailVerified: true, uid: 'uid_sapo' },
      ownerEmail,
      [sapoInvite],
      sapoActivation,
    ).isAdmin,
    true,
  );

  const validWithPassword = validateAdminAccountInput(
    {
      displayName: 'Adjunto Clube',
      email: 'adjunto@outlook.pt',
      role: 'Treinador Principal',
      password: 'Pina2026!',
    },
    [],
    ownerEmail,
  );
  assert.equal(validWithPassword.valid, true);
  assert.equal(validWithPassword.data?.password, 'Pina2026!');

  const shortAdminPassword = validateAdminAccountInput(
    {
      displayName: 'Adjunto Clube',
      email: 'adjunto@outlook.pt',
      role: 'Treinador Principal',
      password: '123',
    },
    [],
    ownerEmail,
  );
  assert.equal(shortAdminPassword.valid, false);

  const oversizedAdminPassword = validateAdminAccountInput(
    {
      displayName: 'Adjunto Clube',
      email: 'adjunto@outlook.pt',
      role: 'Treinador Principal',
      password: 'a'.repeat(129),
    },
    [],
    ownerEmail,
  );
  assert.equal(oversizedAdminPassword.valid, false);
});


