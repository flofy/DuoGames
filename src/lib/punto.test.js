import { describe, expect, it } from 'vitest';
import {
  PUNTO_SIZE, createPuntoDeck, createPuntoGame, canPlacePuntoCard,
  checkPuntoWinner, drawPuntoCard, placePuntoCard, getPuntoLegalMoves,
  choosePuntoBotMove, passPuntoCard
} from './punto.js';

const card = (player, number) => ({ id: `${player}-${number}`, player, number });
const emptyBoard = () => Array.from({ length: PUNTO_SIZE }, () => Array(PUNTO_SIZE).fill(null));

describe('Punto: deck and placement', () => {
  it('supports four players with distinct colors and complete decks', () => {
    const game = createPuntoGame(4, [1, 2, 3], () => 0.5);
    expect(game.players).toHaveLength(4);
    expect(new Set(game.players.map((player) => player.color)).size).toBe(4);
    expect(game.players.slice(1).every((player) => player.isBot)).toBe(true);
    expect(game.players.every((player) => player.deck).every((deck) => deck.length === 18)).toBe(true);
  });
  it('creates 18 cards with two copies of each value from 1 to 9', () => {
    const deck = createPuntoDeck(0, () => 0.5);
    expect(deck).toHaveLength(18);
    for (let number = 1; number <= 9; number++) {
      expect(deck.filter((entry) => entry.number === number)).toHaveLength(2);
    }
  });
  it('allows the first card anywhere, then requires adjacency including diagonals', () => {
    const board = emptyBoard();
    expect(canPlacePuntoCard(board, 4, 4, card(0, 2))).toBe(true);
    board[2][2] = card(1, 3);
    expect(canPlacePuntoCard(board, 3, 3, card(0, 2))).toBe(true);
    expect(canPlacePuntoCard(board, 4, 4, card(0, 2))).toBe(false);
  });
  it('only allows a higher card to cover an existing card', () => {
    const board = emptyBoard();
    board[2][2] = card(1, 5);
    expect(canPlacePuntoCard(board, 2, 2, card(0, 4))).toBe(false);
    expect(canPlacePuntoCard(board, 2, 2, card(0, 5))).toBe(false);
    expect(canPlacePuntoCard(board, 2, 2, card(0, 6))).toBe(true);
  });
  it('rejects positions outside the board', () => {
    expect(canPlacePuntoCard(emptyBoard(), -1, 0, card(0, 1))).toBe(false);
    expect(canPlacePuntoCard(emptyBoard(), 0, PUNTO_SIZE, card(0, 1))).toBe(false);
  });
});

describe('Punto: victory and turns', () => {
  it.each([
    [[[2,0],[2,1],[2,2],[2,3]]],
    [[[0,1],[1,1],[2,1],[3,1]]],
    [[[0,0],[1,1],[2,2],[3,3]]],
    [[[0,3],[1,2],[2,1],[3,0]]]
  ])('detects four visible cards in a row', (positions) => {
    const board = emptyBoard();
    for (const [row, col] of positions) board[row][col] = card(2, 4);
    expect(checkPuntoWinner(board)).toBe(2);
  });
  it('checks only the visible card when a stack is covered', () => {
    const board = emptyBoard();
    for (let col = 0; col < 3; col++) board[2][col] = card(0, 7);
    board[2][3] = card(1, 8);
    expect(checkPuntoWinner(board)).toBe(null);
  });
  it('draws for the next player after a legal move', () => {
    let game = drawPuntoCard(createPuntoGame(2, [], () => 0.2));
    expect(game.players[0].card).not.toBeNull();
    game = placePuntoCard(game, 2, 2);
    expect(game.currentPlayer).toBe(1);
    expect(game.players[1].card).not.toBeNull();
    expect(game.moves).toBe(1);
  });
  it('passes an unplayable card and advances the turn', () => {
    let game = createPuntoGame(2, [], () => 0.2);
    game = {
      ...game,
      board: emptyBoard().map((line, row) => line.map((_, col) => card((row + col) % 2, 9))),
      players: game.players.map((player, index) => ({
        ...player, card: index === 0 ? card(0, 1) : null
      }))
    };
    game = passPuntoCard(game);
    expect(game.currentPlayer).toBe(1);
    expect(game.players[1].card).not.toBeNull();
  });
  it('lets an easy bot choose randomly from legal moves', () => {
    const game = drawPuntoCard(createPuntoGame(2, [1], () => 0.2));
    const firstMove = getPuntoLegalMoves(game)[0];
    expect(choosePuntoBotMove(game, () => 0, 'easy')).toEqual(firstMove);
  });
  it('returns an immediate winning move for the bot', () => {
    const game = createPuntoGame(2, [1], () => 0.2);
    game.board[2][0] = card(0, 2);
    game.board[2][1] = card(0, 4);
    game.board[2][2] = card(0, 6);
    game.players[0].card = card(0, 8);
    expect(choosePuntoBotMove(game, () => 0)).toEqual({ row: 2, col: 3 });
  });
  it('lists only legal moves for the current card', () => {
    const game = drawPuntoCard(createPuntoGame(2, [], () => 0.2));
    const moves = getPuntoLegalMoves(game);
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.every(({ row, col }) =>
      canPlacePuntoCard(game.board, row, col, game.players[0].card)
    )).toBe(true);
  });
});
