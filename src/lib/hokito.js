// Logique pure de Hokito : plateau 6x6, déplacements orthogonaux et empilements.
export const HOKITO_SIZE = 6;
export const HOKITO_DIRECTIONS = [[-1,0],[1,0],[0,-1],[0,1]];

export function createHokitoPiece(owner, value) {
  return { owner, value, stackSize: 1, stackOwners: [owner] };
}

function classicLayout() {
  const values = [1,2,3,1,2,3, 2,3,1,2,3,1, 3,1,2,3,1,2];
  return [
    ...values.map((value) => createHokitoPiece('black', value)),
    ...[2,1,3,2,1,3, 1,3,2,1,3,2, 3,2,1,3,2,1].map((value) => createHokitoPiece('white', value))
  ];
}

function mixedLayout() {
  const entries = [
    ['black',2],['black',1],['black',3],['white',3],['black',1],['black',2],
    ['white',1],['black',3],['white',2],['black',2],['white',3],['black',1],
    ['black',3],['white',2],['black',1],['white',1],['black',2],['white',3],
    ['white',3],['black',2],['white',1],['black',1],['white',2],['black',3],
    ['black',1],['white',3],['black',2],['white',2],['black',3],['white',1],
    ['white',2],['white',1],['white',3],['black',3],['white',1],['white',2]
  ];
  return entries.map(([owner, value]) => createHokitoPiece(owner, value));
}

export function createHokitoGame({ setup = 'classic', vsBot = false } = {}) {
  const pieces = (setup === 'mixed' ? mixedLayout() : classicLayout());
  const board = Array.from({ length: HOKITO_SIZE }, (_, row) =>
    Array.from({ length: HOKITO_SIZE }, (_, col) => pieces[row * HOKITO_SIZE + col])
  );
  return { board, currentPlayer: 'white', gameOver: false, winner: null, turns: 0, setup, vsBot };
}

export function getHokitoScore(board, player) {
  return board.flat().reduce((score, piece) =>
    score + (piece?.owner === player ? piece.value * piece.stackSize : 0), 0);
}

function isStackCompatible(moving, target) {
  return moving.stackSize === 1 ? target.stackSize === 1 : target.stackSize > 1;
}

// Every occupied square traversed consumes one step. Empty squares preserve
// the current direction; direction may change only after reaching a piece.
export function getHokitoLegalMoves(game, fromRow, fromCol) {
  const piece = game.board[fromRow]?.[fromCol];
  if (!piece || piece.owner !== game.currentPlayer || game.gameOver) return [];
  const moves = new Map();
  const walk = (row, col, remaining, path, direction) => {
    if (row < 0 || col < 0 || row >= HOKITO_SIZE || col >= HOKITO_SIZE) return;
    if (path.some((point) => point.row === row && point.col === col)) return;
    const nextPath = [...path, { row, col }];
    const target = game.board[row][col];
    if (target) {
      const stepsLeft = remaining - 1;
      if (stepsLeft === 0) {
        if (isStackCompatible(piece, target)) {
          moves.set(`${row},${col}`, { row, col, path: nextPath, captures: target.owner !== piece.owner });
        }
        return;
      }
      for (const [dr, dc] of HOKITO_DIRECTIONS) {
        walk(row + dr, col + dc, stepsLeft, nextPath, null);
      }
      return;
    }
    if (remaining <= 0) return;
    const directions = direction ? [direction] : HOKITO_DIRECTIONS;
    for (const [dr, dc] of directions) {
      walk(row + dr, col + dc, remaining, nextPath, [dr, dc]);
    }
  };
  for (const [dr, dc] of HOKITO_DIRECTIONS) {
    walk(fromRow + dr, fromCol + dc, piece.value, [{ row: fromRow, col: fromCol }], [dr, dc]);
  }
  return [...moves.values()];
}

export function getAllHokitoMoves(game, player = game.currentPlayer) {
  const moves = [];
  if (game.gameOver) return moves;
  for (let row = 0; row < HOKITO_SIZE; row++) {
    for (let col = 0; col < HOKITO_SIZE; col++) {
      const piece = game.board[row][col];
      if (piece?.owner !== player) continue;
      for (const move of getHokitoLegalMoves({ ...game, currentPlayer: player }, row, col)) {
        moves.push({ from: { row, col }, to: { row: move.row, col: move.col }, path: move.path });
      }
    }
  }
  return moves;
}

export function playHokitoMove(game, move) {
  if (!move?.from || !move?.to || game.gameOver) return game;
  const { row: fromRow, col: fromCol } = move.from;
  const { row: toRow, col: toCol } = move.to;
  const legal = getHokitoLegalMoves(game, fromRow, fromCol);
  if (!legal.some((candidate) => candidate.row === toRow && candidate.col === toCol)) return game;
  const board = game.board.map((line) => line.slice());
  const moving = { ...board[fromRow][fromCol], stackOwners: [...board[fromRow][fromCol].stackOwners] };
  const target = board[toRow][toCol];
  board[fromRow][fromCol] = null;
  target.stackSize += moving.stackSize;
  target.stackOwners.push(...moving.stackOwners);
  target.owner = moving.owner;
  target.value = moving.value;
  const currentPlayer = game.currentPlayer === 'white' ? 'black' : 'white';
  const next = { ...game, board, currentPlayer, turns: game.turns + 1 };
  const noMoves = getAllHokitoMoves(next).length === 0;
  return noMoves ? { ...next, gameOver: true, winner: currentPlayer === 'white' ? 'black' : 'white' } : next;
}

export function chooseHokitoBotMove(game, difficulty = 'medium', rng = Math.random) {
  const moves = getAllHokitoMoves(game, 'black');
  if (!moves.length) return null;
  if (difficulty === 'easy') return moves[Math.floor(rng() * moves.length)];
  let best = -Infinity;
  let candidates = [];
  for (const move of moves) {
    const next = playHokitoMove({ ...game, currentPlayer: 'black', gameOver: false }, move);
    const score = getHokitoScore(next.board, 'black') - getHokitoScore(next.board, 'white')
      + (getHokitoScore(next.board, 'black') > getHokitoScore(game.board, 'black') ? 3 : 0)
      + (next.gameOver && next.winner === 'black' ? 10000 : 0)
      + rng() * (difficulty === 'hard' ? 0.05 : 1);
    if (score > best) { best = score; candidates = [move]; }
    else if (score === best) candidates.push(move);
  }
  return candidates[Math.floor(rng() * candidates.length)];
}
