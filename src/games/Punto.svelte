<script>
  import PuntoIcon from './PuntoIcon.svelte';
  import {
    createPuntoGame, drawPuntoCard, getPuntoLegalMoves, placePuntoCard,
    passPuntoCard, choosePuntoBotMove
  } from '../lib/punto.js';

  let { mode = '1p', onexit = () => {} } = $props();
  const pipSlots = Array.from({ length: 9 }, (_, index) => index);
  const pipLayouts = {
    1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8],
    7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8],
    9: [0, 1, 2, 3, 4, 5, 6, 7, 8]
  };
  let playerCount = $state(2);
  let botDifficulty = $state('normal');
  let game = $state(null);
  let showResult = $state(false);
  let current = $derived(game ? game.players[game.currentPlayer] : null);
  let legalMoves = $derived(game ? getPuntoLegalMoves(game) : []);
  let humanTurn = $derived(Boolean(current && !current.isBot && !game?.gameOver));
  let opponents = $derived(game ? game.players.slice(1) : []);
  let localPlayers = $derived(game ? game.players.slice(0, 1) : []);
  let boardBounds = $derived.by(() => {
    if (!game) return { minRow: 1, maxRow: 4, minCol: 1, maxCol: 4 };
    const occupied = [];
    game.board.forEach((line, row) => line.forEach((card, col) => { if (card) occupied.push({ row, col }); }));
    if (!occupied.length) return { minRow: 1, maxRow: 4, minCol: 1, maxCol: 4 };
    return { minRow: Math.max(0, Math.min(...occupied.map(p => p.row)) - 1), maxRow: Math.min(5, Math.max(...occupied.map(p => p.row)) + 1), minCol: Math.max(0, Math.min(...occupied.map(p => p.col)) - 1), maxCol: Math.min(5, Math.max(...occupied.map(p => p.col)) + 1) };
  });
  let boardRows = $derived(boardBounds.maxRow - boardBounds.minRow + 1);
  let boardColumns = $derived(boardBounds.maxCol - boardBounds.minCol + 1);
  let visibleRows = $derived(game ? game.board.slice(boardBounds.minRow, boardBounds.maxRow + 1) : []);

  function startGame() {
    const bots = mode === '1p' ? Array.from({ length: playerCount - 1 }, (_, i) => i + 1) : [];
    game = drawPuntoCard(createPuntoGame(playerCount, bots));
  }
  function canPlay(row, col) {
    return legalMoves.some((move) => move.row === row && move.col === col);
  }
  function play(row, col) {
    if (humanTurn && canPlay(row, col)) game = placePuntoCard(game, row, col);
  }
  function pass() {
    if (humanTurn && legalMoves.length === 0) game = passPuntoCard(game);
  }

  $effect(() => {
    if (!game?.gameOver) {
      showResult = false;
      return;
    }
    const timer = setTimeout(() => (showResult = true), 1250);
    return () => clearTimeout(timer);
  });

  $effect(() => {
    if (!game || game.gameOver || !current?.isBot || !current.card) return;
    const timer = setTimeout(() => {
      const move = choosePuntoBotMove(game, Math.random, botDifficulty);
      game = move ? placePuntoCard(game, move.row, move.col) : passPuntoCard(game);
    }, 700);
    return () => clearTimeout(timer);
  });
</script>

