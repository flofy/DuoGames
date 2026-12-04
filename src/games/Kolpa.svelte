<script>
  import { onMount } from 'svelte';
  import { sfx } from '../lib/sfx.svelte.js';
  import { COLORS, COLOR_NAMES, createGame, legalMoves, playMove, scoreRound, cardPoints } from '../lib/kolpa.js';
  let { mode, onpoint } = $props();
  let game = $state(createGame());
  let totals = $state([0, 0]);
  let roundResult = $state(null);
  let selected = $state(null);
  let jokerChoice = $state({ color: 0, value: 1 });
  let message = $state('À toi de jouer !');
  let busy = $state(false);
  const ai = (p) => mode === '1p' && p === 1;
  const current = $derived(game.players[game.current]);
  const displayIndex = $derived(mode === '1p' ? 0 : game.current);
  const otherIndex = $derived(1 - displayIndex);
  let jokerMode = $state('color');
  const moves = $derived(legalMoves(game));
  const isForced = $derived(moves.some((m) => m.type.startsWith('discard')));
  const top = $derived(game.discard.at(-1));
  const canPersonal = $derived(moves.some((m) => m.type === 'personal'));
  function freshRound() {
    game = createGame();
    roundResult = null;
    selected = null;
    message = 'Nouvelle manche : pose une carte assortie ou construis tes piles !';
  }
  function cardLabel(c) { return c.joker ? '★' : c.value; }
  function cardStyle(c) { return c.joker ? '--card:#222;--ink:#fff' : `--card:${COLORS[c.color]};--ink:#fff`; }
  function validMove(m) { return moves.some((x) => x.type === m.type && x.index === m.index && x.color === m.color); }
  function finishRound() {
    const scores = scoreRound(game);
    const nextTotals = totals.map((v, i) => v + scores[i]);
    roundResult = { scores, totals: nextTotals };
    totals = nextTotals;
    // La partie se joue jusqu'à 50 points ; le gagnant de la partie remonte au GameShell.
    if (roundResult.totals.some((v) => v >= 50)) {
      const winner = roundResult.totals[0] === roundResult.totals[1] ? 1 : (roundResult.totals[0] > roundResult.totals[1] ? 1 : 2);
      onpoint(winner);
    }
  }
  function play(m, announced = null) {
    if (roundResult || busy || !validMove(m)) return;
    game = playMove(game, m, announced);
    selected = null;
    sfx(m.type === 'personal' ? 'pop' : 'tap');
    if (game.finished) { finishRound(); return; }
    message = m.type === 'personal' ? 'Kolpa ! Tu pioches une carte.' : (m.type === 'joker' ? 'Joker joué : la contrainte est transmise.' : 'Kol ! Carte assortie.');
    if (mode === '1p' && game.current === 1) setTimeout(playAI, 650);
  }
  function playAI() {
    if (roundResult || game.current !== 1) return;
    const options = legalMoves(game);
    if (!options.length) return;
    // IA opportuniste : se débarrasse d'abord des jokers, puis des cartes assorties de forte valeur.
    const move = [...options].sort((a, b) => {
      const rank = (m) => m.type === 'joker' ? 100 : m.type === 'discard-hand' ? 60 + cardPoints(m.card) : m.type === 'discard-pile' ? 50 : 10 + cardPoints(m.card);
      return rank(b) - rank(a);
    })[0];
    const announced = move.type === 'joker' ? { color: Math.floor(Math.random() * 5), value: 1 + Math.floor(Math.random() * 5) } : null;
    play(move, announced);
  }
  function choose(m) {
    if (m.type === 'joker') { selected = m; return; }
    play(m);
  }
  function confirmJoker() { if (selected?.type === 'joker') play(selected, jokerMode === 'color' ? { color: jokerChoice.color } : { value: jokerChoice.value }); }
  function resetMatch() { totals = [0, 0]; freshRound(); }
  onMount(() => () => {});
</script>

