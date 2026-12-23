import{describe,it,expect}from'vitest';import{createGame,drawForTurn,playCard,chooseBotAction,forcedCard,legalTargets,autoTarget,CARD_INFO,tokensToWin,initialDrawPileSize}from'./loveLetter.js';const rng=()=>.42;
describe('Love Letter',()=>{it('uses the official match token thresholds and initial draw-pile sizes',()=>{expect([2,3,4].map(tokensToWin)).toEqual([7,5,4]);expect([2,3,4].map(initialDrawPileSize)).toEqual([10,12,11]);});it('creates bots for a 2–4 player table',()=>{const g=createGame({playerCount:4,humanCount:1},rng);expect(g.players).toHaveLength(4);expect(g.players.filter(p=>p.type==='bot')).toHaveLength(3);expect(g.deck).toHaveLength(11);});it('draws before play',()=>{const g=createGame({playerCount:3},rng);drawForTurn(g);expect(g.players[0].hand).toHaveLength(2);expect(g.phase).toBe('play');});it('forces the Countess with King or Prince',()=>{expect(forcedCard([{type:'countess'},{type:'king'}])).toBe(0);expect(forcedCard([{type:'countess'},{type:'guard'}])).toBe(-1);});it('skips protected targets',()=>{const g=createGame({playerCount:3},rng);g.players[1].protected=true;expect(legalTargets(g,0)).not.toContain(1);});it('auto-selects the only legal target',()=>{const g=createGame({playerCount:3},rng);g.players[2].alive=false;expect(autoTarget(g,'guard')).toBe(1);});it('does not auto-select when several targets remain',()=>{const g=createGame({playerCount:4},rng);expect(autoTarget(g,'guard')).toBeNull();});it('lets bots choose a card in their hand',()=>{const g=createGame({playerCount:3,humanCount:1},rng);g.current=1;drawForTurn(g);const a=chooseBotAction(g,rng);expect(g.players[1].hand.some(c=>c.id===a.cardId)).toBe(true);});it('records turn changes and visible card actions',()=>{const g=createGame({playerCount:3,humanCount:1},rng);drawForTurn(g);expect(g.events[0]).toMatchObject({kind:'turn',actor:0,message:'À ton tour !'});g.players[0].hand=[{id:'g',type:'guard',value:1},{id:'p',type:'priest',value:2}];g.players[1].hand=[{id:'princess',type:'princess',value:8}];g.phase='play';playCard(g,'g',{target:1,guess:'princess'});expect(g.events.some(e=>e.kind==='elimination'&&e.card==='guard'&&e.actor===0&&e.target===1)).toBe(true);});it('keeps Priest reveals private in the public event feed',()=>{const g=createGame({playerCount:3,humanCount:1},rng);g.players[0].hand=[{id:'priest',type:'priest',value:2},{id:'guard',type:'guard',value:1}];g.players[1].hand=[{id:'princess',type:'princess',value:8}];g.phase='play';playCard(g,'priest',{target:1});const event=g.events.find(e=>e.card==='priest');expect(event.message).toContain('secrètement');expect(event.message).not.toContain('Héritière');expect(g.players[1].knownCard).toBe('princess');});it('continues the round with bots after the last human is eliminated',()=>{const g=createGame({playerCount:3,humanCount:1},rng);g.players[0].hand=[{id:'princess',type:'princess',value:8},{id:'guard-human',type:'guard',value:1}];g.players[1].hand=[{id:'priest-bot-1',type:'priest',value:2}];g.players[2].hand=[{id:'king-bot-2',type:'king',value:6}];g.deck=[{id:'draw-bot-1',type:'guard',value:1},{id:'draw-bot-2',type:'guard',value:1}];g.phase='play';playCard(g,'princess');expect(g.result).toBeNull();expect(g.phase).toBe('draw');expect(g.players[g.current].type).toBe('bot');let steps=0;while(!g.result&&steps<4){drawForTurn(g);const action=chooseBotAction(g,rng);expect(action).toBeTruthy();playCard(g,action.cardId,action);steps++;}expect(steps).toBe(2);expect(g.result).toBeTruthy();expect(g.result.reason).toContain('pioche est épuisée');expect(g.events.filter(event=>event.card==='guard'&&event.actor!==0)).toHaveLength(2);expect(g.events.at(-1).kind).toBe('victory');});it('returns control to the human after the bots complete their turns',()=>{const g=createGame({playerCount:3,humanCount:1},rng);drawForTurn(g);g.players[0].hand=[{id:'human-a',type:'guard',value:1},{id:'human-b',type:'priest',value:2}];g.players[0].protected=true;g.phase='play';playCard(g,'human-a',{target:1,guess:'princess'});let steps=0;while(!g.result&&g.players[g.current].type==='bot'&&steps<8){drawForTurn(g);const action=chooseBotAction(g,rng);expect(action).toBeTruthy();playCard(g,action.cardId,action);steps++;}expect(steps).toBeLessThan(8);expect(g.result||g.players[g.current].type==='human').toBe(true);});it('eliminates a player discarding the Princess',()=>{const g=createGame({playerCount:2},rng);g.phase='play';g.players[0].hand=[{id:'princess',type:'princess',value:8},{id:'guard',type:'guard',value:1}];playCard(g,'princess');expect(g.players[0].alive).toBe(false);});});
describe('Solarpunk card catalogue and actions', () => {
  it('keeps the canonical values while using the new court names', () => {
    expect(Object.fromEntries(Object.entries(CARD_INFO).map(([type, card]) => [type, [card.name, card.value]]))).toEqual({
      guard: ['Éclaireur', 1], priest: ['Sage', 2], baron: ['Duelliste', 3],
      handmaid: ['Gardienne', 4], prince: ['Messagère', 5], king: ['Régent', 6],
      countess: ['Conseillère', 7], princess: ['Héritière', 8]
    });
  });
  const setup = (own, other) => {
    const game = createGame({ playerCount: 3 }, rng);
    game.players[0].hand = own;
    game.players[1].hand = other;
    game.phase = 'play';
    game.deck = [{ id: 'drawn', type: 'guard', value: 1 }];
    game.reserve = { id: 'reserve', type: 'guard', value: 1 };
    return game;
  };
  it('uses the Baron effect to eliminate the lower card', () => {
    const game = setup([{ id: 'baron', type: 'baron', value: 3 }, { id: 'guard', type: 'guard', value: 1 }], [{ id: 'king', type: 'king', value: 6 }]);
    playCard(game, 'baron', { target: 1 });
    expect(game.players[0].alive).toBe(false);
    expect(game.players[1].alive).toBe(true);
  });
  it('keeps the player holding the Héritière in the duel when another bot remains', () => {
    const game = setup([{ id: 'baron', type: 'baron', value: 3 }, { id: 'guard', type: 'guard', value: 1 }], [{ id: 'heir', type: 'princess' }]);
    game.players[2].type = 'bot';
    playCard(game, 'baron', { target: 1 });
    expect(game.players[0].alive).toBe(false);
    expect(game.players[1].alive).toBe(true);
    expect(game.players[2].alive).toBe(true);
    expect(game.result).toBeNull();
  });
  it('protects the player with the Gardienne until their next turn', () => {
    const game = setup([{ id: 'handmaid', type: 'handmaid', value: 4 }, { id: 'guard', type: 'guard', value: 1 }], [{ id: 'king', type: 'king', value: 6 }]);
    playCard(game, 'handmaid');
    expect(game.players[0].protected).toBe(true);
  });
  it('makes the Messagère replace the target card with a draw', () => {
    const game = setup([{ id: 'prince', type: 'prince', value: 5 }, { id: 'guard', type: 'guard', value: 1 }], [{ id: 'baron', type: 'baron', value: 3 }]);
    playCard(game, 'prince', { target: 1 });
    expect(game.players[1].hand).toEqual([{ id: 'drawn', type: 'guard', value: 1 }]);
  });
  it('allows the Messagère to target its own player, as in the official rules', () => {
    const game = setup([{ id: 'prince', type: 'prince', value: 5 }, { id: 'guard-own', type: 'guard', value: 1 }], [{ id: 'baron', type: 'baron', value: 3 }]);
    expect(legalTargets(game, 0, true)).toContain(0);
    playCard(game, 'prince', { target: 0 });
    expect(game.players[0].alive).toBe(true);
    expect(game.players[0].hand).toEqual([{ id: 'drawn', type: 'guard', value: 1 }]);
  });
  it('exchanges hands with the Régent', () => {
    const game = setup([{ id: 'king', type: 'king', value: 6 }, { id: 'guard', type: 'guard', value: 1 }], [{ id: 'priest', type: 'priest', value: 2 }]);
    playCard(game, 'king', { target: 1 });
    expect(game.players[0].hand[0].type).toBe('priest');
    expect(game.players[1].hand[0].type).toBe('guard');
  });
});

