import { describe, expect, it } from 'vitest';
import {
  createHokitoGame, createHokitoPiece, getAllHokitoMoves, getHokitoLegalMoves,
  getHokitoScore, playHokitoMove, chooseHokitoBotMove
} from './hokito.js';

const emptyGame = (currentPlayer = 'black') => ({
  board: Array.from({ length: 6 }, () => Array(6).fill(null)),
  currentPlayer, gameOver: false, winner: null, turns: 0, vsBot: false
});

describe('Hokito setup and scoring', () => {
  it('starts with 18 pieces per side on their own three rows', () => {
    const game = createHokitoGame({ rng: () => 0.42 });
    expect(game.board.flat()).toHaveLength(36);
    expect(game.currentPlayer).toBe('black');
    for (const [owner, rows] of [['black', [0, 1, 2]], ['white', [3, 4, 5]]]) {
      const pieces = game.board.flatMap((line, row) => line.filter((piece) => piece?.owner === owner && rows.includes(row)));
      expect(pieces).toHaveLength(18);
      expect(pieces.map((piece) => piece.value).sort()).toEqual([...Array(6).fill(1), ...Array(6).fill(2), ...Array(6).fill(3)]);
    }
    expect(game.board.slice(0, 3).flat().every((piece) => piece.owner === 'black')).toBe(true);
    expect(game.board.slice(3).flat().every((piece) => piece.owner === 'white')).toBe(true);
  });

  it('scores a stack with the top piece value multiplied by its height', () => {
    const board = [[{ owner: 'black', value: 3, stackSize: 2 }]];
    expect(getHokitoScore(board, 'black')).toBe(6);
    expect(getHokitoScore(board, 'white')).toBe(0);
  });
});

describe('Hokito legal moves', () => {
  it('jumps over empty cells and counts only occupied landing cells', () => {
    const game = emptyGame();
    game.board[2][0] = createHokitoPiece('black', 2);
    game.board[2][2] = createHokitoPiece('white', 1);
    game.board[2][4] = createHokitoPiece('black', 1);
    expect(getHokitoLegalMoves(game, 2, 0).map(({ row, col }) => [row, col])).toContainEqual([2, 4]);
    expect(getHokitoLegalMoves(game, 2, 0).map(({ row, col }) => [row, col])).not.toContainEqual([2, 2]);
  });

  it('allows a 90-degree turn after each occupied landing', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('black', 2);
    game.board[2][2] = createHokitoPiece('white', 1);
    game.board[1][2] = createHokitoPiece('black', 1);
    expect(getHokitoLegalMoves(game, 2, 1).map(({ row, col }) => [row, col])).toContainEqual([1, 2]);
  });

  it('does not allow reversing direction or revisiting the starting square', () => {
    const game = emptyGame();
    game.board[2][2] = createHokitoPiece('black', 2);
    game.board[2][3] = createHokitoPiece('white', 1);
    game.board[2][1] = createHokitoPiece('white', 1);
    expect(getHokitoLegalMoves(game, 2, 2).map(({ row, col }) => [row, col])).not.toContainEqual([2, 1]);
  });

  it('uses the top piece value to determine a stack movement distance', () => {
    const game = emptyGame();
    game.board[2][0] = { ...createHokitoPiece('black', 3), stackSize: 2 };
    game.board[2][1] = createHokitoPiece('white', 1);
    game.board[2][3] = createHokitoPiece('white', 1);
    game.board[2][5] = { ...createHokitoPiece('white', 1), stackSize: 2 };
    expect(getHokitoLegalMoves(game, 2, 0).map(({ row, col }) => [row, col])).toContainEqual([2, 5]);
  });

  it('does not allow a single piece to land on a stack or a stack on a single piece', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('black', 1);
    game.board[2][2] = { ...createHokitoPiece('white', 2), stackSize: 2 };
    expect(getHokitoLegalMoves(game, 2, 1)).toHaveLength(0);
  });
});

describe('Hokito moves and bot', () => {
  it('transfers control to the moving top piece and leaves the previous state untouched', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('black', 1);
    game.board[2][2] = createHokitoPiece('white', 1);
    const previousTarget = game.board[2][2];
    const next = playHokitoMove(game, { from: { row: 2, col: 1 }, to: { row: 2, col: 2 } });
    expect(next.board[2][1]).toBeNull();
    expect(next.board[2][2]).toMatchObject({ owner: 'black', value: 1, stackSize: 2 });
    expect(game.board[2][1]).toMatchObject({ owner: 'black', stackSize: 1 });
    expect(game.board[2][2]).toBe(previousTarget);
    expect(game.board[2][2]).toMatchObject({ owner: 'white', stackSize: 1 });
    expect(next.currentPlayer).toBe('white');
  });

  it('rejects illegal moves without mutating the game', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('black', 1);
    expect(playHokitoMove(game, { from: { row: 2, col: 1 }, to: { row: 5, col: 5 } })).toBe(game);
  });

  it('ends the game immediately when the next player has no legal move', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('black', 1);
    game.board[2][2] = createHokitoPiece('white', 1);
    const next = playHokitoMove(game, { from: { row: 2, col: 1 }, to: { row: 2, col: 2 } });
    expect(next.gameOver).toBe(true);
    expect(next.winner).toBe('black');
  });

  it('awards the win to the higher-scoring player, not automatically to the last mover', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('black', 1);
    game.board[2][2] = createHokitoPiece('white', 1);
    game.board[0][0] = createHokitoPiece('white', 3);
    const next = playHokitoMove(game, { from: { row: 2, col: 1 }, to: { row: 2, col: 2 } });
    expect(next.gameOver).toBe(true);
    expect(getHokitoScore(next.board, 'black')).toBe(2);
    expect(getHokitoScore(next.board, 'white')).toBe(3);
    expect(next.winner).toBe('white');
  });

  it('evaluates bot candidates without mutating the original position', () => {
    const game = createHokitoGame({ vsBot: true });
    const before = JSON.stringify(game.board);
    const move = chooseHokitoBotMove({ ...game, currentPlayer: 'white' }, 'medium', () => 0.5);
    expect(move).not.toBeNull();
    expect(JSON.stringify(game.board)).toBe(before);
  });

  it('returns a legal move for the white bot when one exists', () => {
    const game = createHokitoGame({ vsBot: true });
    const move = chooseHokitoBotMove({ ...game, currentPlayer: 'white' }, 'easy', () => 0);
    expect(move).not.toBeNull();
    expect(getAllHokitoMoves({ ...game, currentPlayer: 'white' }, 'white')).toContainEqual(move);
  });
});
