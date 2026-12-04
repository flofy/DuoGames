import { describe, expect, it } from 'vitest';
import { createDeck, createGame, matches, legalMoves, playMove, scoreRound } from '../lib/kolpa.js';

describe('Kolpa rules', () => {
  it('creates 60 numbered cards and four jokers', () => {
    const deck = createDeck(() => 0.42);
    expect(deck).toHaveLength(64);
    expect(deck.filter((c) => c.joker)).toHaveLength(4);
    expect(deck.filter((c) => !c.joker)).toHaveLength(60);
  });
  it('matches by color or value, and joker matches everything', () => {
    expect(matches({ color: 0, value: 1 }, { color: 0, value: 5 })).toBe(true);
    expect(matches({ color: 1, value: 2 }, { color: 3, value: 2 })).toBe(true);
    expect(matches({ joker: true }, { color: 3, value: 2 })).toBe(true);
  });
  it('deals five cards to each player and starts with a non-joker discard', () => {
    const game = createGame(() => 0.2);
    expect(game.players.map((p) => p.hand)).toHaveLength(2);
    expect(game.players.every((p) => p.hand.length === 5)).toBe(true);
    expect(game.discard[0].joker).not.toBe(true);
  });
  it('forces a matching hand card instead of a personal-zone card', () => {
    const game = createGame();
    const target = game.discard.at(-1);
    game.players[0].hand[0] = { color: target.color, value: (target.value + 1) % 6, id: 'match' };
    const moves = legalMoves(game, 0);
    expect(moves.some((m) => m.type === 'discard-hand')).toBe(true);
    expect(moves.some((m) => m.type === 'personal')).toBe(false);
  });
  it('scores visible personal cards positively and hand cards negatively', () => {
    const game = createGame();
    game.players[0].piles[0] = [{ color: 0, value: 2 }, { color: 0, value: 5 }];
    game.players[0].hand = [{ color: 1, value: 2 }];
    expect(scoreRound(game)[0]).toBe(5);
  });
  it('moves a non-matching card to a personal pile and draws one', () => {
    const game = createGame();
    const target = game.discard.at(-1);
    const index = game.players[0].hand.findIndex((c) => !matches(c, target) && !c.joker);
    if (index < 0) return;
    const card = game.players[0].hand[index];
    const before = game.players[0].hand.length;
    playMove(game, { type: 'personal', index });
    expect(game.players[0].piles[card.color]).toEqual(card);
    expect(game.players[0].hand.length).toBe(before);
    expect(game.current).toBe(1);
  });
});