describe('Héritière et comportement des bots', () => {
  it('un bot Paisible évite de défausser l’Héritière quand il a une autre carte', () => {
    const game = createGame({ playerCount: 2, humanCount: 1, difficulty: 'easy' }, rng);
    game.current = 1;
    game.players[1].hand = [
      { id: 'heir', type: 'princess', value: 8 },
      { id: 'guard', type: 'guard', value: 1 }
    ];
    game.phase = 'play';

    const action = chooseBotAction(game, () => 0);

    expect(action.cardId).toBe('guard');
  });

  it('un bot qui défausse l’Héritière est éliminé et ne peut pas gagner la manche', () => {
    const game = createGame({ playerCount: 2, humanCount: 1 }, rng);
    game.current = 1;
    game.players[1].hand = [
      { id: 'heir', type: 'princess', value: 8 },
      { id: 'guard', type: 'guard', value: 1 }
    ];
    game.phase = 'play';

    playCard(game, 'heir');

    expect(game.players[1].alive).toBe(false);
    expect(game.result.winners).toEqual([0]);
    expect(game.players[0].tokens).toBe(1);
    expect(game.players[1].tokens).toBe(0);
  });
});

describe('Défausse de l’Héritière par la Messagère', () => {
  it('élimine immédiatement la cible et ne lui attribue jamais la victoire si la pioche est épuisée', () => {
    const game = createGame({ playerCount: 2 }, rng);
    game.players[0].hand = [
      { id: 'messagere', type: 'prince', value: 5 },
      { id: 'guard', type: 'guard', value: 1 }
    ];
    game.players[1].hand = [{ id: 'heritiere', type: 'princess', value: 8 }];
    game.deck = [];
    game.phase = 'play';

    playCard(game, 'messagere', { target: 1 });

    expect(game.players[1].alive).toBe(false);
    expect(game.result.winners).toEqual([0]);
    expect(game.players.map((player) => player.tokens)).toEqual([1, 0]);
    expect(game.result.reason).toContain('dernier joueur encore en lice');
  });
});