<section class="game">
  <header class="summary">
    <div><small>J1 {mode === '1p' ? '· Toi' : ''}</small><strong>{totals[0]} pts</strong></div>
    <div class="turn">{roundResult ? 'Manche terminée' : (game.current === 0 ? 'À J1' : (mode === '1p' ? 'À l’IA' : 'À J2'))}</div>
    <div><small>J2 {mode === '1p' ? '· IA' : ''}</small><strong>{totals[1]} pts</strong></div>
  </header>

  <div class="table">
    <div class="opponent">
      <div class="player-title">{mode === '1p' ? '🤖 IA' : (otherIndex === 0 ? '🔵 Joueur 1' : '🔴 Joueur 2')} <span>{game.players[otherIndex].hand.length} cartes</span></div>
      <div class="piles">
        {#each game.players[otherIndex].piles as pile, i}
          {@const c = pile.at(-1)}
          <div class="pile">{#if c}<div class="playing-card mini" style={cardStyle(c)}>{cardLabel(c)}</div>{:else}<span class="empty">·</span>{/if}</div>
        {/each}
      </div>
      <div class="back-hand">{#each game.players[1].hand as _, i}<span class="back" style="--n:{i}">✦</span>{/each}</div>
    </div>

    <div class="center">
      <div class="discard-label">DÉFAUSSE · « KOL ! »</div>
      <div class="playing-card discard" style={cardStyle(top)}>
        {#if top.joker}<span>★</span><small>JOKER</small>{:else}<small>{COLOR_NAMES[top.color]}</small><strong>{top.value}</strong>{/if}
      </div>
      {#if game.announced}
        <p class="announcement">Joker : {COLOR_NAMES[game.announced.color]} ou {game.announced.value}</p>
      {/if}
      <p class="hint">{message}</p>
    </div>

    <div class="you">
      <div class="player-title">{displayIndex === 0 ? '🔵 Joueur 1' : '🔴 Joueur 2'} <span>{game.players[0].hand.length} cartes</span></div>
      <div class="piles">
        {#each game.players[displayIndex].piles as pile, i}
          {@const c = pile.at(-1)}
          <button class="pile" class:can={c && !(mode === '1p' && game.current === 1) && validMove({type:'discard-pile',color:i})} disabled={mode === '1p' && game.current === 1} onclick={() => c && choose({type:'discard-pile',color:i})}>
            {#if c}<span class="playing-card mini" style={cardStyle(c)}>{cardLabel(c)}</span>{:else}<span class="empty">+</span>{/if}
          </button>
        {/each}
      </div>
      <div class="hand">
        {#each game.players[displayIndex].hand as c, i}
          <button class="playing-card hand-card" disabled={mode === '1p' && game.current === 1} class:selected={selected?.index === i && selected?.type !== 'discard-pile'} class:legal={!(mode === '1p' && game.current === 1) && validMove({type: c.joker ? 'joker' : (canPersonal && !isForced ? 'personal' : 'discard-hand'), index:i})} style={cardStyle(c)} onclick={() => {
            const m = moves.find((x) => x.index === i && x.type !== 'discard-pile');
            if (m) choose(m);
          }}>
            {#if c.joker}<span>★</span><small>JOKER</small>{:else}<small>{COLOR_NAMES[c.color]}</small><strong>{c.value}</strong>{/if}
          </button>
        {/each}
      </div>
    </div>
  </div>

  {#if selected?.type === 'joker'}
    <div class="joker-panel">
      <strong>Choisis la contrainte pour le joueur suivant</strong>
      <div class="choices"><button class:chosen={jokerMode === 'color'} onclick={() => (jokerMode = 'color')}>Couleur</button><button class:chosen={jokerMode === 'value'} onclick={() => (jokerMode = 'value')}>Numéro</button></div>
      {#if jokerMode === 'color'}<select bind:value={jokerChoice.color}>{#each COLOR_NAMES as name, i}<option value={i}>{name}</option>{/each}</select>{:else}<select bind:value={jokerChoice.value}>{#each [0,1,2,3,4,5] as n}<option value={n}>{n}</option>{/each}</select>{/if}
      <button class="primary" onclick={confirmJoker}>Jouer le joker</button>
    </div>
  {/if}

  {#if roundResult}
    <div class="result">
      <h2>Fin de manche !</h2>
      <p>J1 : {roundResult.scores[0] >= 0 ? '+' : ''}{roundResult.scores[0]} · J2 : {roundResult.scores[1] >= 0 ? '+' : ''}{roundResult.scores[1]}</p>
      <p>Score total : {roundResult.totals[0]} – {roundResult.totals[1]}</p>
      {#if roundResult.totals.some((v) => v >= 50)}
        <strong>Partie terminée !</strong>
        <button class="primary" onclick={resetMatch}>Rejouer</button>
      {:else}
        <button class="primary" onclick={freshRound}>Manche suivante</button>
      {/if}
    </div>
  {:else}
    <footer><span>{moves.length ? (isForced ? 'Un coup assorti est obligatoire' : 'Aucune carte assortie : pose dans ta zone et pioche') : 'Passe ton tour'}</span><button onclick={freshRound}>↻ Manche</button></footer>
  {/if}
</section>

<style>
  .game { width:min(100%,760px); max-height:100%; overflow:auto; padding:8px 12px 18px; color:#27223a; font-family:inherit; }
  .summary { display:flex; justify-content:space-between; align-items:center; gap:8px; background:#fff8e9; border-radius:14px; padding:8px 12px; }
  .summary div { display:grid; gap:1px; text-align:center; }.summary small {font-size:11px;color:#686176}.summary strong{font-size:18px;color:#27223a;-webkit-text-stroke:0;text-shadow:none}.turn{font-weight:800;font-size:13px;color:#d64b83}
  .table {display:grid;gap:12px;margin:12px 0}.opponent,.you{background:#ffffffa8;border-radius:16px;padding:10px}
  .player-title{display:flex;justify-content:space-between;font-weight:800;font-size:13px;margin-bottom:8px}.player-title span{color:#777;font-weight:600}
  .piles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
  .pile{height:56px;display:grid;place-items:center;background:#f1eadb;border:1px dashed #b8ad9c;border-radius:8px;padding:2px;min-width:0}
  .pile.can{outline:3px solid #24a36b;background:#e6ffe9}.pile:disabled{opacity:.65}
  .empty{color:#c1b6a4;font-size:22px}
  .playing-card{display:flex;flex-direction:column;justify-content:space-between;align-items:center;background:var(--card);color:var(--ink);border:2px solid #242034;border-radius:9px;box-shadow:0 3px 0 #242034;font-weight:900}
  .playing-card small{font-size:8px;text-transform:uppercase;opacity:.9}.playing-card strong{font-size:25px;line-height:1;-webkit-text-stroke:0;text-shadow:none}.playing-card span{font-size:25px}
  .mini{width:36px;height:48px;padding:3px}.mini:not(:has(small)){font-size:20px}
  .back-hand{display:flex;justify-content:center;margin-top:8px}.back{width:25px;height:34px;margin-left:-7px;border:2px solid #242034;border-radius:5px;background:repeating-linear-gradient(45deg,#28233c,#28233c 4px,#49405f 4px,#49405f 7px);color:#ffd84d;text-align:center;font-size:13px}
  .center{display:flex;flex-direction:column;align-items:center;gap:6px;padding:8px;background:#f6e8ca;border-radius:14px}
  .discard-label{font-size:10px;font-weight:900;letter-spacing:1px;color:#70634e}.discard{width:68px;height:94px;padding:7px}.discard strong{font-size:38px}.announcement{margin:0;font-size:12px;font-weight:800;color:#8b5bd6}
  .hint{margin:0;font-size:12px;font-weight:700;text-align:center;color:#655b4a}
  .hand{display:flex;justify-content:center;gap:5px;flex-wrap:wrap;margin-top:9px}.hand-card{width:48px;height:68px;padding:5px 3px;cursor:pointer}.hand-card:disabled{opacity:.55;cursor:default}.hand-card strong{font-size:28px}.hand-card small{font-size:7px}
  .hand-card.legal{outline:3px solid #24a36b;transform:translateY(-3px)}.hand-card.selected{outline:3px solid #f0b52d;transform:translateY(-7px)}
  .joker-panel,.result{margin:10px 0;padding:12px;background:#fff8e9;border-radius:14px;display:grid;gap:10px;text-align:center}.choices{display:flex;justify-content:center;gap:12px}.choices button{padding:7px 10px;border:1px solid #aaa;border-radius:8px;background:#fff;font-weight:700}.choices button.chosen{background:#d64b83;color:#fff}.joker-panel select{padding:7px;border-radius:8px;border:1px solid #aaa}
  .primary{background:#f0b52d;color:#27223a;border:0;border-radius:10px;padding:10px 16px;font-weight:900}
  .result h2{margin:0;color:#d64b83;font-size:23px;-webkit-text-stroke:0;text-shadow:none}.result p{margin:0;font-size:13px;font-weight:700}
  footer{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11px;font-weight:700;color:#625b6e}footer button{border:0;background:#fff;padding:7px 10px;border-radius:8px;font-weight:800}
  @media(min-width:600px){.table{grid-template-columns:1fr 180px 1fr;align-items:center}.center{grid-column:2;grid-row:1 / span 2}.opponent{grid-column:1;grid-row:1}.you{grid-column:3;grid-row:1}.hand-card{width:54px;height:76px}}
</style>
