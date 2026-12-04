// Logique pure de Kolpa : partie locale de 2 à 6 participants.
export const COLORS = ['#e94f8b', '#2878d0', '#24a36b', '#f0b52d', '#8b5bd6'];
export const COLOR_NAMES = ['rose', 'bleu', 'vert', 'jaune', 'violet'];
export const cardKey = (c) => c.joker ? 'joker' : `${c.color}-${c.value}`;
export const matches = (a, b) => !!a && !!b && (a.joker || b.joker || a.color === b.color || a.value === b.value);
export const cardPoints = (c) => c.joker ? 10 : c.value;
export const MAX_PLAYERS = 6;

export function createDeck(rng = Math.random) {
  const deck = [];
  for (let color = 0; color < 5; color++)
    for (let value = 0; value <= 5; value++)
      for (let copy = 0; copy < 2; copy++) deck.push({ color, value, id: `${color}-${value}-${copy}` });
  for (let i = 0; i < 4; i++) deck.push({ joker: true, id: `joker-${i}` });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function createPlayers({ playerCount = 6, humanCount = 1, names = [] } = {}) {
  const count = Math.max(2, Math.min(MAX_PLAYERS, Number(playerCount) || MAX_PLAYERS));
  const humans = Math.max(1, Math.min(count, Number(humanCount) || 1));
  return Array.from({ length: count }, (_, index) => ({
    id: `player-${index + 1}`,
    name: names[index] || (index < humans ? `Joueur ${index + 1}` : `Bot ${index + 1 - humans}`),
    type: index < humans ? 'human' : 'bot',
    hand: [],
    piles: Array.from({ length: 5 }, () => []),
    score: 0
  }));
}

export function createGame(options = {}, rng = Math.random) {
  if (typeof options === 'function') { rng = options; options = {}; }
  const players = createPlayers(options);
  let deck = createDeck(rng);
  for (const player of players) player.hand = deck.splice(0, 5);
  const first = Math.floor(rng() * players.length);
  let starter = deck.shift();
  while (starter?.joker) { deck.push(starter); starter = deck.shift(); }
  return { players, deck, discard: [starter], current: first, announced: null, round: 1, finished: false, winner: null };
}

export function recycleDeck(game, rng = Math.random) {
  if (game.deck.length || game.discard.length <= 1) return game;
  const top = game.discard.at(-1);
  const rest = game.discard.slice(0, -1);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  game.deck = rest;
  game.discard = [top];
  return game;
}

export const topCard = (game) => game.discard.at(-1);
export const personalTops = (player) => player.piles.map((pile) => pile.at(-1)).filter(Boolean);

export function legalMoves(game, playerIndex = game.current) {
  const player = game.players[playerIndex];
  if (!player || game.finished) return [];
  const target = topCard(game);
  const announcement = game.announced;
  const isMatch = (card) => announcement
    ? (card.joker || (announcement.color !== null && card.color === announcement.color) || (announcement.value !== null && card.value === announcement.value))
    : matches(card, target);
  const hand = player.hand.map((card, index) => ({ type: 'discard-hand', index, card })).filter((move) => !move.card.joker && isMatch(move.card));
  const piles = player.piles.map((pile, color) => ({ type: 'discard-pile', color, card: pile.at(-1) })).filter((move) => move.card && isMatch(move.card));
  const jokers = player.hand.map((card, index) => ({ type: 'joker', index, card })).filter((move) => move.card.joker);
  const matching = [...hand, ...piles];
  if (matching.length) return [...matching, ...jokers];
  return [...player.hand.map((card, index) => card.joker ? null : ({ type: 'personal', index, card })).filter(Boolean), ...jokers];
}

export function drawCard(game, playerIndex, rng = Math.random) {
  recycleDeck(game, rng);
  if (game.deck.length) game.players[playerIndex].hand.push(game.deck.shift());
}

export function playMove(game, move, announcement = null, rng = Math.random) {
  if (game.finished || !move) return game;
  const player = game.players[game.current];
  const card = move.type === 'discard-pile' ? player.piles[move.color]?.at(-1) : player.hand[move.index];
  const legal = legalMoves(game).some((candidate) => candidate.type === move.type && candidate.index === move.index && candidate.color === move.color);
  if (!card || !legal) return game;
  if (move.type === 'personal') {
    player.hand.splice(move.index, 1);
    player.piles[card.color].push(card);
    drawCard(game, game.current, rng);
  } else {
    if (move.type === 'discard-pile') player.piles[move.color].pop();
    else player.hand.splice(move.index, 1);
    game.discard.push(card);
    game.announced = card.joker ? announcement : null;
  }
  if (player.hand.length === 0) {
    game.finished = true;
    game.winner = game.current;
    return game;
  }
  game.current = (game.current + 1) % game.players.length;
  return game;
}

export function chooseBotMove(game, rng = Math.random) {
  const options = legalMoves(game);
  if (!options.length) return null;
  const rank = (move) => move.type === 'joker' ? 100
    : move.type === 'discard-hand' ? 60 + cardPoints(move.card)
    : move.type === 'discard-pile' ? 50 + cardPoints(move.card)
    : 10 + cardPoints(move.card);
  const best = Math.max(...options.map(rank));
  const candidates = options.filter((move) => rank(move) === best);
  const move = candidates[Math.floor(rng() * candidates.length)];
  return { move, announcement: move.type === 'joker'
    ? { color: Math.floor(rng() * 5), value: Math.floor(rng() * 6) }
    : null };
}

export function scoreRound(game) {
  return game.players.map((player) => {
    const positive = player.piles.flat().reduce((sum, card) => sum + cardPoints(card), 0);
    const negative = player.hand.reduce((sum, card) => sum + cardPoints(card), 0);
    return positive - negative;
  });
}
