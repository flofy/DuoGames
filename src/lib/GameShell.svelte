<script>
  import { stats } from './store.svelte.js';
  import { sfx } from './sfx.svelte.js';
  import Burger from './Burger.svelte';

  let { game, mode, onexit } = $props();

  let s1 = $state(0);
  let s2 = $state(0);
  let round = $state(0);
  let winner = $state(0);
  let helpOpen = $state(false);

  function point(p) {
    if (winner) return;
    if (p === 1) s1++; else s2++;
    if (s1 >= game.target || s2 >= game.target) {
      winner = s1 > s2 ? 1 : 2;
      stats.add(winner);
      sfx('win');
    } else sfx('point');
  }

  function again() {
    s1 = 0; s2 = 0; winner = 0; round++;
  }

  const name = (p) => (p === 2 && mode === '1p' ? 'IA' : `J${p}`);
</script>

<div class="shell" style="--c:{game.color}">
  {#if game.standalone}
    <div class="standalone">
      <game.component {mode} {onexit} />
    </div>
  {:else}
    <div class="stage" class:dom={game.dom}>
      {#key round}
        <game.component {mode} onpoint={point} />
      {/key}

      <div class="hud">
        <Burger ingame side="right" onmenu={onexit} onrestart={again} onhelp={game.id === 'kolpa' ? () => (helpOpen = true) : undefined} />
        <div class="score">
          <span class="pill p1">{s1}</span>
          <span class="pill p2">{s2}</span>
        </div>
      </div>

      {#key round}
        <div class="intro outlined">{game.name}</div>
      {/key}

      {#if helpOpen && game.id === 'kolpa'}
        <div class="rules-overlay" role="presentation" onclick={(event) => event.target === event.currentTarget && (helpOpen = false)}>
          <section class="rules-card" role="dialog" aria-modal="true" aria-labelledby="kolpa-rules-title">
            <div class="rules-heading"><span>📖</span><button class="rules-close" onclick={() => (helpOpen = false)} aria-label="Fermer l’aide">✕</button></div>
            <p class="rules-eyebrow">GUIDE DE JEU</p>
            <h2 id="kolpa-rules-title">Comment jouer à Kolpa ?</h2>
            <p class="rules-intro">Débarrasse-toi de tes cartes en les jouant au bon moment, ou construis tes piles pour marquer des points.</p>
            <div class="rules-list">
              <article><b>1. À ton tour</b><p>Joue une carte de ta main ou le sommet d’une de tes piles personnelles.</p></article>
              <article><b>2. Faire un « Kol ! »</b><p>La carte jouée doit avoir la même couleur ou la même valeur que la carte visible sur la défausse. Elle rejoint alors la défausse.</p></article>
              <article><b>3. Faire un « Kolpa ! »</b><p>Si tu n’as aucune carte assortie, pose une carte non-joker dans ta pile de sa couleur, puis pioche une carte.</p></article>
              <article><b>4. Le joker</b><p>Le joker peut être joué à tout moment. Choisis une couleur ou une valeur : le joueur suivant devra s’y conformer.</p></article>
              <article><b>5. Fin de manche et score</b><p>La manche s’arrête dès qu’un joueur n’a plus de carte en main. Les cartes de tes piles rapportent leur valeur ; celles encore en main la retirent. Un joker vaut 10 points.</p></article>
              <article><b>6. Fin de partie</b><p>Les scores des manches s’additionnent. La partie se termine dès qu’un joueur atteint 50 points.</p></article>
            </div>
            <button class="rules-done" onclick={() => (helpOpen = false)}>J’ai compris</button>
          </section>
        </div>
      {/if}

      {#if winner}
        <div class="overlay" role="presentation">
          <section class="card" role="dialog" aria-modal="true" aria-labelledby="match-result-title">
            <div class="trophy">🏆</div>
            <h2 id="match-result-title" class="outlined" style="color: var(--p{winner})">{name(winner)} gagne !</h2>
            <p>{s1} – {s2}{game.target > 1 ? ` · premier à ${game.target}` : ''}</p>
            <div class="actions">
              <button class="primary" onclick={again}>Rejouer</button>
              <button onclick={onexit}>Menu</button>
            </div>
          </section>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .shell { height: 100%; min-height: 0; }
  .standalone {
    height: 100%; min-height: 0; width: 100%;
    display: flex; align-items: center; justify-content: center;
    overflow: hidden; box-sizing: border-box; padding: 8px;
  }
  .standalone :global(.love) {
    flex: 0 1 760px; min-height: 0; width: min(100%, 760px);
    max-height: 100%; margin: 0 auto;
  }
  .stage {
    height: 100%; min-height: 100dvh; position: relative; container-type: size;
    display: flex; align-items: center; justify-content: center;
    box-sizing: border-box;
    /* Keep the shared controls in a dedicated top rail and center the game below it. */
    padding: max(48px, calc(env(safe-area-inset-top) + 40px)) 8px max(8px, env(safe-area-inset-bottom));
  }
  .hud {
    position: absolute; top: max(8px, env(safe-area-inset-top)); left: 8px; right: 8px; z-index: 10;
    display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none;
  }
  .hud > :global(*) { pointer-events: auto; }
  .score { display: flex; gap: 6px; margin-right: 70px; }
  .pill {
    min-width: 36px; text-align: center; font-size: 20px; font-weight: 700; padding: 1px 10px;
    border-radius: 12px; background: #fff; border: 3px solid var(--ink); box-shadow: 0 3px 0 var(--ink);
  }
  .pill.p1 { color: #0a8fd1; }
  .pill.p2 { color: #e0185f; }
  .intro {
    position: absolute; top: 22%; left: 50%; z-index: 8; pointer-events: none; white-space: nowrap;
    font-size: 40px; font-weight: 700; color: #fff; -webkit-text-stroke-width: 9px; text-shadow: 0 5px 0 var(--ink);
    animation: intro 1.8s ease-out both;
  }
  @keyframes intro {
    0% { transform: translateX(-50%) scale(.3) rotate(-8deg); opacity: 0; }
    18% { transform: translateX(-50%) scale(1.12) rotate(-3deg); opacity: 1; }
    30% { transform: translateX(-50%) scale(1) rotate(-3deg); }
    75% { transform: translateX(-50%) scale(1) rotate(-3deg); opacity: 1; }
    100% { transform: translateX(-50%) translateY(-24px) scale(1) rotate(-3deg); opacity: 0; }
  }
  .rules-overlay { position: fixed; inset: 0; z-index: 2100; display: flex; align-items: center; justify-content: center; padding: 18px; background: rgba(31,26,46,.72); backdrop-filter: blur(5px); }
  .rules-card { width: min(100%, 520px); max-height: 88dvh; overflow-y: auto; padding: 22px; background: #fff7dd; border: 3px solid var(--ink); border-radius: 20px; box-shadow: 0 9px 0 var(--ink); animation: pop .25s ease-out; }
  .rules-heading { display: flex; justify-content: space-between; align-items: center; font-size: 30px; }
  .rules-close { width: 36px; height: 36px; background: #fff; border-radius: 50%; font-size: 18px; }
  .rules-eyebrow { margin: 8px 0 2px; color: #d64b83; font-size: 10px; font-weight: 900; letter-spacing: 1.4px; }
  .rules-card h2 { margin: 0 0 8px; color: var(--ink); font-size: 26px; -webkit-text-stroke: 0; text-shadow: none; }
  .rules-intro { margin: 0 0 14px; font-size: 13px; }
  .rules-list { display: grid; gap: 8px; }
  .rules-list article { padding: 10px 12px; background: #fff; border-radius: 10px; }
  .rules-list b { color: #d64b83; font-size: 13px; }
  .rules-list p { margin: 3px 0 0; font-size: 12px; line-height: 1.4; }
  .rules-done { width: 100%; margin-top: 14px; padding: 11px; background: #f0b52d; border-radius: 10px; font-weight: 900; }
  .overlay {
    position: absolute; inset: 0; background: rgba(31, 26, 46, 0.65);
    display: flex; align-items: center; justify-content: center; z-index: 20;
  }
  .card {
    background: #fff; border: 4px solid var(--ink); border-radius: 26px; padding: 22px 34px;
    text-align: center; box-shadow: 0 9px 0 var(--ink); transform: rotate(-1.5deg); animation: pop .3s ease-out;
  }
  .trophy { font-size: 56px; }
  h2 { margin: 6px 0 2px; font-size: 32px; -webkit-text-stroke-width: 7px; }
  p { margin: 0 0 16px; color: var(--muted); font-weight: 600; }
  .actions { display: flex; gap: 10px; justify-content: center; }
  .actions button {
    padding: 10px 20px; border-radius: 14px; background: #fff; border: 3px solid var(--ink);
    box-shadow: 0 4px 0 var(--ink); font-weight: 700; font-size: 17px;
  }
  .actions button:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--ink); }
  .actions .primary { background: #ffd84d; }
  @keyframes pop { from { transform: scale(.7) rotate(-6deg); opacity: 0; } to { transform: rotate(-1.5deg); opacity: 1; } }
</style>
