<script>
  import { onDestroy } from 'svelte';
  import { sfx } from '../lib/sfx.svelte.js';
  import LoveLetterArt from './LoveLetterArt.svelte';
  import { CARD_INFO, TARGET_CARDS, createGame, drawForTurn, playCard, chooseBotAction, forcedCard, legalTargets, autoTarget } from '../lib/loveLetter.js';

  let { mode = '1p' } = $props();
  let playerCount = $state(3);
  let humanCount = $state(mode === '2p' ? 2 : 1);
  let difficulty = $state('normal');
  let game = $state(null);
  let selected = $state(null);
  let target = $state(null);
  let guess = $state('princess');
  let showCardGuide = $state(false);
  let activity = $state([]);
  let toast = $state(null);
  let timer;
  let toastTimer;
  let eventId = 0;

  const current = $derived(game?.players[game.current]);
  const bot = $derived(current?.type === 'bot');
  const forced = $derived(current ? forcedCard(current.hand) : -1);
  const targets = $derived(game && selected ? legalTargets(game, game.current, selected.type === 'prince') : []);
  const needsTarget = $derived(Boolean(selected && ['guard', 'priest', 'baron', 'prince', 'king'].includes(selected.type) && targets.length));
  const matchWinner = $derived(game?.players.find((player) => player.tokens >= (game.players.length === 2 ? 7 : game.players.length === 3 ? 5 : 4)));
  const winnerCard = $derived(game?.result ? Object.keys(CARD_INFO).find((type) => CARD_INFO[type].value === game.result.value) : null);

  function announce(message, kind = 'play') {
    const event = { id: ++eventId, message, kind };
    activity = [event, ...activity].slice(0, 6);
    toast = event;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast = null; }, 2800);
  }

  function start() {
    clearTimeout(timer);
    clearTimeout(toastTimer);
    activity = [];
    toast = null;
    announce('La cour ouvre ses portes.', 'start');
    game = createGame({ playerCount, humanCount, difficulty });
    selected = null;
    target = null;
    if (game.players[game.current].type === 'bot') runBot();
    else game = drawForTurn(game);
  }

  function restart() {
    clearTimeout(timer);
    clearTimeout(toastTimer);
    toast = null;
    activity = [];
    game = null;
    selected = null;
    target = null;
  }

  function nextRound() {
    const previous = game;
    announce(`${previous.result?.winners.map((index) => previous.players[index].name).join(' & ')} remporte la manche.`, 'victory');
    const next = createGame({
      playerCount: previous.players.length,
      humanCount: previous.players.filter((player) => player.type === 'human').length,
      difficulty
    });
    next.players.forEach((player, index) => player.tokens = previous.players[index]?.tokens ?? 0);
    next.round = previous.round + 1;
    game = next;
    selected = null;
    target = null;
    if (game.players[game.current].type === 'bot') runBot();
    else game = drawForTurn(game);
  }

  function schedule() {
    if (!game || game.result || matchWinner) return;
    if (game.players[game.current].type === 'bot') runBot();
    else {
      game = drawForTurn(game);
      selected = null;
      target = null;
    }
  }

  function apply(card, options = {}) {
    if (!card || !game || game.phase !== 'play') return;
    const before = game;
    const actor = before.players[before.current];
    const targetPlayer = options.target === null || options.target === undefined ? null : before.players[options.target];
    const previousProtection = before.players.map((player) => player.protected);
    game = playCard(game, card.id, options);
    const eliminated = game.players.filter((player, index) => before.players[index].alive && !player.alive);
    const protectedPlayer = game.players.find((player, index) => !previousProtection[index] && player.protected);
    const result = game.result;
    const detail = game.log && game.log !== before.log
      ? `${actor.name} · ${name(card.type)} — ${game.log}`
      : `${actor.name} joue ${name(card.type)}${targetPlayer ? ` sur ${targetPlayer.name}` : ''}.`;
    const kind = result ? 'victory' : eliminated.length ? 'elimination' : protectedPlayer ? 'protection' : 'play';
    announce(detail, kind);
    selected = null;
    target = null;
    sfx('tap');
    schedule();
  }

  function play() {
    if (!selected || bot || (needsTarget && target === null)) return;
    apply(selected, { target, guess });
  }

  function runBot() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!game || game.result || matchWinner || game.players[game.current].type !== 'bot') return;
      game = drawForTurn(game);
      const action = chooseBotAction(game);
      if (action) apply(game.players[game.current].hand.find((card) => card.id === action.cardId), action);
    }, 720);
  }

  function choose(card) {
    if (bot || game.phase !== 'play' || (forced >= 0 && current.hand[forced].id !== card.id)) return;
    selected = card;
    target = autoTarget(game, card.type);
  }

  function name(type) { return CARD_INFO[type]?.name ?? 'Carte'; }
  function cardArt(type) { return CARD_INFO[type]?.name ?? 'Illustration'; }

  onDestroy(() => { clearTimeout(timer); clearTimeout(toastTimer); });
