// Hokito — moteur de règles pur.
export const HOKITO_SIZE = 6;
export const HOKITO_DIRECTIONS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

export function createHokitoPiece(owner, value) {
  return { owner, value, stackSize: 1, stackOwners: [owner] };
}

function shuffled(values, rng) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(rng() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function createPlayerPieces(owner, rng) {
  return shuffled([1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3], rng)
    .map((value) => createHokitoPiece(owner, value));
}

// Chaque joueur répartit aléatoirement ses 18 pièces sur ses trois rangées.
export function createHokitoGame({ vsBot = false, rng = Math.random } = {}) {
  const pieces = [
    ...createPlayerPieces('black', rng),
    ...createPlayerPieces('white', rng)
  ];
  const board = Array.from({ length: HOKITO_SIZE }, (_, row) =>
    Array.from({ length: HOKITO_SIZE }, (_, col) => pieces[row * HOKITO_SIZE + col])
  );
  return { board, currentPlayer: 'black', gameOver: false, winner: null, turns: 0, vsBot };
}

export function getHokitoScore(board, player) {
  return board.flat().reduce((score, piece) =>
    score + (piece?.owner === player ? piece.value * piece.stackSize : 0), 0);
}

function isStackCompatible(moving, target) {
  return moving.stackSize === 1 ? target.stackSize === 1 : target.stackSize > 1;
}

// Un saut rejoint la première case occupée dans une direction orthogonale.
// Les cases vides sont traversées sans compter. Après chaque saut, le joueur
// peut choisir une nouvelle direction. Une case occupée déjà utilisée bloque
// le rayon : on ne peut pas sauter par-dessus une autre pièce.
export function getHokitoLegalMoves(game, fromRow, fromCol) {
  const moving = game.board[fromRow]?.[fromCol];
  if (!moving || moving.owner !== game.currentPlayer || game.gameOver) return [];

  const moves = new Map();
  const originKey = `${fromRow},${fromCol}`;

  function search(row, col, remaining, visited, path) {
    for (const [dr, dc] of HOKITO_DIRECTIONS) {
      let nextRow = row + dr;
      let nextCol = col + dc;

      while (nextRow >= 0 && nextCol >= 0 && nextRow < HOKITO_SIZE && nextCol < HOKITO_SIZE) {
        const key = `${nextRow},${nextCol}`;
        // La pièce déplacée a quitté sa case de départ : celle-ci est vide.
        const target = key === originKey ? null : game.board[nextRow][nextCol];

        if (target) {
          // Un même palet ne peut pas servir deux fois dans le même trajet.
          if (!visited.has(key)) {
            const nextPath = [...path, { row: nextRow, col: nextCol }];
            if (remaining === 1) {
              if (isStackCompatible(moving, target)) {
                moves.set(key, { row: nextRow, col: nextCol, path: nextPath, captures: target.owner !== moving.owner });
              }
            } else {
              const nextVisited = new Set(visited);
              nextVisited.add(key);
              search(nextRow, nextCol, remaining - 1, nextVisited, nextPath);
            }
          }
          // On ne peut jamais traverser une case occupée sans y effectuer le saut.
          break;
        }

        nextRow += dr;
        nextCol += dc;
      }
    }
  }

  search(fromRow, fromCol, moving.value, new Set(), []);
  return [...moves.values()];
}

export function getAllHokitoMoves(game, player = game.currentPlayer) {
  const moves = [];
  if (game.gameOver) return moves;
  for (let row = 0; row < HOKITO_SIZE; row++) {
    for (let col = 0; col < HOKITO_SIZE; col++) {
      if (game.board[row][col]?.owner !== player) continue;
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

  // Copie profonde des deux piles concernées : aucune mutation de l'état précédent.
  const board = game.board.map((line) => line.slice());
  const moving = board[fromRow][fromCol];
  const target = board[toRow][toCol];
  board[fromRow][fromCol] = null;
  board[toRow][toCol] = {
    ...target,
    owner: moving.owner,
    value: moving.value,
    stackSize: target.stackSize + moving.stackSize,
    stackOwners: [...target.stackOwners, ...moving.stackOwners]
  };

  const currentPlayer = game.currentPlayer === 'black' ? 'white' : 'black';
  const next = { ...game, board, currentPlayer, turns: game.turns + 1 };
  // La partie s'arrête dès que le joueur qui doit jouer n'a aucun coup légal.
  if (getAllHokitoMoves(next).length === 0) {
    const blackScore = getHokitoScore(board, 'black');
    const whiteScore = getHokitoScore(board, 'white');
    const winner = blackScore === whiteScore ? null : blackScore > whiteScore ? 'black' : 'white';
    return { ...next, gameOver: true, winner };
  }
  return next;
}

export function chooseHokitoBotMove(game, difficulty = 'medium', rng = Math.random) {
  const moves = getAllHokitoMoves(game, 'white');
  if (!moves.length) return null;
  if (difficulty === 'easy') return moves[Math.floor(rng() * moves.length)];

  let best = -Infinity;
  let candidates = [];
  for (const move of moves) {
    const next = playHokitoMove({ ...game, currentPlayer: 'white', gameOver: false }, move);
    const score = getHokitoScore(next.board, 'white') - getHokitoScore(next.board, 'black')
      + (getHokitoScore(next.board, 'white') > getHokitoScore(game.board, 'white') ? 3 : 0)
      + (next.gameOver && next.winner === 'white' ? 10000 : 0)
      + rng() * (difficulty === 'hard' ? 0.05 : 1);
    if (score > best) { best = score; candidates = [move]; }
    else if (score === best) candidates.push(move);
  }
  return candidates[Math.floor(rng() * candidates.length)];
}
