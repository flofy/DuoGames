import { describe, expect, it } from 'vitest';
import { createDeck, createGame, createPlayers, legalMoves, playMove, scoreRound, chooseBotMove } from '../lib/kolpa.js';

describe('Kolpa multiplayer local', () => {
  it('creates a 64-card deck', () => expect(createDeck(() => 0.5)).toHaveLength(64));
  it('supports 2 to 6 players and a human/bot split', () => {
    const game = createGame({ playerCount: 6, humanCount: 1 }, () => 0.2);
    expect(game.players).toHaveLength(6);
    expect(game.players.filter((p) => p.type === 'human')).toHaveLength(1);
    expect(game.players.filter((p) => p.type === 'bot')).toHaveLength(5);
    expect(createPlayers({ playerCount: 1, humanCount: 1 })).toHaveLength(2);
    expect(createPlayers({ playerCount: 9, humanCount: 8 })).toHaveLength(6);
  });
  it('keeps the human count independent from the selected bot count', () => {
    const solo = createGame({ playerCount: 5, humanCount: 1 }, () => 0.25);
    expect(solo.players.filter((p) => p.type === 'human')).toHaveLength(1);
    expect(solo.players.filter((p) => p.type === 'bot')).toHaveLength(4);
    const shared = createGame({ playerCount: 6, humanCount: 2 }, () => 0.25);
    expect(shared.players.filter((p) => p.type === 'human')).toHaveLength(2);
    expect(shared.players.filter((p) => p.type === 'bot')).toHaveLength(4);
  });
  it('deals five cards to each participant', () => {
    const game = createGame({ playerCount: 6, humanCount: 2 }, () => 0.25);
    expect(game.players.every((p) => p.hand.length === 5)).toBe(true);
    expect(game.deck.length + game.discard.length + game.players.reduce((n, p) => n + p.hand.length, 0)).toBe(64);
  });
  it('advances turns through every player', () => {
    const game = createGame({ playerCount: 4, humanCount: 4 }, () => 0.3);
    const before = game.current;
    playMove(game, legalMoves(game)[0], null, () => 0.4);
    expect(game.current).toBe((before + 1) % 4);
  });
  it('selects a legal move for bots', () => {
    const game = createGame({ playerCount: 6, humanCount: 1 }, () => 0.5);
    const choice = chooseBotMove(game, () => 0.1);
    expect(legalMoves(game)).toContainEqual(choice.move);
  });
  it('scores every participant independently', () => {
    const game = createGame({ playerCount: 3, humanCount: 2 }, () => 0.5);
    expect(scoreRound(game)).toHaveLength(3);
  });
  it('ignores illegal moves', () => {
    const game = createGame({ playerCount: 3, humanCount: 1 }, () => 0.5);
    const before = game.current;
    playMove(game, { type: 'discard-hand', index: 999 });
    expect(game.current).toBe(before);
  });
});
