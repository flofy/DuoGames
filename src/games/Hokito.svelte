<script>
  import { onMount, onDestroy } from 'svelte';
  import { sfx } from '../lib/sfx.svelte.js';
  import Burger from '../lib/Burger.svelte';
  import { createHokitoGame, getHokitoLegalMoves, getHokitoScore, playHokitoMove, chooseHokitoBotMove } from '../lib/hokito.js';
  let { mode = '1p', onexit = () => {} } = $props();
  let difficulty = $state('medium'), game = $state(null), selected = $state(null), thinking = $state(false), helpOpen = $state(false);
  let botTimer;
  let legal = $derived(game && selected ? getHokitoLegalMoves(game, selected.row, selected.col) : []);
  let blackScore = $derived(game ? getHokitoScore(game.board, 'black') : 0);
  let whiteScore = $derived(game ? getHokitoScore(game.board, 'white') : 0);
  let winnerName = $derived(game?.winner === null ? 'Égalité' : game?.winner === 'black' ? (mode === '1p' ? 'Vous remportez la partie' : 'Les Noirs remportent la partie') : (mode === '1p' ? 'L’IA remporte la partie' : 'Les Blancs remportent la partie'));
  const roman = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ'];
  function start() { clearTimeout(botTimer); game = createHokitoGame({ vsBot: mode === '1p' }); selected = null; thinking = false; sfx('tap'); }
  function select(row, col) {
    if (!game || game.gameOver || thinking || (mode === '1p' && game.currentPlayer === 'white')) return;
    const piece = game.board[row][col];
    if (selected && legal.some((move) => move.row === row && move.col === col)) {
      game = playHokitoMove(game, { from: selected, to: { row, col } }); selected = null; sfx('pop');
      if (!game.gameOver) scheduleBot(); return;
    }
    selected = piece?.owner === game.currentPlayer ? { row, col } : null; sfx('tap');
  }
  function scheduleBot() {
    if (mode !== '1p' || game?.gameOver || game?.currentPlayer !== 'white') return;
    thinking = true;
    botTimer = setTimeout(() => { const move = chooseHokitoBotMove(game, difficulty); thinking = false; if (move) { game = playHokitoMove(game, move); sfx('pop'); } }, 650);
  }
  function reset() { clearTimeout(botTimer); game = null; selected = null; thinking = false; }
  onMount(() => {
    document.body.classList.add('hokito-active');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const previousThemeColor = themeColor?.content;
    if (themeColor) themeColor.content = '#202726';
    return () => {
      document.body.classList.remove('hokito-active');
      if (themeColor && previousThemeColor) themeColor.content = previousThemeColor;
    };
  });
  onDestroy(() => clearTimeout(botTimer));
