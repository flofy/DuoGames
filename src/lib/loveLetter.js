export const CARD_INFO = {
  guard: { name: 'Éclaireur', value: 1, count: 5, description: 'Devine la carte d’un adversaire pour l’éliminer.' },
  priest: { name: 'Sage', value: 2, count: 2, description: 'Regarde secrètement la carte d’un adversaire.' },
  baron: { name: 'Duelliste', value: 3, count: 2, description: 'Compare ta carte à celle d’un adversaire : la plus faible est éliminée.' },
  handmaid: { name: 'Gardienne', value: 4, count: 2, description: 'Protège-toi jusqu’à ton prochain tour.' },
  prince: { name: 'Messagère', value: 5, count: 2, description: 'Choisis un joueur : il défausse sa carte et en pioche une nouvelle.' },
  king: { name: 'Régent', value: 6, count: 1, description: 'Échange ta carte avec celle d’un adversaire.' },
  countess: { name: 'Conseillère', value: 7, count: 1, description: 'Doit être jouée si tu as aussi le Régent ou la Messagère.' },
  princess: { name: 'Héritière', value: 8, count: 1, description: 'Si tu la défausses, tu es éliminé·e.' }
};
export const CARD_TYPES = Object.keys(CARD_INFO);

export const tokensToWin = (playerCount) => ({ 2: 7, 3: 5, 4: 4 }[Math.max(2, Math.min(4, Number(playerCount) || 3))]);
export const initialDrawPileSize = (playerCount) => {
  const count = Math.max(2, Math.min(4, Number(playerCount) || 3));
  return 16 - count - 1 - (count === 2 ? 3 : 0);
};
export const TARGET_CARDS = CARD_TYPES.filter((type) => type !== 'guard');
const shuffle = (items, rng) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};
const deck = () => CARD_TYPES.flatMap((type) =>
  Array.from({ length: CARD_INFO[type].count }, (_, i) => ({
    id: type + '-' + i, type, value: CARD_INFO[type].value
  }))
);
function addEvent(game, event) {
  game.events ??= [];
  game.events.push({ id: game.events.length + 1, ...event });
}
export function createGame({ playerCount = 3, humanCount = 1, difficulty = 'normal' } = {}, rng = Math.random) {
  const count = Math.max(2, Math.min(4, +playerCount || 3));
  const humans = Math.max(1, Math.min(count, +humanCount || 1));
  const cards = shuffle(deck(), rng);
  const players = Array.from({ length: count }, (_, index) => ({
    id: 'p' + index,
    name: index < humans ? (humans === 1 ? 'Toi' : 'Joueur ' + (index + 1)) : 'Bot ' + (index - humans + 1),
    type: index < humans ? 'human' : 'bot',
    alive: true, protected: false, hand: [cards.pop()], tokens: 0,
    knownCard: null, knownBy: null
  }));
  const reserve = cards.pop();
  if (count === 2) cards.splice(0, 3);
  return {
    players, deck: cards, reserve, current: 0, round: 1, turn: 1,
    phase: 'draw', log: 'La manche commence.', result: null, difficulty, events: []
  };
}
export const activePlayers = (game) => game.players.map((player, index) => player.alive ? index : -1).filter((index) => index >= 0);
export const forcedCard = (hand) =>
  hand.some((card) => card.type === 'countess') && hand.some((card) => ['king', 'prince'].includes(card.type))
    ? hand.findIndex((card) => card.type === 'countess') : -1;
export const legalTargets = (game, actor = game.current, self = false) =>
  game.players.map((player, index) => ({ player, index }))
    .filter(({ player, index }) => player.alive && !player.protected && (self || index !== actor))
    .map(({ index }) => index);