describe('Égalité en fin de manche', () => {
  it('distribue un jeton à chaque joueur à égalité sur la carte la plus forte, sans comparer les cartes jouées', () => {
    const game = createGame({ playerCount: 3 }, rng);
    game.players[0].hand = [{ id: 'king-a', type: 'king', value: 6 }];
    game.players[1].hand = [{ id: 'king-b', type: 'king', value: 6 }];
    game.players[2].alive = false;
    game.events = [
      { id: 1, kind: 'play', actor: 0, card: 'guard' },
      { id: 2, kind: 'play', actor: 1, card: 'princess' }
    ];
    game.deck = [];
    game.phase = 'draw';

    drawForTurn(game);

    expect(game.result.winners).toEqual([0, 1]);
    expect(game.players.map((player) => player.tokens)).toEqual([1, 1, 0]);
    expect(game.result.reason).toContain('chacun reçoit un jeton');
    expect(game.result.reason).not.toContain('cartes jouées');
  });
});

describe('Explication de fin de manche', () => {
  it('explains that the last player standing wins', () => {
    const game = createGame({ playerCount: 2 }, rng);
    game.players[1].alive = false;
    game.deck = [];
    drawForTurn(game);
    expect(game.result.reason).toContain('dernier joueur encore en lice');
  });
  it('explains that an exhausted deck is resolved by the highest card', () => {
    const game = createGame({ playerCount: 2 }, rng);
    game.players[0].hand = [{ id: 'sage', type: 'priest', value: 2 }];
    game.players[1].hand = [{ id: 'heir', type: 'princess', value: 8 }];
    game.deck = [];
    drawForTurn(game);
    expect(game.result.reason).toContain('pioche est épuisée');
    expect(game.result.reason).toContain('Héritière');
  });
  it('uses the normal last-player rule when the remaining player is a bot', () => {
    const game = createGame({ playerCount: 2, humanCount: 1 }, rng);
    game.current = 1;
    game.players[0].alive = false;
    game.players[1].hand = [{ id: 'sage', type: 'priest', value: 2 }, { id: 'guard', type: 'guard', value: 1 }];
    game.phase = 'play';
    playCard(game, 'guard');
    expect(game.result.reason).toContain('dernier joueur encore en lice');
    expect(game.result.winners).toEqual([1]);
  });
});