<div class="punto">
  <header class="topbar">
    <button class="nav-button" onclick={onexit} aria-label="Retour au menu">←</button>
    <div class="brand"><strong>Punto</strong><span>Le jeu de cartes tactique</span></div>
    {#if game}
      <button class="nav-button" onclick={startGame} aria-label="Recommencer">↻</button>
    {:else}
      <span class="top-spacer"></span>
    {/if}
  </header>

  {#if !game}
    <section class="setup">
      <div class="logo-card"><PuntoIcon size={64} /></div>
      <h1>Punto</h1>
      <p>Aligne quatre cartes de ta couleur. Recouvre les cartes plus faibles pour changer la donne.</p>
      <div class="count-label">Nombre de joueurs</div>
      <div class="player-count">
        {#each [2, 3, 4] as count}
          <button class:chosen={playerCount === count} onclick={() => (playerCount = count)}>{count}</button>
        {/each}
      </div>
      {#if mode === '1p'}
        <label class="difficulty-control">Intelligence des bots
          <select bind:value={botDifficulty}>
            <option value="easy">Facile · coups aléatoires</option>
            <option value="normal">Normale · tactique</option>
            <option value="hard">Difficile · défensive</option>
          </select>
        </label>
      {/if}
      <p class="mode-note">
        {#if mode === '1p'}Tu joues contre {playerCount === 2 ? 'un bot' : 'des bots'}.
        {:else}Tous les joueurs jouent à tour de rôle sur cet écran.{/if}
      </p>
      <button class="start-button" onclick={startGame}>Commencer la partie</button>
      <p class="rules">Pose à côté d'une carte ou recouvre une valeur inférieure. Les diagonales comptent aussi.</p>
    </section>
  {:else}
    <section class="arena" class:landscape-duel={game.players.length === 2}>
      <div class="player-row opponents">
        {#each opponents as player}
          <div class="player-panel" class:active={game.currentPlayer === player.id}
            class:turned={mode === '2p' && game.players.length === 2 && player.id > 0} style="--player-color: {player.color}">
            <div class="player-meta">
              <strong>{player.name}{player.isBot ? ' · IA' : ''}</strong>
              <small>{player.deck.length} cartes</small>
            </div>
            {#if player.card}<span class="current-card" aria-label="{player.card.number} points">{#each pipSlots as slot}<i class:visible={pipLayouts[player.card.number].includes(slot)}></i>{/each}</span>
            {:else}<span class="card-placeholder">···</span>{/if}
          </div>
        {/each}
      </div>

      <div class="board-wrap">
        <div class="board" style="--board-columns: {boardColumns}; --board-rows: {boardRows}" aria-label="Plateau Punto">
          {#each visibleRows as line, visibleRow}
            {@const row = visibleRow + boardBounds.minRow}
            {#each line.slice(boardBounds.minCol, boardBounds.maxCol + 1) as card, visibleCol}
              {@const col = visibleCol + boardBounds.minCol}
              <button class="cell" class:legal={humanTurn && canPlay(row, col)}
                disabled={!humanTurn || !canPlay(row, col)} onclick={() => play(row, col)}
                aria-label="Case de jeu">
                {#if card}
                  {#key card.id}
                    <span class="piece" style="--player-color: {game.players[card.player].color}" aria-label="{card.number} points">{#each pipSlots as slot}<i class:visible={pipLayouts[card.number].includes(slot)}></i>{/each}</span>
                  {/key}
                {/if}
              </button>
            {/each}
          {/each}
        </div>
      </div>

      <div class="player-row locals">
        {#each localPlayers as player}
          <div class="player-panel" class:active={game.currentPlayer === player.id} style="--player-color: {player.color}">
            <div class="player-meta"><strong>{player.name}</strong><small>{player.deck.length} cartes</small></div>
            {#if player.card}
              <span class="current-card" aria-label="{player.card.number} points">
                {#each pipSlots as slot}<i class:visible={pipLayouts[player.card.number].includes(slot)}></i>{/each}
              </span>
            {:else}<span class="card-placeholder">···</span>{/if}
          </div>
        {/each}
      </div>

      <div class="turn-status">
        {#if game.winner !== null}<strong>{game.players[game.winner].name} gagne !</strong>
        {:else if game.gameOver}<strong>Fin de partie · plus de cartes</strong>
        {:else if current?.isBot}<span>L'IA réfléchit…</span>
        {:else}<span>{current?.name}, à toi de jouer</span>{/if}
        {#if humanTurn && legalMoves.length === 0}<button class="pass-button" onclick={pass}>Passer cette carte</button>{/if}
      </div>
    </section>

    {#if game.gameOver && showResult}
      <div class="result-overlay" role="presentation">
        <section class="result-card" role="dialog" aria-modal="true" aria-labelledby="punto-result-title">
          <div class="trophy">🏆</div>
          <h2 id="punto-result-title">{game.winner === null ? 'Bien joué !' : `${game.players[game.winner].name} gagne !`}</h2>
          <p>{game.moves} cartes posées</p>
          <button class="start-button" onclick={startGame}>Rejouer</button>
          <button class="secondary-button" onclick={() => (game = null)}>Changer les joueurs</button>
        </section>
      </div>
    {/if}
  {/if}
</div>

<style>
  .punto {
    --ink: #1f1a2e; height: 100dvh; min-height: 0; width: 100%; overflow: hidden;
    display: flex; flex-direction: column;
    padding: max(6px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
    color: var(--ink); background: radial-gradient(circle at 50% 40%, #fff8df 0, #ffe7a0 70%, #ffd84d 100%);
    font-family: var(--font, system-ui, sans-serif); user-select: none; -webkit-user-select: none;
  }
  .topbar { flex: 0 0 42px; display: flex; align-items: center; justify-content: space-between; gap: 10px; width: min(100%,760px); margin: 0 auto; }
  .brand { display: flex; flex-direction: column; align-items: center; line-height: 1; }
  .brand strong { font-size: 24px; font-weight: 900; letter-spacing: .5px; }
  .brand span { margin-top: 3px; font-size: 10px; font-weight: 700; opacity: .7; }
  .nav-button { width: 36px; height: 36px; flex: 0 0 36px; display: grid; place-items: center; border: 0; border-radius: 0; background: transparent; color: var(--ink); font-size: 26px; line-height: 1; font-weight: 800; }
  .top-spacer { width: 36px; flex: 0 0 36px; }
  .setup { width: min(100%,420px); margin: auto; padding: 20px; border: 0; border-radius: 8px; background: rgba(255,255,255,.94); box-shadow: none; text-align: center; }
  .logo-card { display: grid; place-items: center; width: 64px; height: 64px; margin: 0 auto 10px; background: transparent; }
  .setup h1 { margin: 0; font-size: 36px; font-weight: 900; }
  .setup p { margin: 8px 0 16px; font-size: 14px; line-height: 1.35; font-weight: 600; }
  .count-label { margin-bottom: 8px; font-weight: 800; }
  .player-count { display: grid; grid-template-columns: repeat(3,1fr); gap: 8px; }
  .player-count button { padding: 10px; border: 0; border-radius: 4px; background: #f0edf5; font-size: 20px; font-weight: 900; box-shadow: none; }
  .player-count button.chosen { background: #ffd84d; color: var(--ink); transform: none; box-shadow: inset 0 0 0 2px var(--ink); }
  .difficulty-control { display: grid; gap: 6px; margin: 12px 0; text-align: left; font-size: 13px; font-weight: 800; }
  .difficulty-control select { width: 100%; padding: 10px 12px; border: 0; border-radius: 4px; background: #f0edf5; color: var(--ink); font: inherit; }
  .setup .mode-note { min-height: 20px; margin: 12px 0; color: #594d6e; }
  .start-button { width: 100%; padding: 13px 16px; border: 0; border-radius: 4px; background: #ff3d7f; color: #fff; box-shadow: none; font-size: 16px; font-weight: 900; }
  .start-button:active { transform: translateY(1px); box-shadow: none; }
  .setup .rules { margin: 14px 0 0; font-size: 11px; opacity: .7; }
  .arena { flex: 1; min-height: 0; width: min(100%,760px); margin: 0 auto; display: grid; grid-template-rows: minmax(36px,auto) minmax(0,1fr) minmax(36px,auto) auto; justify-items: center; align-items: center; gap: 5px; }
  .player-row { display: flex; justify-content: center; align-items: center; gap: 6px; width: 100%; min-width: 0; flex-wrap: wrap; }
  .player-panel { flex: 0 1 clamp(68px, 19vw, 112px); width: clamp(68px, 19vw, 112px); min-width: 0; min-height: 0; aspect-ratio: 1; padding: 7px 5px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 5px; border: 0; border-radius: 4px; background: color-mix(in srgb, var(--player-color) 18%, white); box-shadow: none; opacity: .72; }
  .player-panel.active { opacity: 1; background: color-mix(in srgb, var(--player-color) 38%, white); box-shadow: inset 0 -4px 0 var(--player-color); }
  .player-panel.turned { transform: rotate(180deg); }
  .player-meta { display: flex; flex-direction: column; align-items: center; justify-content: center; min-width: 0; width: 100%; line-height: 1.1; text-align: center; }
  .player-meta strong { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 900; }
  .player-meta small { margin-top: 2px; font-size: 10px; font-weight: 700; opacity: .65; }
  .current-card,.card-placeholder { flex: 0 0 30px; width: 30px; height: 30px; aspect-ratio: 1; border: 0; border-radius: 2px; background: var(--player-color); color: #fff; box-shadow: none; padding: 4px; display: grid; grid-template-columns: repeat(3,1fr); grid-template-rows: repeat(3,1fr); gap: 1px; }
  .current-card i,.piece i { display: block; align-self: center; justify-self: center; width: 72%; aspect-ratio: 1; border-radius: 50%; background: rgba(255,255,255,.96); box-shadow: inset 0 1px 1px rgba(0,0,0,.18), 0 1px 1px rgba(0,0,0,.2); opacity: 0; }
  .current-card i.visible,.piece i.visible { opacity: 1; }
  .card-placeholder { place-items: center; background: #e8e4ed; color: #8d8498; box-shadow: none; }
  .board-wrap { display: flex; align-items: center; justify-content: center; min-height: 0; height: 100%; width: 100%; overflow: hidden; }
  .board { --board-columns: 3; --board-rows: 3; width: min(100%, calc(72dvh * var(--board-columns) / var(--board-rows))); height: auto; max-height: 100%; max-width: 100%; aspect-ratio: var(--board-columns) / var(--board-rows); display: grid; grid-template-columns: repeat(var(--board-columns),minmax(0,1fr)); grid-template-rows: repeat(var(--board-rows),minmax(0,1fr)); gap: clamp(2px,.7vw,5px); padding: 0; background: transparent; transition: width .22s ease, aspect-ratio .22s ease; }
  .cell { min-width: 0; min-height: 0; width: 100%; aspect-ratio: 1; padding: 0; display: grid; place-items: center; appearance: none; border: 0; border-radius: 0; background: rgba(255,255,255,.28); touch-action: manipulation; }
  .cell.legal { background: rgba(27,123,98,.28); box-shadow: inset 0 0 0 3px rgba(27,123,98,.5); }
  .board-wrap { position: relative; }
  .board-wrap::after { content: ''; position: absolute; inset: -5px; pointer-events: none; background: radial-gradient(ellipse at center, transparent 70%, rgba(255,248,223,.52) 100%); opacity: .8; transition: opacity .22s ease; }
  .cell:not(.outside) { transition: background .18s ease, box-shadow .18s ease; }
  .cell:disabled { cursor: default; }
  .piece { width: 100%; height: 100%; aspect-ratio: 1; display: grid; border: 0; border-radius: 0; background: var(--player-color); color: #fff; padding: 8%; grid-template-columns: repeat(3,1fr); grid-template-rows: repeat(3,1fr); gap: 4%; box-shadow: none; animation: tile-place .34s cubic-bezier(.2,1.35,.45,1) both; transform-origin: center; }
  @keyframes tile-place {
    0% { opacity: 0; transform: translateY(-42%) scale(.82) rotate(-7deg); filter: brightness(1.18); }
    58% { opacity: 1; transform: translateY(3%) scale(1.04) rotate(1.5deg); filter: brightness(1.04); }
    100% { opacity: 1; transform: translateY(0) scale(1) rotate(0); filter: brightness(1); }
  }
  .turn-status { min-height: 25px; display: flex; align-items: center; justify-content: center; gap: 10px; text-align: center; font-size: 12px; font-weight: 800; }
  .turn-status strong { font-size: 14px; }
  .pass-button { padding: 6px 10px; border: 0; border-radius: 3px; background: #fff; font-size: 11px; font-weight: 800; }
  .result-overlay { position: fixed; inset: 0; z-index: 20; display: grid; place-items: center; padding: 20px; background: rgba(31,26,46,.72); backdrop-filter: blur(5px); animation: result-fade .2s ease-out; }
  .result-card { width: min(100%,320px); max-height: min(90dvh,720px); overflow-y: auto; padding: 22px; border: 0; border-radius: 6px; background: #fff; box-shadow: none; text-align: center; animation: result-pop .28s cubic-bezier(.2,1.2,.4,1) both; }
  .trophy { font-size: 46px; }
  @keyframes result-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes result-pop { from { opacity: 0; transform: translateY(12px) scale(.94); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .result-overlay, .result-card { animation: none; } }
  .result-card h2 { margin: 4px 0; font-size: 25px; font-weight: 900; }
  .result-card p { margin: 0 0 16px; font-size: 13px; opacity: .7; }
  .secondary-button { margin-top: 12px; padding: 8px; background: transparent; font-size: 12px; font-weight: 800; }
  @media (orientation: landscape) and (max-height: 520px) {
    .arena.landscape-duel { grid-template-columns: minmax(76px,1fr) auto minmax(76px,1fr); grid-template-rows: minmax(0,1fr); gap: 8px; }
    .arena:not(.landscape-duel) { gap: 3px; }
    .arena:not(.landscape-duel) .board { height: min(52dvh,100%); width: auto; }
    .arena:not(.landscape-duel) .player-panel { min-height: 32px; }
    .landscape-duel .opponents { grid-column: 1; grid-row: 1; flex-direction: column; }
    .landscape-duel .board-wrap { grid-column: 2; grid-row: 1; }
    .landscape-duel .locals { grid-column: 3; grid-row: 1; }
    .landscape-duel .player-panel { width: min(100%, 112px); min-height: 0; aspect-ratio: 1; flex-direction: column; justify-content: space-between; }
    .landscape-duel .board { height: min(72dvh,100%); width: auto; }
  }
</style>