export const autoTarget = (game, cardType, actor = game.current) => {
  const choices = legalTargets(game, actor, cardType === 'prince');
  return choices.length === 1 ? choices[0] : null;
};
function finish(game, reasonOverride = null) {
  const alive = activePlayers(game);
  const contenders = alive.length ? alive : game.players.map((_, index) => index);
  const best = Math.max(...contenders.map((index) => game.players[index].hand[0]?.value ?? 0));
  const cardTied = contenders.filter((index) => (game.players[index].hand[0]?.value ?? 0) === best);
  const playedValue = (index) => game.events.reduce((total, event) =>
    total + (event.actor === index && event.card ? CARD_INFO[event.card]?.value ?? 0 : 0), 0);
  const bestPlayedValue = Math.max(...cardTied.map(playedValue));
  // Love Letter awards a shared victory when both the final card and played-card
  // totals are tied. Do not invent an additional tie-break.
  const winners = cardTied.filter((index) => playedValue(index) === bestPlayedValue);
  winners.forEach((index) => game.players[index].tokens++);
  const reason = reasonOverride
    ? winners.length > 1 ? 'Tous les joueurs humains ont été éliminés. Les joueurs encore en lice sont ex æquo et remportent la manche ensemble.' : reasonOverride
    : (alive.length === 1
    ? game.players[alive[0]].name + ' est le dernier joueur encore en lice.'
    : !game.deck.length
      ? cardTied.length > 1
        ? winners.length > 1
          ? 'La pioche est épuisée. Plusieurs joueurs ont la carte la plus forte (' + best + ') et totalisent la même valeur de cartes jouées : ils remportent la manche ensemble.'
          : 'La pioche est épuisée et plusieurs joueurs ont la carte la plus forte (' + best + '). Le départage revient à ' + game.players[winners[0]].name + ', qui totalise la plus grande valeur de cartes jouées.'
        : 'La pioche est épuisée : ' + game.players[winners[0]].name + ' détient la carte la plus forte : ' + CARD_INFO[CARD_TYPES.find((type) => CARD_INFO[type].value === best)].name + ' (valeur ' + best + ').'
      : 'La manche est résolue après l’élimination de tous les joueurs humains.');
  game.result = { winners, value: best, reason };
  game.phase = 'finished';
  game.log = winners.map((index) => game.players[index].name).join(' & ') + (winners.length > 1 ? ' remportent la manche !' : ' remporte la manche !');
  addEvent(game, { kind: 'victory', actor: null, target: null, card: null, message: game.log });
  return game;
}
export function drawForTurn(game) {
  if (game.phase !== 'draw' || game.result) return game;
  game.players[game.current].protected = false;
  if (!game.deck.length) return finish(game);
  game.players[game.current].hand.push(game.deck.pop());
  game.phase = 'play';
  addEvent(game, {
    kind: 'turn', actor: game.current, target: null, card: null,
    message: game.players[game.current].name === 'Toi' ? 'À ton tour !' : 'Au tour de ' + game.players[game.current].name + '.'
  });
  return game;
}
function eliminate(game, index, message) {
  game.players[index].alive = false;
  game.players[index].protected = false;
  game.players[index].knownCard = null;
  game.players[index].knownBy = null;
  game.log = message;
}
function next(game) {
  const alive = activePlayers(game);
  const hasHumanPlayers = game.players.some((player) => player.type === 'human');
  const humanStillInRound = alive.some((index) => game.players[index].type === 'human');
  // In a solo game, don't make the player watch bots finish a round after their elimination.
  if (hasHumanPlayers && !humanStillInRound) {
    game.log = 'Tous les joueurs humains sont éliminés. La manche est résolue.';
    return finish(game, 'Tous les joueurs humains ont été éliminés. La manche revient au meilleur joueur encore en lice selon sa carte.');
  }
  if (alive.length <= 1 || !game.deck.length) return finish(game);
  do {
    game.current = (game.current + 1) % game.players.length;
  } while (!game.players[game.current].alive);
  game.turn++;
  game.phase = 'draw';
  return game;
}
export function playCard(game, id, { target = null, guess = null } = {}) {
  if (game.phase !== 'play' || game.result) return game;
  const actorIndex = game.current;
  const actor = game.players[actorIndex];
  const handIndex = actor.hand.findIndex((card) => card.id === id);
  if (handIndex < 0 || actor.hand.length !== 2) return game;
  const forced = forcedCard(actor.hand);
  if (forced >= 0 && handIndex !== forced) return game;
  const card = actor.hand.splice(handIndex, 1)[0];
  const targets = legalTargets(game, actorIndex, card.type === 'prince');
  if (['guard', 'priest', 'baron', 'prince', 'king'].includes(card.type) && targets.length && !targets.includes(target)) {
    actor.hand.splice(handIndex, 0, card);
    return game;
  }
  if (card.type === 'guard' && targets.length && !TARGET_CARDS.includes(guess)) {
    actor.hand.splice(handIndex, 0, card);
    return game;
  }
  const aliveBefore = game.players.map((player) => player.alive);
  const previousLog = game.log;
  const targetName = target === null ? null : game.players[target]?.name ?? null;
  if (card.type === 'princess') {
    eliminate(game, actorIndex, actor.name + ' défausse l’Héritière et est éliminé·e.');
    addEvent(game, { kind: 'elimination', actor: actorIndex, target: actorIndex, card: card.type, message: game.log });
    return next(game);
  }
  if (card.type === 'guard' && target !== null) {
    if (game.players[target].hand[0]?.type === guess) {
      eliminate(game, target, actor.name + ' devine juste : ' + targetName + ' est éliminé.');
    } else {
      game.log = actor.name + ' accuse ' + targetName + ' de détenir le ' + CARD_INFO[guess].name + ' : erreur.';
    }
  } else if (card.type === 'priest' && target !== null) {
    game.players[target].knownCard = game.players[target].hand[0]?.type ?? null;
    game.players[target].knownBy = actorIndex;
    game.log = actor.name + ' observe secrètement la main de ' + targetName + '.';
  } else if (card.type === 'baron' && target !== null) {
    const ownValue = actor.hand[0]?.value ?? 0;
    const targetValue = game.players[target].hand[0]?.value ?? 0;
    if (ownValue < targetValue) eliminate(game, actorIndex, actor.name + ' perd le duel contre ' + targetName + ' et est éliminé.');
    else if (targetValue < ownValue) eliminate(game, target, targetName + ' perd le duel contre ' + actor.name + ' et est éliminé.');
    else game.log = actor.name + ' et ' + targetName + ' font égalité au duel.';
  } else if (card.type === 'handmaid') {
    actor.protected = true;
    game.log = actor.name + ' se place sous la protection de la Gardienne.';
  } else if (card.type === 'prince' && target !== null) {
    const victim = game.players[target];
    const discarded = victim.hand.pop();
    if (discarded.type === 'princess') {
      eliminate(game, target, targetName + ' défausse l’Héritière et est éliminé·e.');
    } else {
      victim.hand = [game.deck.length ? game.deck.pop() : game.reserve];
      victim.knownCard = null;
      victim.knownBy = null;
      game.log = actor.name + ' force ' + targetName + ' à défausser sa carte et à en piocher une nouvelle.';
    }
  } else if (card.type === 'king' && target !== null) {
    [actor.hand, game.players[target].hand] = [game.players[target].hand, actor.hand];
    actor.knownCard = null;
    actor.knownBy = null;
    game.players[target].knownCard = null;
    game.players[target].knownBy = null;
    game.log = actor.name + ' échange sa carte avec ' + targetName + '.';
  } else if (card.type === 'countess') {
    game.log = actor.name + ' joue la Conseillère.';
  }
  if (game.log === previousLog) {
    game.log = actor.name + ' joue ' + CARD_INFO[card.type].name + '.';
  }
  const eliminated = game.players.some((player, index) => aliveBefore[index] && !player.alive);
  const kind = eliminated ? 'elimination' : card.type === 'handmaid' ? 'protection' : 'play';
  addEvent(game, {
    kind, actor: actorIndex, target: target === null ? null : target,
    card: card.type, message: game.log
  });
  return next(game);
}
export function chooseBotAction(game, rng = Math.random) {
  const actor = game.players[game.current];
  if (!actor || actor.type !== 'bot' || game.phase !== 'play') return null;
  const forced = forcedCard(actor.hand);
  const card = forced >= 0 ? actor.hand[forced]
    : game.difficulty === 'easy' ? (() => {
      const safeHand = actor.hand.filter((candidate) => candidate.type !== 'princess');
      const choices = safeHand.length ? safeHand : actor.hand;
      return choices[Math.floor(rng() * choices.length)];
    })()
      : [...actor.hand].sort((a, b) => a.value - b.value)[0];
  const targets = legalTargets(game, game.current, card.type === 'prince');
  let target = targets[0] ?? null;
  if (card.type === 'prince' && targets.includes(game.current) && (actor.hand[0]?.value ?? 0) <= 4) target = game.current;
  if (targets.length && card.type !== 'prince') {
    target = targets.reduce((best, index) => {
      const player = game.players[index];
      const currentBest = game.players[best];
      const score = player.knownBy === game.current && player.knownCard
        ? CARD_INFO[player.knownCard].value
        : player.tokens * 2 + (player.hand[0]?.value === 8 ? 2 : 0);
      const bestScore = currentBest.knownBy === game.current && currentBest.knownCard
        ? CARD_INFO[currentBest.knownCard].value
        : currentBest.tokens * 2 + (currentBest.hand[0]?.value === 8 ? 2 : 0);
      return score > bestScore ? index : best;
    }, targets[0]);
  }
  const guess = card.type === 'guard'
    ? (game.players[target]?.knownCard || (game.difficulty === 'expert' ? 'princess' : TARGET_CARDS[Math.floor(rng() * TARGET_CARDS.length)]))
    : null;
  return { cardId: card.id, target, guess };
}