</script>
<section class="hokito">
  <Burger ingame side="right" onmenu={onexit} onrestart={reset} onhelp={() => (helpOpen = true)} />
  <header class="topbar">
    <div class="brand"><span class="brand-mark">北</span><strong>HOKITO</strong><small>静 · STRATÉGIE</small></div>
    <button class="nav" onclick={reset} aria-label="Nouvelle partie">↻</button>
  </header>
  {#if !game}
    <div class="intro"><div class="seal">北</div><p class="eyebrow">JEU DE STRATÉGIE · 2 JOUEURS</p><h1>Le pouvoir<br/>est au sommet.</h1><p class="intro-copy">Empilez les pièces, prenez le contrôle des tours et marquez plus de points que votre adversaire.</p>
      {#if mode === '1p'}<label class="difficulty">ADVERSAIRE<select bind:value={difficulty}><option value="easy">Initiation</option><option value="medium">Équilibré</option><option value="hard">Expert</option></select></label>{:else}<p class="local-note">Duel local · deux joueurs</p>{/if}
      <button class="start" onclick={start}>Commencer la partie <span>↗</span></button><p class="intro-foot">36 pièces · 6 × 6 · 1 à 3 sauts</p>
    </div>
  {:else}
    <div class="match">
      <div class="opponent player white" class:active={game.currentPlayer === 'white'}><span class="player-disc"></span><div><small>BLANC {mode === '1p' ? '· IA' : '· JOUEUR 2'}</small><strong>{whiteScore}</strong></div>{#if game.currentPlayer === 'white' && !game.gameOver}<i>{thinking ? 'RÉFLEXION…' : 'À JOUER'}</i>{/if}</div>
      <p class="turnline">{#if game.gameOver}PARTIE TERMINÉE{:else if thinking}L’adversaire réfléchit…{:else}{game.currentPlayer === 'black' ? 'À NOIR DE JOUER' : 'À BLANC DE JOUER'}{/if}</p>
      <div class="board-wrap"><div class="board" aria-label="Plateau Hokito">
        {#each [...game.board].reverse() as line, visualRow}{#each [...line].reverse() as piece, visualCol}
          {@const row = 5 - visualRow}
          {@const col = 5 - visualCol}
          <button class="cell" class:empty={!piece} class:home-black={row < 3 && !piece} class:home-white={row >= 3 && !piece} class:selected={selected?.row === row && selected?.col === col} class:destination={legal.some((move) => move.row === row && move.col === col)} disabled={game.gameOver || thinking || (mode === '1p' && game.currentPlayer === 'white')} onclick={() => select(row, col)} aria-label={piece ? (piece.owner === 'black' ? 'Noir' : 'Blanc') + ', valeur ' + piece.value + ', pile de ' + piece.stackSize : 'Case vide'}>
            {#if piece}<span class="token" class:black={piece.owner === 'black'} class:white={piece.owner === 'white'} class:stacked={piece.stackSize > 1}>{#if piece.stackSize > 1}<span class="stack-count">×{piece.stackSize}</span>{/if}<b>{roman[piece.value]}</b></span>{/if}
          </button>
        {/each}{/each}
      </div></div>
      <div class="board-caption"><span>▲ TERRITOIRE BLANC</span><span>TERRITOIRE NOIR ▼</span></div>
      <div class="player black" class:active={game.currentPlayer === 'black'}><span class="player-disc"></span><div><small>NOIR {mode === '1p' ? '· VOUS' : '· JOUEUR 1'}</small><strong>{blackScore}</strong></div>{#if game.currentPlayer === 'black' && !game.gameOver}<i>À VOUS</i>{/if}</div>
      <p class="move-hint">{#if selected}{legal.length ? 'Choisissez une case de destination.' : 'Aucun déplacement possible pour cette pièce.'}{:else}Sélectionnez une pièce pour voir ses déplacements.{/if}</p>
      <div class="rules-strip"><span>Ⅰ Ⅱ Ⅲ</span><span>SAUTS SUR LES PIÈCES OCCUPÉES</span><span>PILE SUR PILE</span></div>
      {#if game.gameOver}
        <div class="result-backdrop">
          <section class="result" role="dialog" aria-modal="true" aria-labelledby="result-title">
            <p class="eyebrow">HOKITO · FIN DE PARTIE</p>
            <h2 id="result-title">{winnerName}</h2>
            <p class="result-subtitle">DÉCOMPTE FINAL</p>
            <div class="final-scores">
              <div class="final-score black-score"><span class="score-disc"></span><small>NOIR</small><strong>{blackScore}</strong></div>
              <span class="score-separator">—</span>
              <div class="final-score white-score"><span class="score-disc"></span><small>BLANC</small><strong>{whiteScore}</strong></div>
            </div>
            <button class="start" onclick={start}>Rejouer <span>↗</span></button>
            <button class="quiet" onclick={reset}>Retour au menu</button>
          </section>
        </div>
      {:else}<button class="quiet" onclick={reset}>Quitter la partie</button>{/if}
    </div>
  {/if}
  {#if helpOpen}
    <div class="rules-backdrop" role="presentation" onclick={(event) => event.target === event.currentTarget && (helpOpen = false)}>
      <section class="rules-dialog" role="dialog" aria-modal="true" aria-labelledby="hokito-rules-title">
        <div class="rules-top"><p class="eyebrow">北 · GUIDE DE JEU</p><button class="rules-close" onclick={() => (helpOpen = false)} aria-label="Fermer les règles">✕</button></div>
        <h2 id="hokito-rules-title">Les règles de Hokito</h2>
        <p class="rules-lead">Construis les piles les plus fortes et prends le contrôle du plateau.</p>
        <article class="rule"><span class="rule-number">01</span><div><h3>Le plateau</h3><p>Chaque joueur commence avec 18 pièces réparties sur ses trois rangées. Chaque pièce porte une valeur de Ⅰ à Ⅲ : c’est le nombre de sauts qu’elle doit effectuer pendant son déplacement.</p></div></article>
        <article class="rule"><span class="rule-number">02</span><div><h3>Sauter pour avancer</h3><p>Choisis une de tes pièces, puis saute exactement 1, 2 ou 3 pièces selon sa valeur. Chaque saut rejoint la première case occupée en ligne droite, horizontalement ou verticalement. Les cases vides sont survolées sans compter. Entre deux sauts, tu peux continuer tout droit ou tourner à 90° depuis une case occupée ; jamais faire demi-tour.</p></div></article>
        <article class="rule"><span class="rule-number">03</span><div><h3>Former une pile</h3><p>Le dernier saut doit atterrir sur une pile compatible : une pièce seule rejoint une pièce seule, une pile rejoint une autre pile. Les pièces intermédiaires peuvent appartenir à n’importe quel joueur. Aucune case déjà traversée, même vide, ne peut être empruntée une seconde fois pendant le même déplacement.</p></div></article>
        <article class="rule"><span class="rule-number">04</span><div><h3>Prendre le contrôle</h3><p>La pile d’arrivée fusionne avec ta pièce ou ta pile : tu prends le contrôle de toute la pile. Elle compte désormais pour ton camp.</p></div></article>
        <article class="rule"><span class="rule-number">05</span><div><h3>Marquer des points</h3><p>Ton score est la somme de la valeur affichée au sommet de chaque pile que tu contrôles, multipliée par le nombre de pièces dans cette pile. Exemple : une pile de 3 pièces surmontée d’un Ⅱ vaut 6 points.</p></div></article>
        <article class="rule"><span class="rule-number">06</span><div><h3>Fin de partie</h3><p>La partie s’arrête lorsqu’un joueur ne dispose plus d’aucun déplacement légal. Le joueur qui totalise le plus de points remporte la partie ; une égalité reste possible.</p></div></article>
        <p class="rules-tip">Astuce : une pièce de valeur Ⅲ peut parcourir davantage le plateau, mais elle doit toujours terminer son trajet sur une pile compatible.</p>
        <button class="rules-done" onclick={() => (helpOpen = false)}>C’est compris</button>
      </section>
    </div>
  {/if}
</section>
<style>
  :global(body.hokito-active){background:#171d1c!important;background-image:none!important;padding:0!important;color:#e9e2d2}
  :global(body.hokito-active #app){background:#171d1c;min-height:100dvh}
  :global(body.hokito-active .burger){background:transparent;border:0;border-radius:0;box-shadow:none}
  :global(body.hokito-active .burger i){background:#e9e2d2}
  :global(body.hokito-active .panel){background:#101614dc}
  :global(body.hokito-active .panel .inner){background:#202726;color:#e9e2d2}
  :global(body.hokito-active .panel button){background:#343c37;color:#f0e9d9;border:1px solid #625e51;border-radius:0;box-shadow:none}
  :global(body.hokito-active .panel .install),
  :global(body.hokito-active .panel .go){background:#b8755d!important;color:#fff4e5}

  .hokito{--paper:#e9e2d2;--ink:#202326;--red:#a64d3e;width:100%;height:100dvh;min-height:0;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:12px;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:radial-gradient(ellipse at 50% 0%,#343a39,#202726 56%,#171d1c);color:var(--paper);font-family:inherit}
  .topbar{width:min(100%,560px);height:48px;flex:none;display:flex;align-items:center;justify-content:space-between}.top-actions{display:flex;align-items:center;gap:4px}.nav{width:38px;height:38px;border:0;background:transparent;color:var(--paper);font-size:25px;opacity:.8}.help-button{font:500 19px Georgia,serif;border:1px solid #786d5d;color:#d0a47b}
  .brand{display:grid;grid-template-columns:auto auto;column-gap:8px;align-items:center;line-height:1}.brand-mark{grid-row:span 2;color:#d0a47b;font-size:28px}.brand strong{font:700 16px Georgia,serif;letter-spacing:.24em}.brand small{font-size:8px;letter-spacing:.22em;color:#a8a99d}
  .intro{width:min(100%,420px);margin:auto;display:flex;flex-direction:column;align-items:center;text-align:center;padding:26px 22px 34px}.seal{width:78px;height:78px;display:grid;place-items:center;border:1px solid #b77c65;color:#c58c72;font:46px Georgia,serif;transform:rotate(-5deg);margin-bottom:26px}
  .eyebrow{font-size:9px;letter-spacing:.24em;color:#c18c72;font-weight:800;margin:0 0 12px}h1{font:400 clamp(36px,10vw,52px)/1.04 Georgia,serif;letter-spacing:-.04em;margin:0;color:#f0e9d9}
  .intro-copy{max-width:290px;color:#b9b8aa;font-size:13px;line-height:1.65;margin:18px 0 28px}.difficulty{width:min(100%,280px);display:grid;gap:8px;text-align:left;font-size:9px;letter-spacing:.18em;color:#c7c3b6;font-weight:800}
  select{width:100%;padding:12px 0;border:0;border-bottom:1px solid #6c716a;border-radius:0;background:transparent;color:#f0e9d9;font:inherit;font-size:13px}select option{background:#242b29;color:#f0e9d9}.local-note{font-size:12px;color:#b9b8aa;margin:12px 0 20px}
  .start{width:min(100%,280px);margin-top:24px;padding:15px 18px;border:0;background:#b8755d;color:#fff4e5;text-align:left;font-weight:800;font-size:12px;letter-spacing:.04em;display:flex;justify-content:space-between;align-items:center}.start span{font-size:18px}.intro-foot{font-size:9px;color:#8f968d;letter-spacing:.17em;margin:20px 0 0}
  .match{width:min(100%,560px);display:flex;flex-direction:column;align-items:center;gap:8px;margin:auto 0}.player{width:min(100%,440px)}.opponent{margin-bottom:0}
  .player{min-height:52px;display:flex;align-items:center;gap:9px;padding:7px 10px;border-bottom:1px solid #4b514c;opacity:.55}.player.active{opacity:1;border-color:#c18c72}.player-disc{width:17px;height:17px;flex:none;border-radius:50%;border:1px solid #c8c0af}
  .player.black .player-disc{background:#161b1b;box-shadow:inset 0 0 0 3px #353c39}.player.white .player-disc{background:#e8e1d1;box-shadow:inset 0 0 0 3px #c5bba8}.player div{display:grid;gap:2px}.player small{font-size:8px;letter-spacing:.12em;color:#c2c0b4}.player strong{font:500 21px Georgia,serif;color:#f0e9d9}.player i{margin-left:auto;font:normal 7px sans-serif;letter-spacing:.1em;color:#d6a18a}
  .turnline{margin:2px 0 0;min-height:13px;font-size:9px;letter-spacing:.2em;color:#d3a18a;font-weight:800}.board-wrap{width:min(100%,min(59dvh,520px));aspect-ratio:1;padding:7px;background:#a28b70;box-shadow:0 10px 24px #0005,inset 0 0 0 1px #d5c2a5}
  .board{width:100%;height:100%;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(6,minmax(0,1fr));gap:2px;background:#88745d}.cell{min-width:0;min-height:0;display:grid;place-items:center;padding:2px;border:0;border-radius:0;background:#d8cbb2;position:relative;touch-action:manipulation}.cell:nth-child(odd){background:#e4d8c1}.cell:nth-child(n+19){border-top:1px solid #a64d3e}.cell:disabled{opacity:1}.cell.empty.home-black{background:#c9b99d}.cell.empty.home-white{background:#e8deca}
  .cell.selected{background:#d6a36e!important;box-shadow:inset 0 0 0 2px #8e3f31;z-index:1}.cell.destination{background:#a9b39a!important;box-shadow:inset 0 0 0 2px #50684e;z-index:1}
  .token{width:82%;height:82%;max-width:64px;max-height:64px;border-radius:50%;display:grid;place-items:center;position:relative;font-family:Georgia,'Times New Roman',serif;box-shadow:0 2px 3px #0005;border:1px solid #171b1b}.token.black{background:radial-gradient(circle at 34% 27%,#505a55,#202725 68%);color:#f0e8d8;border-color:#111817}.token.white{background:radial-gradient(circle at 34% 27%,#fffdf3,#cfc5b2 72%);color:#303532;border-color:#9c927f}.token b{font-size:clamp(16px,4.6vw,27px);font-weight:500;line-height:1}.token.stacked{box-shadow:0 2px 3px #0006,0 3px 0 #8e7c63,0 5px 0 #514b40}.stack-count{position:absolute;right:-5px;bottom:-5px;min-width:18px;height:17px;padding:0 3px;display:grid;place-items:center;background:#a64d3e;color:#fff3e6;font:700 8px sans-serif;border:1px solid #e8d8c0}
  .board-caption{width:min(100%,520px);display:flex;justify-content:space-between;font-size:8px;letter-spacing:.16em;color:#aaa99d}.move-hint{margin:2px 0 0;font-size:10px;color:#c4c0b3;text-align:center;min-height:14px}.rules-strip{width:100%;display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin:2px 0;color:#8f968d;font-size:7px;letter-spacing:.12em}.rules-strip span:first-child{font:10px Georgia,serif;color:#d5a48c;letter-spacing:.18em}
  .quiet{border:0;background:transparent;color:#a6a99f;font-size:10px;padding:8px 12px}
  .result-backdrop{position:fixed;inset:0;z-index:20;display:grid;place-items:center;padding:20px;background:#101614c9;backdrop-filter:blur(5px);animation:result-fade .22s ease-out}
  .result{width:min(100%,380px);display:grid;justify-items:center;gap:10px;padding:28px 24px 22px;background:linear-gradient(155deg,#343c37,#242b28 72%);border:1px solid #806552;box-shadow:0 24px 80px #0009;text-align:center;animation:result-rise .28s cubic-bezier(.2,.8,.2,1) both}
  .result .eyebrow{margin:0;color:#d0a084}.result h2{font:400 clamp(23px,6vw,30px)/1.15 Georgia,serif;margin:0;color:#f0e9d9}.result-subtitle{font-size:8px;letter-spacing:.24em;color:#a8aa9e;margin:8px 0 0}
  .final-scores{width:100%;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:14px;padding:18px 8px;margin:2px 0 4px;border-top:1px solid #555c54;border-bottom:1px solid #555c54}.final-score{display:grid;justify-items:center;gap:5px}.final-score .score-disc{width:18px;height:18px;border-radius:50%;border:1px solid #c8c0af}.black-score .score-disc{background:#161b1b;box-shadow:inset 0 0 0 3px #353c39}.white-score .score-disc{background:#e8e1d1;box-shadow:inset 0 0 0 3px #c5bba8}.final-score small{font-size:8px;letter-spacing:.2em;color:#b9b9ac}.final-score strong{font:500 clamp(36px,10vw,48px)/1 Georgia,serif;color:#f4ecdc}.score-separator{font:22px Georgia,serif;color:#c18c72}.result .start{margin:6px 0 0}.result .quiet{margin-top:0}
  .rules-backdrop{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:16px;background:#101614d9;backdrop-filter:blur(7px);animation:result-fade .18s ease-out}
  .rules-dialog{width:min(100%,540px);max-height:min(88dvh,780px);overflow:auto;padding:24px;background:linear-gradient(155deg,#343c37,#202725 78%);border:1px solid #806552;box-shadow:0 24px 80px #0009;color:#e9e2d2}
  .rules-top{display:flex;align-items:center;justify-content:space-between}.rules-top .eyebrow{margin:0}.rules-close{width:34px;height:34px;background:transparent;color:#d8c8b3;font-size:20px}.rules-dialog h2{margin:8px 0 6px;font:400 clamp(27px,7vw,34px)/1.1 Georgia,serif;color:#f0e9d9}.rules-lead{margin:0 0 18px;color:#b9b8aa;font-size:13px;line-height:1.55}
  .rule{display:grid;grid-template-columns:34px 1fr;gap:12px;padding:13px 0;border-top:1px solid #51594f}.rule-number{font:16px Georgia,serif;color:#d0a084}.rule h3{margin:0 0 4px;color:#e8c6a9;font:600 14px Georgia,serif}.rule p{margin:0;color:#d0d0c3;font-size:12px;line-height:1.55}.rules-tip{margin:14px 0 0;padding:12px;background:#ffffff0b;border-left:2px solid #b8755d;color:#c8c5b8;font-size:11px;line-height:1.5}
  .rules-done{width:100%;margin-top:18px;padding:13px 16px;background:#b8755d;color:#fff4e5;text-align:center;font-size:12px;font-weight:800;letter-spacing:.04em}
  @keyframes result-fade{from{opacity:0}to{opacity:1}}@keyframes result-rise{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
  @media(prefers-reduced-motion:reduce){.result-backdrop,.result,.rules-backdrop{animation:none}}
  @media(orientation:landscape) and (max-height:620px){.hokito{gap:4px;padding-top:4px}.topbar{height:30px}.match{gap:4px}.players{width:min(100%,420px)}.player{min-height:36px;padding:3px 8px}.player strong{font-size:16px}.board-wrap{width:min(52dvh,calc(100vw - 32px),440px)}.turnline{font-size:8px}.rules-strip{display:none}.move-hint{min-height:10px}}
  @media(prefers-reduced-motion:no-preference){.cell.destination{animation:destination-pulse 1.4s ease-in-out infinite alternate}@keyframes destination-pulse{from{box-shadow:inset 0 0 0 2px #50684e}to{box-shadow:inset 0 0 0 3px #6b855f}}}
</style>