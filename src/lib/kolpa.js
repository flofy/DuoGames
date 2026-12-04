// Logique pure de Kolpa : paquet, coups légaux et décompte des manches.
export const COLORS = ['#e94f8b', '#2878d0', '#24a36b', '#f0b52d', '#8b5bd6'];
export const COLOR_NAMES = ['rose', 'bleu', 'vert', 'jaune', 'violet'];
export const cardKey = (c) => c.joker ? 'joker' : `${c.color}-${c.value}`;
export const matches = (a, b) => !!a && !!b && (a.joker || b.joker || a.color === b.color || a.value === b.value);
export const cardPoints = (c) => c.joker ? 10 : c.value;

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

export function createGame(rng = Math.random) {
  let deck = createDeck(rng);
  const players = [1, 2].map((id) => ({
    id, hand: deck.splice(0, 5), piles: Array.from({ length: 5 }, () => []), score: 0
  }));
  let first = 0;
  // La personne qui porte le vêtement le plus coloré commence : départ aléatoire en version numérique.
  if (rng() >= 0.5) first = 1;
  let starter = deck.shift();
  while (starter?.joker) { deck.push(starter); starter = deck.shift(); }
  return { players, deck, discard: [starter], current: first, announced: null, round: 1, finished: false, winner: null };
}

export function recycleDeck(game, rng = Math.random) {
  if (game.deck.length) return game;
  if (game.discard.length <= 1) return game;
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
  const target = topCard(game);
  const announcement = game.announced;
  const isMatch = (c) => announcement
    ? (c.joker || c.color === announcement.color || c.value === announcement.value)
    : matches(c, target);
  const hand = player.hand.map((card, index) => ({ type: 'discard-hand', index, card })).filter((m) => isMatch(m.card));
  const piles = player.piles.map((pile, color) => ({ type: 'discard-pile', color, card: pile.at(-1) })).filter((m) => m.card && isMatch(m.card));
  const jokers = player.hand.map((card, index) => ({ type: 'joker', index, card })).filter((m) => m.card.joker);
  const required = [...hand, ...piles];
  if (announcement) {
    if (required.length) return [...required, ...jokers];
    return [
      ...player.hand.map((card, index) => card.joker ? null : ({ type: 'personal', index, card })).filter(Boolean),
      ...jokers
    ];
  }
  if (required.length) return [...required, ...jokers];
  return [
    ...player.hand.map((card, index) => card.joker ? null : ({ type: 'personal', index, card })).filter(Boolean),
    ...jokers
  ];
}

export function drawCard(game, playerIndex, rng = Math.random) {
  recycleDeck(game, rng);
  if (game.deck.length) game.players[playerIndex].hand.push(game.deck.shift());
}

export function playMove(game, move, announcement = null, rng = Math.random) {
  if (game.finished) return game;
  const player = game.players[game.current];
  const card = move.type === 'discard-pile'
    ? player.piles[move.color]
    : player.hand[move.index];
  if (!card) return game;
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
  game.current = 1 - game.current;
  return game;
}

export function scoreRound(game) {
  return game.players.map((player) => {
    const positive = player.piles.flat().reduce((sum, card) => sum + cardPoints(card), 0);
    const negative = player.hand.reduce((sum, card) => sum + cardPoints(card), 0);
    return positive - negative;
  });
}
