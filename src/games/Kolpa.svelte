<script>
  import { onMount, onDestroy } from 'svelte';
  import { sfx } from '../lib/sfx.svelte.js';
  import { COLORS, COLOR_NAMES, cardPoints, createGame, legalMoves, playMove, scoreRound, chooseBotMove } from '../lib/kolpa.js';

  let { mode = '1p', onpoint = () => {} } = $props();
  let botCount = $state(4);
  const humanCount = $derived(mode === '2p' ? 2 : 1);
  const playerCount = $derived(humanCount + botCount);

  $effect(() => {
    const maxBots = 6 - humanCount;
    if (botCount > maxBots) botCount = maxBots;
    if (humanCount === 1 && botCount === 0) botCount = 1;
  });
  let game = $state(null);
  let totals = $state([]);
  let roundResult = $state(null);
  let resultOpen = $state(true);
  let selected = $state(null);
  let jokerMode = $state('color');
  let jokerChoice = $state({ color: 0, value: 1 });
  let message = $state('Configure la table puis lance la partie.');
  let handoff = $state(false);
  let busy = $state(false);
  let botTimer;

  const current = $derived(game?.players[game.current]);
  const moves = $derived(game ? legalMoves(game) : []);
  const top = $derived(game?.discard.at(-1));
  const isForced = $derived(moves.some((move) => move.type.startsWith('discard')));
  const currentIsBot = $derived(current?.type === 'bot');

  function startMatch() {
    clearTimeout(botTimer);
    game = createGame({ playerCount, humanCount });
    totals = Array(playerCount).fill(0);
    roundResult = null;
    resultOpen = true;
    selected = null;
    handoff = false;
    busy = false;
    message = 'La partie commence !';
    scheduleBot();
  }
  function freshRound() {
    const nextRound = game.round + 1;
    game = createGame({ playerCount, humanCount });
    game.round = nextRound;
    roundResult = null;
    resultOpen = true;
    selected = null;
    handoff = false;
    message = 'Nouvelle manche : joue une carte assortie ou construis ta pile.';
    scheduleBot();
  }
  function resetMatch() {
    clearTimeout(botTimer);
    game = null;
    totals = [];
    roundResult = null;
    selected = null;
    handoff = false;
    busy = false;
  }
  function cardLabel(card) { return card.joker ? '★' : card.value; }
  function cardStyle(card) { return card.joker ? '--card:#222;--ink:#fff' : `--card:${COLORS[card.color]};--ink:#fff`; }
  function validMove(move) {
    return moves.some((candidate) => candidate.type === move.type && candidate.index === move.index && candidate.color === move.color);
  }
  function finishRound() {
    const scores = scoreRound(game);
    const nextTotals = totals.map((score, index) => score + scores[index]);
    totals = nextTotals;
    const details = game.players.map((player) => {
      const piles = player.piles.map((pile, color) => ({
        color,
        cards: [...pile],
        points: pile.reduce((sum, card) => sum + cardPoints(card), 0)
      })).filter((pile) => pile.cards.length > 0);
      const hand = [...player.hand];
      return {
        piles,
        hand,
        positive: piles.reduce((sum, pile) => sum + pile.points, 0),
        negative: hand.reduce((sum, card) => sum + cardPoints(card), 0)
      };
    });
    roundResult = { scores, totals: nextTotals, details };
    resultOpen = true;
    if (nextTotals.some((score) => score >= 50)) {
      const winnerIndex = nextTotals.indexOf(Math.max(...nextTotals));
      onpoint(winnerIndex === 0 ? 1 : 2);
    }
  }
  function afterTurn() {
    if (game.finished) return;
    if (game.players[game.current].type === 'bot') scheduleBot();
    else if (humanCount > 1) handoff = true;
  }
  function play(move, announcement = null) {
    if (!game || roundResult || busy || handoff || currentIsBot || !validMove(move)) return;
    game = playMove(game, move, announcement);
    selected = null;
    sfx(move.type === 'personal' ? 'pop' : 'tap');
    if (game.finished) { finishRound(); return; }
    message = move.type === 'personal' ? 'Kolpa ! Tu poses dans ta pile et pioches une carte.'
      : move.type === 'joker' ? 'Joker joué : la contrainte est transmise.' : 'Kol ! Carte assortie.';
    afterTurn();
  }
  function scheduleBot() {
    clearTimeout(botTimer);
    if (!game || roundResult || game.players[game.current].type !== 'bot') return;
    busy = true;
    botTimer = setTimeout(() => {
      if (!game || roundResult || game.players[game.current].type !== 'bot') { busy = false; return; }
      const choice = chooseBotMove(game);
      busy = false;
      if (!choice) return;
      game = playMove(game, choice.move, choice.announcement);
      sfx(choice.move.type === 'personal' ? 'pop' : 'tap');
      if (game.finished) finishRound();
      else {
        message = `${game.players[(game.current + game.players.length - 1) % game.players.length].name} a joué.`;
        afterTurn();
      }
    }, 650);
  }
  function continueTurn() {
    handoff = false;
    selected = null;
    message = `À toi, ${current?.name} !`;
    if (current?.type === 'bot') scheduleBot();
  }
  function choose(move) {
    if (move.type === 'joker') { selected = move; return; }
    play(move);
  }
  function confirmJoker() {
    if (!selected || selected.type !== 'joker') return;
    const announcement = jokerMode === 'color'
      ? { color: Number(jokerChoice.color), value: null }
      : { color: null, value: Number(jokerChoice.value) };
    play(selected, announcement);
  }
  onMount(() => () => clearTimeout(botTimer));
  onDestroy(() => clearTimeout(botTimer));
