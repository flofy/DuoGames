<script>
  import { onDestroy } from 'svelte';
  import { sfx } from '../lib/sfx.svelte.js';
  import { createHokitoGame, getAllHokitoMoves, getHokitoLegalMoves, getHokitoScore, playHokitoMove, chooseHokitoBotMove } from '../lib/hokito.js';

  let { mode = '1p', onexit = () => {} } = $props();
  let setup = $state('classic');
  let difficulty = $state('medium');
  let game = $state(null);
  let selected = $state(null);
  let thinking = $state(false);
  let botTimer;
  let legal = $derived(game && selected ? getHokitoLegalMoves(game, selected.row, selected.col) : []);
  let whiteScore = $derived(game ? getHokitoScore(game.board, 'white') : 0);
  let blackScore = $derived(game ? getHokitoScore(game.board, 'black') : 0);
  let winnerName = $derived(game?.winner === 'white' ? (mode === '1p' ? 'Vous gagnez !' : 'Joueur 1 gagne !') : 'IA gagne !');

  function start() {
    clearTimeout(botTimer);
    game = createHokitoGame({ setup, vsBot: mode === '1p' });
    selected = null;
    thinking = false;
  }
  function select(row, col) {
    if (!game || game.gameOver || thinking || (mode === '1p' && game.currentPlayer === 'black')) return;
    const piece = game.board[row][col];
    if (selected && legal.some((move) => move.row === row && move.col === col)) {
      const move = legal.find((candidate) => candidate.row === row && candidate.col === col);
      game = playHokitoMove(game, { from: selected, to: { row, col } });
      selected = null;
      sfx('pop');
      if (!game.gameOver) scheduleBot();
      return;
    }
    selected = piece?.owner === game.currentPlayer ? { row, col } : null;
    sfx('tap');
  }
  function scheduleBot() {
    if (mode !== '1p' || game?.gameOver || game?.currentPlayer !== 'black') return;
    thinking = true;
    botTimer = setTimeout(() => {
      const move = chooseHokitoBotMove(game, difficulty);
      thinking = false;
      if (move) {
        game = playHokitoMove(game, move);
        sfx('pop');
      }
    }, 650);
  }
  function reset() { clearTimeout(botTimer); game = null; selected = null; thinking = false; }
  onDestroy(() => clearTimeout(botTimer));
</script>