</script>

<section class="love">
  {#if !game}
    <div class="setup-shell">
      <div class="setup-copy">
        <span class="eyebrow"><i></i> LE JARDIN DES PROMESSES</span>
        <h1>Love Letter</h1>
        <p class="intro">Une lettre secrète. Une cour de prétendants. Et toute une forêt de petits complots.</p>
      </div>
      <div class="hero-art"><div class="sun-disc"></div><LoveLetterArt type="princess" /></div>
      <div class="setup-panel">
        <div class="setting">
          <span>La cour</span>
          <div class="choice-row">
            {#each [2, 3, 4] as count}
              <button class:chosen={playerCount === count} onclick={() => { playerCount = count; humanCount = Math.min(humanCount, count); }}>{count}<small>joueurs</small></button>
            {/each}
          </div>
        </div>
        <div class="setting">
          <span>Qui joue ?</span>
          <div class="choice-row humans">
            {#each Array.from({ length: playerCount }, (_, index) => index + 1) as count}
              <button class:chosen={humanCount === count} onclick={() => humanCount = count}>{count}<small>humain{count > 1 ? 's' : ''}</small></button>
            {/each}
          </div>
          <p class="setting-note">{playerCount - humanCount ? `Tes adversaires seront ${playerCount - humanCount} bot${playerCount - humanCount > 1 ? 's' : ''}.` : 'Une partie entre humains, à tour de rôle.'}</p>
        </div>
        {#if playerCount > humanCount}
          <label class="difficulty">Niveau des bots
            <select bind:value={difficulty}>
              <option value="easy">Paisible</option>
              <option value="normal">Malin</option>
              <option value="expert">Stratège</option>
            </select>
          </label>
        {/if}
        <button class="start-button" onclick={start}>Entrer dans le jardin <span>↗</span></button>
        <button class="guide-link" onclick={() => showCardGuide = true}>✧ Découvrir les 8 cartes et leurs pouvoirs</button>
        <p class="rules-note">2 à 4 joueurs · 10 à 20 minutes · Bluff & déduction</p>
      </div>
    </div>
  {:else}
    <header class="topbar">
      <div class="brand-mark"><span>✿</span><div><strong>Love Letter</strong><small>Le jardin des promesses</small></div></div>
      <div class="round-pill"><small>MANCHE</small><strong>{game.round}</strong></div>
      <div class="top-actions"><button class="guide-button" onclick={() => showCardGuide = true}><span>✧</span> Aide & cartes</button><button class="reset-button" onclick={restart} aria-label="Retour à la configuration">↺</button></div>
    </header>

    <div class="status-banner" class:bot-turn={bot} class:finished={game.result}>
      <span class="status-orb"></span>
      <span>{game.result ? 'La manche est terminée' : bot ? 'Les bots complotent…' : `À toi de jouer, ${current.name}`}</span>
      <small>{game.deck.length} cartes dans la pioche</small>
    </div>

    <div class="player-garden" class:four-players={game.players.length === 4}>
      {#each game.players as player, index}
        <article class="player-card" class:active={index === game.current} class:out={!player.alive} class:protected={player.protected}>
          <div class="player-avatar" class:bot-avatar={player.type === 'bot'}>{player.type === 'bot' ? '✺' : '✿'}</div>
          <div class="player-info"><strong>{player.name}</strong><small>{!player.alive ? 'Écarté·e' : player.protected ? 'Sous protection' : index === game.current ? 'À la cour' : 'Prétendant·e'}</small></div>
          <div class="token-count"><span>✧</span>{player.tokens}</div>
          {#if player.alive}<div class="hidden-card"><span>✿</span></div>{:else}<div class="eliminated-mark">×</div>{/if}
          {#if player.knownCard && player.knownBy === game.current && current?.type === 'human' && index !== game.current && player.alive}
            <small class="known-card">Révélée : {name(player.knownCard)}</small>
          {/if}
        </article>
      {/each}
    </div>

    <div class="story-panel" aria-live="polite">
      <div class="story-flower">✿</div>
      <p>{game.log}</p>
      <span class="story-vine"></span>
    </div>

    {#if activity.length}
      <section class="chronicle" aria-label="Chronique de la cour" aria-live="polite">
        <div class="chronicle-heading"><span class="eyebrow">CHRONIQUE DE LA COUR</span><small>Les derniers coups</small></div>
        <ol>
          {#each activity as event (event.id)}
            <li class:elimination={event.kind === 'elimination'} class:protection={event.kind === 'protection'} class:victory={event.kind === 'victory'}>
              <span class="event-mark">{event.kind === 'elimination' ? '×' : event.kind === 'protection' ? '◈' : event.kind === 'victory' ? '✧' : '✿'}</span>
              <span>{event.message}</span>
            </li>
          {/each}
        </ol>
      </section>
    {/if}

    {#if toast}
      <div class="event-toast" class:toast-danger={toast.kind === 'elimination'} class:toast-success={toast.kind === 'victory'} role="status">
        <span>{toast.kind === 'elimination' ? '×' : toast.kind === 'victory' ? '✧' : '✿'}</span>
        <p>{toast.message}</p>
      </div>
    {/if}

    {#if !game.result && !bot}
      <section class="hand-section">
        <div class="section-heading"><div><span class="eyebrow">TES SECRETS</span><h2>Choisis ta carte</h2></div><span class="hand-count">2 cartes</span></div>
        <div class="hand">
          {#each current.hand as card}
            <button class="playing-card" class:selected={selected?.id === card.id} class:locked={forced >= 0 && current.hand[forced].id !== card.id} disabled={forced >= 0 && current.hand[forced].id !== card.id} onclick={() => choose(card)} aria-pressed={selected?.id === card.id}>
              <span class="card-value">{card.value}</span>
              <div class="card-art"><LoveLetterArt type={card.type} /></div>
              <strong>{name(card.type)}</strong>
              <span class="card-description">{CARD_INFO[card.type].description}</span>
              <span class="card-select">{selected?.id === card.id ? 'SÉLECTIONNÉE' : 'TOUCHER POUR CHOISIR'}</span>
            </button>
          {/each}
        </div>
        {#if forced >= 0}<p class="rule-hint">La Comtesse doit être jouée avec le Roi ou le Prince.</p>{/if}
        {#if selected}
          <div class="action-panel">
            {#if needsTarget}
              {#if targets.length === 1}
                <div class="auto-target"><span>✧</span><div><small>CIBLE AUTOMATIQUE</small><strong>{game.players[target].name}</strong></div><span class="check">✓</span></div>
              {:else}
                <div class="target-picker"><span class="eyebrow">CHOISIS TA CIBLE</span><div class="target-options">{#each targets as index}<button class:chosen={target === index} onclick={() => target = index}>{game.players[index].name}</button>{/each}</div></div>
              {/if}
            {/if}
            {#if selected.type === 'guard'}
              <label class="guess-picker">Quelle carte deviner ?
                <select bind:value={guess}>{#each TARGET_CARDS as type}<option value={type}>{name(type)}</option>{/each}</select>
              </label>
            {/if}
            <button class="play-button" disabled={needsTarget && target === null} onclick={play}>Jouer {name(selected.type)} <span>→</span></button>
          </div>
        {/if}
      </section>
    {:else if !game.result}
      <div class="bot-thinking"><span>✿</span> Les prétendants préparent leur prochain coup…</div>
    {/if}

    {#if game.result}
      <section class="round-result">
        <div class="result-art"><LoveLetterArt type={winnerCard ?? 'princess'} /></div>
        <span class="eyebrow">UNE LETTRE A TROUVÉ SON DESTINATAIRE</span>
        <h2>{game.result.winners.map((index) => game.players[index].name).join(' & ')} remporte{game.result.winners.length > 1 ? 'nt' : ''} la manche</h2>
        <p>La carte la plus précieuse était le {name(winnerCard)}.</p>
        <div class="scores">{#each game.players as player}<div><span>{player.name}</span><strong>✧ {player.tokens}</strong></div>{/each}</div>
        {#if matchWinner}<div class="match-winner">✿ {matchWinner.name} remporte la partie !</div>{:else}<button class="play-button" onclick={nextRound}>Nouvelle manche <span>→</span></button>{/if}
        <button class="text-button" onclick={restart}>Reconfigurer la partie</button>
      </section>
    {/if}
  {/if}

  {#if showCardGuide}
    <div class="guide-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) showCardGuide = false; }}>
      <section class="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <header class="guide-header"><div><span class="eyebrow">HERBIER DE LA COUR</span><h2 id="guide-title">Les cartes & leurs secrets</h2><p>Les huit personnages, leurs pouvoirs et leur place dans le paquet.</p></div><button class="guide-close" onclick={() => showCardGuide = false} aria-label="Fermer l’aide">×</button></header>
        <div class="guide-grid">
          {#each Object.entries(CARD_INFO).sort((a, b) => a[1].value - b[1].value) as [type, info]}
            <article class="guide-card" class:guide-rare={info.value >= 6}><div class="guide-art"><span class="guide-value">{info.value}</span><LoveLetterArt type={type} /></div><div class="guide-copy"><div class="guide-card-title"><h3>{info.name}</h3><span>×{info.count}</span></div><p>{info.description}</p></div></article>
          {/each}
        </div>
        <footer class="guide-footer"><span>16 cartes · 8 personnages · 1 lettre à transmettre</span><button onclick={() => showCardGuide = false}>Retour à la partie</button></footer>
      </section>
    </div>
  {/if}
</section>

<style>
  .love{--forest:#183f32;--leaf:#47765b;--sage:#91a985;--moss:#c8d2ae;--cream:#f5f0df;--paper:#fffdf4;--sun:#e6c77d;--ink:#243c31;--muted:#758473;--rose:#c47d78;width:min(100%,760px);max-height:100%;overflow:auto;padding:clamp(12px,3vw,24px);margin:auto;color:var(--ink);font-family:inherit;background:radial-gradient(ellipse at 50% 0%,rgba(228,202,135,.22),transparent 46%),linear-gradient(160deg,#f8f4e7,#e9efdf 72%,#dfe8d6);border:1px solid rgba(68,102,75,.12);border-radius:24px;box-shadow:0 18px 50px rgba(28,58,40,.12)}
  .setup-shell{position:relative;display:grid;grid-template-columns:1fr;gap:14px;max-width:520px;margin:auto;padding:clamp(12px,4vw,28px) 0}
  .setup-copy{text-align:center;z-index:1}.eyebrow{display:inline-flex;align-items:center;gap:7px;color:#718767;font-size:9px;font-weight:900;letter-spacing:.18em}.eyebrow i{width:7px;height:7px;border-radius:50%;background:#a7bd82;box-shadow:0 0 0 4px #a7bd8228}
  h1{margin:8px 0 5px;color:var(--forest);font-family:Georgia,serif;font-size:clamp(38px,9vw,54px);font-weight:500;letter-spacing:-.05em}.intro{max-width:340px;margin:0 auto;color:#687b68;font-family:Georgia,serif;font-size:14px;line-height:1.55}
  .hero-art{position:relative;width:min(100%,320px);margin:-4px auto -8px;padding:8px 30px 0}.hero-art :global(svg){position:relative;z-index:1;filter:drop-shadow(0 10px 8px #365b3c22)}.sun-disc{position:absolute;left:50%;top:12%;width:180px;height:180px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,#efdca8 0,#e6c77d 65%,transparent 66%);opacity:.58}
  .setup-panel{display:grid;gap:16px;padding:18px;border:1px solid #d5ddc8;border-radius:20px;background:rgba(255,253,244,.82);box-shadow:0 10px 30px #24432c0d;backdrop-filter:blur(8px)}
  .setting{display:grid;gap:8px}.setting>span,.difficulty{color:#516a54;font-size:12px;font-weight:850}.choice-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.choice-row button{display:grid;gap:2px;justify-items:center;padding:10px 4px;border:1px solid #dbe1d2;border-radius:12px;background:#f8f7ed;color:#365542;font-size:18px;font-weight:850;transition:background .18s,border-color .18s,transform .18s}.choice-row button small{color:#82917c;font-size:9px;font-weight:700}.choice-row button.chosen{border-color:#6e9873;background:#e4edda;box-shadow:inset 0 0 0 1px #6e987355;color:#214c38;transform:translateY(-1px)}
  .choice-row.humans{grid-template-columns:repeat(4,minmax(0,1fr))}.setting-note{color:#82907d;font-size:11px}.difficulty{display:grid;gap:7px}.difficulty select,.guess-picker select{width:100%;padding:11px 12px;border:1px solid #d8dfce;border-radius:11px;background:#f9f8ef;color:#355340;font:inherit;font-size:13px}
  .start-button,.play-button{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;padding:14px 18px;border:0;border-radius:13px;background:linear-gradient(110deg,#315f47,#477b58);box-shadow:0 7px 16px #2c5b3b2b;color:#fff9e9;font-size:13px;font-weight:900;letter-spacing:.02em;transition:transform .18s,filter .18s}.start-button:active,.play-button:active{transform:translateY(1px)}.start-button span,.play-button span{font-size:19px}.rules-note{color:#899583;text-align:center;font-size:10px}
  .topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 2px 13px;border-bottom:1px solid #cbd6c3}.brand-mark{display:flex;align-items:center;gap:9px}.brand-mark>span{display:grid;place-items:center;width:34px;height:34px;border-radius:12px;background:#dce8d2;color:#477b58;font-size:20px}.brand-mark div{display:grid;gap:1px}.brand-mark strong{color:var(--forest);font-family:Georgia,serif;font-size:17px;font-weight:600}.brand-mark small{color:#82917c;font-size:9px}.round-pill{display:grid;justify-items:center;gap:0;padding:5px 13px;border-radius:12px;background:#e6eddb}.round-pill small{color:#81917b;font-size:8px;font-weight:900;letter-spacing:.12em}.round-pill strong{color:#315d42;font-family:Georgia,serif;font-size:17px}.reset-button{width:34px;height:34px;border-radius:50%;background:#e8eddf;color:#55785a;font-size:23px}
  .status-banner{display:flex;align-items:center;gap:8px;margin:12px 0;padding:10px 12px;border:1px solid #dce3d3;border-radius:12px;background:#f9f8ed;color:#42634b;font-size:11px;font-weight:850}.status-banner small{margin-left:auto;color:#8b9784;font-size:9px;font-weight:700}.status-orb{width:7px;height:7px;border-radius:50%;background:#8aa978;box-shadow:0 0 0 4px #8aa97822}.status-banner.bot-turn .status-orb{background:#d5a95e;animation:pulse 1.3s infinite}.status-banner.finished{background:#edf1df}
  .player-garden{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.player-card{position:relative;display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:7px;min-height:64px;padding:9px;border:1px solid #dce2d4;border-radius:13px;background:rgba(255,253,245,.78);transition:border-color .2s,background .2s,opacity .2s}.player-card.active{border-color:#6d9670;background:#f6f7e9;box-shadow:inset 0 0 0 1px #6d967033}.player-card.out{opacity:.42;filter:grayscale(.8)}.player-avatar{display:grid;place-items:center;width:32px;height:32px;border-radius:11px;background:#e3ead7;color:#557d59;font-size:18px}.player-avatar.bot-avatar{background:#eee8d2;color:#a18448}.player-info{display:grid;min-width:0;gap:2px}.player-info strong{overflow:hidden;color:#36533e;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.player-info small{color:#87927f;font-size:9px}.token-count{display:flex;align-items:center;gap:3px;color:#6b805c;font-size:12px;font-weight:900}.token-count span{color:#c49b4f;font-size:15px}.hidden-card{position:absolute;right:9px;bottom:7px;display:grid;place-items:center;width:17px;height:22px;border:1px solid #6b8865;border-radius:4px;background:repeating-linear-gradient(45deg,#4c7656,#4c7656 3px,#608965 3px,#608965 5px);color:#e5d49c;font-size:9px}.eliminated-mark{position:absolute;right:12px;bottom:8px;color:#a56f69;font-size:18px}.player-card.protected:after{position:absolute;top:-4px;right:7px;padding:2px 5px;border-radius:5px;background:#d9e8d0;color:#52734f;content:'PROTÉGÉ';font-size:7px;font-weight:900;letter-spacing:.08em}.known-card{grid-column:1/-1;color:#9a7740;font-size:9px;font-weight:800}
  .story-panel{position:relative;display:flex;align-items:center;gap:10px;margin:12px 0 17px;padding:12px 14px;border-radius:14px;background:#e4ebd9;color:#526c50}.story-flower{font-size:18px;color:#8b9e6d}.story-panel p{font-family:Georgia,serif;font-size:12px;line-height:1.45}.story-vine{position:absolute;right:12px;bottom:5px;width:36px;height:1px;background:#a9bb93;transform:rotate(-25deg)}
  .chronicle{display:grid;gap:8px;margin:0 0 16px;padding:12px 13px;border:1px solid #dce3d3;border-radius:14px;background:rgba(255,253,245,.72)}.chronicle-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.chronicle-heading small{color:#929b88;font-size:9px}.chronicle ol{display:grid;gap:7px;margin:0;padding:0;list-style:none}.chronicle li{display:flex;align-items:flex-start;gap:9px;color:#62735e;font-size:10px;line-height:1.45;animation:event-in .24s ease-out both}.event-mark{flex:none;display:grid;place-items:center;width:19px;height:19px;border-radius:7px;background:#e8eedf;color:#6b8a63;font-size:12px;font-weight:900}.chronicle li.elimination .event-mark{background:#f2e3dc;color:#ad6d60}.chronicle li.protection .event-mark{background:#e5eddb;color:#62875d}.chronicle li.victory .event-mark{background:#f2ead4;color:#a18448}.event-toast{position:sticky;z-index:15;top:8px;display:flex;align-items:center;gap:10px;width:fit-content;max-width:min(100%,520px);margin:0 auto 12px;padding:10px 14px;border:1px solid #cbd9c3;border-radius:13px;background:#fffdf2;box-shadow:0 10px 28px #263e2b25;color:#45634a;animation:toast-in .28s cubic-bezier(.2,.8,.2,1) both}.event-toast>span{display:grid;place-items:center;width:25px;height:25px;flex:none;border-radius:9px;background:#e6eddd;color:#66845c}.event-toast p{font-size:11px;line-height:1.4}.event-toast.toast-danger{border-color:#e2c7bd;color:#885c52}.event-toast.toast-danger>span{background:#f2e3dc;color:#a66a60}.event-toast.toast-success{border-color:#dfd1a9;color:#846b3d}.event-toast.toast-success>span{background:#f2ead4;color:#a18448}@keyframes event-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@keyframes toast-in{from{opacity:0;transform:translateY(-8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
  .hand-section{padding:0 1px}.section-heading{display:flex;align-items:end;justify-content:space-between;margin-bottom:9px}.section-heading h2{margin:3px 0 0;color:#284a38;font-family:Georgia,serif;font-size:22px;font-weight:500}.hand-count{padding:5px 8px;border-radius:8px;background:#e3ead9;color:#72866c;font-size:9px;font-weight:850}.hand{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.playing-card{position:relative;display:grid;grid-template-rows:auto minmax(92px,auto) auto auto auto;align-content:start;justify-items:center;gap:4px;min-width:0;min-height:206px;padding:10px 9px 9px;overflow:hidden;border:1px solid #c9d2bc;border-radius:15px;background:linear-gradient(145deg,#fffef8 0%,#f8f5e8 52%,#e9eedf 100%);box-shadow:0 7px 16px #344c3518,inset 0 0 0 3px #fffdf5,inset 0 0 0 4px #dce3d1;color:#34513b;text-align:center;transition:transform .2s,border-color .2s,box-shadow .2s}.playing-card:before{position:absolute;inset:7px;border:1px solid #d4ddc9;border-radius:9px;content:'';pointer-events:none}.playing-card:after{position:absolute;top:11px;right:13px;width:15px;height:15px;border:1px solid #d2b979;border-radius:50%;content:'✧';color:#b18d4e;font-size:10px;line-height:13px}.playing-card .card-art{filter:drop-shadow(0 5px 4px #314d3020)}.playing-card.selected{border-color:#719873;box-shadow:0 0 0 2px #71987355,0 9px 20px #344c3520;transform:translateY(-3px)}.playing-card.locked{opacity:.4;filter:grayscale(.65)}.card-value{position:absolute;top:11px;left:14px;z-index:1;color:#a18145;font-family:Georgia,serif;font-size:13px;font-weight:700}.card-art{width:100%;max-width:170px;align-self:center;padding:0 4px}.playing-card strong{color:#294c38;font-family:Georgia,serif;font-size:15px;font-weight:600}.card-description{max-width:180px;color:#798573;font-size:9px;line-height:1.35}.card-select{margin-top:3px;color:#9a9e85;font-size:7px;font-weight:950;letter-spacing:.12em}.playing-card.selected .card-select{color:#4d8056}
  .rule-hint{margin:9px 0;padding:9px 11px;border-left:2px solid #c7a55d;background:#f1eddb;color:#8a7445;font-size:10px}.action-panel{display:grid;gap:10px;margin-top:12px;padding:12px;border:1px solid #d8e0d0;border-radius:15px;background:#f8f8ed}.auto-target{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:10px;background:#e6eddd}.auto-target>span:first-child{color:#c49c50;font-size:20px}.auto-target div{display:grid;gap:2px}.auto-target small{color:#829078;font-size:8px;font-weight:900;letter-spacing:.12em}.auto-target strong{color:#345b41;font-size:12px}.auto-target .check{margin-left:auto;color:#5f8c5c;font-size:18px}.target-picker{display:grid;gap:7px}.target-options{display:flex;flex-wrap:wrap;gap:6px}.target-options button{padding:8px 11px;border:1px solid #d2ddca;border-radius:9px;background:#fffdf4;color:#4b6c4d;font-size:11px;font-weight:800}.target-options button.chosen{border-color:#648d67;background:#e1ecd9}.guess-picker{display:grid;gap:6px;color:#5c7459;font-size:10px;font-weight:850}.play-button:disabled{opacity:.42;box-shadow:none}.text-button{padding:8px;background:none;color:#84907d;font-size:10px;font-weight:800}.bot-thinking{display:flex;align-items:center;justify-content:center;gap:9px;padding:24px 8px;color:#7a8a70;font-family:Georgia,serif;font-size:13px}.bot-thinking span{color:#b79c5c;font-size:20px;animation:turn 3s linear infinite}
  .round-result{display:grid;justify-items:center;gap:10px;margin-top:12px;padding:17px;border:1px solid #d5ddc8;border-radius:19px;background:#fffdf4;text-align:center}.result-art{width:min(100%,200px)}.round-result h2{max-width:360px;color:#294c38;font-family:Georgia,serif;font-size:24px;font-weight:500}.round-result>p{color:#778574;font-size:11px}.scores{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%;margin:5px 0}.scores div{display:flex;justify-content:space-between;padding:8px 10px;border-radius:9px;background:#edf0e3;color:#526b4d;font-size:10px}.scores strong{color:#a18145}.match-winner{padding:9px;color:#9b7a3f;font-family:Georgia,serif;font-size:15px}

  .guide-backdrop{position:fixed;z-index:50;inset:0;display:grid;place-items:center;padding:12px;background:#14291fba;backdrop-filter:blur(7px)}
  .guide-dialog{display:flex;flex-direction:column;width:min(100%,720px);max-height:min(92dvh,900px);overflow:hidden;border:1px solid #cbd7bf;border-radius:22px;background:linear-gradient(155deg,#fbf8eb,#e9efdf);box-shadow:0 24px 80px #10271d70}
  .guide-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:19px 20px 14px;border-bottom:1px solid #d5deca}.guide-header h2{margin:4px 0;color:#254a36;font-family:Georgia,serif;font-size:clamp(22px,5vw,30px);font-weight:500}.guide-header p{color:#74836f;font-family:Georgia,serif;font-size:12px}.guide-close{flex:none;width:34px;height:34px;border-radius:50%;background:#e2ead8;color:#456749;font-size:25px;line-height:1}
  .guide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;overflow:auto;padding:14px}.guide-card{display:grid;grid-template-columns:minmax(76px,.72fr) minmax(0,1fr);align-items:center;gap:8px;min-width:0;padding:8px;border:1px solid #d5ddc9;border-radius:13px;background:#fffdf5;box-shadow:inset 0 0 0 2px #f2f1e5}.guide-card.guide-rare{background:linear-gradient(145deg,#fffdf5,#f3ead4);border-color:#d8c99e}.guide-art{position:relative;min-width:0;padding:5px;border:1px solid #e2dfc9;border-radius:9px;background:radial-gradient(circle at 50% 38%,#f2e4bb,#e9eedf 72%)}.guide-value{position:absolute;z-index:2;top:2px;left:5px;color:#98783f;font-family:Georgia,serif;font-size:12px;font-weight:800}.guide-copy{min-width:0}.guide-card-title{display:flex;align-items:center;justify-content:space-between;gap:5px}.guide-card-title h3{color:#31533b;font-family:Georgia,serif;font-size:14px;font-weight:600}.guide-card-title span{flex:none;padding:3px 5px;border-radius:6px;background:#e8eddd;color:#7a875f;font-size:9px;font-weight:900}.guide-copy p{margin-top:5px;color:#778372;font-size:10px;line-height:1.4}.guide-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-top:1px solid #d5deca;color:#829078;font-size:9px}.guide-footer button{padding:9px 12px;border-radius:9px;background:#386849;color:#fff9e9;font-size:10px;font-weight:850;white-space:nowrap}
  @media(max-width:440px){.guide-grid{grid-template-columns:1fr}.guide-card{grid-template-columns:94px minmax(0,1fr)}.guide-art{max-width:110px}.guide-footer{align-items:flex-start;flex-direction:column}.guide-footer button{width:100%}.guide-button{padding:8px}.guide-button span{font-size:13px}}
  @media(prefers-reduced-motion:reduce){.guide-dialog *{animation:none!important;transition:none!important}}
  @keyframes pulse{50%{box-shadow:0 0 0 7px #d5a95e12}}@keyframes turn{to{transform:rotate(360deg)}}
  @media(min-width:560px){.setup-shell{grid-template-columns:1fr 1fr;align-items:center;max-width:650px;gap:8px 20px}.setup-copy{grid-column:1/-1}.hero-art{grid-column:1;grid-row:2;width:100%;margin:0}.setup-panel{grid-column:2;grid-row:2}.player-garden{grid-template-columns:repeat(4,minmax(0,1fr))}.player-garden:not(.four-players){grid-template-columns:repeat(3,minmax(0,1fr))}.playing-card{min-height:226px}.card-art{max-width:185px}}
  @media(max-width:360px){.love{padding:10px}.playing-card{min-height:190px;padding:8px 6px}.card-description{font-size:8px}.player-card{grid-template-columns:29px minmax(0,1fr) auto;padding:7px}.player-avatar{width:28px;height:28px}}
  @media(prefers-reduced-motion:reduce){.love *{animation:none!important;transition:none!important}}
</style>