</script>

<section class="game">
  {#if !game}
    <div class="setup">
      <div class="eyebrow">KOLPA · JUSQU’À 6 JOUEURS</div>
      <h2>Compose ta table</h2>
      <p>Joue contre des bots ou partage l’écran pour jouer chacun son tour.</p>
      <div class="preview"><span>👤 {humanCount} humain{humanCount > 1 ? 's' : ''}</span><span>Configuration principale · {mode === '2p' ? '2 joueurs' : '1 joueur'}</span></div>
      <label>Adversaires IA
        <select bind:value={botCount}>
          {#each Array.from({ length: 7 - humanCount }, (_, index) => index) as count}
            <option value={count} disabled={count === 0 && humanCount === 1}>{count} bot{count > 1 ? 's' : ''}</option>
          {/each}
        </select>
      </label>
      <div class="preview"><strong>{playerCount} participants au total</strong><span>🤖 {botCount} bot{botCount > 1 ? 's' : ''}</span></div>
      <button class="primary" onclick={startMatch}>Lancer la partie</button>
    </div>
  {:else}
    {#if !roundResult}
    <header class="summary">
      <div><small>Manche</small><strong>{game.round}</strong></div>
      <div class="turn">{roundResult ? 'Manche terminée' : (busy ? 'Les bots jouent…' : handoff ? 'Passe le téléphone' : `Au tour de ${current?.name}`)}</div>
      <button class="subtle" onclick={resetMatch}>Configuration</button>
    </header>
    <div class="scoreboard">
      {#each game.players as player, index}
        <div class="score-chip" class:active={index === game.current}>
          <span>{player.type === 'bot' ? '🤖' : '👤'} {player.name}</span>
          <strong>{totals[index] ?? 0}</strong><small>{player.hand.length} cartes</small>
        </div>
      {/each}
    </div>
    <div class="center">
      <div class="discard-label">DÉFAUSSE · « KOL ! »</div>
      {#if top}
        <div class="playing-card discard" style={cardStyle(top)}>
          {#if top.joker}<span>★</span><small>JOKER</small>{:else}<small>{COLOR_NAMES[top.color]}</small><strong>{top.value}</strong>{/if}
        </div>
      {/if}
      {#if game.announced}<p class="announcement">Joker : {game.announced.color !== null ? COLOR_NAMES[game.announced.color] : game.announced.value}</p>{/if}
      <p class="hint">{message}</p>
    </div>
    <div class="players">
      {#each game.players as player, index}
        <article class="player" class:active={index === game.current}>
          <div class="player-title"><span>{player.type === 'bot' ? '🤖' : '👤'} {player.name}</span><small>{player.hand.length} cartes · {player.piles.flat().length} posées</small></div>
          <div class="piles">
            {#each player.piles as pile, color}
              {@const card = pile.at(-1)}
              <div class="pile">
                {#if card}
                  {@const pileMove = moves.find((move) => move.type === 'discard-pile' && move.color === color)}
                  {#if index === game.current && player.type === 'human' && !handoff && !roundResult && !busy && pileMove}
                    <button class="playing-card mini pile-card legal-pile" style={cardStyle(card)} aria-label={`Jouer la carte ${cardLabel(card)} de la pile ${COLOR_NAMES[color]}`} title="Jouer cette carte" onclick={() => choose(pileMove)}>{cardLabel(card)}</button>
                  {:else}
                    <span class="playing-card mini" style={cardStyle(card)}>{cardLabel(card)}</span>
                  {/if}
                {:else}<span class="empty">·</span>{/if}
              </div>
            {/each}
          </div>
          {#if index === game.current && player.type === 'human' && !handoff && !roundResult}
            <div class="hand">
              {#each player.hand as card, cardIndex}
                <div class="hand-slot">
                  <button class="playing-card hand-card" class:legal={moves.some((move) => move.index === cardIndex && move.type !== 'discard-pile')} class:selected={selected?.index === cardIndex} style={cardStyle(card)} onclick={() => {
                    const move = moves.find((candidate) => candidate.index === cardIndex);
                    if (move) choose(move);
                  }}>
                    {#if card.joker}<span>★</span><small>JOKER</small>{:else}<small>{COLOR_NAMES[card.color]}</small><strong>{card.value}</strong>{/if}
                  </button>
                </div>
              {/each}
            </div>
          {:else}
            <div class="hidden-hand">{#each player.hand as _, cardIndex}<span class="back" aria-hidden="true">✦</span>{/each}</div>
          {/if}
        </article>
      {/each}
    </div>
    {#if handoff && !roundResult}
      <div class="handoff"><strong>Passe le téléphone à {current?.name}</strong><p>Les cartes du joueur précédent sont masquées.</p><button class="primary" onclick={continueTurn}>C’est bon, jouer</button></div>
    {/if}
    {#if selected?.type === 'joker' && !roundResult}
      <div class="joker-overlay" role="presentation" onclick={(event) => event.target === event.currentTarget && (selected = null)}>
        <section class="joker-dialog" role="dialog" aria-modal="true" aria-labelledby="joker-title">
          <div class="joker-icon" aria-hidden="true">★</div>
          <div class="eyebrow">KOLPA · JOKER</div>
          <h2 id="joker-title">Quelle contrainte annoncer ?</h2>
          <p>Choisis ce que le joueur suivant devra respecter.</p>
          <div class="choices">
            <button class:chosen={jokerMode === 'color'} aria-pressed={jokerMode === 'color'} onclick={() => (jokerMode = 'color')}>Couleur</button>
            <button class:chosen={jokerMode === 'value'} aria-pressed={jokerMode === 'value'} onclick={() => (jokerMode = 'value')}>Numéro</button>
          </div>
          {#if jokerMode === 'color'}
            <select bind:value={jokerChoice.color} aria-label="Couleur annoncée">{#each COLOR_NAMES as name, index}<option value={index}>{name}</option>{/each}</select>
          {:else}
            <select bind:value={jokerChoice.value} aria-label="Numéro annoncé">{#each [0,1,2,3,4,5] as value}<option value={value}>{value}</option>{/each}</select>
          {/if}
          <div class="joker-actions">
            <button class="subtle" onclick={() => (selected = null)}>Annuler</button>
            <button class="primary" onclick={confirmJoker}>Jouer le joker</button>
          </div>
        </section>
      </div>
    {/if}
    {:else}
      <section class="result-screen" aria-labelledby="round-result-title">
        <header class="result-heading">
          <div class="result-icon" aria-hidden="true">🏁</div>
          <div class="eyebrow">KOLPA · MANCHE {game.round}</div>
          <h2 id="round-result-title">Manche terminée</h2>
          <p class="round-winner">{game.players[game.winner]?.name ?? 'La manche est terminée'} a posé sa dernière carte.</p>
        </header>

        <div class="result-summary">
          {#each game.players as player, index}
            <article class="result-player" class:round-winner-row={index === game.winner}>
              <div class="result-player-heading">
                <strong>{player.type === 'bot' ? '🤖' : '👤'} {player.name}</strong>
                <span class="round-points">{roundResult.scores[index] >= 0 ? '+' : ''}{roundResult.scores[index]} pts</span>
              </div>
              <p class="cumulative">Cumul de la partie : <strong>{roundResult.totals[index]} pts</strong></p>
              <details class="score-breakdown">
                <summary>Comprendre le calcul</summary>
                {@const detail = roundResult.details[index]}
                <div class="calculation">
                  <div class="calculation-total">
                    <span>Piles personnelles</span>
                    <strong>+{detail.positive}</strong>
                  </div>
                  {#each detail.piles as pile}
                    <div class="calculation-line">
                      <span>Pile {COLOR_NAMES[pile.color]} · {pile.cards.length} carte{pile.cards.length > 1 ? 's' : ''}</span>
                      <span>{pile.cards.map((card) => cardPoints(card)).join(' + ')} = {pile.points}</span>
                    </div>
                  {/each}
                  {#if detail.piles.length === 0}
                    <div class="calculation-line"><span>Aucune carte posée</span><span>0</span></div>
                  {/if}
                  <div class="calculation-total negative">
                    <span>Cartes en main</span>
                    <strong>−{detail.negative}</strong>
                  </div>
                  <div class="calculation-line">
                    <span>{detail.hand.length ? detail.hand.map((card) => card.joker ? 'Joker (10)' : card.value).join(' + ') : 'Main vide'}</span>
                    <span>{detail.negative}</span>
                  </div>
                  <div class="calculation-final">
                    <span>Résultat</span>
                    <strong>{detail.positive} − {detail.negative} = {roundResult.scores[index]}</strong>
                  </div>
                </div>
              </details>
            </article>
          {/each}
        </div>

        <p class="scoring-rule">Score de manche = points des piles − points des cartes en main. Un joker vaut 10 points.</p>

        {#if roundResult.totals.some((score) => score >= 50)}
          <div class="match-ended">La partie est terminée !</div>
          <button class="primary" onclick={resetMatch}>Rejouer</button>
          <button class="subtle" onclick={resetMatch}>Retour à la configuration</button>
        {:else}
          <button class="primary" onclick={freshRound}>Manche suivante</button>
          <button class="subtle" onclick={resetMatch}>Retour à la configuration</button>
        {/if}
      </section>
    {/if}
</section>

<style>
  .game{width:min(100%,900px);max-height:100%;overflow:auto;padding:10px 12px 20px;color:#27223a;font-family:inherit}
  .setup,.result,.joker-dialog,.handoff{display:grid;gap:12px;padding:18px;background:#fff8e9;border-radius:16px;text-align:center}
  .eyebrow{font-size:11px;font-weight:900;letter-spacing:1.5px;color:#d64b83}h2{margin:0;color:#d64b83;font-size:25px;-webkit-text-stroke:0;text-shadow:none}
  .setup p,.handoff p{margin:0;color:#655b4a;font-size:13px;font-weight:600}.setup label{display:grid;gap:6px;text-align:left;font-size:13px;font-weight:800}
  select{width:100%;padding:10px;border:1px solid #c9bca6;border-radius:9px;background:#fff;color:#27223a;font-weight:700}
  .preview{display:flex;justify-content:center;gap:18px;font-size:13px;font-weight:800}.primary{background:#f0b52d;color:#27223a;border:0;border-radius:10px;padding:11px 16px;font-weight:900}
  .summary{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#fff8e9;border-radius:14px;padding:8px 12px}
  .summary div{display:grid;gap:1px;text-align:center}.summary small{font-size:10px;color:#686176}.summary strong{font-size:18px;color:#27223a;-webkit-text-stroke:0;text-shadow:none}
  .turn{font-weight:900;font-size:12px;color:#d64b83}.subtle{border:0;border-radius:8px;background:#fff;padding:7px 10px;font-weight:800;color:#625b6e}
  .scoreboard{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:10px 0}
  .score-chip{display:grid;gap:2px;text-align:center;background:#ffffffb8;border-radius:9px;padding:6px 3px;border:2px solid transparent;min-width:0}
  .score-chip.active{border-color:#24a36b;background:#e6ffe9}.score-chip span{font-size:10px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .score-chip strong{font-size:17px;-webkit-text-stroke:0;text-shadow:none;color:#27223a}.score-chip small{font-size:9px;color:#777}
  .center{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px;background:#f6e8ca;border-radius:14px;margin:10px 0}
  .discard-label{font-size:10px;font-weight:900;letter-spacing:1px;color:#70634e}
  .playing-card{display:flex;flex-direction:column;justify-content:space-between;align-items:center;background:var(--card);color:var(--ink);border:2px solid #242034;border-radius:9px;box-shadow:0 3px 0 #242034;font-weight:900}
  .playing-card small{font-size:8px;text-transform:uppercase;opacity:.9}.playing-card strong{font-size:25px;line-height:1;-webkit-text-stroke:0;text-shadow:none}.playing-card span{font-size:25px}
  .discard{width:66px;height:88px;padding:7px}.discard strong{font-size:36px}.announcement{margin:0;font-size:12px;font-weight:800;color:#8b5bd6}.hint{margin:0;font-size:12px;font-weight:700;text-align:center;color:#655b4a}
  .players{display:grid;grid-template-columns:1fr;gap:8px}.player{background:#ffffffa8;border-radius:13px;padding:9px;min-width:0}.player.active{box-shadow:inset 0 0 0 2px #24a36b}
  .player-title{display:flex;justify-content:space-between;align-items:center;gap:5px;font-weight:800;font-size:12px;margin-bottom:7px}.player-title small{color:#777;font-size:9px;font-weight:700}
  .piles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px}.pile{height:48px;display:grid;place-items:center;background:#f1eadb;border:1px dashed #b8ad9c;border-radius:8px;padding:2px;min-width:0}
  .empty{color:#c1b6a4;font-size:20px}.mini{width:32px;height:42px;padding:3px}
  .pile-card{cursor:pointer;min-width:0;font:inherit}.pile-card.legal-pile{outline:3px solid #24a36b;outline-offset:1px;transform:translateY(-2px);box-shadow:0 4px 0 #167b4c}
  .pile-card:focus-visible{outline:3px solid #f0b52d;outline-offset:3px}
  .hand{display:flex;justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px;overflow:visible}.hand-slot{position:relative;display:flex;align-items:flex-end}.hand-card{width:43px;height:62px;padding:4px 3px;cursor:pointer}
  .hand-card strong{font-size:25px}.hand-card small{font-size:7px}.hand-card.legal{outline:3px solid #24a36b;transform:translateY(-2px)}.hand-card.selected{outline:3px solid #f0b52d;transform:translateY(-5px)}
  .hidden-hand{display:flex;justify-content:center;margin-top:8px}.back{width:19px;height:27px;margin-left:-5px;border:2px solid #242034;border-radius:4px;background:repeating-linear-gradient(45deg,#28233c,#28233c 4px,#49405f 4px,#49405f 7px);color:#ffd84d;text-align:center;font-size:10px}
  .choices{display:flex;justify-content:center;gap:10px}.choices button{padding:7px 10px;border:1px solid #aaa;border-radius:8px;background:#fff;font-weight:700}.choices button.chosen{background:#d64b83;color:#fff}
  .joker-overlay{position:fixed;inset:0;z-index:2100;display:grid;place-items:center;padding:20px;background:rgba(31,26,46,.76);backdrop-filter:blur(6px);animation:resultFade .18s ease-out}
  .joker-dialog{display:grid;gap:14px;width:min(100%,390px);max-height:min(90dvh,620px);overflow:auto;padding:24px;background:#fff8e9;border:3px solid #27223a;border-radius:20px;box-shadow:0 12px 0 rgba(31,26,46,.45);text-align:center;animation:resultPop .22s cubic-bezier(.2,1.2,.4,1)}
  .joker-icon{font-size:38px;line-height:1;color:#d6a51d}.joker-dialog h2{font-size:25px}.joker-dialog p{margin:0;color:#655b4a;font-size:13px;font-weight:600}
  .joker-dialog .choices{gap:8px}.joker-dialog .choices button{flex:1;padding:11px 12px;border:1px solid #aaa;border-radius:10px;background:#fff;font-weight:800}.joker-dialog .choices button.chosen{background:#d64b83;color:#fff;border-color:#d64b83}
  .joker-dialog select{min-height:44px}.joker-actions{display:grid;grid-template-columns:1fr 1.4fr;gap:8px}.joker-actions button{min-height:44px}
  .handoff{margin:10px 0}
  .result-screen{display:grid;gap:14px;width:min(100%,680px);margin:0 auto;padding:clamp(16px,4vw,28px);background:#fff8e9;border-radius:18px;color:#27223a}
  .result-heading{display:grid;justify-items:center;gap:6px;text-align:center}.result-icon{font-size:38px;line-height:1}.result-heading h2{font-size:28px}.round-winner{margin:0;color:#655b4a;font-size:14px;font-weight:800}
  .result-summary{display:grid;gap:9px}.result-player{display:grid;gap:7px;padding:12px;background:#fff;border-radius:12px;min-width:0}.result-player.round-winner-row{background:#e6ffe9;box-shadow:inset 3px 0 #24a36b}
  .result-player-heading{display:flex;justify-content:space-between;align-items:center;gap:10px}.result-player-heading>strong{font-size:14px}.round-points{font-size:18px;font-weight:950;white-space:nowrap;color:#27223a}
  .cumulative{margin:0;color:#655b4a;font-size:12px}.cumulative strong{color:#27223a}
  .score-breakdown{border-top:1px solid #eee5d5;padding-top:7px}.score-breakdown summary{cursor:pointer;font-size:12px;font-weight:850;color:#8b5bd6}.calculation{display:grid;gap:5px;margin-top:9px;font-size:12px}
  .calculation-total,.calculation-line,.calculation-final{display:flex;justify-content:space-between;align-items:center;gap:10px}.calculation-total{font-weight:850}.calculation-total strong{font-size:14px}.calculation-total.negative{margin-top:5px;color:#b34848}
  .calculation-line{padding-left:10px;color:#655b4a;font-size:11px}.calculation-line span:last-child{text-align:right;font-variant-numeric:tabular-nums}
  .calculation-final{margin-top:5px;padding-top:7px;border-top:1px solid #e8dfd0;font-weight:900}.calculation-final strong{font-size:14px}
  .scoring-rule{margin:0;text-align:center;color:#655b4a;font-size:11px;line-height:1.5}.match-ended{text-align:center;color:#d64b83;font-weight:950}
  footer{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:10px;font-weight:700;color:#625b6e;margin-top:10px}
  @media(min-width:650px){.players{grid-template-columns:repeat(2,minmax(0,1fr))}.scoreboard{grid-template-columns:repeat(6,minmax(0,1fr))}.player-title{font-size:13px}.pile{height:56px}.mini{width:36px;height:48px}}
</style>