<section class="hokito">
  <header class="topbar">
    <button class="nav" onclick={onexit} aria-label="Retour au menu">←</button>
    <div><strong>Hokito</strong><small>Stratégie · 2 joueurs</small></div>
    <button class="nav" onclick={reset} aria-label="Nouvelle partie">↻</button>
  </header>

  {#if !game}
    <div class="setup">
      <div class="mark">⚫</div>
      <h1>Hokito</h1>
      <p>Déplacez vos pièces en suivant leur valeur. Empilez les pièces et prenez le contrôle du plateau.</p>
      <label>Configuration du plateau
        <select bind:value={setup}><option value="classic">Classique</option><option value="mixed">Mixte</option></select>
      </label>
      {#if mode === '1p'}
        <label>Difficulté de l’IA
          <select bind:value={difficulty}><option value="easy">Facile</option><option value="medium">Moyenne</option><option value="hard">Difficile</option></select>
        </label>
      {/if}
      <button class="primary" onclick={start}>Commencer</button>
      <p class="rules">Une pièce avance du nombre de cases occupées indiqué par sa valeur. Sur une case vide, continuez dans la même direction. La direction peut changer sur une pièce.</p>
    </div>
  {:else}
    <div class="scores">
      <div class:active={game.currentPlayer === 'white'}><span>⚪ {mode === '1p' ? 'Vous' : 'Joueur 1'}</span><strong>{whiteScore}</strong></div>
      <div class:active={game.currentPlayer === 'black'}><span>⚫ {mode === '1p' ? 'IA' : 'Joueur 2'}</span><strong>{blackScore}</strong></div>
    </div>
    <p class="status">{#if game.gameOver}{winnerName}{:else if thinking}L’IA réfléchit…{:else}{game.currentPlayer === 'white' ? (mode === '1p' ? 'À vous de jouer' : 'Au tour du joueur 1') : (mode === '1p' ? 'Tour de l’IA' : 'Au tour du joueur 2')}{/if}</p>
    <div class="board" aria-label="Plateau Hokito">
      {#each game.board as line, row}
        {#each line as piece, col}
          <button class="cell" class:selected={selected?.row === row && selected?.col === col}
            class:destination={legal.some((move) => move.row === row && move.col === col)}
            disabled={game.gameOver || thinking || (mode === '1p' && game.currentPlayer === 'black')}
            onclick={() => select(row, col)} aria-label={piece ? `${piece.owner === 'white' ? 'Blanc' : 'Noir'} valeur ${piece.value}, pile de ${piece.stackSize}` : 'Case vide'}>
            {#if piece}
              <span class="piece" class:white={piece.owner === 'white'} class:black={piece.owner === 'black'}>
                <b>{piece.value}</b>{#if piece.stackSize > 1}<small>{piece.stackSize}</small>{/if}
              </span>
            {/if}
          </button>
        {/each}
      {/each}
    </div>
    <div class="legend"><span>⚪ Vos pièces</span><span>⚫ Pièces adverses</span><span>Valeur · taille de pile</span></div>
    {#if selected}<p class="hint">{legal.length ? 'Choisissez une destination mise en évidence.' : 'Aucun déplacement légal pour cette pièce.'}</p>{/if}
    {#if game.gameOver}<div class="result"><strong>{winnerName}</strong><p>{whiteScore} – {blackScore}</p><button class="primary" onclick={start}>Rejouer</button><button class="secondary" onclick={reset}>Configuration</button></div>{:else}<button class="secondary" onclick={reset}>Quitter la partie</button>{/if}
  {/if}
</section>

<style>
  .hokito{--ink:#211d2d;width:100%;height:100dvh;min-height:0;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:10px;padding:max(8px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:radial-gradient(circle at 50% 35%,#fff9e8,#eadfc8);color:var(--ink);font-family:inherit}
  .topbar{width:min(100%,520px);height:42px;flex:none;display:flex;align-items:center;justify-content:space-between}
  .topbar>div{display:grid;text-align:center;line-height:1.1}.topbar strong{font-size:23px;font-weight:900}.topbar small{font-size:10px;font-weight:700;opacity:.65}
  .nav{width:38px;height:38px;border:0;background:transparent;font-size:27px;font-weight:800;color:var(--ink)}
  .setup{width:min(100%,420px);margin:auto;display:grid;gap:12px;padding:20px;background:#fff;border-radius:8px;text-align:center}
  .mark{font-size:48px}h1{margin:0;font-size:34px;font-weight:900}.setup p{margin:0;font-size:13px;line-height:1.4;font-weight:600;color:#655d70}
  label{display:grid;gap:5px;text-align:left;font-size:12px;font-weight:800}
  select{width:100%;padding:10px;border:1px solid #d5ccbd;border-radius:5px;background:#fff;color:var(--ink);font:inherit}
  button.primary{padding:12px;border:0;border-radius:5px;background:#f0b52d;color:var(--ink);font-weight:900;font-size:15px}
  .rules{font-size:11px!important;opacity:.75}
  .scores{width:min(100%,420px);display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .scores>div{display:flex;align-items:center;justify-content:space-between;padding:8px 12px;background:#ffffffb8;border-radius:5px;opacity:.65}
  .scores>div.active{opacity:1;box-shadow:inset 0 -3px #d69d1e;background:#fff}
  .scores span{font-size:12px;font-weight:800}.scores strong{font-size:22px}
  .status{min-height:18px;margin:0;font-size:13px;font-weight:900;text-align:center}
  .board{width:min(100%,min(72dvh,520px));aspect-ratio:1;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;padding:5px;background:#6c604f;border-radius:5px;box-shadow:0 5px 0 #443b32;touch-action:manipulation}
  .cell{min-width:0;min-height:0;display:grid;place-items:center;padding:0;border:0;border-radius:3px;background:#d9c9aa;box-shadow:inset 0 1px 2px #fff8;transition:background .12s}
  .cell:nth-child(odd){background:#e8dcc5}.cell:disabled{opacity:1}
  .cell.selected{background:#f8d76c;box-shadow:inset 0 0 0 3px #b98212}
  .cell.destination{background:#b8dfbb;box-shadow:inset 0 0 0 3px #4c9a60}
  .piece{position:relative;width:82%;height:82%;display:grid;place-items:center;border-radius:50%;border:2px solid #2b2634;box-shadow:0 2px 2px #0005;font-weight:900}
  .piece.white{background:radial-gradient(circle at 35% 28%,#fff,#d7d4ce 75%);color:#24202c}
  .piece.black{background:radial-gradient(circle at 35% 28%,#655f70,#211e29 75%);color:#fff}
  .piece b{font-size:clamp(13px,4vw,23px)}.piece small{position:absolute;right:-3px;bottom:-3px;min-width:16px;height:16px;display:grid;place-items:center;border-radius:50%;background:#f0b52d;color:#211d2d;font-size:10px;border:1px solid #211d2d}
  .legend{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;font-size:10px;font-weight:800;opacity:.7}
  .hint{margin:0;font-size:11px;font-weight:700}
  .secondary{padding:7px 12px;border:0;background:transparent;color:#625b6e;font-size:12px;font-weight:800}
  .result{width:min(100%,360px);display:grid;gap:7px;padding:12px;background:#fff;border-radius:6px;text-align:center}
  .result strong{font-size:19px}.result p{margin:0;font-size:13px;font-weight:800}
  @media(orientation:landscape) and (max-height:560px){.hokito{gap:5px}.topbar{height:30px}.board{width:min(58dvh,calc(100vw - 30px),480px)}.scores{width:min(100%,480px)}.legend{font-size:9px}}
</style>
