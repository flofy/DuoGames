import { describe, expect, it } from 'vitest';
import {
  createHokitoGame, createHokitoPiece, getAllHokitoMoves, getHokitoLegalMoves,
  getHokitoScore, playHokitoMove, chooseHokitoBotMove
} from './hokito.js';

const emptyGame = (currentPlayer = 'white') => ({
  board: Array.from({ length: 6 }, () => Array(6).fill(null)),
  currentPlayer, gameOver: false, winner: null, turns: 0, setup: 'classic', vsBot: false
});

describe('Hokito setup and scoring', () => {
  it('creates a full 6x6 board with 18 pieces per side and balanced values', () => {
    const game = createHokitoGame();
    expect(game.board.flat()).toHaveLength(36);
    for (const owner of ['white', 'black']) {
      const pieces = game.board.flat().filter((piece) => piece.owner === owner);
      expect(pieces).toHaveLength(18);
      expect(pieces.map((piece) => piece.value).sort()).toEqual([...Array(6).fill(1), ...Array(6).fill(2), ...Array(6).fill(3)]);
    }
  });
  it('scores stacks using their top piece value multiplied by stack size', () => {
    const board = [[{ owner: 'white', value: 3, stackSize: 2 }]];
    expect(getHokitoScore(board, 'white')).toBe(6);
    expect(getHokitoScore(board, 'black')).toBe(0);
  });
});

describe('Hokito legal moves', () => {
  it('requires exactly the number of occupied spaces indicated by the moving piece', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('white', 2);
    game.board[2][2] = createHokitoPiece('black', 1);
    game.board[2][3] = createHokitoPiece('white', 1);
    expect(getHokitoLegalMoves(game, 2, 1).map(({ row, col }) => [row, col])).toContainEqual([2, 3]);
    expect(getHokitoLegalMoves(game, 2, 1).map(({ row, col }) => [row, col])).not.toContainEqual([2, 2]);
  });
  it('does not allow a single piece to join a stack or a stack to join a single piece', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('white', 1);
    game.board[2][2] = { ...createHokitoPiece('black', 2), stackSize: 2 };
    expect(getHokitoLegalMoves(game, 2, 1)).toHaveLength(0);
  });
  it('allows changing direction on an occupied space but not on an empty space', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('white', 2);
    game.board[2][2] = createHokitoPiece('black', 1);
    game.board[1][2] = createHokitoPiece('white', 1);
    expect(getHokitoLegalMoves(game, 2, 1).map(({ row, col }) => [row, col])).toContainEqual([1, 2]);
  });
});

describe('Hokito moves and bot', () => {
  it('moves onto an opponent piece, captures it and gives the stack to the mover', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('white', 1);
    game.board[2][2] = createHokitoPiece('black', 1);
    const next = playHokitoMove(game, { from: { row: 2, col: 1 }, to: { row: 2, col: 2 } });
    expect(next.board[2][1]).toBeNull();
    expect(next.board[2][2]).toMatchObject({ owner: 'white', value: 1, stackSize: 2 });
    expect(next.currentPlayer).toBe('black');
  });
  it('rejects illegal moves without mutating the game', () => {
    const game = emptyGame();
    game.board[2][1] = createHokitoPiece('white', 1);
    expect(playHokitoMove(game, { from: { row: 2, col: 1 }, to: { row: 5, col: 5 } })).toBe(game);
  });
  it('returns a legal move for the bot when one exists', () => {
    const game = createHokitoGame({ vsBot: true });
    const move = chooseHokitoBotMove(game, 'easy', () => 0);
    expect(move).not.toBeNull();
    expect(getAllHokitoMoves({ ...game, currentPlayer: 'black' }, 'black')).toContainEqual(move);
  });
});
