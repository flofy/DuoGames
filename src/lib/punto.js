export const PUNTO_SIZE = 6;
export const PUNTO_COLORS = ['#2d9cdb', '#e85d75', '#32a879', '#e2b93b'];
const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];
const ADJACENT = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];

export function createPuntoDeck(player, rng = Math.random) {
  const deck = Array.from({ length: 18 }, (_, index) => {
    const number = Math.floor(index / 2) + 1;
    return { id: `${player}-${number}-${index % 2}`, number, player };
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function createPuntoGame(playerCount = 2, botIndexes = [], rng = Math.random) {
  return {
    board: Array.from({ length: PUNTO_SIZE }, () => Array(PUNTO_SIZE).fill(null)),
    players: Array.from({ length: playerCount }, (_, id) => ({
      id, name: `J${id + 1}`, color: PUNTO_COLORS[id], isBot: botIndexes.includes(id),
      deck: createPuntoDeck(id, rng), card: null
    })),
    currentPlayer: 0, winner: null, gameOver: false, moves: 0
  };
}

export function canPlacePuntoCard(board, row, col, card) {
  if (!card || row < 0 || col < 0 || row >= PUNTO_SIZE || col >= PUNTO_SIZE) return false;
  const target = board[row][col];
  if (target) return target.number < card.number;
  if (!board.some((line) => line.some(Boolean))) return true;
  return ADJACENT.some(([dr, dc]) => {
    const r = row + dr, c = col + dc;
    return r >= 0 && c >= 0 && r < PUNTO_SIZE && c < PUNTO_SIZE && Boolean(board[r][c]);
  });
}

export function placePuntoCardOnBoard(board, row, col, card) {
  const next = board.map((line) => line.slice());
  next[row][col] = card;
  return next;
}

export function checkPuntoWinner(board) {
  for (let row = 0; row < PUNTO_SIZE; row++) {
    for (let col = 0; col < PUNTO_SIZE; col++) {
      const card = board[row][col];
      if (!card) continue;
      for (const [dr, dc] of DIRECTIONS) {
        let count = 1, r = row + dr, c = col + dc;
        while (r >= 0 && c >= 0 && r < PUNTO_SIZE && c < PUNTO_SIZE &&
          board[r][c]?.player === card.player) {
          count++; r += dr; c += dc;
        }
        if (count >= 4) return card.player;
      }
    }
  }
  return null;
}

export function drawPuntoCard(state) {
  const player = state.players[state.currentPlayer];
  if (!player || player.card || player.deck.length === 0) return state;
  const [card, ...deck] = player.deck;
  const players = state.players.map((entry, index) =>
    index === state.currentPlayer ? { ...entry, card, deck } : entry
  );
  return { ...state, players };
}

export function advancePuntoTurn(state) {
  if (state.gameOver) return state;
  for (let offset = 1; offset <= state.players.length; offset++) {
    const index = (state.currentPlayer + offset) % state.players.length;
    const player = state.players[index];
    if (!player.card && player.deck.length === 0) continue;
    const next = { ...state, currentPlayer: index };
    return player.card ? next : drawPuntoCard(next);
  }
  return { ...state, gameOver: true };
}

export function getPuntoLegalMoves(state) {
  const card = state?.players[state.currentPlayer]?.card;
  if (!card || state.gameOver) return [];
  const moves = [];
  for (let row = 0; row < PUNTO_SIZE; row++) {
    for (let col = 0; col < PUNTO_SIZE; col++) {
      if (canPlacePuntoCard(state.board, row, col, card)) moves.push({ row, col });
    }
  }
  return moves;
}

export function placePuntoCard(state, row, col) {
  const player = state.players[state.currentPlayer];
  if (!player?.card || state.gameOver ||
    !canPlacePuntoCard(state.board, row, col, player.card)) return state;
  const board = placePuntoCardOnBoard(state.board, row, col, player.card);
  const winner = checkPuntoWinner(board);
  const players = state.players.map((entry, index) =>
    index === state.currentPlayer ? { ...entry, card: null } : entry
  );
  const next = { ...state, board, players, winner, gameOver: winner !== null, moves: state.moves + 1 };
  return winner === null ? advancePuntoTurn(next) : next;
}

export function passPuntoCard(state) {
  const player = state.players[state.currentPlayer];
  if (!player?.card || state.gameOver) return state;
  const players = state.players.map((entry, index) =>
    index === state.currentPlayer ? { ...entry, card: null } : entry
  );
  return advancePuntoTurn({ ...state, players });
}

function longestPuntoLine(board, playerId) {
  let longest = 0;
  for (let row = 0; row < PUNTO_SIZE; row++) {
    for (let col = 0; col < PUNTO_SIZE; col++) {
      if (board[row][col]?.player !== playerId) continue;
      for (const [dr, dc] of DIRECTIONS) {
        const previousRow = row - dr, previousCol = col - dc;
        if (previousRow >= 0 && previousCol >= 0 && previousRow < PUNTO_SIZE && previousCol < PUNTO_SIZE &&
          board[previousRow][previousCol]?.player === playerId) continue;
        let length = 0, r = row, c = col;
        while (r >= 0 && c >= 0 && r < PUNTO_SIZE && c < PUNTO_SIZE && board[r][c]?.player === playerId) {
          length++;
          r += dr;
          c += dc;
        }
        longest = Math.max(longest, length);
      }
    }
  }
  return longest;
}

export function choosePuntoBotMove(state, rng = Math.random, difficulty = 'normal') {
  const player = state.players[state.currentPlayer];
  const moves = getPuntoLegalMoves(state);
  if (!player?.card || moves.length === 0) return null;
  if (difficulty === 'easy') return moves[Math.floor(rng() * moves.length)];
  const opponentThreat = difficulty === 'hard'
    ? Math.max(...state.players.filter((entry) => entry.id !== player.id).map((entry) => longestPuntoLine(state.board, entry.id)), 0)
    : 0;
  let bestScore = -Infinity, bestMoves = [];
  for (const move of moves) {
    const board = placePuntoCardOnBoard(state.board, move.row, move.col, player.card);
    if (checkPuntoWinner(board) === player.id) return move;
    const target = state.board[move.row][move.col];
    const center = 5 - Math.abs(move.row - 2.5) - Math.abs(move.col - 2.5);
    const cover = target && target.player !== player.id ? 2.5 : 0;
    let ownLine = 1;
    for (const [dr, dc] of DIRECTIONS) {
      let count = 1;
      for (const sign of [-1, 1]) {
        let r = move.row + dr * sign, c = move.col + dc * sign;
        while (r >= 0 && c >= 0 && r < PUNTO_SIZE && c < PUNTO_SIZE && board[r][c]?.player === player.id) {
          count++;
          r += dr * sign;
          c += dc * sign;
        }
      }
      ownLine = Math.max(ownLine, count);
    }
    const remainingThreat = difficulty === 'hard'
      ? Math.max(...state.players.filter((entry) => entry.id !== player.id).map((entry) => longestPuntoLine(board, entry.id)), 0)
      : 0;
    const defense = opponentThreat - remainingThreat;
    const score = center + cover + ownLine * (difficulty === 'hard' ? 3 : 2) + defense * 3 + rng();
    if (score > bestScore) { bestScore = score; bestMoves = [move]; }
    else if (score === bestScore) bestMoves.push(move);
  }
  return bestMoves[Math.floor(rng() * bestMoves.length)];
}
